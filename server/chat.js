// Оркестратор чата: потоковый стриминг, агентный цикл с инструментами и подтверждениями.
import { getConversation, saveConversation, saveConversationDeferred } from './store.js';
import { uid, saveConfig } from './config.js';
import { streamChat } from './providers.js';
import { buildRegistry, toolsForLLM } from './tools.js';
import {
  stripControlChars, sanitizeDeep, looksLikeLanguageCollapse,
  isValidCompactSummary, SAFE_SUMMARY_MAX_CHARS, clampTemperature, clampMaxTokens,
} from './sanitize.js';
import { pushNotification } from './notify.js';
import { recordModelCall } from './metrics.js';
import { startProcess, finishProcess, listProcesses } from './processes.js';

const pendingApprovals = new Map(); // approvalId -> { resolve, conversationId }
const approvedAlways = new Map(); // conversationId -> Set(toolName)
// Активный ход. КЛИЕНТ БОЛЬШЕ НЕ ВЛАДЕЕТ ХОДОМ: закрытие вкладки/приложения не отменяет
// генерацию — она живёт на сервере до конца. Клиенты лишь подписываются на события.
// conversationId -> { controller, aborted, startedAt, kind: 'ui' | 'autowork', extra: string[] }
const activeStreams = new Map();
// Живой статус каждого хода: conversationId -> { status, toolName, detail, since, step }
export const streamState = { live: new Map() };
// Буфер событий хода — клиент, переподключившийся после паузы, догоняет ход без потерь
const eventBuffer = new Map(); // conversationId -> { events: [], seq: number }
const EVENT_BUFFER_LIMIT = 600;
const subscribers = new Map(); // conversationId -> Set<fn>
const MAX_LLM_OUTPUT = 60000;
const MAX_UI_OUTPUT = 8000;
const REASONING_SNAP_MAX = 60000;

function capReasoningTail(text, max = REASONING_SNAP_MAX) {
  const s = String(text || '');
  if (s.length <= max) return s;
  return `…[размышления сокращены: ${s.length} симв.]\n${s.slice(-(max - 42))}`;
}

export function resolveApproval(approvalId, decision) {
  const p = pendingApprovals.get(approvalId);
  if (!p) return false;
  const d = ['allow', 'always', 'deny'].includes(decision) ? decision : 'deny';
  pendingApprovals.delete(approvalId);
  p.resolve(d);
  return true;
}

function setLive(conversationId, data) {
  const cur = { ...(streamState.live.get(conversationId) || {}), ...data };
  streamState.live.set(conversationId, cur);
  emit(conversationId, { type: 'live', live: cur });
}

/** Снимок состояния хода для переподключения: не зависит от того, сколько
 *  событий вытеснил кольцевой буфер (длинные ответы легко превышают лимит). */
function emptySnapDraft(model = null) {
  return { content: '', reasoning: '', toolCalls: [], streaming: true, model, createdAt: new Date().toISOString() };
}
function applySnapshotEvent(buf, obj) {
  if (!buf) return;
  const snap = buf.snap || (buf.snap = {
    startedAt: Date.now(), segments: [], draft: emptySnapDraft(), extras: [], title: null, live: null,
  });
  const allTools = () => {
    const out = [];
    for (const s of snap.segments || []) out.push(...(s.toolCalls || []));
    if (snap.draft) out.push(...(snap.draft.toolCalls || []));
    return out;
  };
  switch (obj.type) {
    case 'start':
      snap.startedAt = buf.startedAt || Date.now();
      snap.segments = [];
      snap.extras = [];
      snap.title = null;
      snap.live = null;
      snap.draft = emptySnapDraft(obj.model || null);
      break;
    case 'title': snap.title = obj.title || snap.title; break;
    case 'step': {
      const d = snap.draft;
      if (obj.retry || obj.reset) {
        // Повторная попытка шага: неудачный черновик отбрасываем, не добавляя в сегменты
        snap.draft = emptySnapDraft(d?.model || snap.draft?.model || null);
      } else {
        if (d && (d.content || d.reasoning || (d.toolCalls || []).length)) {
          d.streaming = false;
          snap.segments.push(d);
        }
        snap.draft = emptySnapDraft(d?.model || snap.draft?.model || null);
      }
      break;
    }
    case 'delta':
      if (!snap.draft) snap.draft = emptySnapDraft();
      snap.draft.content += obj.text || '';
      break;
    case 'reasoning':
      if (!snap.draft) snap.draft = emptySnapDraft();
      snap.draft.reasoning = capReasoningTail(snap.draft.reasoning + (obj.text || ''));
      break;
    case 'tool_call':
      if (!snap.draft) snap.draft = emptySnapDraft();
      snap.draft.toolCalls.push({
        id: obj.toolCallId, name: obj.name, title: obj.title, source: obj.source,
        arguments: obj.arguments, status: 'pending', requiresApproval: Boolean(obj.requiresApproval),
      });
      break;
    case 'approval_request': {
      const tc = allTools().find((t) => t.id === obj.toolCallId);
      if (tc) { tc.status = 'awaiting'; tc.approvalId = obj.approvalId; tc.description = obj.description; }
      break;
    }
    case 'approval_resolved': {
      const tc = allTools().find((t) => t.id === obj.toolCallId);
      if (tc && obj.decision) tc.decision = obj.decision;
      break;
    }
    case 'tool_running': {
      const tc = allTools().find((t) => t.id === obj.toolCallId);
      if (tc) tc.status = 'running';
      break;
    }
    case 'tool_result': {
      const tc = allTools().find((t) => t.id === obj.toolCallId);
      if (tc) {
        tc.status = obj.status || (obj.isError ? 'error' : 'ok');
        tc.result = obj.content;
        tc.isError = Boolean(obj.isError);
        tc.durationMs = obj.durationMs;
      }
      break;
    }
    case 'extra':
      if (obj.message) snap.extras.push(obj.message);
      break;
    case 'live':
      snap.live = obj.live || snap.live;
      break;
    default: break;
  }
}

