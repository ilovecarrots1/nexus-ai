import fs from 'node:fs';
import path from 'node:path';
import { CONV_DIR, uid } from './config.js';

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
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}

export function saveConversation(conv) {
  conv.updatedAt = new Date().toISOString();
  const f = convFile(safeId(conv.id));
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(conv));
  fs.renameSync(tmp, f);
  return conv;
}

export function deleteConversation(id) {
  const f = convFile(safeId(id));
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

export function updateConversation(id, patch) {
  const conv = getConversation(id);
  if (!conv) return null;
  const allowed = ['title', 'pinned', 'model', 'systemPrompt', 'autoApprove', 'temperature', 'maxTokens', 'agentId', 'messages', 'usage', 'reasoningEffort'];
  for (const k of allowed) if (patch[k] !== undefined) conv[k] = patch[k];
  return saveConversation(conv);
}
