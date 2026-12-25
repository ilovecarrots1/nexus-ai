// Оркестратор чата: потоковый стриминг, агентный цикл с инструментами и подтверждениями.
import { getConversation, saveConversation } from './store.js';
import { uid, saveConfig } from './config.js';
import { streamChat } from './providers.js';
import { buildRegistry, toolsForLLM } from './tools.js';

const pendingApprovals = new Map(); // approvalId -> { resolve, conversationId }
const approvedAlways = new Map(); // conversationId -> Set(toolName)
const activeStreams = new Map(); // conversationId -> { controller, aborted }
const MAX_LLM_OUTPUT = 60000;
const MAX_UI_OUTPUT = 8000;

export function resolveApproval(approvalId, decision) {
  const p = pendingApprovals.get(approvalId);
  if (!p) return false;
  const d = ['allow', 'always', 'deny'].includes(decision) ? decision : 'deny';
  pendingApprovals.delete(approvalId);
  p.resolve(d);
  return true;
}

export function stopChat(conversationId) {
  const a = activeStreams.get(conversationId);
  if (!a) return false;
  a.aborted = true;
  try { a.controller.abort(); } catch { /* ignore */ }
  for (const [id, p] of pendingApprovals) {
    if (p.conversationId === conversationId) { pendingApprovals.delete(id); p.resolve('deny'); }
  }
  return true;
}

export function isBusy(conversationId) {
  return activeStreams.has(conversationId);
}

function waitApproval(approvalId, conversationId, signal) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (d) => {
      if (done) return;
      done = true;
      pendingApprovals.delete(approvalId);
      signal.removeEventListener('abort', onAbort);
      resolve(d);
    };
    const onAbort = () => finish('deny');
    pendingApprovals.set(approvalId, { resolve: finish, conversationId });
    if (signal.aborted) finish('deny');
    else signal.addEventListener('abort', onAbort, { once: true });
  });
}

function safeParseArgs(str) {
  if (!str) return {};
  try {
    const v = JSON.parse(str);
    return v && typeof v === 'object' ? v : { value: v };
  } catch {
    return { _raw: String(str) };
  }
}

function truncate(text, max) {
  const s = String(text ?? '');
  if (s.length <= max) return s;
  return `${s.slice(0, max)}\n…[обрезано: показано ${max} из ${s.length} символов]`;
}

function buildSystemPrompt(conv, settings, hasTools, cfg) {
  const parts = [];
  const agent = (cfg?.agents || []).find((a) => a.id === conv.agentId);
  const base = (agent?.profile || '').trim() || (conv.systemPrompt || '').trim() || (settings.defaultSystemPrompt || '').trim();
  if (base) parts.push(base);
  if (agent && (conv.systemPrompt || '').trim()) parts.push(`Дополнительно от пользователя: ${conv.systemPrompt.trim()}`);
  parts.push(`Текущая дата и время: ${new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'short' })}.`);
  if (hasTools) {
    parts.push('Тебе доступны инструменты (функции): SSH-серверы, MCP-серверы, плагины, агенты, веб-поиск (web_search) и чтение веб-страниц (web_fetch). Используй их, когда это нужно для выполнения запроса, не выдумывай результаты выполнения. Если инструмент вернул ошибку — объясни проблему и предложи решение. Отвечай на языке пользователя.');
  }
  parts.push('Ты можешь оформлять схемы, диаграммы и цепочки мыслей кодовыми блоками ```mermaid (flowchart, sequenceDiagram, mindmap, gantt, timeline, classDiagram, stateDiagram) — они отобразятся пользователю как графика. Используй их для планов, структуры, цепочек «мысль → нить → мысль» и итогов работы.');
  return parts.join('\n\n');
}

/* ============================================================
 *  Автосжатие контекста: когда диалог занимает ~80% лимита модели,
 *  старые сообщения заменяются резюме (история в хранилище не трогается)
 * ============================================================ */
const CHARS_PER_TOKEN = 3.2; // эвристика для смешанного рус/англ текста

