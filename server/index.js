import express from 'express';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { loadConfig, getConfig, saveConfig, PUBLIC_DIR, PLUGINS_DIR, WORKSPACE_DIR, DATA_DIR } from './config.js';
import { PluginManager } from './plugins.js';
import { McpManager } from './mcp.js';
import { createRoutes } from './routes.js';
import { resumeAutowork } from './autowork.js';
import { openShell } from './ssh.js';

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
app.use(express.json({ limit: '30mb' }));

// Авторизация для API (кроме health) и WebSocket
app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Требуется ключ доступа', authRequired: true });
  next();
});

app.use('/api', createRoutes({ mcp, plugins, workspaceDir: WORKSPACE_DIR }));

// Возобновляем серверную автономную работу после рестарта, если дедлайн ещё не прошёл
resumeAutowork({ getConfig, mcp, plugins, workspaceDir: WORKSPACE_DIR });

app.use(express.static(PUBLIC_DIR, { etag: true, maxAge: 0, index: 'index.html' }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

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

async function handleSshSocket(ws, url) {
  const id = url.searchParams.get('id');
  const serverCfg = getConfig().sshServers.find((s) => s.id === id);
  const sendRaw = (obj) => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  if (!serverCfg) {
    sendRaw({ type: 'status', status: 'error', error: 'SSH-сервер не найден' });
    return ws.close();
  }

  let session = null;
  let closed = false;
  let sessionReady = false;
  const pendingInput = [];

  const cleanup = () => {
    if (closed) return;
    closed = true;
    try { session?.stream?.end(); } catch { /* ignore */ }
    try { session?.client?.end(); } catch { /* ignore */ }
    clearInterval(pingTimer);
  };
  const pingTimer = setInterval(() => { if (ws.readyState === 1) { try { ws.ping(); } catch { /* ignore */ } } }, 25000);

  ws.on('close', cleanup);
  ws.on('error', cleanup);
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === 'input' && typeof msg.data === 'string') {
      const buf = Buffer.from(msg.data, 'base64');
      if (sessionReady && session) { try { session.stream.write(buf); } catch { /* ignore */ } }
      else if (pendingInput.length < 50) pendingInput.push(buf);
    } else if (msg.type === 'resize' && sessionReady && session) {
      try { session.stream.setWindow(Math.max(10, Number(msg.rows) || 30), Math.max(20, Number(msg.cols) || 100)); } catch { /* ignore */ }
    } else if (msg.type === 'disconnect') {
      cleanup();
      try { ws.close(); } catch { /* ignore */ }
    }
  });

  sendRaw({ type: 'status', status: 'connecting' });
  try {
    session = await openShell(serverCfg, {
      cols: Math.max(20, Number(url.searchParams.get('cols')) || 100),
      rows: Math.max(10, Number(url.searchParams.get('rows')) || 30),
    });
  } catch (e) {
    sendRaw({ type: 'status', status: 'error', error: e.message || String(e) });
    cleanup();
    return ws.close();
  }
  if (closed) { cleanup(); return; }

  sessionReady = true;
  sendRaw({ type: 'status', status: 'connected' });

  const onData = (d) => sendRaw({ type: 'data', data: Buffer.from(d).toString('base64') });
  session.stream.on('data', onData);
  session.stream.stderr?.on('data', onData);
  session.stream.on('close', () => {
    if (closed) return;
    sendRaw({ type: 'status', status: 'disconnected' });
    cleanup();
    try { ws.close(); } catch { /* ignore */ }
  });
  session.client.on('error', (e) => {
    sendRaw({ type: 'status', status: 'error', error: e.message || String(e) });
  });
  for (const buf of pendingInput.splice(0)) {
    try { session.stream.write(buf); } catch { /* ignore */ }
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
  try { await mcp.stopAll(); } catch { /* ignore */ }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
