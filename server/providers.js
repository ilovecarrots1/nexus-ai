// Адаптеры провайдеров LLM: OpenAI-совместимые API, Anthropic, Ollama.
// Все они отдают поток событий единого вида (см. streamChat).
import { stripControlChars, sanitizeDeep, clampTemperature, clampMaxTokens } from './sanitize.js';

const trimBase = (url) => String(url || '').replace(/\/+$/, '');
// Последний рубеж перед отправкой модели: NUL и прочие управляющие символы
// запрещены в content у OpenAI/Anthropic (HTTP 400), поэтому чистим любые
// тексты, даже если они попали в старую историю до появления sanitize.js.
const cleanText = (v) => stripControlChars(typeof v === 'string' ? v : String(v ?? ''));

async function readError(res) {
  let text = '';
  try { text = await res.text(); } catch { /* ignore */ }
  let msg = text;
  try {
    const j = JSON.parse(text);
    msg = j.error?.message || j.message || j.error || text;
    if (typeof msg !== 'string') msg = JSON.stringify(msg);
  } catch { /* not json */ }
  const suffix = res.status === 401 || res.status === 403 ? ' — проверьте API-ключ' : res.status === 404 ? ' — проверьте base URL и название модели' : '';
  const err = new Error(`HTTP ${res.status}: ${String(msg).slice(0, 500) || res.statusText}${suffix}`);
  err.status = res.status;
  err.retryable = [408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 524].includes(res.status);
  return err;
}

/** Связка внешнего AbortSignal с внутренними таймерами (connect/idle). */
function makeAbortLink(outer) {
  const ctrl = new AbortController();
  let timer = null;
  let timeoutCode = null;
  const onAbort = () => { try { if (!ctrl.signal.aborted) ctrl.abort(); } catch { /* ignore */ } };
  if (outer) {
    if (outer.aborted) onAbort();
    else outer.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: ctrl.signal,
    arm(ms, code) {
      this.clear();
      if (!(ms > 0)) return;
      timer = setTimeout(() => {
        timer = null;
        timeoutCode = code;
        try { ctrl.abort(); } catch { /* ignore */ }
      }, ms);
      timer.unref?.();
    },
    clear() { if (timer) { clearTimeout(timer); timer = null; } },
    timedOut() { return Boolean(timeoutCode); },
    timeoutCode() { return timeoutCode; },
    dispose() {
      this.clear();
      try { outer?.removeEventListener('abort', onAbort); } catch { /* ignore */ }
    },
  };
}

function timeoutError(provider, code) {
  const isConnect = code === 'connect';
  const err = new Error(isConnect
    ? `Не удалось подключиться к ${provider.name || provider.baseUrl || 'провайдеру'}: таймаут подключения`
    : `${provider.name || 'Провайдер'} перестал присылать данные: таймаут потока`);
  err.code = isConnect ? 'ETIMEDOUT' : 'STREAM_IDLE_TIMEOUT';
  err.retryable = true;
  return err;
}

async function* sseData(res, { idleMs = 0, link = null, provider = null } = {}) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      if (idleMs > 0 && link) link.arm(idleMs, 'stream_idle');
      let chunk;
      try {
        chunk = await reader.read();
      } catch (e) {
        if (link?.timedOut()) throw timeoutError(provider || {}, link.timeoutCode());
        throw e;
      }
      if (link) link.clear();
      const { value, done } = chunk;
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).replace(/\r$/, '');
        buf = buf.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data) yield data;
      }
    }
    const tail = buf.trim();
    if (tail.startsWith('data:')) {
      const data = tail.slice(5).trim();
      if (data) yield data;
    }
  } finally {
    if (link) link.clear();
    try { reader.releaseLock(); } catch { /* ignore */ }
  }
}

// ---------- Преобразование внутренних сообщений в формат OpenAI ----------

