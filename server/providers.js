// Адаптеры провайдеров LLM: OpenAI-совместимые API, Anthropic, Ollama.
// Все они отдают поток событий единого вида (см. streamChat).

const trimBase = (url) => String(url || '').replace(/\/+$/, '');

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
  return new Error(`HTTP ${res.status}: ${String(msg).slice(0, 500) || res.statusText}${suffix}`);
}

async function* sseData(res) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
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
    try { reader.releaseLock(); } catch { /* ignore */ }
  }
}

// ---------- Преобразование внутренних сообщений в формат OpenAI ----------

export function toOpenAIMessages(system, messages) {
  const out = [];
  if (system && system.trim()) out.push({ role: 'system', content: system });
  for (const m of messages) {
    if (m.role === 'user') {
      if (m.images?.length) {
        const parts = [];
        parts.push({ type: 'text', text: m.content || 'Опиши изображение.' });
        for (const img of m.images) parts.push({ type: 'image_url', image_url: { url: img.dataUrl } });
        out.push({ role: 'user', content: parts });
      } else {
        out.push({ role: 'user', content: m.content || '' });
      }
    } else if (m.role === 'assistant') {
      const hasTools = m.toolCalls?.length > 0;
      if (!m.content && !hasTools) continue;
      const msg = { role: 'assistant', content: m.content || (hasTools ? null : '') };
      if (hasTools) {
        msg.tool_calls = m.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.name, arguments: tc.arguments || '{}' },
        }));
      }
      out.push(msg);
    } else if (m.role === 'tool') {
      out.push({ role: 'tool', tool_call_id: m.toolCallId, content: String(m.content ?? '') });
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

  let res;
  try {
    res = await fetch(`${base}/chat/completions`, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (e) {
    if (signal?.aborted) return;
    throw new Error(`Не удалось подключиться к ${provider.name || base}: ${e.cause?.code || e.message}`);
  }
  if (!res.ok) throw await readError(res);

  let finishReason = null;
  for await (const data of sseData(res)) {
    if (data === '[DONE]') break;
    let json;
    try { json = JSON.parse(data); } catch { continue; }
    if (json.error) throw new Error(json.error.message || JSON.stringify(json.error));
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
}

// ---------- Anthropic ----------

function anthropicBase(baseUrl) {
  const b = trimBase(baseUrl) || 'https://api.anthropic.com';
  return /\/v1$/.test(b) ? b : `${b}/v1`;
}

function parseArgs(str) {
  if (!str) return {};
  try { return JSON.parse(str); } catch { return { _raw: str }; }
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
      if (m.content || !content.length) content.push({ type: 'text', text: m.content || '' });
      out.push({ role: 'user', content });
    } else if (m.role === 'assistant') {
      const content = [];
      if (m.content) content.push({ type: 'text', text: m.content });
      for (const tc of m.toolCalls || []) {
        content.push({ type: 'tool_use', id: tc.id, name: tc.name, input: parseArgs(tc.arguments) });
      }
      if (content.length) out.push({ role: 'assistant', content });
    } else if (m.role === 'tool') {
      const block = { type: 'tool_result', tool_use_id: m.toolCallId, content: String(m.content ?? '') };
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
  if (system && system.trim()) body.system = system;
  if (options?.temperature !== undefined && options.temperature !== null) body.temperature = Number(options.temperature);
  if (options?.topP !== undefined && options.topP !== null) body.top_p = Number(options.topP);
  if (tools?.length) {
    body.tools = tools.map((t) => ({ name: t.name, description: t.description || '', input_schema: t.parameters || { type: 'object', properties: {} } }));
  }

  let res;
  try {
    res = await fetch(`${base}/messages`, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (e) {
    if (signal?.aborted) return;
    throw new Error(`Не удалось подключиться к ${provider.name || base}: ${e.cause?.code || e.message}`);
  }
  if (!res.ok) throw await readError(res);

  let finishReason = null;
  let usage = { prompt_tokens: 0, completion_tokens: 0 };
  let toolIndex = -1;
  for await (const data of sseData(res)) {
    let ev;
    try { ev = JSON.parse(data); } catch { continue; }
    if (ev.type === 'error') throw new Error(ev.error?.message || JSON.stringify(ev.error));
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
}

// ---------- Публичный интерфейс ----------

export async function* streamChat({ provider, model, system, messages, tools, options, signal }) {
  if (!provider) throw new Error('Провайдер не найден');
  if (provider.type === 'anthropic') {
    yield* streamAnthropic({ provider, model, system, messages, tools, options, signal });
  } else {
    yield* streamOpenAI({ provider, model, system, messages, tools, options, signal });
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
