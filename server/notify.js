// Уведомления сервера: кольцевой журнал для браузера, APK foreground-service
// и автономной работы. Переживает перезапуск сервера.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, uid, getConfig } from './config.js';

const FILE = path.join(DATA_DIR, 'notifications.json');
const LIMIT = 120;

let seq = 0;
let items = [];

function load() {
  try {
    if (!fs.existsSync(FILE)) return;
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    items = Array.isArray(data?.items) ? data.items.slice(-LIMIT) : [];
    seq = Math.max(Number(data?.seq) || 0, ...items.map((x) => Number(x.seq) || 0), 0);
  } catch {
    items = [];
    seq = 0;
  }
}
load();

function save() {
  try {
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ seq, items }), { mode: 0o600 });
    fs.renameSync(tmp, FILE);
  } catch { /* журнал не критичен для работы */ }
}

/** Добавляет уведомление. sound=false — тихое (например, промежуточный шаг автономки). */
export function pushNotification({ type = 'info', title = '', body = '', conversationId = null, sound = true, meta = null } = {}) {
  // Учитываем глобальные настройки уведомлений: выключено — не копим и не шлём.
  try {
    const n = getConfig()?.settings?.notifications;
    if (n) {
      if (n.enabled === false) return null;
      if (['answer', 'error', 'approval', 'autowork'].includes(type) && n.events && n.events[type] === false) return null;
    }
  } catch { /* настройки недоступны — отправляем */ }
  seq += 1;
  const item = {
    id: uid(),
    seq,
    ts: Date.now(),
    type: ['answer', 'error', 'approval', 'autowork', 'info'].includes(type) ? type : 'info',
    title: String(title || 'Astral').slice(0, 180),
    body: String(body || '').replace(/\s+/g, ' ').trim().slice(0, 600),
    conversationId: conversationId ? String(conversationId) : null,
    sound: sound ? 1 : 0,
    meta: meta && typeof meta === 'object' ? meta : null,
  };
  items.push(item);
  if (items.length > LIMIT) items = items.slice(-LIMIT);
  save();
  return item;
}

export function getSeq() {
  return seq;
}

export function listSince(since = 0, limit = 50) {
  const min = Number(since) || 0;
  const max = Math.max(1, Math.min(100, Number(limit) || 50));
  const out = items.filter((x) => x.seq > min);
  return out.slice(-max);
}

export function listRecent(limit = 20) {
  return items.slice(-Math.max(1, Math.min(LIMIT, Number(limit) || 20))).reverse();
}

export function clearNotifications() {
  // Не сбрасываем seq: клиенты с since не должны увидеть старые записи заново.
  items = [];
  save();
  return { ok: true, seq };
}