export function toOpenAIMessages(system, messages) {
  const out = [];
  if (system && cleanText(system).trim()) out.push({ role: 'system', content: cleanText(system) });
  for (const m of messages) {
    if (m.role === 'user') {
      if (m.images?.length) {
        const parts = [];
        parts.push({ type: 'text', text: cleanText(m.content) || 'Опиши изображение.' });
        for (const img of m.images) parts.push({ type: 'image_url', image_url: { url: img.dataUrl } });
        out.push({ role: 'user', content: parts });
      } else {
        out.push({ role: 'user', content: cleanText(m.content) });
      }
    } else if (m.role === 'assistant') {
      const hasTools = m.toolCalls?.length > 0;
      if (!cleanText(m.content) && !hasTools) continue;
      const msg = { role: 'assistant', content: cleanText(m.content) || (hasTools ? null : '') };
      if (hasTools) {
        msg.tool_calls = m.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: cleanText(tc.name), arguments: cleanText(tc.arguments || '{}') },
        }));
      }
      out.push(msg);
    } else if (m.role === 'tool') {
      out.push({ role: 'tool', tool_call_id: m.toolCallId, content: cleanText(m.content) });
    }
  }
  return out;
}

function toOpenAITools(tools) {
  return (tools || []).map((t) => ({
    type: 'function',
    function: { name: t.name, description: t.description || '', parameters: t.parameters || { type: 'object', properties: {} } },
  }));
}

async function* streamOpenAI({ provider, model, system, messages, tools, options, signal }) {
  const base = trimBase(provider.baseUrl);
  const headers = { 'Content-Type': 'application/json', ...(provider.headers || {}) };
  if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;
  if (base.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = provider.headers?.['HTTP-Referer'] || 'http://localhost';
    headers['X-Title'] = provider.headers?.['X-Title'] || 'Nexus AI';
  }
  const body = {
    model,
    messages: toOpenAIMessages(system, messages),
    stream: true,
    stream_options: { include_usage: true },
  };
  const oaTools = toOpenAITools(tools);
  if (oaTools.length) { body.tools = oaTools; body.tool_choice = 'auto'; }
  if (options?.temperature !== undefined && options.temperature !== null && !/^o\d/.test(model)) body.temperature = Number(options.temperature);
  if (options?.topP !== undefined && options.topP !== null) body.top_p = Number(options.topP);
  if (options?.maxTokens && !/^o\d/.test(model)) body.max_tokens = Number(options.maxTokens);
  if (options?.reasoningEffort && ['low', 'medium', 'high'].includes(options.reasoningEffort)) body.reasoning_effort = options.reasoningEffort;

  const connectMs = Number(options?.connectTimeoutMs) || 45000;
  const idleMs = Number(options?.idleTimeoutMs) || 90000;
  const link = makeAbortLink(signal);
  try {
    let res;
    try {
      link.arm(connectMs, 'connect');
      res = await fetch(`${base}/chat/completions`, { method: 'POST', headers, body: JSON.stringify(body), signal: link.signal });
      link.clear();
    } catch (e) {
      link.clear();
      if (link.timedOut()) throw timeoutError(provider, link.timeoutCode());
      if (signal?.aborted) return;
      const err = new Error(`Не удалось подключиться к ${provider.name || base}: ${e.cause?.code || e.message}`);
      err.retryable = true;
      throw err;
    }
    if (!res.ok) throw await readError(res);

    let finishReason = null;
    for await (const data of sseData(res, { idleMs, link, provider })) {
      if (data === '[DONE]') break;
      let json;
      try { json = JSON.parse(data); } catch { continue; }
      if (json.error) { const err = new Error(json.error.message || JSON.stringify(json.error)); err.retryable = true; throw err; }
      const choice = json.choices?.[0];
      if (choice) {
        const d = choice.delta || {};
        const reasoning = d.reasoning_content ?? d.reasoning;
        if (reasoning) yield { type: 'reasoning', delta: String(reasoning) };
        if (d.content) yield { type: 'text', delta: typeof d.content === 'string' ? d.content : JSON.stringify(d.content) };
        if (d.tool_calls) {
          for (const tc of d.tool_calls) {
            yield {
              type: 'tool_call_delta',
              index: tc.index ?? 0,
              id: tc.id || undefined,
              name: tc.function?.name || undefined,
              argumentsDelta: tc.function?.arguments || '',
            };
          }
        }
        if (choice.finish_reason) finishReason = choice.finish_reason;
      }
      if (json.usage) {
        yield { type: 'usage', usage: { prompt_tokens: json.usage.prompt_tokens || 0, completion_tokens: json.usage.completion_tokens || 0 } };
      }
    }
    yield { type: 'done', finishReason };
  } finally {
    link.dispose();
  }
}

