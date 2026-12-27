// Управление Android-устройством через мост APK (root/shell).
// Сервер хранит реестр устройств, очередь команд и журнал выполнения.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, uid } from './config.js';

const FILE = path.join(DATA_DIR, 'device-state.json');
const AUDIT_LIMIT = 80;
const ONLINE_MS = 45000;
const MAX_OUTPUT = 120000;

let devices = new Map(); // id -> { id, name, model, manufacturer, android, sdk, root, registeredAt, lastSeen, ip }
let commands = new Map(); // id -> command
let audit = []; // завершённые/отправленные команды
let queues = new Map(); // deviceId -> [commandId]
let waiters = new Map(); // deviceId -> Set<fn>
let resultWaiters = new Map(); // commandId -> Set<fn>
let saveTimer = null;

function load() {
  try {
    if (!fs.existsSync(FILE)) return;
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    for (const d of data?.devices || []) {
      if (!d?.id) continue;
      devices.set(String(d.id), {
        id: String(d.id),
        name: String(d.name || 'Android'),
        model: String(d.model || ''),
        manufacturer: String(d.manufacturer || ''),
        android: String(d.android || ''),
        sdk: Number(d.sdk) || 0,
        root: typeof d.root === 'boolean' ? d.root : null,
        registeredAt: Number(d.registeredAt) || 0,
        lastSeen: 0, // после рестарта сервера устройство считается офлайн до первого poll
        ip: '',
      });
    }
    audit = Array.isArray(data?.audit) ? data.audit.slice(-AUDIT_LIMIT) : [];
    for (const c of audit) if (c?.id) commands.set(c.id, c);
  } catch {
    // повреждённый файл игнорируем
  }
}
load();

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const payload = {
        devices: [...devices.values()].map((d) => ({ ...d, lastSeen: 0 })),
        audit: audit.slice(-AUDIT_LIMIT),
      };
      const tmp = FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(payload), { mode: 0o600 });
      fs.renameSync(tmp, FILE);
    } catch { /* журнал не критичен */ }
  }, 250);
  saveTimer.unref?.();
}

export function isOnline(d) {
  return Boolean(d && d.lastSeen && Date.now() - d.lastSeen < ONLINE_MS);
}

function publicDevice(d) {
  return {
    id: d.id,
    name: d.name,
    model: d.model,
    manufacturer: d.manufacturer,
    android: d.android,
    sdk: d.sdk,
    root: d.root,
    online: isOnline(d),
    registeredAt: d.registeredAt,
    lastSeen: d.lastSeen,
  };
}

export function registerDevice(info = {}, ip = '') {
  let id = String(info.deviceId || info.id || '').trim().replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 80);
  if (!id) id = 'device-' + uid();
  const prev = devices.get(id);
  const next = {
    id,
    name: String(info.name || prev?.name || info.model || 'Android').trim().slice(0, 80) || 'Android',
    model: String(info.model || prev?.model || '').trim().slice(0, 80),
    manufacturer: String(info.manufacturer || prev?.manufacturer || '').trim().slice(0, 80),
    android: String(info.android || prev?.android || '').trim().slice(0, 40),
    sdk: Number(info.sdk ?? prev?.sdk) || 0,
    root: info.root !== undefined && info.root !== null ? Boolean(info.root) : (prev ? prev.root : null),
    registeredAt: prev?.registeredAt || Date.now(),
    lastSeen: Date.now(),
    ip: ip || prev?.ip || '',
  };
  devices.set(id, next);
  save();
  return publicDevice(next);
}

export function touchDevice(id, fallback = {}, ip = '') {
  const key = String(id || '').trim().replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 80);
  if (!key) return null;
  const prev = devices.get(key);
  if (!prev) return registerDevice({ ...fallback, deviceId: key }, ip);
  if (fallback.name && !prev.name) prev.name = String(fallback.name).slice(0, 80);
  if (fallback.model) prev.model = String(fallback.model).slice(0, 80);
  if (fallback.android) prev.android = String(fallback.android).slice(0, 40);
  if (fallback.sdk) prev.sdk = Number(fallback.sdk) || prev.sdk;
  prev.lastSeen = Date.now();
  if (ip) prev.ip = ip;
  return prev;
}

