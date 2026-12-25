import fs from 'node:fs';
import path from 'node:path';
import { CONV_DIR, uid } from './config.js';

const convFile = (id) => path.join(CONV_DIR, `${id}.json`);
const safeId = (id) => String(id).replace(/[^a-zA-Z0-9_-]/g, '');

export function listConversations() {
  const items = [];
  for (const f of fs.readdirSync(CONV_DIR)) {
    if (!f.endsWith('.json')) continue;
    try {
      const c = JSON.parse(fs.readFileSync(path.join(CONV_DIR, f), 'utf8'));
      const lastMsg = [...(c.messages || [])].reverse().find((m) => m.role === 'assistant' || m.role === 'user');
      items.push({
        id: c.id,
        title: c.title || 'Новый чат',
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        model: c.model || null,
        pinned: Boolean(c.pinned),
        messageCount: (c.messages || []).filter((m) => m.role === 'user' || m.role === 'assistant').length,
        preview: lastMsg ? String(lastMsg.content || '').replace(/\s+/g, ' ').slice(0, 120) : '',
      });
    } catch { /* повреждённый файл пропускаем */ }
  }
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