// ---------- Anthropic ----------

function anthropicBase(baseUrl) {
  const b = trimBase(baseUrl) || 'https://api.anthropic.com';
  return /\/v1$/.test(b) ? b : `${b}/v1`;
}

function parseArgs(str) {
  if (!str) return {};
  try { return sanitizeDeep(JSON.parse(cleanText(str))); } catch { return { _raw: cleanText(str) }; }
}

export function toAnthropicMessages(messages) {
  const out = [];
  for (const m of messages) {
    if (m.role === 'user') {
      const content = [];
      if (m.images?.length) {
        for (const img of m.images) {
          const match = /^data:([^;]+);base64,(.*)$/.exec(img.dataUrl || '');
          if (match) content.push({ type: 'image', source: { type: 'base64', media_type: match[1], data: match[2] } });
        }
      }
      if (cleanText(m.content) || !content.length) content.push({ type: 'text', text: cleanText(m.content) });
      out.push({ role: 'user', content });
    } else if (m.role === 'assistant') {
      const content = [];
      if (cleanText(m.content)) content.push({ type: 'text', text: cleanText(m.content) });
      for (const tc of m.toolCalls || []) {
        content.push({ type: 'tool_use', id: tc.id, name: cleanText(tc.name), input: parseArgs(tc.arguments) });
      }
      if (content.length) out.push({ role: 'assistant', content });
    } else if (m.role === 'tool') {
      const block = { type: 'tool_result', tool_use_id: m.toolCallId, content: cleanText(m.content) };
      if (m.isError) block.is_error = true;
      const prev = out[out.length - 1];
      // Несколько результатов инструментов подряд объединяем в одно user-сообщение.
      if (prev && prev.role === 'user' && Array.isArray(prev.content) && prev.content.every((b) => b.type === 'tool_result')) {
        prev.content.push(block);
      } else {
        out.push({ role: 'user', content: [block] });
      }
    }
  }
  // Anthropic требует, чтобы первое сообщение было от user
  if (out.length && out[0].role !== 'user') out.unshift({ role: 'user', content: [{ type: 'text', text: '(продолжение)' }] });
  return out;
}

async function* streamAnthropic({ provider, model, system, messages, tools, options, signal }) {
  const base = anthropicBase(provider.baseUrl);
  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': provider.apiKey || '',
    'anthropic-version': '2023-06-01',
    ...(provider.headers || {}),
  };
  const body = {
    model,
    max_tokens: Number(options?.maxTokens) || 4096,
    stream: true,
    messages: toAnthropicMessages(messages),
  };
  if (system && cleanText(system).trim()) body.system = cleanText(system);
  if (options?.temperature !== undefined && options.temperature !== null) body.temperature = Number(options.temperature);
  if (options?.topP !== undefined && options.topP !== null) body.top_p = Number(options.topP);
  if (tools?.length) {
    body.tools = tools.map((t) => ({ name: t.name, description: t.description || '', input_schema: t.parameters || { type: 'object', properties: {} } }));
  }

  const connectMs = Number(options?.connectTimeoutMs) || 45000;
  const idleMs = Number(options?.idleTimeoutMs) || 90000;
  const link = makeAbortLink(signal);
  try {
    let res;
    try {
      link.arm(connectMs, 'connect');
      res = await fetch(`${base}/messages`, { method: 'POST', headers, body: JSON.stringify(body), signal: link.signal });
      link.clear();
    } catch (e) {
      link.clear();
      if (link.timedOut()) throw timeoutError(provider, link.timeoutCode());
      if (signal?.aborted) return;
      const err = new Error(`Не удалось подключиться к ${provider.name || base}: ${e.cause?.code || e.message}`);
      err.retryable = true;
      throw err;
    }
    if (!res.ok) throw await readError(res);

    let finishReason = null;
    let usage = { prompt_tokens: 0, completion_tokens: 0 };
    let toolIndex = -1;
    for await (const data of sseData(res, { idleMs, link, provider })) {
      let ev;
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === 'error') { const err = new Error(ev.error?.message || JSON.stringify(ev.error)); err.retryable = true; throw err; }
      if (ev.type === 'message_start') {
        usage.prompt_tokens = ev.message?.usage?.input_tokens || 0;
        yield { type: 'usage', usage };
      } else if (ev.type === 'content_block_start') {
        if (ev.content_block?.type === 'tool_use') {
          toolIndex += 1;
          yield { type: 'tool_call_delta', index: toolIndex, id: ev.content_block.id, name: ev.content_block.name, argumentsDelta: '' };
        } else if (ev.content_block?.type === 'text' && ev.content_block.text) {
          yield { type: 'text', delta: ev.content_block.text };
        }
      } else if (ev.type === 'content_block_delta') {
        const d = ev.delta || {};
        if (d.type === 'text_delta') yield { type: 'text', delta: d.text || '' };
        else if (d.type === 'thinking_delta') yield { type: 'reasoning', delta: d.thinking || '' };
        else if (d.type === 'input_json_delta') yield { type: 'tool_call_delta', index: Math.max(toolIndex, 0), argumentsDelta: d.partial_json || '' };
      } else if (ev.type === 'message_delta') {
        if (ev.delta?.stop_reason) finishReason = ev.delta.stop_reason;
        if (ev.usage?.output_tokens) {
          usage = { ...usage, completion_tokens: ev.usage.output_tokens };
          yield { type: 'usage', usage };
        }
      }
    }
    yield { type: 'done', finishReason };
  } finally {
    link.dispose();
  }
}

