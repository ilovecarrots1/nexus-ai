import fs from 'node:fs';
import path from 'node:path';
import { CONV_DIR, uid } from './config.js';
import { sanitizeConversation } from './sanitize.js';

const convFile = (id) => path.join(CONV_DIR, `${id}.json`);
const safeId = (id) => String(id).replace(/[^a-zA-Z0-9_-]/g, '');

// Кэш списка чатов: 12 МБ JSON на диске не парсим заново на каждый запрос
const convListCache = new Map(); // file -> { mtimeMs, size, item }
export function listConversations() {
  const items = [];
  const seen = new Set();
  for (const f of fs.readdirSync(CONV_DIR)) {
    if (!f.endsWith('.json')) continue;
    const full = path.join(CONV_DIR, f);
    try {
      const st = fs.statSync(full);
      seen.add(f);
      const cached = convListCache.get(f);
      if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
        if (cached.item) items.push(cached.item);
        continue;
      }
      let item = null;
      try {
        const c = JSON.parse(fs.readFileSync(full, 'utf8'));
        const msgs = c.messages || [];
        let lastMsg = null;
        for (let i = msgs.length - 1; i >= 0; i--) {
          if (msgs[i].role === 'assistant' || msgs[i].role === 'user') { lastMsg = msgs[i]; break; }
        }
        let messageCount = 0;
        for (const m of msgs) if (m.role === 'user' || m.role === 'assistant') messageCount++;
        item = {
          id: c.id,
          title: c.title || 'Новый чат',
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
          model: c.model || null,
          pinned: Boolean(c.pinned),
          messageCount,
          preview: lastMsg ? String(lastMsg.content || '').replace(/\s+/g, ' ').slice(0, 120) : '',
        };
      } catch { /* повреждённый файл пропускаем */ }
      convListCache.set(f, { mtimeMs: st.mtimeMs, size: st.size, item });
      if (item) items.push(item);
    } catch { /* файл исчез во время чтения */ }
  }
  for (const f of [...convListCache.keys()]) if (!seen.has(f)) convListCache.delete(f);
  items.sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || (new Date(b.updatedAt) - new Date(a.updatedAt)));
  return items;
}

export function createConversation(data = {}) {
  const now = new Date().toISOString();
  const conv = {
    id: uid(),
    title: data.title || 'Новый чат',
    createdAt: now,
    updatedAt: now,
    pinned: false,
    model: data.model || null,
    systemPrompt: data.systemPrompt ?? '',
    autoApprove: data.autoApprove ?? null,
    agentId: data.agentId ?? null,
    temperature: data.temperature ?? null,
    maxTokens: data.maxTokens ?? null,
    messages: [],
    usage: { promptTokens: 0, completionTokens: 0 },
  };
  saveConversation(conv);
  return conv;
}

export function getConversation(id) {
  const f = convFile(safeId(id));
  if (!fs.existsSync(f)) return null;
  try {
    const conv = JSON.parse(fs.readFileSync(f, 'utf8'));
    // Старые диалоги могли сохранить NUL/управляющие символы из вывода команд —
    // чистим при чтении, чтобы они больше никогда не попали в API модели.
    sanitizeConversation(conv);
    return conv;
  } catch { return null; }
}

// Отложенная запись: во время длинного хода не тормозим event loop синхронным
// JSON.stringify на каждый шаг/инструмент. Перед финальным событием вызываем flush.
const pendingSaves = new Map(); // id -> { timer, conv }
const SAVE_DEBOUNCE_MS = 450;

function writeConv(conv) {
  conv.updatedAt = new Date().toISOString();
  sanitizeConversation(conv);
  const f = convFile(safeId(conv.id));
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(conv));
  fs.renameSync(tmp, f);
}

export function saveConversation(conv) {
  const p = pendingSaves.get(conv.id);
  if (p) { clearTimeout(p.timer); pendingSaves.delete(conv.id); }
  writeConv(conv);
  return conv;
}