function estimateTokens(messages) {
  let t = 0;
  for (const m of messages || []) {
    t += 4;
    t += String(m.content || '').length / CHARS_PER_TOKEN;
    if (m.reasoning) t += String(m.reasoning).length / (CHARS_PER_TOKEN * 2);
    if (m.toolCalls?.length) t += JSON.stringify(m.toolCalls).length / CHARS_PER_TOKEN;
  }
  return Math.round(t);
}

/**
 * Если контекст близок к лимиту — возвращает план сжатия:
 * { summaryMsg, keepFrom, removedCount }. Хранимая история не меняется,
 * сжимается только то, что уходит модели. Резюме кешируется в conv.compactCache
 * и при следующем сжатии дополняется новыми сообщениями.
 */
async function maybeCompactContext({ conv, settings, provider, modelId, options, signal }) {
  if (settings.autoCompact === false) return null;
  const limit = Math.max(2000, Number(settings.contextWindow) || 32000);
  const msgs = conv.messages || [];
  if (msgs.length < 8 || estimateTokens(msgs) <= limit * 0.8) return null;

  // Хвост (последние сообщения) оставляем дословно — примерно 40% лимита
  let cut = msgs.length - 1;
  let keptTokens = 0;
  while (cut > 1 && keptTokens < limit * 0.4) {
    keptTokens += estimateTokens([msgs[cut - 1]]);
    cut--;
  }
  // Хвост не должен начинаться с осиротевшего tool-результата
  while (cut < msgs.length && msgs[cut].role === 'tool') cut++;
  if (cut <= 0 || cut >= msgs.length) return null;

  const cache = (Number.isInteger(conv.compactCache?.upTo) && conv.compactCache.upTo > 0 && conv.compactCache.upTo <= cut)
    ? conv.compactCache : null;

  // Материал для резюме: старый кеш + сообщения, которых кеш ещё не покрывает
  const forSummary = [];
  if (cache) {
    forSummary.push({ role: 'user', content: `[Резюме предыдущей части диалога]\n${cache.summary}` });
    forSummary.push(...msgs.slice(cache.upTo, cut).filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: truncate(String(m.content || ''), 4000) })));
  } else {
    forSummary.push(...msgs.slice(0, cut).filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => ({ role: m.role, content: truncate(String(m.content || ''), 4000) })));
  }
  if (!forSummary.length) return null;

  let summary = '';
  try {
    const sys = 'Ты — компрессор контекста. Сожми историю диалога в компактное резюме для передачи другой языковой модели: сохрани задачи, факты, принятые решения, имена файлов и команд, незавершённые дела. Пиши по-русски, только суть, без вступлений. Максимум ~600 слов.';
    for await (const ev of streamChat({ provider, model: modelId, system: sys, messages: forSummary, options: { ...options, maxTokens: 1000 }, signal })) {
      if (ev.type === 'text') summary += ev.delta;
    }
  } catch { /* сжатие не удалось — работаем без него */ }
  if (!summary.trim()) return null;

  conv.compactCache = { summary: summary.trim(), upTo: cut };
  try { saveConversation(conv); } catch { /* ignore */ }

  return {
    summaryMsg: {
      id: 'compact-' + uid(),
      role: 'user',
      content: `[Автосжатие контекста · ${cache ? 'резюме обновлено, ' : ''}старые сообщения (${cache ? cut - cache.upTo : cut} шт.) сжаты]\n\n${summary.trim()}`,
      createdAt: new Date().toISOString(),
    },
    keepFrom: cut,
    removedCount: cache ? cut - cache.upTo : cut,
  };
}

