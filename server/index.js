import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';
import { loadConfig, getConfig, saveConfig, PLUGINS_DIR, WORKSPACE_DIR, DATA_DIR } from './config.js';
import { PluginManager } from './plugins.js';
import { McpManager } from './mcp.js';
import { createRoutes } from './routes.js';
import { resumeAutowork } from './autowork.js';
import { openShell } from './ssh.js';
import { sanitizeDeep } from './sanitize.js';
import { flushAllConversations } from './store.js';

process.on('SIGTERM', () => { try { flushAllConversations(); } catch { /* ignore */ } process.exit(0); });
process.on('SIGINT', () => { try { flushAllConversations(); } catch { /* ignore */ } process.exit(0); });
const PORT = Number(process.env.NEXUS_PORT || process.env.PORT || 8787);
const HOST = process.env.NEXUS_HOST || '0.0.0.0';

loadConfig();
const plugins = new PluginManager({ dir: PLUGINS_DIR, getConfig, workspaceDir: WORKSPACE_DIR });
const mcp = new McpManager(getConfig);

await plugins.loadAll();

const getAccessToken = () => process.env.NEXUS_ACCESS_TOKEN || getConfig().settings.accessToken || '';

function sha(s) {
  return crypto.createHash('sha256').update(String(s)).digest();
}
function safeEqual(a, b) {
  try { return crypto.timingSafeEqual(sha(a), sha(b)); } catch { return false; }
}
function tokenFromRequest(req) {
  const h = req.headers['x-access-token'];
  if (h) return String(h);
  const a = req.headers.authorization;
  if (a && a.startsWith('Bearer ')) return a.slice(7).trim();
  try { return new URL(req.url, 'http://local').searchParams.get('token') || ''; } catch { return ''; }
}
function isAuthorized(req) {
  const t = getAccessToken();
  if (!t) return true;
  return safeEqual(tokenFromRequest(req), t);
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Access-Token');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
// Лог обращений клиентов (в т.ч. через туннели): видно, доходят ли запросы с телефона.
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    try {
      const ua = String(req.headers['user-agent'] || '-').slice(0, 160);
      const host = String(req.headers['x-forwarded-host'] || req.headers.host || '-').slice(0, 100);
      const pathOnly = String(req.originalUrl || '').split('?')[0].slice(0, 160);
      const line = `${new Date().toISOString()} ${req.method} ${pathOnly} ${res.statusCode} ${Date.now() - started}ms host=${host} ip=${req.socket?.remoteAddress || '-'} ua="${ua.replace(/"/g, "'")}"\n`;
      fs.appendFile('/var/log/astral-access.log', line, () => {});
    } catch { /* ignore */ }
  });
  next();
});
app.use(express.json({ limit: '30mb' }));
// Запрещаем управляющие символы (включая U+0000) во всех входящих JSON-данных:
// сохранённая память, настройки, сообщения и результаты инструментов не должны
// содержать символы, из-за которых API моделей отвечает HTTP 400.
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    try { req.body = sanitizeDeep(req.body); } catch { /* ignore */ }
  }
  next();
});

// Подписка на VPN-профили (отдаётся и через публичный туннель, чтобы её можно было
// обновить без VPN и без прямого IP сервера).
app.use('/sub', express.static('/var/www/sub', { index: 'index' }));

// Авторизация для API (кроме health) и WebSocket
app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Требуется ключ доступа', authRequired: true });
  next();
});

app.use('/api', createRoutes({ mcp, plugins, workspaceDir: WORKSPACE_DIR }));