/** Откладывает запись на ~450 мс (несколько вызовов подряд схлопываются в одну). */
export function saveConversationDeferred(conv, delay = SAVE_DEBOUNCE_MS) {
  if (!conv?.id) return conv;
  conv.updatedAt = new Date().toISOString();
  const prev = pendingSaves.get(conv.id);
  if (prev) clearTimeout(prev.timer);
  const timer = setTimeout(() => {
    const cur = pendingSaves.get(conv.id);
    pendingSaves.delete(conv.id);
    if (!cur) return;
    try { writeConv(cur.conv); } catch (e) { console.error('[store] deferred save failed:', e.message); }
  }, Math.max(50, Number(delay) || SAVE_DEBOUNCE_MS));
  timer.unref?.();
  pendingSaves.set(conv.id, { timer, conv });
  return conv;
}

/** Немедленно сбрасывает отложенную запись диалога на диск. */
export function flushConversation(id) {
  const p = pendingSaves.get(id);
  if (!p) return false;
  clearTimeout(p.timer);
  pendingSaves.delete(id);
  try { writeConv(p.conv); return true; } catch (e) { console.error('[store] flush failed:', e.message); return false; }
}

export function flushAllConversations() {
  for (const id of [...pendingSaves.keys()]) flushConversation(id);
}

export function deleteConversation(id) {
  const p = pendingSaves.get(id);
  if (p) { clearTimeout(p.timer); pendingSaves.delete(id); }
  const f = convFile(safeId(id));
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

/** Полнотекстовый поиск по сообщениям всех диалогов (для сайдбара и инструмента chat_search). */
export function searchConversations(query, { limit = 30 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const max = Math.max(1, Math.min(60, Number(limit) || 30));
  const results = [];
  let files = [];
  try { files = fs.readdirSync(CONV_DIR).filter((f) => f.endsWith('.json')); } catch { return []; }
  for (const f of files) {
    const full = path.join(CONV_DIR, f);
    let conv;
    try { conv = JSON.parse(fs.readFileSync(full, 'utf8')); } catch { continue; }
    const msgs = Array.isArray(conv.messages) ? conv.messages : [];
    let matches = 0;
    let best = null;
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i];
      if (!m || (m.role !== 'user' && m.role !== 'assistant')) continue;
      const text = String(m.content || '');
      if (!text) continue;
      const lower = text.toLowerCase();
      let pos = lower.indexOf(q);
      if (pos < 0) continue;
      // считаем все вхождения в сообщении (без перерасхода на огромных текстах)
      let from = pos;
      while (from >= 0 && matches < 999) { matches++; from = lower.indexOf(q, from + q.length); }
      if (!best) {
        const start = Math.max(0, pos - 55);
        const end = Math.min(text.length, pos + q.length + 95);
        const snippet = `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ')}${end < text.length ? '…' : ''}`;
        best = { role: m.role, index: i, snippet, ts: m.createdAt || null };
      }
    }
    if (!best) {
      if (String(conv.title || '').toLowerCase().includes(q)) {
        results.push({
          id: conv.id, title: conv.title || 'Новый чат', updatedAt: conv.updatedAt,
          pinned: Boolean(conv.pinned), model: conv.model || null,
          preview: '', matches: 1, match: { role: 'title', index: -1, snippet: conv.title || '' },
        });
      }
      continue;
    }
    results.push({
      id: conv.id,
      title: conv.title || 'Новый чат',
      updatedAt: conv.updatedAt,
      pinned: Boolean(conv.pinned),
      model: conv.model || null,
      preview: String(best.snippet || '').slice(0, 120),
      matches,
      match: best,
    });
  }
  results.sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || (new Date(b.updatedAt) - new Date(a.updatedAt)));
  return results.slice(0, max);
}

export function updateConversation(id, patch) {
  const conv = getConversation(id);
  if (!conv) return null;
  const allowed = ['title', 'pinned', 'model', 'systemPrompt', 'autoApprove', 'temperature', 'maxTokens', 'agentId', 'messages', 'usage', 'reasoningEffort'];
  for (const k of allowed) if (patch[k] !== undefined) conv[k] = patch[k];
  return saveConversation(conv);
}