export function listDevices() {
  return [...devices.values()]
    .map(publicDevice)
    .sort((a, b) => (Number(b.online) - Number(a.online)) || (b.lastSeen - a.lastSeen));
}

export function publicCommand(c) {
  if (!c) return null;
  return {
    id: c.id,
    deviceId: c.deviceId,
    command: c.command,
    root: Boolean(c.root),
    timeoutSec: c.timeoutSec,
    source: c.source || 'ui',
    conversationId: c.conversationId || null,
    status: c.status,
    createdAt: c.createdAt,
    deliveredAt: c.deliveredAt || null,
    finishedAt: c.finishedAt || null,
    exitCode: c.exitCode ?? null,
    stdout: c.stdout || '',
    stderr: c.stderr || '',
    error: c.error || null,
    timedOut: Boolean(c.timedOut),
    durationMs: c.durationMs ?? null,
  };
}

export function getCommand(id) {
  return publicCommand(commands.get(String(id || '')) || audit.find((c) => c.id === String(id || '')));
}

export function listCommands(limit = 30) {
  return audit.slice(-Math.max(1, Math.min(AUDIT_LIMIT, Number(limit) || 30))).reverse().map(publicCommand);
}

export function getState() {
  return {
    devices: listDevices(),
    commands: listCommands(30),
    online: [...devices.values()].filter(isOnline).length,
  };
}

function pickDevice(deviceId) {
  if (deviceId) {
    const d = devices.get(String(deviceId));
    if (!d) throw new Error(`Устройство «${deviceId}» не зарегистрировано. Откройте приложение Astral на телефоне и включите фоновый мост.`);
    if (!isOnline(d)) throw new Error(`Устройство «${d.name || d.id}» не на связи. Откройте приложение Astral на телефоне (фоновый мост должен быть запущен).`);
    return d;
  }
  const online = [...devices.values()].filter(isOnline).sort((a, b) => b.lastSeen - a.lastSeen);
  if (!online.length) {
    const known = [...devices.values()];
    if (known.length) throw new Error('Ни одно устройство не на связи. Откройте приложение Astral на телефоне, чтобы фоновый мост снова подключился к серверу.');
    throw new Error('Нет зарегистрированных Android-устройств. Установите APK Astral, подключитесь к серверу и откройте «Настройки → Устройство».');
  }
  return online[0];
}

function flushQueue(deviceId) {
  const set = waiters.get(deviceId);
  if (!set || !set.size) return;
  for (const fn of [...set]) {
    try { fn(); } catch { /* ignore */ }
  }
}

export function enqueueCommand({ deviceId = null, command, root = true, timeoutSec = 30, source = 'ui', conversationId = null } = {}) {
  const cmdText = String(command || '').trim();
  if (!cmdText) throw new Error('Пустая команда');
  if (cmdText.length > 8000) throw new Error('Слишком длинная команда (максимум 8000 символов)');
  const dev = pickDevice(deviceId);
  const id = 'cmd-' + uid();
  const cmd = {
    id,
    deviceId: dev.id,
    command: cmdText,
    root: root !== false,
    timeoutSec: Math.max(1, Math.min(300, Number(timeoutSec) || 30)),
    source: ['ui', 'agent', 'api'].includes(source) ? source : 'ui',
    conversationId: conversationId ? String(conversationId) : null,
    status: 'queued',
    createdAt: Date.now(),
    deliveredAt: null,
    finishedAt: null,
    exitCode: null,
    stdout: '',
    stderr: '',
    error: null,
    timedOut: false,
    durationMs: null,
  };
  commands.set(id, cmd);
  const q = queues.get(dev.id) || [];
  q.push(id);
  queues.set(dev.id, q);
  flushQueue(dev.id);
  return publicCommand(cmd);
}