// Возобновляем серверную автономную работу после рестарта, если дедлайн ещё не прошёл
resumeAutowork({ getConfig, mcp, plugins, workspaceDir: WORKSPACE_DIR });

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, req, res, next) => {
  console.error('[error]', req.method, req.originalUrl, '-', err.message);
  if (res.headersSent) return res.end();
  res.status(500).json({ error: err.message || 'Внутренняя ошибка сервера' });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

server.on('upgrade', (req, socket, head) => {
  let url;
  try { url = new URL(req.url, 'http://local'); } catch { socket.destroy(); return; }
  if (url.pathname !== '/ws/ssh') { socket.destroy(); return; }
  if (!isAuthorized(req)) {
    socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => handleSshSocket(ws, url));
});

// Живые SSH-сессии терминала: переживают краткий обрыв WebSocket
// (сворачивание приложения, переключение сети) и отдают пропущенный вывод.
const sshSessions = new Map(); // sessionId -> entry
const SSH_SESSION_GRACE_MS = 120000;
const SSH_BUFFER_LIMIT = 256 * 1024;

function closeSshSession(entry) {
  if (!entry || entry.closed) return;
  entry.closed = true;
  clearTimeout(entry.graceTimer);
  entry.graceTimer = null;
  sshSessions.delete(entry.id);
  try { entry.stream?.end(); } catch { /* ignore */ }
  try { entry.client?.end(); } catch { /* ignore */ }
}

function sshSend(ws, obj) {
  if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); } catch { /* ignore */ } }
}

function sshOnData(entry, d) {
  const buf = Buffer.isBuffer(d) ? d : Buffer.from(d);
  if (!buf.length) return;
  const end = entry.totalBytes + buf.length;
  entry.totalBytes = end;
  entry.buffer.push({ buf, end });
  // Кольцевой буфер вывода: храним последние SSH_BUFFER_LIMIT байт
  let over = entry.totalBytes - entry.bufferStart - SSH_BUFFER_LIMIT;
  while (over > 0 && entry.buffer.length) {
    const first = entry.buffer[0];
    if (first.buf.length <= over) {
      entry.buffer.shift();
      entry.bufferStart = first.end;
      over -= first.buf.length;
    } else {
      entry.buffer[0] = { buf: first.buf.subarray(over), end: first.end };
      entry.bufferStart += over;
      over = 0;
    }
  }
  const ws = entry.ws;
  if (ws && ws.readyState === 1) {
    try { ws.send(JSON.stringify({ type: 'data', data: buf.toString('base64'), seq: end })); } catch { /* ignore */ }
  }
}

function bindSshSocket(ws, entry, replaySince = null) {
  if (entry.ws && entry.ws !== ws) { try { entry.ws.close(); } catch { /* ignore */ } }
  entry.ws = ws;
  if (entry.graceTimer) { clearTimeout(entry.graceTimer); entry.graceTimer = null; }
  let lastPong = Date.now();
  ws.on?.('pong', () => { lastPong = Date.now(); });
  const pingTimer = setInterval(() => {
    if (ws.readyState !== 1) return;
    // Мёртвый сокет (сеть пропала без FIN) рвём, чтобы клиент переподключился к той же сессии
    if (Date.now() - lastPong > 65000) { try { ws.terminate?.(); } catch { try { ws.close(); } catch { /* ignore */ } } return; }
    try { ws.ping(); } catch { /* ignore */ }
  }, 25000);
  pingTimer.unref?.();
  const detach = () => {
    clearInterval(pingTimer);
    if (entry.ws !== ws) return;
    entry.ws = null;
    if (entry.closed) return;
    // Даём клиенту шанс вернуться и продолжить ту же сессию
    entry.graceTimer = setTimeout(() => closeSshSession(entry), SSH_SESSION_GRACE_MS);
    entry.graceTimer.unref?.();
  };
  ws.on('close', detach);
  ws.on('error', detach);
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === 'input' && typeof msg.data === 'string') {
      const buf = Buffer.from(msg.data, 'base64');
      if (entry.sessionReady && entry.stream) { try { entry.stream.write(buf); } catch { /* ignore */ } }
      else if (entry.pendingInput.length < 50) entry.pendingInput.push(buf);
    } else if (msg.type === 'resize' && entry.sessionReady && entry.stream) {
      try { entry.stream.setWindow(Math.max(10, Number(msg.rows) || 30), Math.max(20, Number(msg.cols) || 100)); } catch { /* ignore */ }
    } else if (msg.type === 'disconnect') {
      closeSshSession(entry);
      try { ws.close(); } catch { /* ignore */ }
    }
  });
  sshSend(ws, { type: 'status', status: 'connecting' });
  if (replaySince !== null) {
    // Досылаем только то, что клиент ещё не получил (по байтовому seq)
    const since = Math.max(0, Number(replaySince) || 0);
    for (const ch of entry.buffer) {
      if (ch.end <= since) continue;
      const skip = Math.max(0, since - (ch.end - ch.buf.length));
      const part = skip > 0 ? ch.buf.subarray(skip) : ch.buf;
      sshSend(ws, { type: 'data', data: part.toString('base64'), seq: ch.end });
    }
  }
}

