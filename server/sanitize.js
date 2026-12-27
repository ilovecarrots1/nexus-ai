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

// ---------- Безопасные параметры генерации ----------
// Температура 2.0 у reasoning-моделей вызывает «языковой психоз»: модель
// рассыпается в смесь алфавитов и генерирует десятки тысяч токенов мусора.
// Поэтому выше 1.0 температуру не пропускаем ни в настройках, ни в API,
// ни перед отправкой провайдеру. Огромный max_tokens тоже ограничиваем.
export const SAFE_TEMPERATURE_MAX = 1;
export const SAFE_TEMPERATURE_DEFAULT = 0.7;
export const SAFE_MAX_TOKENS = 32768;
export const SAFE_MAX_TOKENS_DEFAULT = 4096;
export const SAFE_SUMMARY_MAX_CHARS = 12000;

export function clampTemperature(value, fallback = SAFE_TEMPERATURE_DEFAULT) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(SAFE_TEMPERATURE_MAX, n));
}

export function clampMaxTokens(value, fallback = SAFE_MAX_TOKENS_DEFAULT) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(64, Math.min(SAFE_MAX_TOKENS, Math.round(n)));
}

/** Годится ли резюме сжатия контекста: не мусор, не утекший вызов инструмента, разумный размер. */
export function isValidCompactSummary(text) {
  const s = String(text || '').trim();
  if (s.length < 20 || s.length > SAFE_SUMMARY_MAX_CHARS) return false;
  if (looksLikeLanguageCollapse(s)) return false;
  // Служебные токены моделей (DeepSeek DSML, role/tool_calls и т.п.) в резюме недопустимы
  if (/DSML/i.test(s)) return false;
  if (/<\/?[｜|][^>]{0,120}>/.test(s)) return false;
  if (/[｜|](?:tool_calls?|invoke|parameter)[｜|]?/i.test(s)) return false;
  if (/<\/?(?:tool_calls?|invoke|parameter|function_calls?)\b/i.test(s)) return false;
  if (/(?:^|\n)\s*(?:tool_calls?|function_call)\s*:/i.test(s)) return false;
  return true;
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
  // Старые диалоги могли сохранить опасную температуру/лимит — обнуляем override
  if (conv.temperature !== undefined && conv.temperature !== null) {
    const t = Number(conv.temperature);
    if (!Number.isFinite(t) || t < 0 || t > SAFE_TEMPERATURE_MAX) { conv.temperature = null; changed = true; }
  }
  if (conv.maxTokens !== undefined && conv.maxTokens !== null) {
    const mt = Number(conv.maxTokens);
    if (!Number.isFinite(mt) || mt > SAFE_MAX_TOKENS) { conv.maxTokens = clampMaxTokens(mt); changed = true; }
  }
  if (conv.compactCache && typeof conv.compactCache === 'object') {
    if (typeof conv.compactCache.summary === 'string') clean(conv.compactCache, 'summary');
    const msgsLen = Array.isArray(conv.messages) ? conv.messages.length : 0;
    const upTo = conv.compactCache.upTo;
    const validCache = isValidCompactSummary(conv.compactCache.summary)
      && Number.isInteger(upTo) && upTo > 0 && upTo <= msgsLen;
    if (!validCache) {
      delete conv.compactCache;
      changed = true;
    }
  }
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
