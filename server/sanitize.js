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


// ---------- Защита от «языкового психоза» модели ----------
// Reasoning-модели иногда «рассыпаются»: смешивают в одном слове кириллицу,
// латиницу, иероглифы, корейский, арабский и другие письменности. Такой текст
// бесполезен, засоряет историю и отравляет следующие ходы, если снова уходит
// модели в контекст. Детектор ищет именно склейку разных алфавитов внутри слов.
const SCRIPT_GROUPS = [
  ['cyr', /\p{Script=Cyrillic}/u],
  ['lat', /\p{Script=Latin}/u],
  ['han', /\p{Script=Han}/u],
  ['kana', /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
  ['hang', /\p{Script=Hangul}/u],
  ['arab', /\p{Script=Arabic}/u],
  ['hebr', /\p{Script=Hebrew}/u],
  ['indic', /[\p{Script=Devanagari}\p{Script=Malayalam}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Oriya}\p{Script=Sinhala}]/u],
  ['thai', /\p{Script=Thai}/u],
  ['greek', /\p{Script=Greek}/u],
  ['other', /[\p{Script=Armenian}\p{Script=Georgian}\p{Script=Ethiopic}\p{Script=Khmer}\p{Script=Lao}\p{Script=Myanmar}]/u],
];
const RARE_LETTER = /[^\P{L}\p{Script=Latin}\p{Script=Cyrillic}]/u;

function scriptOf(ch) {
  for (const [name, re] of SCRIPT_GROUPS) if (re.test(ch)) return name;
  return 'other';
}

function collapseWindow(s) {
  const scripts = new Set();
  let letters = 0;
  let tokens = 0;
  let mixed = 0;
  let tokenScripts = null;
  const finishToken = () => {
    if (tokenScripts && tokenScripts.size) {
      tokens++;
      if (tokenScripts.size >= 2) mixed++;
    }
    tokenScripts = null;
  };
  for (const ch of s) {
    if (/\p{L}/u.test(ch)) {
      letters++;
      const sc = scriptOf(ch);
      scripts.add(sc);
      if (!tokenScripts) tokenScripts = new Set();
      tokenScripts.add(sc);
    } else {
      finishToken();
    }
  }
  finishToken();
  return letters >= 150 && scripts.size >= 4 && mixed >= 6 && mixed / Math.max(1, tokens) >= 0.12;
}

/** true, если текст похож на «языковой психоз»: массовая склейка разных алфавитов в словах. */
export function looksLikeLanguageCollapse(text) {
  const s = typeof text === 'string' ? text : String(text || '');
  if (s.length < 120) return false;
  // Проверяем начало и конец: сбой обычно виден уже в первых сотнях символов.
  const windows = s.length > 16000 ? [s.slice(0, 8000), s.slice(-8000)] : [s];
  for (const w of windows) {
    if (w.length < 120 || !RARE_LETTER.test(w)) continue;
    if (collapseWindow(w)) return true;
  }
  return false;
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
  const kept = [];
  for (const m of conv.messages || []) {
    if (!m || typeof m !== 'object') { kept.push(m); continue; }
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
    if (m.role === 'assistant') {
      let collapsed = false;
      if (typeof m.content === 'string' && looksLikeLanguageCollapse(m.content)) {
        m.content = '';
        collapsed = true;
      }
      if (typeof m.reasoning === 'string' && looksLikeLanguageCollapse(m.reasoning)) {
        m.reasoning = '';
        collapsed = true;
      }
      if (collapsed) {
        changed = true;
        // Если у сообщения нет вызовов инструментов — это чистый мусор, убираем его из истории.
        if (!Array.isArray(m.toolCalls) || !m.toolCalls.length) continue;
      }
    }
    kept.push(m);
  }
  if (Array.isArray(conv.messages) && kept.length !== conv.messages.length) conv.messages = kept;
  return changed;
}