/** Событие хода: в буфер (для переподключения) и всем подписчикам (клиенты, автономка). */
function emit(convId, obj) {
  const buf = eventBuffer.get(convId);
  if (buf) {
    buf.seq += 1;
    obj.seq = buf.seq;
    applySnapshotEvent(buf, obj);
    buf.events.push(obj);
    if (buf.events.length > EVENT_BUFFER_LIMIT) buf.events.shift();
  }
  for (const cb of subscribers.get(convId) || []) { try { cb(obj); } catch { /* ignore */ } }
}

/** Полный снимок идущего хода (сегменты, черновик, инструменты, статус). */
export function getStreamSnapshot(conversationId) {
  const buf = eventBuffer.get(conversationId);
  if (!buf || !buf.snap) return null;
  const snap = buf.snap;
  const segments = (snap.segments || []).map((seg) => ({ ...seg, reasoning: capReasoningTail(seg.reasoning) }));
  const draft = snap.draft ? { ...snap.draft, reasoning: capReasoningTail(snap.draft.reasoning) } : snap.draft;
  return {
    seq: buf.seq,
    startedAt: snap.startedAt,
    segments,
    draft,
    extras: snap.extras || [],
    title: snap.title || null,
    live: snap.live || streamState.live.get(conversationId) || null,
  };
}

export function getStreamInfo(conversationId) {
  const a = activeStreams.get(conversationId);
  if (!a) return null;
  const buf = eventBuffer.get(conversationId);
  return {
    active: true,
    startedAt: a.startedAt,
    kind: a.kind === 'autowork' ? 'autowork' : 'ui',
    live: streamState.live.get(conversationId) || null,
    lastSeq: buf ? buf.seq : 0,
    oldestSeq: buf && buf.events.length ? buf.events[0].seq : (buf ? buf.seq + 1 : 1),
  };
}

/**
 * Подписка на ход: отдаёт пропущенные события (после afterSeq), текущий статус
 * и всё дальнейшее. Возвращает функцию отписки.
 */
export function subscribeStream(conversationId, { afterSeq = 0, onEvent, onStatus } = {}) {
  const buf = eventBuffer.get(conversationId);
  if (buf) {
    for (const ev of buf.events) {
      if (ev.seq > afterSeq) { try { onEvent?.(ev); } catch { /* ignore */ } }
    }
  }
  try { onStatus?.(getStreamInfo(conversationId)); } catch { /* ignore */ }
  let set = subscribers.get(conversationId);
  if (!set) { set = new Set(); subscribers.set(conversationId, set); }
  set.add(onEvent);
  return () => { set.delete(onEvent); if (!set.size) subscribers.delete(conversationId); };
}