/** Long-poll устройства: возвращает следующую команду или null по таймауту. */
export function waitForCommand(deviceId, { waitMs = 20000, fallback = null, ip = '', signal } = {}) {
  const dev = touchDevice(deviceId, fallback || {}, ip);
  if (!dev) return Promise.resolve(null);
  const id = dev.id;
  const take = () => {
    const q = queues.get(id) || [];
    while (q.length) {
      // Забираем только ещё актуальные команды (на случай отмены/очистки)
      const cmd = commands.get(q.shift());
      if (!cmd || cmd.status !== 'queued') continue;
      cmd.status = 'running';
      cmd.deliveredAt = Date.now();
      save();
      return publicCommand(cmd);
    }
    return null;
  };
  const first = take();
  if (first) return Promise.resolve(first);

  return new Promise((resolve) => {
    let done = false;
    let timer = null;
    let set = waiters.get(id);
    if (!set) { set = new Set(); waiters.set(id, set); }
    const finish = (value) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      try { signal?.removeEventListener?.('abort', onAbort); } catch { /* ignore */ }
      set.delete(onWake);
      if (!set.size) waiters.delete(id);
      dev.lastSeen = Date.now();
      resolve(value);
    };
    const onWake = () => {
      const cmd = take();
      if (cmd) finish(cmd);
    };
    const onAbort = () => finish(null);
    set.add(onWake);
    timer = setTimeout(() => finish(null), Math.max(1000, Math.min(30000, Number(waitMs) || 20000)));
    if (signal) {
      if (signal.aborted) return onAbort();
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

export function receiveResult(payload = {}) {
  const deviceId = String(payload.deviceId || '');
  const commandId = String(payload.commandId || payload.id || '');
  const cmd = commands.get(commandId);
  if (!cmd) return { ok: false, error: 'Команда не найдена' };
  if (deviceId && cmd.deviceId !== deviceId) return { ok: false, error: 'Команда принадлежит другому устройству' };
  if (cmd.status === 'done' || cmd.status === 'error') return { ok: true, command: publicCommand(cmd) };
  cmd.status = 'done';
  cmd.finishedAt = Date.now();
  cmd.exitCode = payload.exitCode === undefined || payload.exitCode === null ? null : Number(payload.exitCode);
  cmd.stdout = String(payload.stdout ?? '').slice(0, MAX_OUTPUT);
  cmd.stderr = String(payload.stderr ?? '').slice(0, MAX_OUTPUT);
  cmd.error = payload.error ? String(payload.error).slice(0, 4000) : null;
  cmd.timedOut = Boolean(payload.timedOut);
  cmd.durationMs = Number(payload.durationMs) || Math.max(0, cmd.finishedAt - (cmd.deliveredAt || cmd.createdAt));
  if (cmd.error && !cmd.timedOut) cmd.status = 'error';
  if (cmd.timedOut) cmd.status = 'done'; // таймаут — это результат выполнения с пояснением в stdout
  const dev = devices.get(cmd.deviceId);
  if (dev) dev.lastSeen = Date.now();
  const idx = audit.findIndex((c) => c.id === cmd.id);
  if (idx >= 0) audit[idx] = cmd; else audit.push(cmd);
  if (audit.length > AUDIT_LIMIT) audit = audit.slice(-AUDIT_LIMIT);
  save();
  const set = resultWaiters.get(commandId);
  if (set) {
    for (const fn of [...set]) { try { fn(publicCommand(cmd)); } catch { /* ignore */ } }
    resultWaiters.delete(commandId);
  }
  return { ok: true, command: publicCommand(cmd) };
}

export function waitForResult(commandId, { timeoutMs = 60000 } = {}) {
  const cur = commands.get(String(commandId));
  if (!cur) return Promise.resolve(null);
  if (cur.status === 'done' || cur.status === 'error') return Promise.resolve(publicCommand(cur));
  return new Promise((resolve) => {
    let done = false;
    let set = resultWaiters.get(cur.id);
    if (!set) { set = new Set(); resultWaiters.set(cur.id, set); }
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      set.delete(onResult);
      if (!set.size) resultWaiters.delete(cur.id);
      resolve(value);
    };
    const onResult = (c) => finish(c);
    set.add(onResult);
    const timer = setTimeout(() => {
      if (cur.status === 'queued' || cur.status === 'running') {
        // Не удаляем команду: устройство может ответить позже, результат останется в журнале.
        finish({ ...publicCommand(cur), status: 'timeout', timedOut: true, error: 'Устройство не ответило вовремя' });
      } else finish(publicCommand(cur));
    }, Math.max(2000, Math.min(330000, Number(timeoutMs) || 60000)));
  });
}