export async function handleChat(req, res, deps, body) {
  const { getConfig, mcp, plugins } = deps;
  const cfg = getConfig();
  const settings = cfg.settings || {};

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  let closed = false;
  const send = (obj) => {
    if (closed || res.writableEnded || res.destroyed) return;
    try { res.write(`data: ${JSON.stringify(obj)}\n\n`); } catch { /* соединение закрыто */ }
  };
  const finish = () => {
    if (closed) return;
    closed = true;
    try { res.end(); } catch { /* ignore */ }
  };

  const conv = getConversation(body.conversationId);
  if (!conv) {
    send({ type: 'error', message: 'Диалог не найден' });
    return finish();
  }

  // Модель
  const wanted = body.model || conv.model;
  let provider = wanted?.providerId ? cfg.providers.find((p) => p.id === wanted.providerId) : null;
  let modelId = wanted?.modelId || '';
  if (!provider || !modelId) {
    send({ type: 'error', message: 'Модель не выбрана. Выберите провайдера и модель в верхней панели.' });
    return finish();
  }
  const modelInfo = { providerId: provider.id, modelId, providerName: provider.name || provider.id };

  // Подготовка сообщений пользователя
  if (body.regenerate) {
    let lastUser = -1;
    for (let i = conv.messages.length - 1; i >= 0; i--) if (conv.messages[i].role === 'user') { lastUser = i; break; }
    if (lastUser < 0) { send({ type: 'error', message: 'Нет сообщения для повторной генерации' }); return finish(); }
    conv.messages = conv.messages.slice(0, lastUser + 1);
    send({ type: 'regenerated', conversation: conv });
  } else if (body.continue) {
    // Продолжение ответа: не добавляем сообщение пользователя, генерируем дальше.
    const lastMsg = conv.messages[conv.messages.length - 1];
    if (!lastMsg) { send({ type: 'error', message: 'Нечего продолжать' }); return finish(); }
  } else {
    let text = String(body.content ?? '');
    for (const att of body.attachments || []) {
      if (att?.name && typeof att.content === 'string') {
        text += `\n\n[Вложение: ${att.name}]\n\`\`\`\n${truncate(att.content, 100000)}\n\`\`\``;
      }
    }
    const images = (body.images || []).filter((im) => im?.dataUrl && /^data:image\//.test(im.dataUrl));
    if (!text.trim() && !images.length) {
      send({ type: 'error', message: 'Пустое сообщение' });
      return finish();
    }
    const userMsg = { id: uid(), role: 'user', content: text, createdAt: new Date().toISOString() };
    if (images.length) userMsg.images = images;
    conv.messages.push(userMsg);
    if ((!conv.title || conv.title === 'Новый чат') && text.trim()) {
      const firstLine = text.trim().split('\n')[0].replace(/\s+/g, ' ');
      conv.title = firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine;
      send({ type: 'title', title: conv.title });
    }
  }
  conv.model = modelInfo;
  saveConversation(conv);

  // Отменяем предыдущий активный поток для этого диалога
  if (activeStreams.has(conv.id)) stopChat(conv.id);

  const stream = { controller: new AbortController(), aborted: false };
  activeStreams.set(conv.id, stream);
  const signal = stream.controller.signal;
  let clientGone = false;
  res.on('close', () => {
    if (!closed) {
      clientGone = true;
      stream.aborted = true;
      try { stream.controller.abort(); } catch { /* ignore */ }
      for (const [id, p] of pendingApprovals) {
        if (p.conversationId === conv.id) { pendingApprovals.delete(id); p.resolve('deny'); }
      }
    }
  });

  send({ type: 'start', conversationId: conv.id, model: modelInfo, userMessage: conv.messages[conv.messages.length - 1] });

  const maxSteps = Math.max(1, Math.min(Number(settings.maxToolSteps) || 12, 30));
  const options = {
    temperature: body.options?.temperature ?? conv.temperature ?? settings.temperature,
    topP: body.options?.topP,
    maxTokens: body.options?.maxTokens ?? conv.maxTokens ?? settings.maxTokens,
  };

  // Автосжатие контекста: если диалог занимает ~80% лимита модели,
  // старые сообщения заменяются резюме (только для отправки модели, история не трогается)
  let compact = null;
  try {
    compact = await maybeCompactContext({ conv, settings, provider, modelId, options, signal });
    if (compact) send({ type: 'notice', text: `Контекст сжат: ${compact.removedCount} старых сообщений заменены резюме — история в чате сохранена полностью` });
  } catch { /* ignore */ }
  const llmMessages = () => (compact ? [compact.summaryMsg, ...conv.messages.slice(compact.keepFrom)] : conv.messages);

  try {
    for (let step = 1; step <= maxSteps; step++) {
      if (stream.aborted) break;

      // Реестр инструментов пересобираем на каждом шаге (могли подключиться новые MCP-серверы и плагины)
      const registry = buildRegistry({ cfg: { ...cfg, _workspaceDir: deps.workspaceDir, _save: saveConfig }, mcp, plugins });
      const llmTools = toolsForLLM(registry.tools);
      const system = buildSystemPrompt(conv, settings, llmTools.length > 0, cfg);
      const convAgent = (cfg.agents || []).find((a) => a.id === conv.agentId);

      const assistant = {
        id: uid(),
        role: 'assistant',
        content: '',
        reasoning: '',
        toolCalls: [],
        model: modelInfo,
        agent: convAgent ? convAgent.name : 'ИИ',
        createdAt: new Date().toISOString(),
      };
      const toolAcc = new Map();
      let stepError = null;
      let finishReason = null;

      send({ type: 'step', step, hasTools: llmTools.length > 0 });

      try {
        for await (const ev of streamChat({
          provider, model: modelId, system, messages: llmMessages(), tools: llmTools, options, signal,
        })) {
          if (stream.aborted) break;
          if (ev.type === 'text') {
            assistant.content += ev.delta;
            send({ type: 'delta', text: ev.delta });
          } else if (ev.type === 'reasoning') {
            assistant.reasoning += ev.delta;
            send({ type: 'reasoning', text: ev.delta });
          } else if (ev.type === 'tool_call_delta') {
            const cur = toolAcc.get(ev.index) || { id: null, name: '', arguments: '' };
            if (ev.id) cur.id = ev.id;
            if (ev.name) cur.name += ev.name;
            if (ev.argumentsDelta) cur.arguments += ev.argumentsDelta;
            toolAcc.set(ev.index, cur);
          } else if (ev.type === 'usage') {
            conv.usage = conv.usage || { promptTokens: 0, completionTokens: 0 };
            conv.usage.promptTokens += ev.usage.prompt_tokens || 0;
            conv.usage.completionTokens += ev.usage.completion_tokens || 0;
            assistant.usage = {
              promptTokens: (assistant.usage?.promptTokens || 0) + (ev.usage.prompt_tokens || 0),
              completionTokens: (assistant.usage?.completionTokens || 0) + (ev.usage.completion_tokens || 0),
            };
            send({ type: 'usage', promptTokens: ev.usage.prompt_tokens || 0, completionTokens: ev.usage.completion_tokens || 0, total: conv.usage });
          } else if (ev.type === 'done') {
            finishReason = ev.finishReason;
          }
        }
      } catch (e) {
        if (!stream.aborted) stepError = e;
      }

      if (stream.aborted) {
        // Сохраняем частичный ответ, если он есть
        if (assistant.content || assistant.reasoning) {
          assistant.aborted = true;
          delete assistant.toolCalls;
          conv.messages.push(assistant);
          saveConversation(conv);
        }
        send({ type: 'aborted' });
        return finish();
      }

      if (stepError) {
        const message = stepError?.message || String(stepError);
        assistant.error = message;
        conv.messages.push(assistant);
        saveConversation(conv);
        send({ type: 'error', message });
        return finish();
      }

      const toolCalls = [...toolAcc.entries()]
        .sort((a, b) => a[0] - b[0])
        .filter(([, t]) => t.name)
        .map(([, t], i) => ({ id: t.id || `call_${uid()}${i}`, name: t.name, arguments: t.arguments || '{}' }));

      if (!toolCalls.length) {
        assistant.finishReason = finishReason;
        conv.messages.push(assistant);
        conv.model = modelInfo;
        saveConversation(conv);
        send({ type: 'done', message: assistant, usage: conv.usage, title: conv.title });
        return finish();
      }

      // Есть вызовы инструментов
      assistant.toolCalls = toolCalls.map((tc) => {
        const def = registry.byName.get(tc.name);
        return {
          id: tc.id,
          name: tc.name,
          title: def?.title || tc.name,
          source: def?.source || 'unknown',
          arguments: tc.arguments,
          requiresApproval: def ? Boolean(def.requiresApproval) : false,
        };
      });
      conv.messages.push(assistant);
      saveConversation(conv);

      const approved = approvedAlways.get(conv.id) || new Set();
      const autoApproveBase = settings.autoApproveTools === true || conv.autoApprove === true || body.autoApprove === true;

      for (const tc of toolCalls) {
        if (stream.aborted) break;
        const def = registry.byName.get(tc.name);
        const parsedArgs = safeParseArgs(tc.arguments);
        send({ type: 'tool_call', toolCallId: tc.id, name: tc.name, title: def?.title || tc.name, source: def?.source || 'unknown', arguments: parsedArgs, requiresApproval: def ? Boolean(def.requiresApproval) : false });

        let output;
        let isError = false;
        let status = 'ok';
        let decision = 'allow';
        const needApproval = def && def.requiresApproval && !autoApproveBase && !approved.has(def.name);

        if (!def) {
          output = `Ошибка: инструмент «${tc.name}» не найден (возможно, MCP-сервер отключился).`;
          isError = true;
          status = 'error';
        } else if (needApproval) {
          const approvalId = uid();
          send({
            type: 'approval_request', approvalId, toolCallId: tc.id, name: def.name, title: def.title || def.name,
            source: def.source, description: def.description, arguments: parsedArgs,
          });
          decision = await waitApproval(approvalId, conv.id, signal);
          if (stream.aborted) { status = 'denied'; decision = 'deny'; }
          if (decision === 'always') { approved.add(def.name); approvedAlways.set(conv.id, approved); }
        }

        if (decision === 'deny') {
          output = `Пользователь отклонил выполнение инструмента «${def?.title || tc.name}». Не повторяй этот вызов; сообщи пользователю, что действие не выполнено, и при необходимости предложи альтернативу.`;
          isError = true;
          status = 'denied';
        } else if (!isError) {
          send({ type: 'approval_resolved', toolCallId: tc.id, decision });
          send({ type: 'tool_running', toolCallId: tc.id });
          const startedAt = Date.now();
          try {
            output = await def.execute(parsedArgs, { conv, saveConversation, getConfig, plugins, mcp, workspaceDir: deps.workspaceDir });
            if (typeof output !== 'string') output = output === undefined || output === null ? '(готово)' : JSON.stringify(output, null, 2);
          } catch (e) {
            output = `Ошибка выполнения инструмента «${def.title || def.name}»: ${e?.message || e}`;
            isError = true;
            status = 'error';
          }
          const durationMs = Date.now() - startedAt;
          const toolMsg = {
            id: uid(),
            role: 'tool',
            toolCallId: tc.id,
            name: def.name,
            title: def.title || def.name,
            source: def.source,
            arguments: tc.arguments,
            content: truncate(output, MAX_LLM_OUTPUT),
            isError,
            status,
            durationMs,
            createdAt: new Date().toISOString(),
          };
          conv.messages.push(toolMsg);
          saveConversation(conv);
          send({ type: 'tool_result', toolCallId: tc.id, name: def.name, title: def.title || def.name, isError, status, durationMs, content: truncate(output, MAX_UI_OUTPUT) });
          continue;
        }

        // Сюда попадаем при отказе или отсутствии инструмента
        const toolMsg = {
          id: uid(), role: 'tool', toolCallId: tc.id, name: tc.name, title: def?.title || tc.name, source: def?.source || 'unknown',
          arguments: tc.arguments, content: output, isError: true, status, durationMs: 0, createdAt: new Date().toISOString(),
        };
        conv.messages.push(toolMsg);
        saveConversation(conv);
        send({ type: 'tool_result', toolCallId: tc.id, name: tc.name, title: def?.title || tc.name, isError: true, status, durationMs: 0, content: output });
        if (stream.aborted) break;
      }
      // следующий шаг цикла — модель увидит результаты инструментов
    }

    if (!stream.aborted) {
      const msg = {
        id: uid(), role: 'assistant', content: '', error: `Достигнут лимит шагов агента (${maxSteps}). Увеличьте лимит в настройках или уточните задачу.`,
        model: modelInfo, createdAt: new Date().toISOString(), toolCalls: [],
      };
      conv.messages.push(msg);
      saveConversation(conv);
      send({ type: 'error', message: msg.error });
    }
  } finally {
    if (activeStreams.get(conv.id) === stream) activeStreams.delete(conv.id);
    for (const [id, p] of pendingApprovals) {
      if (p.conversationId === conv.id) { pendingApprovals.delete(id); p.resolve('deny'); }
    }
    if (!clientGone) finish(); else closed = true;
  }
}