async function handleSshSocket(ws, url) {
  const id = url.searchParams.get('id');
  const serverCfg = getConfig().sshServers.find((s) => s.id === id);
  if (!serverCfg) {
    sshSend(ws, { type: 'status', status: 'error', error: 'SSH-сервер не найден' });
    return ws.close();
  }
  const reqSession = url.searchParams.get('sessionId') || '';
  const since = Number(url.searchParams.get('since') || 0) || 0;
  let entry = reqSession ? sshSessions.get(reqSession) : null;
  if (entry && (entry.serverId !== id || entry.closed)) entry = null;
  if (entry) {
    // Возврат к живой сессии: тот же shell, вывод с места обрыва
    bindSshSocket(ws, entry, since);
    sshSend(ws, { type: 'status', status: 'connected', sessionId: entry.id, resumed: true });
    return;
  }

  entry = {
    id: crypto.randomUUID(), serverId: id, ws: null, sessionReady: false,
    client: null, stream: null, pendingInput: [], buffer: [], bufferStart: 0, totalBytes: 0,
    closed: false, graceTimer: null,
  };
  sshSessions.set(entry.id, entry);
  bindSshSocket(ws, entry, null);
  try {
    const opened = await openShell(serverCfg, {
      cols: Math.max(20, Number(url.searchParams.get('cols')) || 100),
      rows: Math.max(10, Number(url.searchParams.get('rows')) || 30),
    });
    if (entry.closed) { try { opened.stream.end(); opened.client.end(); } catch { /* ignore */ } return; }
    entry.client = opened.client;
    entry.stream = opened.stream;
    entry.sessionReady = true;
    const onData = (d) => sshOnData(entry, d);
    entry.stream.on('data', onData);
    entry.stream.stderr?.on('data', onData);
    entry.stream.on('error', (e) => { sshSend(entry.ws, { type: 'status', status: 'error', error: e.message || String(e) }); });
    entry.stream.on('close', () => {
      if (entry.closed) return;
      sshSend(entry.ws, { type: 'status', status: 'disconnected' });
      closeSshSession(entry);
      try { entry.ws?.close(); } catch { /* ignore */ }
    });
    entry.client.on('error', (e) => { sshSend(entry.ws, { type: 'status', status: 'error', error: e.message || String(e) }); });
    sshSend(entry.ws, { type: 'status', status: 'connected', sessionId: entry.id });
    for (const buf of entry.pendingInput.splice(0)) {
      try { entry.stream.write(buf); } catch { /* ignore */ }
    }
  } catch (e) {
    sshSend(entry.ws, { type: 'status', status: 'error', error: e.message || String(e) });
    closeSshSession(entry);
    try { entry.ws?.close(); } catch { /* ignore */ }
  }
}

server.listen(PORT, HOST, () => {
  const addrs = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) addrs.push(a.address);
  }
  console.log(`\n  Astral AI запущен`);
  console.log(`  Локально:   http://localhost:${PORT}`);
  for (const a of addrs) console.log(`  В сети:     http://${a}:${PORT}   (для APK и других устройств)`);
  console.log(`  Данные:     ${DATA_DIR}`);
  console.log(`  Плагины:    ${PLUGINS_DIR}`);
  console.log(`  Workspace:  ${WORKSPACE_DIR}`);
  if (getAccessToken()) console.log('  Авторизация: включена (ключ доступа)');
  else console.log('  Авторизация: выключена (рекомендуется задать ключ доступа в настройках при работе в общей сети)\n');
  // Автоподключение MCP-серверов в фоне
  mcp.startAuto().catch((e) => console.error('[mcp] auto-start:', e.message));
});

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\nЗавершение работы…');
  for (const entry of [...sshSessions.values()]) closeSshSession(entry);
  try { await mcp.stopAll(); } catch { /* ignore */ }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