// ---------- Публичный интерфейс ----------

/**
 * Последний рубеж перед провайдером: температура всегда 0..1, max_tokens в разумных
 * пределах. Даже если опасное значение пришло из старого конфига, API-запроса или
 * кеша диалога, модель не получит temperature=2 и не рассыплется в «языковой психоз».
 */
export function normalizeSamplingOptions(options = {}) {
  const out = { ...(options || {}) };
  if (out.temperature !== undefined && out.temperature !== null) {
    out.temperature = clampTemperature(out.temperature);
  }
  if (out.maxTokens !== undefined && out.maxTokens !== null) {
    out.maxTokens = clampMaxTokens(out.maxTokens);
  }
  if (out.topP !== undefined && out.topP !== null) {
    const p = Number(out.topP);
    if (!Number.isFinite(p)) delete out.topP;
    else out.topP = Math.max(0, Math.min(1, p));
  }
  return out;
}

export async function* streamChat({ provider, model, system, messages, tools, options, signal }) {
  if (!provider) throw new Error('Провайдер не найден');
  const safeOptions = normalizeSamplingOptions(options);
  if (provider.type === 'anthropic') {
    yield* streamAnthropic({ provider, model, system, messages, tools, options: safeOptions, signal });
  } else {
    yield* streamOpenAI({ provider, model, system, messages, tools, options: safeOptions, signal });
  }
}

export async function listModels(provider) {
  const base = trimBase(provider.baseUrl);
  if (provider.type === 'anthropic') {
    const b = anthropicBase(base);
    const res = await fetch(`${b}/models?limit=100`, {
      headers: { 'x-api-key': provider.apiKey || '', 'anthropic-version': '2023-06-01', ...(provider.headers || {}) },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw await readError(res);
    const json = await res.json();
    return (json.data || []).map((m) => ({ id: m.id, name: m.display_name || m.id }));
  }
  if (provider.type === 'ollama') {
    const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw await readError(res);
    const json = await res.json();
    return (json.models || []).map((m) => ({ id: m.name, name: m.name, size: m.size }));
  }
  const headers = { ...(provider.headers || {}) };
  if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;
  const res = await fetch(`${base}/models`, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw await readError(res);
  const json = await res.json();
  const list = json.data || json.models || [];
  return list
    .map((m) => ({ id: m.id || m.name, name: m.name || m.id }))
    .filter((m) => m.id)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Проверка подключения: возвращает список моделей или бросает ошибку. */
export async function testProvider(provider) {
  const models = await listModels(provider);
  return { ok: true, models };
}
