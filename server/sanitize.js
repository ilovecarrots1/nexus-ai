// Очистка текста от управляющих символов, которые ломают JSON/API провайдеров.
// В частности U+0000 (NUL) вызывает HTTP 400 «content contains null character»
// у OpenAI-совместимых API, Anthropic и др. Разрешены только \t, \n, \r.
const DISALLOWED_CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Убирает NUL и прочие запрещённые управляющие символы из строки. */
export function stripControlChars(value) {
  if (value === null || value === undefined) return value;
  const s = typeof value === 'string' ? value : String(value);
  return s.replace(DISALLOWED_CONTROL, '');
}

/** Рекурсивно чистит строки в объектах/массивах (для аргументов инструментов и настроек). */
export function sanitizeDeep(value) {
  if (typeof value === 'string') return stripControlChars(value);
  if (Array.isArray(value)) return value.map(sanitizeDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[stripControlChars(k)] = sanitizeDeep(v);
    return out;
  }
  return value;
}

/** Чистит текстовые поля диалога на месте. Возвращает true, если что-то изменилось. */
export function sanitizeConversation(conv) {
  if (!conv || typeof conv !== 'object') return false;
  let changed = false;
  const clean = (obj, key) => {
    if (!obj || typeof obj[key] !== 'string') return;
    const next = stripControlChars(obj[key]);
    if (next !== obj[key]) { obj[key] = next; changed = true; }
  };
  clean(conv, 'title');
  clean(conv, 'systemPrompt');
  if (conv.compactCache && typeof conv.compactCache.summary === 'string') clean(conv.compactCache, 'summary');
  for (const m of conv.messages || []) {
    if (!m || typeof m !== 'object') continue;
    for (const k of ['content', 'reasoning', 'error']) clean(m, k);
    if (Array.isArray(m.toolCalls)) {
      for (const tc of m.toolCalls) {
        if (!tc) continue;
        clean(tc, 'arguments');
        clean(tc, 'name');
        clean(tc, 'title');
        clean(tc, 'result');
      }
    }
  }
  return changed;
}