/** Краткая строка о том, что делает инструмент — для живого статуса. */
function prettyDetail(name, args) {
  const a = args || {};
  if (typeof a.label === 'string' && a.label.trim()) return a.label.trim().slice(0, 60);
  for (const k of ['command', 'path', 'file', 'file_path', 'fileName', 'filename', 'query', 'url']) {
    const v = a[k];
    if (typeof v === 'string' && v.trim()) {
      let t = v.trim().replace(/\s+/g, ' ');
      if (k === 'command' && t.length > 60) t = t.slice(0, 57) + '…';
      if (k !== 'command' && t.length > 48) t = '…' + t.slice(-45);
      return t;
    }
  }
  return name || '';
}

/** Дополнение задачи во время работы: попадёт к модели на следующем шаге. */
export function addStreamExtra(conversationId, text) {
  const a = activeStreams.get(conversationId);
  if (!a) return false;
  const t = stripControlChars(String(text || '')).trim();
  if (!t) return false;
  a.extra.push(t);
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
    return sanitizeDeep(v && typeof v === 'object' ? v : { value: v });
  } catch {
    return { _raw: stripControlChars(String(str)) };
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
  // Время для модели — всегда МСК (пояс сервера может быть любым, например UTC)
  parts.push(`Текущая дата и время (МСК): ${new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Europe/Moscow' })}.`);
  const memOn = settings.memoryEnabled !== false;
  const memories = Array.isArray(cfg?.memories) ? cfg.memories : [];
  if (memOn && memories.length) {
    const list = memories.slice(-40).map((m) => `- ${String(m.text || '').replace(/\s+/g, ' ').slice(0, 400)}`).join('\n');
    parts.push(`Долговременная память пользователя (факты и предпочтения; новое сохраняй инструментом memory_save):\n${list}`);
  }
  if (hasTools) {
    parts.push('Тебе доступны инструменты (функции): SSH-серверы, MCP-серверы, плагины, агенты, веб-поиск (web_search), чтение веб-страниц (web_fetch), управление Android-устройством пользователя (device_info, device_exec — при наличии моста), долговременная память (memory_list, memory_save, memory_delete) и поиск по истории чатов (chat_search). Используй их, когда это нужно для выполнения запроса, не выдумывай результаты выполнения. Если инструмент вернул ошибку — объясни проблему и предложи решение. При вызове shell-команд (ssh_exec, run_command, device_exec) всегда указывай короткий понятный параметр label (например, «Сборка APK», «Проверка логов», «Статус сервиса») — он отображается пользователю в статусе процессов. Отвечай на языке пользователя.');
  }
  parts.push('Ты можешь оформлять схемы, диаграммы и цепочки мыслей кодовыми блоками ```mermaid (flowchart, sequenceDiagram, mindmap, gantt, timeline, classDiagram, stateDiagram) — они отобразятся пользователю как графика. Используй их для планов, структуры, цепочек «мысль → нить → мысль» и итогов работы.');
  parts.push('Размышляй и пиши ответ на одном языке — языке пользователя. Не смешивай алфавиты и не вставляй случайные символы других письменностей; если заметил сбой речи — коротко переформулируй мысль.');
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

  // Кеш используем только если он прошёл проверку: старый «сгоревший» кеш
  // с языковым мусором или утекшим вызовом инструмента иначе отравлял бы каждый ход.
  const cacheOk = Number.isInteger(conv.compactCache?.upTo) && conv.compactCache.upTo > 0
    && conv.compactCache.upTo <= cut && isValidCompactSummary(conv.compactCache.summary);
  if (conv.compactCache && !cacheOk) {
    delete conv.compactCache;
    try { saveConversation(conv); } catch { /* ignore */ }
  }
  const cache = cacheOk ? conv.compactCache : null;

  // Материал для резюме: старый чистый кеш + сообщения, которых кеш ещё не покрывает.
  // Повреждённые сообщения в резюме не попадают.
  const cleanForSummary = (list) => list
    .filter((m) => (m.role === 'user' || m.role === 'assistant')
      && !looksLikeLanguageCollapse(String(m.content || ''))
      && !looksLikeLanguageCollapse(String(m.reasoning || '')))
    .map((m) => ({ role: m.role, content: truncate(String(m.content || ''), 4000) }));
  const forSummary = [];
  if (cache) {
    forSummary.push({ role: 'user', content: `[Резюме предыдущей части диалога]\n${cache.summary}` });
    forSummary.push(...cleanForSummary(msgs.slice(cache.upTo, cut)));
  } else {
    forSummary.push(...cleanForSummary(msgs.slice(0, cut)));
  }
  if (!forSummary.length) return null;

  let summary = '';
  try {
    const sys = 'Ты — компрессор контекста. Сожми историю диалога в компактное резюме для передачи другой языковой модели: сохрани задачи, факты, принятые решения, имена файлов и команд, незавершённые дела. Пиши по-русски, только суть, без вступлений. Максимум ~600 слов.';
    // Сжатие всегда на низкой температуре: резюме не должно «творить» и рассыпаться.
    const summaryOptions = { ...options, temperature: 0.2, topP: undefined, maxTokens: 1200 };
    for await (const ev of streamChat({ provider, model: modelId, system: sys, messages: forSummary, options: summaryOptions, signal })) {
      if (ev.type === 'text') {
        summary += stripControlChars(ev.delta || '');
        if (summary.length > SAFE_SUMMARY_MAX_CHARS * 2) break;
      }
    }
  } catch { /* сжатие не удалось — работаем без него */ }
  const cleanSummary = summary.trim();
  if (!isValidCompactSummary(cleanSummary)) {
    // Плохое резюме не сохраняем и не используем: лучше работать без сжатия.
    return null;
  }

  conv.compactCache = { summary: cleanSummary, upTo: cut };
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
  // События хода идут в общий буфер хода (для переподключившихся клиентов и автономки)
  // и напрямую в SSE-канал клиента, стартовавшего ход. Уход клиента ничего не теряет.
  let conv = null;
  const writeSse = (obj) => {
    if (closed || res.writableEnded || res.destroyed) return;
    try { res.write(`data: ${JSON.stringify(obj)}\n\n`); } catch { /* соединение закрыто */ }
  };
  const send = (obj) => {
    if (conv) emit(conv.id, obj);
    else writeSse(obj);
  };
  const finish = () => {
    if (closed) return;
    closed = true;
    try { res.end(); } catch { /* ignore */ }
  };

  conv = getConversation(body.conversationId);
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
    // Управляющие символы (особенно U+0000) запрещены в API моделей — чистим сразу на входе.
    let text = stripControlChars(String(body.content ?? ''));
    for (const att of body.attachments || []) {
      if (att?.name && typeof att.content === 'string') {
        text += `\n\n[Вложение: ${stripControlChars(att.name)}]\n\`\`\`\n${truncate(stripControlChars(att.content), 100000)}\n\`\`\``;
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

  const stream = { controller: new AbortController(), aborted: false, startedAt: Date.now(), extra: [], kind: body.kind === 'autowork' ? 'autowork' : 'ui' };
  activeStreams.set(conv.id, stream);
  const signal = stream.controller.signal;
  // Буфер событий этого хода: переподключившийся клиент догоняет всё, что пропустил
  eventBuffer.set(conv.id, { events: [], seq: 0, snap: null, startedAt: stream.startedAt });
  // Канал этого клиента — один из подписчиков хода
  const unsubscribe = subscribeStream(conv.id, { onEvent: writeSse });
  // Отключение клиента НЕ отменяет ход: генерация живёт на сервере. Отменить можно только /chat/stop.
  res.on('close', () => {
    unsubscribe();
    if (!closed) { closed = true; try { res.end(); } catch { /* ignore */ } }
  });

  send({ type: 'start', conversationId: conv.id, model: modelInfo, userMessage: conv.messages[conv.messages.length - 1] });

  const streamCfg = settings.streaming || {};
  const connectTimeoutMs = Math.max(3000, Math.min(300000, (Number(streamCfg.connectTimeoutSec) || 45) * 1000));
  const idleTimeoutMs = Math.max(5000, Math.min(600000, (Number(streamCfg.idleTimeoutSec) || 90) * 1000));
  const reasoningMaxChars = Math.max(10000, Number(streamCfg.reasoningMaxChars) || 120000);
  const reasoningTimeoutMs = Math.max(30000, (Number(streamCfg.reasoningTimeoutSec) || 240) * 1000);
  const retryOnce = streamCfg.retryOnce !== false;
  let fallbackModel = null;
  if (streamCfg.fallback?.providerId && streamCfg.fallback?.modelId) {
    const fp = (cfg.providers || []).find((p) => p.id === streamCfg.fallback.providerId);
    if (fp) fallbackModel = { provider: fp, modelId: String(streamCfg.fallback.modelId) };
  }
  const options = {
    temperature: clampTemperature(body.options?.temperature ?? conv.temperature ?? settings.temperature, 0.7),
    topP: body.options?.topP,
    maxTokens: clampMaxTokens(body.options?.maxTokens ?? conv.maxTokens ?? settings.maxTokens, 4096),
    reasoningEffort: body.options?.reasoningEffort ?? conv.reasoningEffort ?? settings.reasoningEffort,
    connectTimeoutMs,
    idleTimeoutMs,
  };
  // На повтор после языкового сбоя температура принудительно снижается.
  let attemptOptions = { ...options };

  // Автосжатие контекста: если диалог занимает ~80% лимита модели,
  // старые сообщения заменяются резюме (только для отправки модели, история не трогается)
  let compact = null;
  try {
    compact = await maybeCompactContext({ conv, settings, provider, modelId, options, signal });
    if (compact) send({ type: 'notice', text: `Контекст сжат: ${compact.removedCount} старых сообщений заменены резюме — история в чате сохранена полностью` });
  } catch { /* ignore */ }
  // История для модели: не отправляем обратно «языковой психоз» (рассыпавшийся текст),
  // иначе он отравляет следующие ходы и модель продолжает генерировать мусор.
  const llmMessages = () => {
    const base = compact ? [compact.summaryMsg, ...conv.messages.slice(compact.keepFrom)] : conv.messages;
    return base.map((m) => {
      if (!m || m.role !== 'assistant') return m;
      const badContent = typeof m.content === 'string' && looksLikeLanguageCollapse(m.content);
      const badReasoning = typeof m.reasoning === 'string' && looksLikeLanguageCollapse(m.reasoning);
      if (!badContent && !badReasoning) return m;
      return { ...m, content: badContent ? '' : m.content, reasoning: '' };
    });
  };

  try {
    // Без лимита шагов: агент работает, пока модель сама не закончит или пользователь не нажмёт «Стоп»
    for (let step = 1; ; step++) {
      if (stream.aborted) break;
      // Пользователь дописал задачу прямо во время работы — модель увидит
      // дополнение на этом шаге (как «steer» в OpenCode)
      while (stream.extra.length) {
        const extra = stripControlChars(stream.extra.splice(0).join('\n\n'));
        if (!extra.trim()) continue;
        const em = { id: uid(), role: 'user', kind: 'extra', content: extra, createdAt: new Date().toISOString() };
        conv.messages.push(em);
        saveConversationDeferred(conv);
        send({ type: 'extra', message: em });
      }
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

      send({ type: 'step', step, hasTools: llmTools.length > 0 });
      setLive(conv.id, { status: 'thinking', step, detail: `${convAgent ? convAgent.name + ' · ' : ''}шаг ${step}`, since: Date.now() });
      let announcedWriting = false;

      // Попытка стрима с повтором (сторож долгих размышлений / таймаут / сетевая ошибка).
      // На повторной попытке используется резервная модель, если она настроена.
      let attemptProvider = provider;
      let attemptModelId = modelId;
      let retried = false;
      let stepError = null;
      let finishReason = null;

      for (let attempt = 0; ; attempt++) {
        const attemptStartedAt = Date.now();
        if (attempt > 0) {
          // Сбрасываем незавершённый черновик прошлой попытки
          assistant.content = '';
          assistant.reasoning = '';
          assistant.toolCalls = [];
          delete assistant.usage;
          toolAcc.clear();
          announcedWriting = false;
          finishReason = null;
          stepError = null;
          send({ type: 'step', step, hasTools: llmTools.length > 0, retry: true, reset: true, attempt: attempt + 1 });
          setLive(conv.id, { status: 'thinking', step, detail: `повторная попытка ${attempt + 1}${attemptProvider.id !== provider.id ? ` · ${attemptProvider.name || attemptProvider.id}` : ''}`, since: Date.now() });
        }

        let attemptAbortReason = null;
        let toolChars = 0;
        let reasoningChars = 0;
        let langReasoningChecked = 0;
        let langContentChecked = 0;
        const attemptCtrl = new AbortController();
        let wd = null;
        const onOuterAbort = () => { try { attemptCtrl.abort(); } catch { /* ignore */ } };
        if (signal.aborted) onOuterAbort();
        else signal.addEventListener('abort', onOuterAbort, { once: true });
        const abortAttempt = (reason) => {
          if (attemptAbortReason) return;
          attemptAbortReason = reason;
          try { attemptCtrl.abort(); } catch { /* ignore */ }
        };
        wd = setInterval(() => {
          if (stream.aborted) { abortAttempt('user_stop'); return; }
          if (attemptAbortReason) return;
          // Сторож считает только «чистое» размышление без ответа и вызовов инструментов
          if (assistant.content || toolAcc.size > 0) return;
          if (reasoningChars > reasoningMaxChars) abortAttempt('reasoning_limit');
          else if (reasoningChars > 0 && Date.now() - attemptStartedAt > reasoningTimeoutMs) abortAttempt('reasoning_timeout');
        }, 2000);
        wd.unref?.();

        try {
          for await (const ev of streamChat({
            provider: attemptProvider, model: attemptModelId, system, messages: llmMessages(), tools: llmTools, options: attemptOptions, signal: attemptCtrl.signal,
          })) {
            if (stream.aborted) break;
            if (attemptAbortReason) break;
            if (ev.type === 'thinking') setLive(conv.id, { status: 'thinking', step, detail: 'размышляет', since: Date.now() });
            else if (ev.type === 'text') {
              const delta = stripControlChars(ev.delta || '');
              if (!delta) continue;
              const nextContent = assistant.content + delta;
              if (nextContent.length >= 150 && nextContent.length - langContentChecked >= 80) {
                langContentChecked = nextContent.length;
                if (looksLikeLanguageCollapse(nextContent.slice(-6000))) { abortAttempt('language_collapse'); break; }
              }
              if (!announcedWriting) { announcedWriting = true; setLive(conv.id, { status: 'writing', step, detail: 'пишет ответ', since: Date.now() }); }
              assistant.content = nextContent;
              send({ type: 'delta', text: delta });
            } else if (ev.type === 'reasoning') {
              const delta = stripControlChars(ev.delta || '');
              if (!delta) continue;
              const nextReasoning = assistant.reasoning + delta;
              if (nextReasoning.length >= 150 && nextReasoning.length - langReasoningChecked >= 80) {
                langReasoningChecked = nextReasoning.length;
                if (looksLikeLanguageCollapse(nextReasoning.slice(-6000))) { abortAttempt('language_collapse'); break; }
              }
              reasoningChars += delta.length;
              assistant.reasoning = nextReasoning;
              send({ type: 'reasoning', text: delta });
              if (!assistant.content && toolAcc.size === 0 && reasoningChars > reasoningMaxChars) abortAttempt('reasoning_limit');
            } else if (ev.type === 'tool_call_delta') {
              const cur = toolAcc.get(ev.index) || { id: null, name: '', arguments: '' };
              if (ev.id) cur.id = ev.id;
              if (ev.name) cur.name += stripControlChars(ev.name);
              if (ev.argumentsDelta) cur.arguments += stripControlChars(ev.argumentsDelta);
              toolChars += (ev.argumentsDelta || '').length;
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
          if (!stream.aborted && !attemptAbortReason) stepError = e;
        } finally {
          if (wd) clearInterval(wd);
          try { signal.removeEventListener('abort', onOuterAbort); } catch { /* ignore */ }
        }

        if (stream.aborted || attemptAbortReason === 'user_stop') break;

        if (attemptAbortReason === 'language_collapse') {
          stepError = new Error('Модель сбилась на смесь языков — черновик отброшен');
          stepError.code = 'LANGUAGE_COLLAPSE';
          stepError.retryable = true;
          stepError.languageCollapse = true;
          // Повтор после сбоя — на заведомо спокойной температуре, без top_p-разброса.
          attemptOptions = { ...attemptOptions, temperature: 0.2, topP: undefined };
        } else if (attemptAbortReason === 'reasoning_timeout' || attemptAbortReason === 'reasoning_limit') {
          stepError = new Error(attemptAbortReason === 'reasoning_limit'
            ? `Модель превысила лимит размышлений (${Math.round(reasoningChars / 1000)} тыс. символов) без ответа`
            : `Модель слишком долго размышляла (${Math.round((Date.now() - attemptStartedAt) / 1000)} с) без ответа — попытка прервана`);
          stepError.code = attemptAbortReason === 'reasoning_limit' ? 'REASONING_LIMIT' : 'REASONING_TIMEOUT';
          stepError.retryable = true;
          stepError.watchdog = true;
        }

        const okAttempt = !stepError;
        try {
          recordModelCall({
            providerId: attemptProvider.id, modelId: attemptModelId, ok: okAttempt,
            latencyMs: Date.now() - attemptStartedAt, error: stepError?.message || null,
            tokens: (assistant.usage?.promptTokens || 0) + (assistant.usage?.completionTokens || 0),
            fallback: attempt > 0,
          });
        } catch { /* статистика не критична */ }

        if (!stepError) break;
        if (stream.aborted) break;

        const canRetry = !retried && retryOnce;
        if (!canRetry) break;
        retried = true;
        const errMsg = stepError?.message || String(stepError);
        if (fallbackModel && (fallbackModel.provider.id !== attemptProvider.id || fallbackModel.modelId !== attemptModelId)) {
          attemptProvider = fallbackModel.provider;
          attemptModelId = fallbackModel.modelId;
          send({ type: 'notice', text: `Сбой модели (${errMsg.slice(0, 120)}). Повтор на резервной модели ${fallbackModel.provider.name || fallbackModel.provider.id} · ${fallbackModel.modelId}` });
        } else {
          send({ type: 'notice', text: `Сбой модели (${errMsg.slice(0, 120)}). Повторная попытка…` });
        }
        // Небольшая пауза перед повтором, чтобы провайдер успел освободиться
        await new Promise((r) => setTimeout(r, 700));
        if (stream.aborted) break;
      }

      if (stream.aborted) {
        // Не сохраняем «языковой психоз», даже если пользователь остановил ход в момент сбоя
        if (typeof assistant.content === 'string' && looksLikeLanguageCollapse(assistant.content)) assistant.content = '';
        if (typeof assistant.reasoning === 'string' && looksLikeLanguageCollapse(assistant.reasoning)) assistant.reasoning = '';
        // Сохраняем частичный ответ, если он есть
        if (assistant.content || assistant.reasoning) {
          assistant.aborted = true;
          delete assistant.toolCalls;
          conv.messages.push(assistant);
          saveConversation(conv);
        }
        setLive(conv.id, { status: 'aborted', detail: 'остановлено', since: Date.now() });
        send({ type: 'aborted' });
        return finish();
      }

      if (stepError) {
        const message = stepError?.message || String(stepError);
        if (stepError.languageCollapse) {
          // Черновик со сбоем языка не показываем и не сохраняем
          assistant.content = '';
          assistant.reasoning = '';
          delete assistant.toolCalls;
          assistant.languageCollapsed = true;
        }
        assistant.error = message;
        conv.messages.push(assistant);
        saveConversation(conv);
        setLive(conv.id, { status: 'error', detail: message.slice(0, 120), since: Date.now() });
        pushNotification({ type: 'error', title: 'Ошибка ответа', body: message, conversationId: conv.id });
        send({ type: 'error', message });
        return finish();
      }

      const toolCalls = [...toolAcc.entries()]
        .sort((a, b) => a[0] - b[0])
        .filter(([, t]) => t.name)
        .map(([, t], i) => ({ id: t.id || `call_${uid()}${i}`, name: t.name, arguments: t.arguments || '{}' }));

      if (attemptProvider.id !== provider.id || attemptModelId !== modelId) {
        assistant.model = { providerId: attemptProvider.id, modelId: attemptModelId, providerName: attemptProvider.name || attemptProvider.id };
        assistant.fallback = true;
      }

      if (assistant.reasoning && assistant.reasoning.length > 200000) {
        assistant.reasoning = `…[размышления сокращены: ${assistant.reasoning.length} симв.]\n${assistant.reasoning.slice(-199940)}`;
      }
      if (!toolCalls.length) {
        assistant.finishReason = finishReason;
        conv.messages.push(assistant);
        conv.model = modelInfo;
        saveConversation(conv);
        setLive(conv.id, { status: 'done', detail: 'готово', since: Date.now() });
        const snippet = String(assistant.content || '').replace(/\s+/g, ' ').trim().slice(0, 300);
        // Автономная работа уведомляет о завершении/ошибке отдельно (autowork.js), без спама каждый ход
        if (stream.kind !== 'autowork') {
          pushNotification({ type: 'answer', title: conv.title || 'Ответ готов', body: snippet || 'Ответ готов', conversationId: conv.id });
        }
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
      saveConversationDeferred(conv);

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
        setLive(conv.id, { status: 'tool', toolName: def?.title || tc.name, detail: prettyDetail(def?.name, parsedArgs), since: Date.now(), step });
        const needApproval = def && def.requiresApproval && !autoApproveBase && !approved.has(def.name);

        if (!def) {
          output = `Ошибка: инструмент «${tc.name}» не найден (возможно, MCP-сервер отключился).`;
          isError = true;
          status = 'error';
        } else if (needApproval) {
          setLive(conv.id, { status: 'awaiting', toolName: def?.title || tc.name, detail: 'ждёт подтверждения', since: Date.now(), step });
          const approvalId = uid();
          send({
            type: 'approval_request', approvalId, toolCallId: tc.id, name: def.name, title: def.title || def.name,
            source: def.source, description: def.description, arguments: parsedArgs,
          });
          const apDetail = prettyDetail(def.name, parsedArgs);
          pushNotification({ type: 'approval', title: 'Нужно подтверждение', body: `${def.title || def.name}${apDetail ? ': ' + apDetail : ''}`, conversationId: conv.id, meta: { approvalId, toolCallId: tc.id } });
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
          const isShellProc = Boolean(parsedArgs?.label || parsedArgs?.command || def.name === 'ssh_exec' || def.name === 'device_exec' || def.name.endsWith('_run_command'));
          const procEntry = isShellProc ? startProcess({
            id: tc.id,
            name: parsedArgs?.label || def.title || def.name,
            command: parsedArgs?.command || prettyDetail(def.name, parsedArgs),
            source: def.source || 'shell',
            target: parsedArgs?.server || parsedArgs?.device || '',
            conversationId: conv.id,
          }) : null;
          if (procEntry) send({ type: 'processes', processes: listProcesses(conv.id) });
          const startedAt = Date.now();
          try {
            output = await def.execute(parsedArgs, { conv, saveConversation, getConfig, plugins, mcp, workspaceDir: deps.workspaceDir });
            if (typeof output !== 'string') output = output === undefined || output === null ? '(готово)' : JSON.stringify(output, null, 2);
            output = stripControlChars(output);
          } catch (e) {
            output = stripControlChars(`Ошибка выполнения инструмента «${def.title || def.name}»: ${e?.message || e}`);
            isError = true;
            status = 'error';
          }
          const durationMs = Date.now() - startedAt;
          if (procEntry) {
            const codeMatch = /\[exit code:\s*(\d+)\]/i.exec(output || '');
            const exitCode = codeMatch ? Number(codeMatch[1]) : (isError ? 1 : 0);
            finishProcess(procEntry.id, { status: isError || exitCode !== 0 ? 'error' : 'done', exitCode, preview: (output || '').slice(0, 300) });
            send({ type: 'processes', processes: listProcesses(conv.id) });
          }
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
          saveConversationDeferred(conv);
          send({ type: 'tool_result', toolCallId: tc.id, name: def.name, title: def.title || def.name, isError, status, durationMs, content: truncate(output, MAX_UI_OUTPUT) });
          continue;
        }

        // Сюда попадаем при отказе или отсутствии инструмента
        const toolMsg = {
          id: uid(), role: 'tool', toolCallId: tc.id, name: tc.name, title: def?.title || tc.name, source: def?.source || 'unknown',
          arguments: tc.arguments, content: output, isError: true, status, durationMs: 0, createdAt: new Date().toISOString(),
        };
        conv.messages.push(toolMsg);
        saveConversationDeferred(conv);
        send({ type: 'tool_result', toolCallId: tc.id, name: tc.name, title: def?.title || tc.name, isError: true, status, durationMs: 0, content: output });
        if (stream.aborted) break;
      }
      // следующий шаг цикла — модель увидит результаты инструментов
    }
  } finally {
    // Дополнения, не успевшие дойти до модели (ход закончился раньше), сохраняем в
    // историю — их увидит следующий ход
    while (stream.extra.length) {
      const extra = stripControlChars(stream.extra.splice(0).join('\n\n'));
      if (!extra.trim()) continue;
      conv.messages.push({ id: uid(), role: 'user', kind: 'extra', content: extra, createdAt: new Date().toISOString() });
    }
    if (conv.messages.length) saveConversation(conv);
    if (activeStreams.get(conv.id) === stream) {
      activeStreams.delete(conv.id);
      streamState.live.delete(conv.id);
    }
    // Буфер держим ещё немного, чтобы переподключившийся клиент успел догнать финал хода
    const cid = conv.id;
    setTimeout(() => { if (!activeStreams.has(cid)) eventBuffer.delete(cid); }, 120e3).unref?.();
    for (const [id, p] of pendingApprovals) {
      if (p.conversationId === conv.id) { pendingApprovals.delete(id); p.resolve('deny'); }
    }
    finish();
  }
}
