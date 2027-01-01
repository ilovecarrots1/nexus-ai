// Astral AI — клиент. Работает и в браузере (same-origin), и в APK (подключение к серверу Astral по URL).
import { marked } from '/vendor/marked.esm.js';

/* ============================================================
 *  Иконки
 * ============================================================ */
const ICONS = {
  logo: '<path d="M5 19V5l14 14V5"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4"/><circle cx="12" cy="3" r="1"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  command: '<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>',
  paperclip: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
  'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
  'arrow-left': '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z"/>',
  puzzle: '<path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
  play: '<polygon points="6 4 20 12 6 20"/>' + '',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  erase: '<path d="M20 20H7L3 16a2 2 0 0 1 0-2.83l9.17-9.17a2 2 0 0 1 2.83 0l6 6a2 2 0 0 1 0 2.83L13 20"/><line x1="8" y1="20" x2="18" y2="10"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
};

function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]:not([data-icon-done])').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
    el.dataset.iconDone = '1';
  });
}

/* ============================================================
 *  Утилиты
 * ============================================================ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const KEEP = '__KEEP__';
const CLEAR = '__CLEAR__';
const SECRET_MASK = '••••••••';
const uid = () => Math.random().toString(36).slice(2, 10);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDur(ms) {
  if (ms == null) return '';
  if (ms < 1000) return `${ms} мс`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} с`;
  return `${Math.floor(ms / 60000)} мин ${Math.round((ms % 60000) / 1000)} с`;
}
function relTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const yest = new Date(now); yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'вчера';
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: '2-digit' });
}
function prettyArgs(a) {
  if (a === undefined || a === null) return '{}';
  if (typeof a === 'string') { try { return JSON.stringify(JSON.parse(a), null, 2); } catch { return a; } }
  try { return JSON.stringify(a, null, 2); } catch { return String(a); }
}
function normalizeServerUrl(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  return s.replace(/\/+$/, '');
}
function isNativePlatform() {
  try { return Boolean(window.Capacitor?.isNativePlatform?.()); } catch { return false; }
}

/* ---------- Прямое SSH-подключение (нативный плагин SshTunnel в APK) ---------- */
const DEFAULT_SSH_START = 'cd ~/nexus-ai && (nohup node server/index.js >> ~/nexus-ai.log 2>&1 </dev/null &)';
function sshPluginAvailable() {
  const cap = window.Capacitor;
  if (!cap || !isNativePlatform()) return false;
  return typeof cap.nativePromise === 'function' || Boolean(cap.Plugins?.SshTunnel);
}
async function sshNative(method, options = {}) {
  const cap = window.Capacitor;
  if (!cap || !isNativePlatform()) throw new Error('Прямое SSH-подключение доступно в Android-приложении. В браузере используйте вкладку «IP : порт».');
  if (typeof cap.nativePromise === 'function') return cap.nativePromise('SshTunnel', method, options);
  if (cap.Plugins?.SshTunnel?.[method]) return cap.Plugins.SshTunnel[method](options);
  throw new Error('SSH-модуль недоступен в этой сборке приложения');
}

/* ---------- Нативный мост Astral (уведомления, фоновый сервис, управление устройством) ---------- */
function astralNativeAvailable() {
  const cap = window.Capacitor;
  if (!cap || !isNativePlatform()) return false;
  if (typeof cap.nativePromise === 'function') return true;
  return Boolean(cap.Plugins?.AstralNative && (cap.Plugins.AstralNative.bridgeStatus || cap.Plugins.AstralNative.getDeviceId));
}
async function astralNative(method, options = {}) {
  const cap = window.Capacitor;
  if (!astralNativeAvailable()) throw new Error('Нативный модуль Astral доступен только в Android-приложении');
  if (typeof cap.nativePromise === 'function') return cap.nativePromise('AstralNative', method, options);
  if (cap.Plugins?.AstralNative?.[method]) return cap.Plugins.AstralNative[method](options);
  throw new Error('Нативный модуль Astral недоступен в этой сборке приложения');
}
function haptic(type = "light") {
  try {
    if (astralNativeAvailable()) { astralNative("haptic", { type }).catch(() => {}); return; }
    if (navigator.vibrate) navigator.vibrate(type === "heavy" ? 25 : type === "medium" ? 15 : 8);
  } catch { /* ignore */ }
}
function getBridgeEnabled() {
  try { return localStorage.getItem('nexus.bridgeEnabled') !== '0'; } catch { return true; }
}
function setBridgeEnabled(v) {
  try { localStorage.setItem('nexus.bridgeEnabled', v ? '1' : '0'); } catch { /* ignore */ }
}
function getSshConfig() {
  try { const v = JSON.parse(localStorage.getItem('nexus.ssh') || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function saveSshConfig(cfg) { try { localStorage.setItem('nexus.ssh', JSON.stringify(cfg)); } catch { /* ignore */ } }
function parseSshTarget(raw, fallbackPort = 22) {
  let s = String(raw || '').trim();
  if (!s) return { host: '', username: 'root', port: Number(fallbackPort) || 22 };
  s = s.replace(/^ssh\s+/i, '').replace(/^ssh:\/\//i, '');
  let user = 'root';
  let port = Number(fallbackPort) || 22;
  const mPort = s.match(/(?:^|\s)-p\s+(\d+)/);
  if (mPort) { port = Number(mPort[1]) || port; s = s.replace(mPort[0], ' ').trim(); }
  const mUser = s.match(/(?:^|\s)-l\s+([^\s]+)/);
  if (mUser) { user = mUser[1] || user; s = s.replace(mUser[0], ' ').trim(); }
  let host = s.split(/\s+/)[0] || '';
  if (host.includes('@')) { const i = host.lastIndexOf('@'); user = host.slice(0, i) || user; host = host.slice(i + 1); }
  if (host.startsWith('[')) {
    const end = host.indexOf(']');
    if (end > 0) { const rest = host.slice(end + 1); host = host.slice(1, end); if (rest.startsWith(':')) port = Number(rest.slice(1)) || port; }
  } else if (host.includes(':') && host.split(':').length === 2) {
    const [h, p] = host.split(':');
    host = h; port = Number(p) || port;
  }
  return { host: host || '', username: user || 'root', port };
}
function setSshAuth(auth) {
  state.sshAuth = auth === 'key' ? 'key' : 'password';
  $('#ssh-auth-password-btn')?.classList.toggle('active', state.sshAuth === 'password');
  $('#ssh-auth-key-btn')?.classList.toggle('active', state.sshAuth === 'key');
  $('#ssh-auth-password-pane')?.classList.toggle('hidden', state.sshAuth !== 'password');
  $('#ssh-auth-key-pane')?.classList.toggle('hidden', state.sshAuth !== 'key');
}
function setServerMode(mode) {
  const m = mode === 'url' ? 'url' : 'ssh';
  state.serverMode = m;
  $('#server-mode-ssh')?.classList.toggle('active', m === 'ssh');
  $('#server-mode-url')?.classList.toggle('active', m === 'url');
  $('#server-mode-ssh-pane')?.classList.toggle('hidden', m !== 'ssh');
  $('#server-mode-url-pane')?.classList.toggle('hidden', m !== 'url');
  const hint = $('#server-screen-hint');
  if (hint) {
    hint.innerHTML = m === 'ssh'
      ? 'Сервер запускается автоматически по SSH, если ещё не работает. Нужен SSH-доступ к машине с Astral и установленный там Node.js.'
      : 'Запуск сервера вручную: <code>cd nexus-ai &amp;&amp; npm start</code>. Убедитесь, что телефон и сервер в одной сети.';
  }
  try { localStorage.setItem('nexus.serverMode', m); } catch { /* ignore */ }
}
function fillServerScreenForm() {
  const cfg = getSshConfig();
  const target = $('#ssh-target-input');
  if (target) target.value = cfg.target || (cfg.host ? `${cfg.username || 'root'}@${cfg.host}` : '');
  if ($('#ssh-port-input')) $('#ssh-port-input').value = cfg.port || 22;
  if ($('#ssh-password-input')) $('#ssh-password-input').value = cfg.password || '';
  if ($('#ssh-key-input')) $('#ssh-key-input').value = cfg.privateKey || '';
  if ($('#ssh-passphrase-input')) $('#ssh-passphrase-input').value = cfg.passphrase || '';
  if ($('#ssh-remote-port-input')) $('#ssh-remote-port-input').value = cfg.remotePort || 8787;
  if ($('#ssh-start-command-input')) $('#ssh-start-command-input').value = cfg.startCommand ?? DEFAULT_SSH_START;
  setSshAuth(cfg.auth === 'key' ? 'key' : 'password');
  const urlInput = $('#server-url-input');
  if (urlInput && !urlInput.value) urlInput.value = state.serverBase || (isNativePlatform() ? '' : location.origin);
  const tokInput = $('#server-token-input');
  if (tokInput) tokInput.value = state.token || '';
}
function readSshForm() {
  const parsed = parseSshTarget($('#ssh-target-input')?.value || '', $('#ssh-port-input')?.value || 22);
  const auth = state.sshAuth === 'key' ? 'key' : 'password';
  return {
    target: ($('#ssh-target-input')?.value || '').trim(),
    host: parsed.host,
    username: parsed.username,
    port: parsed.port,
    auth,
    password: auth === 'password' ? ($('#ssh-password-input')?.value || '') : '',
    privateKey: auth === 'key' ? ($('#ssh-key-input')?.value || '') : '',
    passphrase: auth === 'key' ? ($('#ssh-passphrase-input')?.value || '') : '',
    remotePort: Number($('#ssh-remote-port-input')?.value) || 8787,
    startCommand: $('#ssh-start-command-input')?.value ?? DEFAULT_SSH_START,
  };
}
async function connectSshTunnel(cfg) {
  const res = await sshNative('connect', {
    host: cfg.host,
    port: Number(cfg.port) || 22,
    username: cfg.username || 'root',
    password: cfg.auth === 'key' ? '' : (cfg.password || ''),
    privateKey: cfg.auth === 'key' ? (cfg.privateKey || '') : '',
    passphrase: cfg.auth === 'key' ? (cfg.passphrase || '') : '',
    remoteHost: '127.0.0.1',
    remotePort: Number(cfg.remotePort) || 8787,
    startCommand: cfg.startCommand ?? DEFAULT_SSH_START,
    timeoutMs: 15000,
  });
  const localPort = Number(res?.localPort);
  if (!localPort) throw new Error('SSH-туннель не создан');
  state.serverBase = `http://127.0.0.1:${localPort}`;
  state.sshHost = cfg.target || `${cfg.username || 'root'}@${cfg.host}`;
  state.sshActive = true;
  return res;
}
async function stopSshTunnel() {
  if (!state.sshActive || !sshPluginAvailable()) { state.sshActive = false; state.sshHost = ''; return; }
  try { await sshNative('disconnect', {}); } catch { /* ignore */ }
  state.sshActive = false;
  state.sshHost = '';
}
function downloadText(name, text, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 500);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ============================================================
 *  Состояние
 * ============================================================ */
const state = {
  workUntil: null, // автономная работа: timestamp дедлайна (UTC) или null
  workTimer: null,
  serverBase: localStorage.getItem('nexus.serverUrl') || '',
  serverMode: localStorage.getItem('nexus.serverMode') || '',
  sshAuth: 'password',
  sshHost: '',
  sshActive: false,
  token: localStorage.getItem('nexus.token') || '',
  data: null,
  tools: [],
  conversations: [],
  current: null,
  currentModel: null,
  streaming: false,
  abortController: null,
  abortRequested: false,
  live: null, // { segments: [], draft: {...} }
  liveStatus: null, // живой статус хода от сервера: { status, toolName, detail, since, step }
  processes: [], // активные и недавние процессы/оболочки
  liveAttach: null, // переподключение к ходу: { convId, abort, token }
  runToken: 0, // владелец текущего живого соединения (защита от гонки finally)
  resumeBusy: false, lastResumeAt: 0,
  renderLimit: 16, // сколько последних блоков истории рисуем (остальное — по кнопке)
  finalStatus: null, // краткий финальный статус («Готово · N шагов»), показывается ~6 с
  turnStartedAt: null,
  approvals: [],
  activeApproval: null,
  popover: null,
  pendingAttachments: [],
  codeStore: new Map(),
  ui: { openTools: new Set(), closedTools: new Set(), openRuns: new Set(), msgChunks: new Map(), msgFull: new Set() },
  toolStore: new Map(),
  stickBottom: true,
  term: null, fit: null, termWs: null, termConnected: false, termServerId: null, termSelected: null, termDecoder: null,
  termPending: [], termOffset: 0, termSessionId: null, termWanted: false, termReconnectTries: 0, termReconnectTimer: null,
  search: '',
  searchRemote: { q: '', results: [], loading: false, error: false },
  searchSeq: 0,
  searchTimer: null,
  connected: false,
  // уведомления и нативный мост
  notifySince: null,
  notifyTimer: null,
  notifyPolling: false,
  notifyPerm: 'unknown',
  nativeStatus: null,
  deviceState: null,
  deviceCommands: [],
  deviceLastResult: null,
  nativeCmdResult: null,
  rootResult: null,
  modelStats: null,
  settingsMemEdit: null,
};

/* ============================================================
 *  API и подключение к серверу
 * ============================================================ */
function apiUrl(p) { return (state.serverBase || '') + p; }

async function api(path, { method = 'GET', body, signal, timeoutMs = 30000 } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers['X-Access-Token'] = state.token;
  const ctrl = signal ? null : new AbortController();
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  let res;
  try {
    res = await fetch(apiUrl(path), { method, headers, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined, signal: signal || ctrl?.signal });
  } catch (e) {
    if (timer) clearTimeout(timer);
    if (e.name === 'AbortError') throw new Error('Сервер не ответил вовремя');
    throw new Error('Нет связи с сервером Astral. Проверьте адрес сервера и сеть.');
  }
  if (timer) clearTimeout(timer);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  if (res.status === 401) {
    const err = new Error(json?.error || 'Требуется ключ доступа');
    err.authRequired = true;
    throw err;
  }
  if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
  return json;
}

function showServerScreen(errorMsg) {
  const scr = $('#server-screen');
  const wasHidden = scr.classList.contains('hidden');
  scr.classList.remove('hidden');
  if (wasHidden) {
    fillServerScreenForm();
    const mode = state.serverMode || localStorage.getItem('nexus.serverMode') || (isNativePlatform() ? 'ssh' : 'url');
    setServerMode(mode);
  }
  const errEl = $('#server-screen-error');
  if (errorMsg) { errEl.textContent = errorMsg; errEl.classList.remove('hidden'); } else errEl.classList.add('hidden');
}
function hideServerScreen() { $('#server-screen').classList.add('hidden'); }

async function resumeAfterBackground() {
  // Вкладка/приложение снова активно: сверяемся с сервером. Ход живёт на сервере,
  // поэтому после сна/сворачивания мы либо переподключаемся к нему, либо забираем финал.
  if (state.resumeBusy) return;
  const now = Date.now();
  if (now - state.lastResumeAt < 700) return;
  state.resumeBusy = true;
  state.lastResumeAt = now;
  try {
    await api('/api/health', { timeoutMs: 6000 });
    updateServerPill(true);
    const wasAway = state.backgroundDrop || state.networkPaused;
    state.backgroundDrop = false;
    state.networkPaused = false;
    syncWorkStatus();
    if (isNativePlatform()) {
      syncNativeBridge().catch(() => {});
      checkPendingConversation().catch(() => {});
    } else {
      pollBrowserNotifications();
    }
    const conv = state.current;
    if (!conv) return;
    let st = null;
    try { st = await api(`/api/chat/status?conversationId=${encodeURIComponent(conv.id)}`, { timeoutMs: 6000 }); } catch { return; }
    if (state.current?.id !== conv.id) return;
    if (Array.isArray(st?.processes)) { state.processes = st.processes; updateProcBar(); }
    let info = st?.stream || null;
    if (!info?.active && state.streaming) {
      // Ход мог стартовать в тот же момент — короткая перепроверка
      await sleep(450);
      if (state.current?.id !== conv.id) return;
      try { st = await api(`/api/chat/status?conversationId=${encodeURIComponent(conv.id)}`, { timeoutMs: 6000 }); } catch { /* ignore */ }
      info = st?.stream || null;
    }
    if (info?.active) {
      const attached = state.liveAttach?.convId === conv.id;
      if (!attached || wasAway) {
        // Переподключаемся: сервер отдаст весь буфер событий хода с начала
        attachToRun(conv.id, info);
      }
      return;
    }
    if (state.streaming) {
      // Ход завершился, пока вкладка спала или сеть пропадала — показываем сохранённый ответ
      detachLiveUI();
      updateStreamingUI();
      showFinalStatus('Готово', 'done', 'check');
      try { await reloadCurrentConversation(); } catch { /* ignore */ }
      loadConversations().catch(() => {});
      return;
    }
    if (wasAway) {
      // Ничего не идёт: проверяем, не изменился ли чат (автономка / другое устройство)
      try {
        const { conversations } = await api('/api/conversations', { timeoutMs: 8000 });
        state.conversations = conversations || state.conversations;
        renderConvList();
        const entry = state.conversations.find((c) => c.id === conv.id);
        if (!entry || entry.updatedAt !== conv.updatedAt) await reloadCurrentConversation();
      } catch { /* ignore */ }
    }
  } catch {
    updateServerPill(false);
  } finally {
    state.resumeBusy = false;
  }
}

/* ============================================================
 *  Уведомления, звук и нативный фоновый мост
 * ============================================================ */
function notifySettings() {
  const n = state.data?.settings?.notifications || {};
  const ev = n.events || {};
  return {
    enabled: n.enabled !== false,
    sound: ['chime', 'system', 'none'].includes(n.sound) ? n.sound : 'chime',
    notifyWhenOpen: Boolean(n.notifyWhenOpen),
    hideText: Boolean(n.hideText),
    events: {
      answer: ev.answer !== false,
      error: ev.error !== false,
      approval: ev.approval !== false,
      autowork: ev.autowork !== false,
    },
  };
}

let astralAudioCtx = null;
/** Мягкий двухнотный звон A5→E6 (как в нативном канале astral_chime). */
function playChime() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!astralAudioCtx) astralAudioCtx = new AC();
    if (astralAudioCtx.state === 'suspended') astralAudioCtx.resume().catch(() => {});
    const now = astralAudioCtx.currentTime;
    const master = astralAudioCtx.createGain();
    master.gain.value = 0.5;
    master.connect(astralAudioCtx.destination);
    const notes = [
      { freq: 880.0, at: 0, dur: 0.55, gain: 0.34 },
      { freq: 1318.51, at: 0.16, dur: 0.62, gain: 0.32 },
    ];
    for (const n of notes) {
      const osc = astralAudioCtx.createOscillator();
      const g = astralAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.at);
      g.gain.setValueAtTime(0.0001, now + n.at);
      g.gain.exponentialRampToValueAtTime(n.gain, now + n.at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.dur);
      osc.connect(g);
      g.connect(master);
      osc.start(now + n.at);
      osc.stop(now + n.at + n.dur + 0.03);
    }
    setTimeout(() => { try { master.disconnect(); } catch { /* ignore */ } }, 1400);
  } catch { /* звук не критичен */ }
}

async function refreshNotifyPermission() {
  if (astralNativeAvailable()) {
    try {
      const r = await astralNative('notificationPermissionState');
      state.notifyPerm = r?.granted ? 'granted' : 'default';
      return state.notifyPerm;
    } catch { /* fallback ниже */ }
  }
  if (typeof Notification === 'undefined') state.notifyPerm = 'unsupported';
  else state.notifyPerm = Notification.permission || 'default';
  return state.notifyPerm;
}

async function requestNotifyPermission() {
  if (astralNativeAvailable()) {
    try {
      const r = await astralNative('requestNotificationPermission');
      state.notifyPerm = r?.granted ? 'granted' : 'denied';
      return state.notifyPerm;
    } catch (e) {
      toast('Не удалось запросить разрешение: ' + (e.message || e), 'err', 4000);
      return state.notifyPerm;
    }
  }
  if (typeof Notification !== 'undefined' && Notification.requestPermission) {
    try { state.notifyPerm = await Notification.requestPermission(); } catch { state.notifyPerm = Notification.permission || 'denied'; }
  } else state.notifyPerm = 'unsupported';
  return state.notifyPerm;
}

function showBrowserNotification(item) {
  const ns = notifySettings();
  const title = item.title || 'Astral';
  const body = ns.hideText ? 'Новое уведомление Astral' : (item.body || '');
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      const n = new Notification(title, {
        body,
        tag: `astral-${item.seq || Date.now()}`,
        silent: ns.sound === 'chime' || ns.sound === 'none',
      });
      n.onclick = () => {
        try { window.focus(); } catch { /* ignore */ }
        if (item.conversationId) openConversation(item.conversationId).catch(() => {});
        try { n.close(); } catch { /* ignore */ }
      };
    } catch { /* некоторые браузеры запрещают конструктор */ }
  }
}

function deliverBrowserNotification(item, { forceSound = false } = {}) {
  if (!item) return;
  const ns = notifySettings();
  const type = item.type || 'info';
  if (ns.enabled && ns.events && ns.events[type] === false) return;
  const convId = item.conversationId || null;
  const appVisible = document.visibilityState !== 'hidden';
  const sameConv = Boolean(convId && state.current && convId === state.current.id);
  const suppressed = ns.enabled && appVisible && !ns.notifyWhenOpen && (!convId || sameConv);
  if (suppressed && !forceSound) return;
  const soundAllowed = item.sound !== 0 && item.sound !== false && item.sound !== 'none';
  if (ns.enabled && soundAllowed && ns.sound !== 'none') {
    if (ns.sound === 'chime') playChime();
    else if (ns.sound === 'system' && !(typeof Notification !== 'undefined' && Notification.permission === 'granted' && !appVisible)) playChime();
  }
  // В открытом чате при notifyWhenOpen озвучиваем ответ, но не дублируем его системным уведомлением
  const skipOsNotification = appVisible && sameConv;
  if (ns.enabled && !forceSound && !skipOsNotification) showBrowserNotification(item);
}

async function pollBrowserNotifications() {
  if (isNativePlatform() || state.notifyPolling || !state.connected) return;
  state.notifyPolling = true;
  try {
    if (state.notifySince === null) {
      const r = await api('/api/notifications/recent?limit=1', { timeoutMs: 8000 });
      state.notifySince = Number(r?.seq) || 0;
      return;
    }
    const r = await api(`/api/notifications?since=${state.notifySince}&limit=50`, { timeoutMs: 10000 });
    const seq = Number(r?.seq) || 0;
    if (seq < state.notifySince) state.notifySince = seq;
    const items = Array.isArray(r?.items) ? r.items : [];
    for (const item of items) {
      if (!item) continue;
      const iseq = Number(item.seq) || 0;
      if (iseq > state.notifySince) state.notifySince = iseq;
      deliverBrowserNotification(item);
    }
  } catch { /* сеть недоступна — попробуем на следующем тике */ } finally {
    state.notifyPolling = false;
  }
}

function startNotifyPolling() {
  if (isNativePlatform()) return;
  if (state.notifyTimer) clearInterval(state.notifyTimer);
  state.notifyTimer = setInterval(() => { pollBrowserNotifications(); }, 4000);
  pollBrowserNotifications();
}

async function testNotificationSound() {
  const ns = notifySettings();
  const sound = $('#nf-sound')?.value || ns.sound;
  const hideText = Boolean($('#nf-hideText')?.checked);
  if (astralNativeAvailable()) {
    try {
      await astralNative('notify', {
        title: 'Astral',
        body: 'Проверка уведомления и звука',
        type: 'answer',
        sound,
        hideText,
        conversationId: state.current?.id || '',
      });
      toast('Тестовое уведомление отправлено', 'ok', 2200);
      return;
    } catch (e) { toast('Не удалось показать уведомление: ' + (e.message || e), 'err', 4000); }
  }
  if (sound === 'chime' || sound === 'system') playChime();
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try { new Notification('Astral', { body: hideText ? 'Новое уведомление Astral' : 'Проверка уведомления и звука', tag: 'astral-test' }); } catch { /* ignore */ }
  }
  toast(sound === 'none' ? 'Звук отключён — проверьте настройки канала' : 'Звук и уведомление проверены', 'ok', 2200);
}

/** Синхронизация настроек и запуск фонового моста в APK. */
async function syncNativeBridge({ restart = false } = {}) {
  if (!astralNativeAvailable()) return null;
  try {
    const ns = notifySettings();
    const url = (state.serverBase || '').trim();
    const connected = state.connected && Boolean(url) && Boolean(state.data);
    const enabled = getBridgeEnabled();
    const baseOpts = {
      appVisible: document.visibilityState !== 'hidden',
      visibleConversation: state.current?.id || '',
      notificationsEnabled: ns.enabled,
      deviceControlEnabled: state.data?.settings?.deviceControlEnabled !== false,
      sound: ns.sound,
      hideText: ns.hideText,
      notifyWhenOpen: ns.notifyWhenOpen,
    };
    try { await astralNative('configure', baseOpts); } catch { /* ignore */ }
    if (!connected || !enabled) {
      if (!enabled) { try { await astralNative('stopBridge', {}); } catch { /* ignore */ } }
      const st = await astralNative('bridgeStatus', {}).catch(() => null);
      state.nativeStatus = st || state.nativeStatus;
      return state.nativeStatus;
    }
    // При смене сервера/ключа или явном перезапуске перезапускаем сервис
    const prev = state.nativeStatus;
    const needStart = restart || !prev?.running || prev.url !== url || !prev.hasToken;
    if (needStart) {
      await astralNative('startBridge', {
        ...baseOpts,
        url,
        token: state.token || '',
      });
    }
    const st = await astralNative('bridgeStatus', {}).catch(() => null);
    if (st) state.nativeStatus = st;
    return state.nativeStatus;
  } catch { return state.nativeStatus; }
}

async function checkPendingConversation() {
  if (!astralNativeAvailable() || !state.connected) return;
  try {
    const r = await astralNative('getPendingConversation', {});
    const id = r?.conversationId;
    if (id) {
      const exists = state.conversations.some((c) => c.id === id);
      if (exists) await openConversation(id);
      else {
        // чат мог быть создан после загрузки списка — обновим список
        await loadConversations();
        if (state.conversations.some((c) => c.id === id)) await openConversation(id);
      }
    }
  } catch { /* ignore */ }
}

function updateServerPill(ok) {
  const dot = $('#server-dot');
  const text = $('#server-pill-text');
  if (!dot || !text) return;
  dot.className = 'dot ' + (ok ? 'ok' : 'err');
  const sshLabel = state.sshHost ? `${state.sshHost} · SSH` : 'SSH';
  const label = state.serverMode === 'ssh' ? sshLabel
    : (state.serverBase ? state.serverBase.replace(/^https?:\/\//i, '') : (location.host || 'локальный сервер'));
  text.textContent = ok ? label : `${label} — нет связи`;
}

async function refreshState() {
  const [st, tl] = await Promise.all([api('/api/state'), api('/api/tools')]);
  state.data = st;
  state.tools = tl.tools || [];
  state.connected = true;
  updateServerPill(true);
  renderModelsButton();
  renderToolsChip();
  renderToolsPanel();
  populateTermSelect();
  updateConvAutoApprove();
  hydrateIcons();
}

async function connectAndLoad() {
  await api('/api/health', { timeoutMs: 8000 });
  await refreshState();
  await loadConversations();
  hideServerScreen();
  // тема с сервера (если ещё не задана локально)
  if (state.data.settings?.theme && !localStorage.getItem('nexus.theme')) applyTheme(state.data.settings.theme);
  if (state.current && state.conversations.some((c) => c.id === state.current.id)) {
    await openConversation(state.current.id);
  } else {
    const last = localStorage.getItem('nexus.lastConv');
    const target = state.conversations.find((c) => c.id === last) || state.conversations[0];
    if (target) await openConversation(target.id);
    else await newChat();
  }
  // уведомления, фоновый мост и переход из уведомления
  refreshNotifyPermission().catch(() => {});
  if (isNativePlatform()) {
    state.nativeStatus = null;
    syncNativeBridge({ restart: true }).catch(() => {});
    checkPendingConversation().catch(() => {});
  } else {
    state.notifySince = null;
    startNotifyPolling();
    setTimeout(() => { pollBrowserNotifications(); }, 1200);
  }
}

/* ============================================================
 *  Тема
 * ============================================================ */
function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  const link = $('#hljs-theme');
  if (link) link.href = t === 'light' ? '/vendor/hljs-github.min.css' : '/vendor/hljs-github-dark.min.css';
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'light' ? '#f5f5f6' : '#131316');
  const btn = $('#btn-theme-toggle');
  if (btn) { btn.innerHTML = icon(t === 'light' ? 'moon' : 'sun'); btn.title = t === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'; }
  const hc = $('#hc-theme');
  if (hc) { const ic = hc.querySelector('span[data-icon]'); if (ic) { const n = t === 'light' ? 'moon' : 'sun'; ic.dataset.icon = n; ic.innerHTML = icon(n); } }
  try { localStorage.setItem('nexus.theme', t); } catch { /* ignore */ }
}
function setTheme(theme, { silent = false } = {}) {
  const next = theme === 'light' ? 'light' : 'dark';
  if (document.documentElement.dataset.theme === next) return;
  applyTheme(next);
  rethemeMermaid().catch(() => {});
  const s = state.data?.settings;
  if (s) { s.theme = next; api('/api/settings', { method: 'PATCH', body: JSON.stringify({ theme: next }) }).catch(() => {}); }
  if (!silent) toast(next === 'light' ? 'Светлая тема' : 'Тёмная тема', 'ok', 1500);
}
function toggleTheme() {
  haptic('light');
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
}

/* ============================================================
 *  Markdown и обогащение контента (код, кнопки)
 * ============================================================ */
function renderMarkdown(text) {
  try {
    const html = marked.parse(String(text ?? ''), { gfm: true, breaks: true });
    return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
  } catch {
    return `<p>${esc(text)}</p>`;
  }
}

/* ============================================================
 *  Mermaid-диаграммы: блоки ```mermaid рендерятся в схемы
 *  (flowchart, mindmap, sequence, gantt, timeline и т.д.)
 * ============================================================ */
let mermaidSeq = 0;
function mermaidTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'default' : 'dark';
}
// Ленивый рендер mermaid: диаграммы строятся только когда блок близко к экрану,
// а не все сразу (в длинных чатах их десятки — это главный источник фризов).
let mermaidIO = null;
const mermaidQueue = [];
let mermaidBusy = false;
let mermaidLoading = null;
// mermaid.min.js весит 3.5 МБ — грузим только когда на экране реально есть диаграмма
function ensureMermaid() {
  if (window.mermaid) return Promise.resolve(window.mermaid);
  if (!mermaidLoading) {
    mermaidLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/vendor/mermaid.min.js';
      s.onload = () => resolve(window.mermaid);
      s.onerror = () => { mermaidLoading = null; reject(new Error('Не удалось загрузить mermaid')); };
      document.head.appendChild(s);
    });
  }
  return mermaidLoading;
}
function queueMermaidRender(code) {
  if (!code?.isConnected) return;
  mermaidQueue.push(code);
  if (mermaidBusy) return;
  mermaidBusy = true;
  setTimeout(processMermaidQueue, 0);
}
async function processMermaidQueue() {
  if (mermaidQueue.length && !window.mermaid) {
    const loaded = await ensureMermaid().catch(() => null);
    if (!loaded) { mermaidBusy = false; return; }
  }
  while (mermaidQueue.length) {
    const code = mermaidQueue.shift();
    const pre = code?.closest?.('pre');
    if (!code?.isConnected || !pre) continue;
    const src = code.textContent || '';
    if (!src.trim()) continue;
    const mm = window.mermaid;
    if (!mm) break;
    try { mm.initialize({ startOnLoad: false, theme: mermaidTheme(), securityLevel: 'strict', fontFamily: 'inherit' }); } catch { /* ignore */ }
    const id = 'mm-' + (++mermaidSeq);
    try {
      const { svg } = await mm.render(id, src);
      const wrap = document.createElement('div');
      wrap.className = 'mermaid-diagram';
      wrap.dataset.mmd = encodeURIComponent(src);
      wrap.innerHTML = svg;
      pre.replaceWith(wrap);
    } catch { pre.classList.add('mermaid-error'); }
  }
  mermaidBusy = false;
}
function watchMermaidBlock(code) {
  if (!('IntersectionObserver' in window)) { queueMermaidRender(code); return; }
  if (!mermaidIO) {
    mermaidIO = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const c = en.target;
        mermaidIO.unobserve(c);
        queueMermaidRender(c);
      }
    }, { root: document.querySelector('#messages'), rootMargin: '400px 0px' });
  }
  mermaidIO.observe(code);
}
async function renderMermaidBlocks(scope = document) {
  if (state.streaming) return;
  const blocks = [...scope.querySelectorAll('.md pre > code.language-mermaid:not([data-mm-queued])')];
  for (const code of blocks) { code.dataset.mmQueued = '1'; watchMermaidBlock(code); }
}
async function rethemeMermaid() {
  const mm = window.mermaid;
  if (!mm || state.streaming) return;
  const wraps = [...document.querySelectorAll('.mermaid-diagram')];
  if (!wraps.length) return;
  for (const w of wraps) {
    const src = decodeURIComponent(w.dataset.mmd || '');
    if (!src) continue;
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    code.className = 'language-mermaid';
    code.textContent = src;
    pre.appendChild(code);
    w.replaceWith(pre);
  }
  await renderMermaidBlocks();
}

let codeSeq = 0;
let hljsLoading = null;
function ensureHighlight() {
  if (window.hljs) return Promise.resolve(window.hljs);
  if (!hljsLoading) {
    hljsLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/vendor/highlight.min.js';
      s.onload = () => resolve(window.hljs);
      s.onerror = () => { hljsLoading = null; reject(new Error('Не удалось загрузить highlight.js')); };
      document.head.appendChild(s);
    });
  }
  return hljsLoading;
}
let codeIO = null;
const codeHighlightQueue = [];
let codeHighlightBusy = false;
function queueCodeHighlight(code, lang, raw) {
  if (!code?.isConnected) return;
  codeHighlightQueue.push({ code, lang, raw });
  if (codeHighlightBusy) return;
  codeHighlightBusy = true;
  setTimeout(async () => {
    // Один аккуратный проход: грузим highlight.js только когда код реально виден
    const hljs = await ensureHighlight().catch(() => null);
    if (!hljs) { codeHighlightBusy = false; return; }
    while (codeHighlightQueue.length) {
      const job = codeHighlightQueue.shift();
      const { code: c, lang, raw } = job;
      if (!c?.isConnected || c.dataset.hlDone) continue;
      c.dataset.hlDone = '1';
      try {
        if (lang === 'mermaid' || lang === 'text' || lang === 'plaintext') continue;
        if (lang && hljs.getLanguage(lang)) {
          if (raw.length < 40000) { c.classList.add(`language-${lang}`); hljs.highlightElement(c); }
        } else if (!lang && raw.length < 8000) {
          hljs.highlightElement(c);
        }
      } catch { /* игнорируем ошибки подсветки */ }
      // Даём браузеру отрисовать кадр между блоками
      await new Promise((r) => setTimeout(r, 0));
    }
    codeHighlightBusy = false;
  }, 0);
}
function watchCodeBlock(code, lang, raw) {
  if (!window.IntersectionObserver) { queueCodeHighlight(code, lang, raw); return; }
  if (!codeIO) {
    codeIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const c = e.target;
        codeIO.unobserve(c);
        queueCodeHighlight(c, c.dataset.hlLang || '', c.textContent || '');
      }
    }, { root: null, rootMargin: '500px 0px' });
  }
  code.dataset.hlLang = lang || '';
  codeIO.observe(code);
}

function enhanceRich(root, { light = false } = {}) {
  if (light) {
    // Живой стрим: без подсветки и обёрток (они пересоздавались бы на каждом кадре).
    // Финальный рендер после хода добавит подсветку и кнопки копирования.
    root.querySelectorAll('.md a[href]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href) || href.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    });
    return;
  }
  root.querySelectorAll('pre > code').forEach((code) => {
    const pre = code.parentElement;
    if (!pre || pre.parentElement?.classList.contains('code-block')) return;
    const cls = code.className || '';
    const m = /(?:language|lang)-([\w+#.-]+)/i.exec(cls);
    let lang = (m ? m[1] : '').toLowerCase();
    if (lang === 'sh') lang = 'bash';
    const raw = code.textContent || '';
    // Подсветка — лениво, когда блок появляется рядом с экраном (highlight.js тяжёлый)
    watchCodeBlock(code, lang, raw);
    const id = 'c' + (++codeSeq);
    const canPreview = ['html', 'htm', 'svg'].includes(lang);
    state.codeStore.set(id, { lang, code: raw });
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    const head = document.createElement('div');
    head.className = 'code-head';
    head.innerHTML = `<span class="code-lang">${esc(lang || 'код')}</span><div class="code-actions">` +
      (canPreview ? `<button data-action="preview-code" data-code-id="${id}" title="Открыть предпросмотр">${icon('eye')}Просмотр</button>` : '') +
      `<button data-action="copy-code" data-code-id="${id}" title="Скопировать код">${icon('copy')}Копировать</button></div>`;
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(head);
    wrap.appendChild(pre);
  });
  root.querySelectorAll('.md a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href) || href.startsWith('mailto:')) {
      a.target = '_blank'; a.rel = 'noopener noreferrer';
    }
  });
}

/* ============================================================
 *  Тосты и простые модалки
 * ============================================================ */
function toast(message, type = 'info', ms = 3500) {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const ic = type === 'ok' ? 'check' : type === 'err' ? 'alert' : type === 'warn' ? 'alert' : 'info';
  el.innerHTML = `${icon(ic)}<div>${esc(message)}</div>`;
  box.appendChild(el);
  while (box.children.length > 4) box.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, ms);
}

function animateModalClose(overlay) {
  if (!overlay || overlay.dataset.closing) return;
  overlay.dataset.closing = '1';
  const done = () => { overlay.remove(); hydrateIcons(document); };
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  overlay.classList.add('closing');
  setTimeout(done, 190);
}

function closeTopModal(overlay) {
  if (!overlay) return;
  if (overlay.id === 'settings-overlay') return closeSettings();
  if (overlay.id === 'approval-overlay') return; // требует решения
  if (overlay.id === 'cmdk-overlay') { closeCommandPalette(); return; }
  animateModalClose(overlay);
}

function openImageModal(src) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal-card" style="width:auto;max-width:94vw;background:transparent;border:none;box-shadow:none"><img src="${esc(src)}" style="max-width:92vw;max-height:88dvh;border-radius:14px;box-shadow:var(--shadow)" alt=""></div>`;
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay || e.target.tagName === 'IMG') animateModalClose(overlay); });
  $('#modal-root').appendChild(overlay);
}

function openPreview(id) {
  const item = state.codeStore.get(id);
  if (!item) return;
  const { lang, code } = item;
  let doc;
  if (lang === 'svg') {
    doc = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;display:flex;align-items:center;justify-content:center;background:#fff}svg{max-width:92vw;max-height:92vh}</style></head><body>${code}</body></html>`;
  } else if (/<html[\s>]/i.test(code)) {
    doc = code;
  } else {
    doc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;margin:0;padding:18px;color:#111;background:#fff}</style></head><body>${code}</body></html>`;
  }
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal-card preview-modal">
    <div class="modal-head"><span data-icon="eye"></span><h3>Предпросмотр</h3>
      <button class="btn sm" data-action="preview-download" data-code-id="${id}">${icon('download')}Скачать</button>
      <button class="btn sm" data-action="copy-code" data-code-id="${id}">${icon('copy')}Код</button>
      <button class="icon-btn" data-action="close-modal">${icon('x')}</button></div>
    <iframe class="preview-frame" sandbox="allow-scripts allow-modals allow-forms allow-popups" srcdoc="${esc(doc)}"></iframe>
  </div>`;
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) animateModalClose(overlay); });
  $('#modal-root').appendChild(overlay);
  hydrateIcons(overlay);
}

/* ============================================================
 *  Поповеры
 * ============================================================ */
function closePopover() {
  if (!state.popover) return;
  const el = state.popover.el;
  try {
    el.classList.add('closing');
    setTimeout(() => el.remove(), 130);
  } catch { /* ignore */ }
  const veil = $('#popover-root .pop-veil');
  if (veil) { veil.classList.add('out'); setTimeout(() => veil.remove(), 130); }
  const anchor = state.popover.anchor;
  if (anchor) anchor.classList.remove('active');
  state.popover = null;
}
function positionPopover(el, anchor, align = 'left') {
  if (!el || !anchor || !el.isConnected) return;
  const rect = anchor.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight;
  const gap = 8, edge = 8;
  if (vw < 600) {
    el.style.left = '10px';
    el.style.width = 'calc(100vw - 20px)';
  } else {
    el.style.left = '0px';
    const w = el.offsetWidth || 360;
    let left = align === 'right' ? rect.right - w : rect.left;
    left = Math.max(10, Math.min(left, vw - w - 10));
    el.style.left = left + 'px';
  }
  const spaceBelow = Math.max(0, vh - rect.bottom - gap - edge);
  const spaceAbove = Math.max(0, rect.top - gap - edge);
  // Если снизу места мало (например, кнопка у поля ввода), открываем поповер вверх.
  const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
  const avail = Math.max(120, openAbove ? spaceAbove : spaceBelow);
  el.style.maxHeight = avail + 'px';
  if (openAbove) {
    const h = Math.min(el.offsetHeight || avail, avail);
    el.style.top = Math.max(edge, rect.top - gap - h) + 'px';
  } else {
    el.style.top = Math.max(edge, rect.bottom + gap) + 'px';
  }
}

function showPopover(el, anchor, { type = '', align = 'left' } = {}) {
  closePopover();
  const root = $('#popover-root');
  root.innerHTML = '';
  // вуаль: размываем фон позади поповера
  const veil = document.createElement('div');
  veil.className = 'pop-veil';
  veil.addEventListener('mousedown', (e) => { e.stopPropagation(); closePopover(); });
  root.appendChild(veil);
  root.appendChild(el);
  positionPopover(el, anchor, align);
  anchor.classList.add('active');
  state.popover = { el, anchor, type, align };
}

/* ============================================================
 *  Кастомные селекты: вместо системного (уродливого на Android)
 *  меню выбора — поповер в стиле Liquid Glass
 * ============================================================ */
function openCustomSelect(sel) {
  if (sel.disabled) return;
  const opts = [...sel.options].map((o) => ({
    value: o.value, label: o.textContent || o.value, selected: o.selected, disabled: o.disabled,
  }));
  if (!opts.length) return;
  const pop = document.createElement('div');
  pop.className = 'popover cx-pop';
  pop.style.minWidth = Math.max(180, sel.getBoundingClientRect().width) + 'px';
  pop.innerHTML = opts.map((o) => `
    <button class="cx-item ${o.selected ? 'sel' : ''} ${o.disabled ? 'dis' : ''}" data-value="${esc(o.value)}">
      <span class="cx-label">${esc(o.label)}</span>
      ${o.selected ? `<span class="cx-check">${icon('check')}</span>` : ''}
    </button>`).join('');
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('.cx-item');
    if (!b || b.classList.contains('dis')) return;
    if (sel.value !== b.dataset.value) {
      sel.value = b.dataset.value;
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    closePopover();
  });
  showPopover(pop, sel, { type: 'cx-select', align: 'left' });
}
// Перехватываем открытие нативных селектов на этапе захвата, до системного UI
document.addEventListener('mousedown', (e) => {
  const sel = e.target?.closest?.('select');
  if (!sel) return;
  e.preventDefault(); e.stopPropagation();
  openCustomSelect(sel);
}, true);
document.addEventListener('touchstart', (e) => {
  const sel = e.target?.closest?.('select');
  if (!sel) return;
  e.preventDefault(); e.stopPropagation();
  openCustomSelect(sel);
}, true);

/* ============================================================
 *  Отрисовка сообщений
 * ============================================================ */
const TOOL_STATUS = {
  pending: { label: 'Подготовка', icon: 'loader', spin: true, cls: '' },
  awaiting: { label: 'Нужно подтверждение', icon: 'lock', cls: 'awaiting' },
  running: { label: 'Выполняется', icon: 'loader', spin: true, cls: '' },
  ok: { label: 'Готово', icon: 'check', cls: 'ok' },
  error: { label: 'Ошибка', icon: 'alert', cls: 'error' },
  denied: { label: 'Отклонено', icon: 'x', cls: 'denied' },
  skipped: { label: 'Не выполнено', icon: 'x', cls: 'denied' },
};
const TOOL_SRC_ICON = { ssh: 'terminal', mcp: 'plug', plugin: 'puzzle', unknown: 'tool' };

function forceOpenTool(id) {
  state.ui.openTools.add(id);
  state.ui.closedTools.delete(id);
}

function clipForUi(text, max = 6000) {
  const s = String(text ?? '');
  return s.length > max ? `${s.slice(0, max)}\n…[показано ${max} из ${s.length} символов]` : s;
}

function toolDetailsInnerHtml(tc, status) {
  const argsText = clipForUi(prettyArgs(tc.arguments), 3000);
  const resultText = tc.result !== undefined && tc.result !== null ? clipForUi(tc.result, 8000) : null;
  return `<div class="tool-details-inner">
    <div><div class="tool-section-title">Аргументы</div><pre class="tool-pre">${esc(argsText)}</pre></div>
    ${resultText !== null ? `<div><div class="tool-section-title">Результат</div><pre class="tool-pre">${esc(resultText)}</pre></div>` : ''}
    ${tc.description && status === 'awaiting' ? `<div class="tool-desc">${esc(tc.description)}</div>` : ''}
  </div>`;
}

function toolCallsHtml(tools) {
  return `<div class="tool-calls">${tools.map((tc) => {
    const status = TOOL_STATUS[tc.status] ? tc.status : 'ok';
    const st = TOOL_STATUS[status];
    const open = status === 'awaiting' ? !state.ui.closedTools.has(tc.id) : state.ui.openTools.has(tc.id);
    const src = TOOL_SRC_ICON[tc.source] ? tc.source : 'plugin';
    const cls = [status === 'awaiting' ? 'awaiting' : '', (status === 'error' || status === 'denied') ? 'error' : '', open ? 'open' : ''].join(' ');
    // Детали (аргументы/результат) объёмные — храним строкой и вставляем в DOM
    // только при раскрытии карточки, иначе сотни инструментов тормозят рендер.
    state.toolStore.set(tc.id, toolDetailsInnerHtml(tc, status));
    const stateIcon = st.spin ? `<span class="spin" style="display:inline-flex">${icon(st.icon)}</span>` : icon(st.icon);
    return `<div class="tool-card ${cls}" data-tool-id="${esc(tc.id)}">
      <div class="tool-head" data-action="toggle-tool" data-tool-id="${esc(tc.id)}">
        <span class="tool-ic ${src}">${icon(TOOL_SRC_ICON[src])}</span>
        <span class="tool-titles"><span class="tool-title">${esc(tc.title || tc.name || 'Инструмент')}</span><span class="tool-name">${esc(tc.name || '')}</span></span>
        <span class="tool-state ${st.cls}">${stateIcon}${st.label}${status === 'ok' && tc.durationMs ? ` · ${fmtDur(tc.durationMs)}` : ''}</span>
        ${icon('chevron-right', 'tool-caret')}
      </div>
      <div class="tool-details">${open ? state.toolStore.get(tc.id) : ''}</div>
    </div>`;
  }).join('')}</div>`;
}

const LONG_MSG_CHUNK = 12000;
function splitMsgChunks(content) {
  const out = [];
  let i = 0;
  while (i < content.length) {
    let end = Math.min(content.length, i + LONG_MSG_CHUNK);
    if (end < content.length) {
      const cut = content.lastIndexOf('\n', end);
      if (cut > i + LONG_MSG_CHUNK * 0.55) end = cut + 1;
    }
    out.push(content.slice(i, end));
    i = end;
  }
  return out;
}
function renderLongContentHtml(msgKey, content) {
  if (content.length <= LONG_MSG_CHUNK) return renderMarkdown(content);
  if (state.ui.msgFull.has(msgKey)) return `<pre class="long-full">${esc(content)}</pre>`;
  const chunks = splitMsgChunks(content);
  const shown = Math.max(1, Math.min(chunks.length, Number(state.ui.msgChunks.get(msgKey)) || 1));
  let html = chunks.slice(0, shown).map((c) => renderMarkdown(c)).join('');
  if (shown < chunks.length) {
    const shownChars = chunks.slice(0, shown).reduce((a, c) => a + c.length, 0);
    html += `<div class="long-msg-note"><span>Показано ${shownChars.toLocaleString('ru-RU')} из ${content.length.toLocaleString('ru-RU')} символов</span><div class="long-msg-actions"><button class="btn sm" data-action="more-msg" data-msg-key="${esc(msgKey)}">Показать ещё +${Math.min(LONG_MSG_CHUNK, content.length - shownChars).toLocaleString('ru-RU')}</button><button class="btn sm ghost" data-action="all-msg" data-msg-key="${esc(msgKey)}">Показать всё текстом</button></div></div>`;
  }
  return html;
}
function updateLongMsgDom(msgKey) {
  const target = [...document.querySelectorAll('#messages [data-msg-key]')].find((el) => el.dataset.msgKey === msgKey);
  if (!target) return;
  const m = state.current?.messages?.find((x) => (x.id || '') === msgKey);
  if (!m) return;
  target.innerHTML = renderLongContentHtml(msgKey, m.content || '');
  enhanceRich(target);
}

// Ход агента — это ОДНО сообщение: все мысли и действия объединяются в компактную вкладку «Ход работы»,
// а финальный ответ всегда остаётся снизу на виду.
function normalizeRender(messages) {
  const items = [];
  let run = null;
  const flush = () => { if (run) { items.push(run); run = null; } };
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role === 'user') {
      if (m.kind === 'extra') { items.push({ kind: 'extra', msg: m, index: i }); continue; }
      flush();
      items.push({ kind: 'user', msg: m, index: i });
      continue;
    }
    if (m.role !== 'assistant') continue; // tool-результаты собираются ниже
    const toolMap = new Map();
    let j = i + 1;
    while (j < messages.length && messages[j].role === 'tool') { toolMap.set(messages[j].toolCallId, messages[j]); j++; }
    const tools = (m.toolCalls || []).map((tc) => {
      const t = toolMap.get(tc.id);
      return { ...tc, result: t?.content, isError: t?.isError, status: t ? (t.status || (t.isError ? 'error' : 'ok')) : (tc.result !== undefined ? tc.status : 'skipped'), durationMs: t?.durationMs };
    });
    if (!run) run = { kind: 'run', msgs: [], steps: [], tools: [], index: i, lastIndex: i };
    run.msgs.push(m);
    run.steps.push({ msg: m, tools });
    run.tools.push(...tools);
    run.lastIndex = i;
    i = j - 1;
  }
  flush();
  return items;
}

function userMsgHtml(m, index) {
  const imgs = (m.images || []).filter((im) => /^data:image\//.test(im.dataUrl || '')).map((im) => `<img src="${esc(im.dataUrl)}" alt="${esc(im.name || 'изображение')}" data-action="zoom-image">`).join('');
  return `<div class="msg user" data-index="${index}">
    <div class="msg-body">
      <div class="bubble">${imgs ? `<div class="bubble-images">${imgs}</div>` : ''}<div class="bubble-text">${esc(m.content || '')}</div></div>
      <div class="msg-actions">
        <button class="act-btn" data-action="copy-msg" data-index="${index}" title="Скопировать">${icon('copy')}</button>
        <button class="act-btn" data-action="edit-msg" data-index="${index}" title="Изменить и отправить заново">${icon('edit')}Изменить</button>
        <button class="act-btn" data-action="del-msg" data-index="${index}" title="Удалить сообщение">${icon('trash')}</button>
      </div>
    </div>
  </div>`;
}

/** Дополнение задания, отправленное по ходу работы. */
function extraMsgHtml(m) {
  return `<div class="msg user extra-msg"><div class="msg-body"><div class="bubble extra-bubble">${icon('edit')}<span class="extra-label">Дополнение · агент учтёт на ближайшем шаге</span><div class="bubble-text">${esc(m.content || '')}</div></div></div></div>`;
}

function clipReasoning(text, live) {
  if (!text) return '';
  const MAX = 6000;
  if (text.length <= MAX) return text;
  return live
    ? `… (последние ${MAX.toLocaleString('ru-RU')} из ${text.length.toLocaleString('ru-RU')} симв.)\n${text.slice(-MAX)}`
    : `${text.slice(0, MAX)}\n\n… (сокращено: ${text.length.toLocaleString('ru-RU')} симв.)`;
}

function runTraceSummary(steps, tools, streaming) {
  const activeTool = tools.find((t) => t.status === 'running' || t.status === 'awaiting' || t.status === 'pending');
  const okCount = tools.filter((t) => t.status === 'ok').length;
  const errCount = tools.filter((t) => t.status === 'error' || t.status === 'denied').length;
  const parts = [];
  if (activeTool) {
    parts.push(activeTool.status === 'awaiting' ? `Ждёт подтверждения: ${activeTool.title || activeTool.name}` : `Выполняется: ${activeTool.title || activeTool.name}`);
  } else if (streaming) {
    parts.push(steps.length > 1 ? `Шаг ${steps.length} · размышляет` : 'Размышляет');
  } else {
    if (steps.length > 1) parts.push(`${steps.length} ${steps.length < 5 ? 'шага' : 'шагов'}`);
    if (tools.length) parts.push(`${tools.length} ${tools.length === 1 ? 'действие' : tools.length < 5 ? 'действия' : 'действий'}`);
    else parts.push('Размышления');
  }
  if (errCount) parts.push(`ошибок: ${errCount}`);
  else if (!streaming && okCount && okCount === tools.length) parts.push('успешно');
  return parts.join(' · ');
}

/** Единое сообщение-ход: вкладка «Ход работы» (мысль → действие) и финальный ответ снизу. */
function assistantRunHtml({ run, streaming = false, live = false, draft = false, canRegenerate = false, canContinue = false }) {
  const msgs = run.msgs || [];
  if (!msgs.length) return '';
  const steps = run.steps || msgs.map((m) => ({ msg: m, tools: m.toolCalls || [] }));
  const last = msgs[msgs.length - 1];
  const lastStep = steps[steps.length - 1];
  const model = last.model || (live ? state.currentModel : null);
  const modelLabel = model?.modelId || '';
  const agentName = [...msgs].reverse().find((m) => m.agent)?.agent || 'ИИ';
  const showReasoning = state.data?.settings?.showReasoning !== false;
  const tools = run.tools || [];

  // Финальный ответ — текст последнего шага, если на нём нет вызовов инструментов
  const hasFinalAnswer = Boolean(last.content) && !(lastStep?.tools?.length);
  const finalMsg = hasFinalAnswer ? last : null;

  // Есть ли что складывать во вкладку «Ход работы»
  const traceSteps = steps.map((st, idx) => {
    const m = st.msg;
    const isLast = idx === steps.length - 1;
    const r = showReasoning ? clipReasoning(m.reasoning || '', live && isLast) : '';
    const note = (m === finalMsg) ? '' : (m.content || '');
    const stTools = st.tools || [];
    return { idx, m, isLast, reasoning: r, note, tools: stTools };
  }).filter((s) => s.reasoning || s.note || s.tools.length > 0);

  const hasTrace = traceSteps.length > 0;
  const hasAwaiting = tools.some((t) => t.status === 'awaiting');
  const hasRunning = tools.some((t) => t.status === 'running' || t.status === 'pending');
  const hasErr = tools.some((t) => t.status === 'error' || t.status === 'denied');
  const runKey = live ? 'live' : (msgs[0]?.id || `run-${run.index ?? 0}`);
  const traceOpen = hasAwaiting || state.ui.openRuns.has(runKey);
  const hasAny = hasTrace || Boolean(finalMsg);

  let h = `<div class="msg assistant ${last.error ? 'error' : ''}${draft ? ' draft' : ''}" data-id="${esc(last.id || '')}">`;
  h += `<div class="avatar">${icon('logo')}</div><div class="msg-body">`;
  h += `<div class="msg-head"><strong>${esc(agentName)}</strong>${modelLabel ? `<span class="msg-model">${esc(modelLabel)}</span>` : ''}`;
  if (last.aborted) h += '<span class="badge amber">остановлено</span>';
  if (live && (hasRunning || hasAwaiting)) h += '<span class="badge accent">агент</span>';
  h += '</div>';

  if (hasTrace) {
    const summary = runTraceSummary(steps, tools, streaming);
    const traceCls = [
      'run-trace',
      traceOpen ? 'open' : '',
      streaming && !finalMsg ? 'active' : '',
      hasAwaiting ? 'awaiting' : '',
      hasErr ? 'has-error' : ''
    ].filter(Boolean).join(' ');
    const traceIcon = hasAwaiting ? icon('lock') : (streaming && !finalMsg) ? `<span class="spin" style="display:inline-flex">${icon('loader')}</span>` : icon('activity');

    h += `<div class="${traceCls}" data-run-key="${esc(runKey)}">`;
    h += `<button class="run-trace-head" data-action="toggle-run-trace" data-run-key="${esc(runKey)}">
      <span class="rt-ic">${traceIcon}</span>
      <span class="rt-titles">
        <span class="rt-title">Ход работы</span>
        <span class="rt-sub">${esc(summary)}</span>
      </span>
      ${tools.length ? `<span class="rt-count">${tools.length}</span>` : ''}
      ${icon('chevron-right', 'rt-caret')}
    </button>`;

    h += `<div class="run-trace-body">`;
    if (traceOpen) {
      h += '<div class="trace-timeline">';
      for (const s of traceSteps) {
        h += `<div class="trace-step${s.isLast && streaming ? ' live' : ''}">`;
        h += `<div class="trace-rail"><span class="trace-dot"></span><span class="trace-line"></span></div>`;
        h += `<div class="trace-content">`;
        if (s.reasoning || s.note) {
          h += `<div class="trace-thought">`;
          if (s.reasoning) h += `<div class="trace-thought-text${s.isLast && streaming ? ' draft-reasoning-text' : ''}">${esc(s.reasoning)}</div>`;
          if (s.note) h += `<div class="trace-note md">${renderMarkdown(s.note)}</div>`;
          h += `</div>`;
        }
        if (s.tools.length) h += toolCallsHtml(s.tools);
        h += `</div></div>`;
      }
      h += '</div>';
    }
    h += `</div></div>`;
  }

  if (finalMsg) {
    const isDraftMd = draft && streaming;
    const msgKey = finalMsg.id || `msg-${finalMsg.createdAt || ''}-${finalMsg.content.length}`;
    let mdHtml;
    if (isDraftMd && streaming) {
      const body = finalMsg.content.length > 24000 ? `…\n${finalMsg.content.slice(-16000)}` : finalMsg.content;
      mdHtml = renderMarkdown(body);
    } else {
      mdHtml = renderLongContentHtml(msgKey, finalMsg.content);
    }
    h += `<div class="md final-answer ${streaming ? 'stream-cursor' : ''}" data-msg-key="${esc(msgKey)}"${isDraftMd ? ' data-draft-md="1"' : ''}>${mdHtml}</div>`;
  }

  if (streaming && !hasAny) h += '<div class="typing-dots"><i></i><i></i><i></i></div>';
  if (last.error) h += `<div class="msg-error">${icon('alert')}<div><strong>Ошибка</strong><br>${esc(last.error)}</div></div>`;
  if (!live) {
    const usage = last.usage ? `${last.usage.promptTokens || 0} → ${last.usage.completionTokens || 0} ток.` : '';
    h += `<div class="msg-actions">
      ${last.content ? `<button class="act-btn" data-action="copy-msg" data-index="${run.lastIndex}" title="Скопировать ответ">${icon('copy')}Копировать</button>` : ''}
      ${canRegenerate ? `<button class="act-btn" data-action="regenerate" title="Сгенерировать ответ заново">${icon('refresh')}Заново</button>` : ''}
      ${canContinue ? `<button class="act-btn" data-action="continue-msg" title="Продолжить генерацию">${icon('play')}Продолжить</button>` : ''}
      <button class="act-btn" data-action="del-msg" data-index="${run.lastIndex}" title="Удалить">${icon('trash')}</button>
      ${usage ? `<span class="usage">${usage}</span>` : ''}
    </div>`;
  }
  h += '</div></div>';
  return h;
}

function liveRunPayload() {
  const live = state.live;
  if (!live) return null;
  const segs = live.segments || [];
  const d = live.draft;
  const msgs = [...segs];
  if (d) msgs.push(d);
  if (!msgs.length) return null;
  const steps = msgs.map((m) => ({ msg: m, tools: m.toolCalls || [] }));
  const tools = [];
  for (const s of steps) tools.push(...s.tools);
  return { kind: 'run', msgs, steps, tools, lastIndex: -1 };
}

let liveRunRaf = null;
function scheduleLiveRunUpdate() {
  if (liveRunRaf) return;
  liveRunRaf = requestAnimationFrame(() => {
    liveRunRaf = null;
    updateLiveRunDom();
  });
}

/** Перерисовывает ТОЛЬКО живой ход (один блок), не трогая историю чата. */
function updateLiveRunDom() {
  const box = $('#live-run');
  if (!box) {
    if (state.live && state.current) renderMessages();
    return;
  }
  const run = liveRunPayload();
  if (!run) { box.innerHTML = ''; return; }
  box.innerHTML = assistantRunHtml({ run, streaming: true, live: true, draft: true });
  const root = box.firstElementChild;
  if (root) enhanceRich(root, { light: true });
  $('#empty-state')?.classList.add('hidden');
  scrollToBottom(false);
}

function renderMessages(opts = {}) {
  const box = $('#messages');
  if (!box) return;
  const conv = state.current;
  const msgs = conv?.messages || [];
  const normalized = normalizeRender(msgs);
  const total = normalized.length;
  const limit = Math.max(4, Number(state.renderLimit) || 16);
  const start = Math.max(0, total - limit);
  const hiddenCount = start;
  let lastAssistantIndex = -1;
  for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === 'assistant') { lastAssistantIndex = i; break; }
  let historyHtml = '';
  if (hiddenCount > 0) {
    historyHtml += `<div class="load-earlier-wrap"><button class="load-earlier-btn" data-action="load-earlier">${icon('chevron-up')}Показать предыдущие сообщения <span>+${Math.min(hiddenCount, limit)}</span></button></div>`;
  }
  for (let k = start; k < total; k++) {
    const item = normalized[k];
    if (item.kind === 'user') historyHtml += userMsgHtml(item.msg, item.index);
    else if (item.kind === 'extra') historyHtml += extraMsgHtml(item.msg);
    else historyHtml += assistantRunHtml({
      run: item,
      canRegenerate: item.lastIndex === lastAssistantIndex && !state.streaming,
      canContinue: item.lastIndex === lastAssistantIndex && !state.streaming && !item.msgs[item.msgs.length - 1].error && Boolean(item.msgs[item.msgs.length - 1].content),
    });
  }
  let liveHtml = '';
  const run = liveRunPayload();
  const liveVisible = Boolean(run);
  if (run) liveHtml = assistantRunHtml({ run, streaming: true, live: true, draft: true });
  // Прерванный ответ: последнее сообщение — от пользователя и ничего не генерируется.
  // Так бывает, когда приложение закрыли во время генерации — предлагаем продолжить.
  // Дополнение (kind: 'extra') — не вопрос, заметку о нём не показываем.
  let tailHtml = '';
  const lastMsg = msgs[msgs.length - 1];
  if (!state.streaming && !state.live && lastMsg && lastMsg.role === 'user' && lastMsg.kind !== 'extra') {
    tailHtml = `<div class="msg-error resume-note">${icon('alert')}<div><strong>Ответ не был получен</strong><br>Генерация прервалась (приложение закрыли или связь оборвалась).<div class="resume-actions"><button class="btn sm primary" data-action="regenerate">${icon('refresh')}Сгенерировать ответ</button></div></div></div>`;
  }
  box.innerHTML = `<div id="history-list">${historyHtml}</div><div id="live-run">${liveHtml}</div><div id="chat-tail">${tailHtml}</div>`;
  enhanceRich(box);
  if (liveVisible) {
    const root = box.querySelector('#live-run .msg');
    if (root) enhanceRich(root, { light: true });
  }
  const hasContent = normalized.length > 0 || liveVisible;
  $('#empty-state').classList.toggle('hidden', hasContent);
  if (opts.forceScroll || state.stickBottom) {
    box.scrollTop = box.scrollHeight;
    state.stickBottom = true;
  }
  updateTitle();
}

function loadEarlierMessages() {
  const before = { h: $('#messages')?.scrollHeight || 0, top: $('#messages')?.scrollTop || 0 };
  state.renderLimit = (Number(state.renderLimit) || 16) + 16;
  const box = $('#messages');
  state.stickBottom = false;
  renderMessages();
  if (box) box.scrollTop = before.top + Math.max(0, box.scrollHeight - before.h);
}

/** Добавляет дополнение задания в историю без полной перерисовки чата. */
function appendExtraMessageToDom(m, replaceLast = false) {
  const list = $('#history-list');
  if (!list) { renderMessages(); return; }
  const html = extraMsgHtml(m);
  if (replaceLast) {
    const nodes = list.querySelectorAll('.msg.extra-msg');
    const last = nodes[nodes.length - 1];
    if (last) { last.outerHTML = html; return; }
  }
  list.insertAdjacentHTML('beforeend', html);
}

function scrollToBottom(force = false) {
  const box = $('#messages');
  if (!box) return;
  if (force || state.stickBottom) box.scrollTop = box.scrollHeight;
}

function updateTitle() {
  const t = state.current?.title;
  const show = t && t !== 'Новый чат' ? t : '';
  const el = $('#topbar-title');
  if (el) {
    el.textContent = show;
    el.classList.toggle('shown', Boolean(show));
    el.title = show ? `${show} — статистика чата (токены и инструменты)` : 'Статистика чата';
  }
  document.title = show ? `${show} — Astral AI` : 'Astral AI';
  if (state.popover?.type === 'stats') renderStatsPanel();
}

/* ============================================================
 *  Статистика чата: токены и инструменты
 * ============================================================ */
function convStats() {
  const conv = state.current;
  if (!conv) return null;
  const msgs = conv.messages || [];
  let prompt = 0, completion = 0, msgsUser = 0, msgsAssistant = 0;
  let toolTotal = 0, toolErrors = 0, toolMs = 0;
  const perMsg = [];
  const tools = new Map();
  let model = conv.model?.modelId || null;
  for (const m of msgs) {
    if (m.role === 'user') { msgsUser++; continue; }
    if (m.role !== 'assistant') continue;
    msgsAssistant++;
    if (m.model?.modelId) model = m.model.modelId;
    const p = m.usage?.promptTokens || 0;
    const c = m.usage?.completionTokens || 0;
    prompt += p; completion += c;
    const tcs = m.toolCalls || [];
    perMsg.push({ p, c, t: tcs.length });
    for (const tc of tcs) {
      toolTotal++;
      const st = tc.status || (tc.isError ? 'error' : 'ok');
      const isErr = st === 'error' || st === 'denied';
      if (isErr) toolErrors++;
      toolMs += tc.durationMs || 0;
      const key = tc.name || 'Инструмент';
      const row = tools.get(key) || { name: key, count: 0, errors: 0, ms: 0 };
      row.count++; if (isErr) row.errors++; row.ms += tc.durationMs || 0;
      tools.set(key, row);
    }
  }
  return {
    prompt, completion, msgsUser, msgsAssistant,
    perMsg, toolTotal, toolErrors, toolMs,
    tools: [...tools.values()].sort((a, b) => b.count - a.count),
    model, title: conv.title || 'Чат',
  };
}

const fmtMs = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} с` : `${Math.round(ms)} мс`);
const fmtK = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1)}к` : n.toLocaleString('ru-RU'));

function buildStatsHtml(st) {
  if (!st) return '<div class="stats-empty">Откройте чат, чтобы увидеть статистику</div>';
  const total = st.prompt + st.completion;
  const bars = st.perMsg.slice(-34);
  const maxTok = Math.max(1, ...bars.map((x) => x.p + x.c));
  const maxTool = Math.max(1, ...st.tools.map((x) => x.count));
  let h = `<div class="stats-head"><span class="sh-ic">${icon('activity')}</span><span class="sh-title">${esc(st.title.slice(0, 48))}</span></div>`;
  h += `<div class="stat-chips">
    <div class="stat-chip tok"><div class="sc-num"><span data-count="${total}">0</span></div><div class="sc-lbl">токенов</div></div>
    <div class="stat-chip"><div class="sc-num"><span data-count="${st.msgsUser}">0</span><em>/</em><span data-count="${st.msgsAssistant}">0</span></div><div class="sc-lbl">вопросы / ответы</div></div>
    <div class="stat-chip tool"><div class="sc-num"><span data-count="${st.toolTotal}">0</span></div><div class="sc-lbl">вызовов${st.toolErrors ? ` · <b>${st.toolErrors} ош.</b>` : ''}</div></div>
  </div>`;
  h += `<div class="stats-sec"><h4>Токены по ответам · P ${fmtK(st.prompt)} / C ${fmtK(st.completion)}</h4><div class="tok-chart">`;
  if (!bars.length) h += '<div class="stats-empty">Нет ответов</div>';
  bars.forEach((x, i) => {
    const tot = x.p + x.c;
    const hgt = Math.max(4, Math.round((tot / maxTok) * 100));
    const pPart = tot ? Math.round((x.p / tot) * 100) : 0;
    h += `<div class="tok-bar${x.t ? ' had-tools' : ''}" style="--h:${hgt}%; animation-delay:${Math.min(i * 22, 500)}ms" title="${x.p ? `${x.p} ток. промпта + ` : ''}${x.c} ток. ответа${x.t ? ` · ${x.t} инструмент(ов)` : ''}"><i class="tb-p" style="height:${pPart}%"></i><i class="tb-c" style="height:${100 - pPart}%"></i></div>`;
  });
  h += `</div><div class="tok-legend"><i></i>промпт<b></b>ответ</div></div>`;
  if (st.tools.length) {
    h += `<div class="stats-sec"><h4>Инструменты${st.toolMs ? ` · суммарно ${fmtMs(st.toolMs)}` : ''}</h4>`;
    st.tools.slice(0, 8).forEach((t, i) => {
      const w = Math.round((t.count / maxTool) * 100);
      const avg = t.count ? t.ms / t.count : 0;
      h += `<div class="tool-stat${t.errors && t.errors >= t.count ? ' err' : ''}" style="--w:${w}%; animation-delay:${Math.min(i * 40, 320)}ms">
        <span class="ts-name" title="${esc(t.name)}">${esc(t.name)}</span>
        <span class="ts-bar-wrap"><i class="ts-bar"></i></span>
        <span class="ts-meta">×${t.count}${avg ? ` · ${fmtMs(avg)}` : ''}</span>
      </div>`;
    });
    h += '</div>';
  }
  if (st.model) h += `<div class="stats-model">${icon('sparkles')} модель: ${esc(st.model)}</div>`;
  return h;
}

function countUp(scope) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scope.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    if (!target) { el.textContent = '0'; return; }
    if (reduced) { el.textContent = target.toLocaleString('ru-RU'); return; }
    const t0 = performance.now(), dur = 750;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * eased).toLocaleString('ru-RU');
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function renderStatsPanel() {
  const pop = state.popover?.type === 'stats' ? state.popover.el : null;
  if (!pop) return;
  pop.innerHTML = buildStatsHtml(convStats());
  countUp(pop);
}

function openStatsPanel(anchor) {
  if (state.popover?.type === 'stats') { closePopover(); return; } // повторный тап — закрыть
  if (!state.current) { toast('Откройте чат — статистика появится после первого сообщения', 'warn', 3000); return; }
  const el = document.createElement('div');
  el.className = 'popover stats-pop';
  el.innerHTML = buildStatsHtml(convStats());
  showPopover(el, anchor, { type: 'stats', align: 'right' });
  countUp(el);
}

function updateConvAutoApprove() {
  const cb = $('#conv-autoapprove');
  if (!cb) return;
  const conv = state.current;
  const s = state.data?.settings || {};
  cb.checked = conv ? (conv.autoApprove === true || (conv.autoApprove == null && s.autoApproveTools === true)) : false;
}

/* ============================================================
 *  Модели
 * ============================================================ */
function findModel(model) {
  if (!model || !model.providerId || !model.modelId || !state.data) return null;
  const provider = state.data.providers.find((p) => p.id === model.providerId);
  if (!provider) return null;
  const modelMeta = (provider.models || []).find((m) => m.id === model.modelId);
  if (!modelMeta) return null;
  return { provider, model: { providerId: model.providerId, modelId: model.modelId }, modelMeta };
}

function autoPickModel(preferred) {
  const valid = (m) => (m && m.providerId && m.modelId && findModel(m) ? { providerId: m.providerId, modelId: m.modelId } : null);
  let m = valid(preferred);
  if (m) return m;
  try { m = valid(JSON.parse(localStorage.getItem('nexus.lastModel') || 'null')); } catch { /* ignore */ }
  if (m) return m;
  m = valid(state.current?.model);
  if (m) return m;
  return pickDefaultModel();
}

function pickDefaultModel() {
  const providers = (state.data?.providers || []).filter((p) => p.enabled !== false);
  const ready = providers.find((p) => (p.type === 'ollama' || p.hasKey) && (p.models || []).length) || providers.find((p) => (p.models || []).length);
  if (!ready) return null;
  const m = ready.models.find((x) => /gpt-4o(?!-mini)|claude.*sonnet|deepseek-chat|gemini.*pro|llama3|qwen/i.test(x.id)) || ready.models[0];
  return { providerId: ready.id, modelId: m.id };
}

function ensureModel() {
  if (findModel(state.currentModel)) return;
  state.currentModel = autoPickModel(state.current?.model) || pickDefaultModel();
}

function renderModelsButton() {
  const info = findModel(state.currentModel);
  const provEl = $('#model-provider'), nameEl = $('#model-name'), dot = $('#model-dot');
  if (!provEl) return;
  if (info) {
    provEl.textContent = info.provider.name || info.provider.id;
    nameEl.textContent = info.modelMeta.name || info.modelMeta.id;
    const ready = info.provider.type === 'ollama' || info.provider.hasKey;
    dot.className = 'model-dot' + (ready ? ' ok' : '');
    $('#btn-model').title = `Модель: ${info.provider.name} / ${info.modelMeta.id}. Нажмите, чтобы сменить`;
  } else {
    provEl.textContent = 'Модель не выбрана';
    nameEl.textContent = 'Выберите модель';
    dot.className = 'model-dot';
  }
}

async function chooseModel(providerId, modelId) {
  closePopover();
  const info = findModel({ providerId, modelId });
  if (!info) { toast('Модель недоступна', 'warn'); return; }
  state.currentModel = { providerId, modelId };
  try { localStorage.setItem('nexus.lastModel', JSON.stringify(state.currentModel)); } catch { /* ignore */ }
  renderModelsButton();
  if (state.current) {
    state.current.model = state.currentModel;
    try { await api(`/api/conversations/${state.current.id}`, { method: 'PATCH', body: JSON.stringify({ model: state.currentModel }) }); } catch { /* не критично */ }
    updateConvSummary();
  }
  toast(`Модель: ${info.modelMeta.name || info.modelMeta.id}`, 'ok', 1600);
}

function modelListHtml(q) {
  if (!state.data) return '';
  const providers = state.data.providers.filter((p) => p.enabled !== false);
  let shown = 0, total = 0, html = '';
  const MAX = 80;
  for (const p of providers) {
    const models = (p.models || []).filter((m) => !q || m.id.toLowerCase().includes(q) || (m.name || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q));
    total += models.length;
    const needKey = p.type !== 'ollama' && !p.hasKey;
    let body = '';
    if (!p.models?.length) {
      body = '<div class="pop-empty" style="padding:8px 10px;text-align:left">Модели не загружены. Откройте настройки провайдера и нажмите «Проверить и загрузить модели».</div>';
    } else if (!models.length) {
      continue;
    } else {
      const slice = models.slice(0, Math.max(0, MAX - shown));
      for (const m of slice) {
        const sel = state.currentModel?.providerId === p.id && state.currentModel?.modelId === m.id;
        body += `<button class="pop-item ${sel ? 'selected' : ''}" data-action="select-model" data-provider="${esc(p.id)}" data-model="${esc(m.id)}">
          <span class="pi-name">${esc(m.name || m.id)}${m.name && m.name !== m.id ? ` <span class="pi-custom">${esc(m.id)}</span>` : ''}</span>
          ${sel ? icon('check', 'pi-ic') : ''}
        </button>`;
        shown += 1;
      }
    }
    html += `<div class="pop-group"><span class="dot ${needKey ? '' : 'ok'}"></span>${esc(p.name || p.id)}${needKey ? '<span class="badge amber" style="margin-left:auto">нет ключа</span>' : ''}</div>${body}`;
  }
  if (!providers.length) return '<div class="pop-empty">Нет включённых провайдеров.<br>Добавьте провайдера в настройках.</div>';
  if (!html) return '<div class="pop-empty">Ничего не найдено</div>';
  if (total > shown) html += `<div class="pop-empty">Показано ${shown} из ${total} — уточните поиск</div>`;
  return html;
}

function toggleModelPopover() {
  if (state.popover?.type === 'model') { closePopover(); return; }
  const anchor = $('#btn-model');
  const el = document.createElement('div');
  el.className = 'popover model-pop';
  el.innerHTML = `<div class="pop-search">${icon('search')}<input id="model-search" placeholder="Поиск модели или провайдера…" autocomplete="off" spellcheck="false"></div>
    <div class="pop-list" id="model-list"></div>
    <div class="pop-foot"><button class="btn sm" data-action="open-model-settings">${icon('settings')}Настроить провайдеров</button><button class="btn sm ghost" data-action="refresh-all-models">${icon('refresh')}Обновить модели</button></div>`;
  showPopover(el, anchor, { type: 'model' });
  const listEl = el.querySelector('#model-list');
  const searchEl = el.querySelector('#model-search');
  const render = () => { listEl.innerHTML = modelListHtml(searchEl.value.trim().toLowerCase()); };
  searchEl.addEventListener('input', render);
  searchEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const first = listEl.querySelector('.pop-item'); if (first) first.click(); }
  });
  render();
  setTimeout(() => searchEl.focus(), 40);
}

async function refreshAllModels(btn) {
  setBusy(btn, true);
  const providers = (state.data?.providers || []).filter((p) => p.enabled !== false && (p.type === 'ollama' || p.hasKey));
  let ok = 0; const errors = [];
  for (const p of providers) {
    try { const r = await api(`/api/providers/${p.id}/models/refresh`, { method: 'POST', timeoutMs: 40000 }); if (r.ok) ok += 1; } catch (e) { errors.push(`${p.name}: ${e.message}`); }
  }
  try { await refreshState(); } catch { /* ignore */ }
  if (btn.isConnected) setBusy(btn, false);
  const listEl = $('#model-list');
  if (listEl) listEl.innerHTML = modelListHtml($('#model-search')?.value.trim().toLowerCase() || '');
  if (ok) toast(`Список моделей обновлён у ${ok} провайдер(ов)`, 'ok');
  if (errors.length) toast(errors[0], 'err', 6000);
}

/* ============================================================
 *  Диалоги (список и операции)
 * ============================================================ */
async function loadConversations() {
  try {
    const { conversations } = await api('/api/conversations');
    state.conversations = conversations || [];
    renderConvList();
  } catch (e) { console.error(e); }
}

function renderConvList() {
  const box = $('#conv-list');
  if (!box) return;
  const q = state.search.trim().toLowerCase();
  const list = state.conversations.filter((c) => !q || (c.title || '').toLowerCase().includes(q) || (c.preview || '').toLowerCase().includes(q));
  const sr = state.searchRemote || {};
  const remoteActive = q.length >= 2 && sr.q === state.search.trim();
  const localIds = new Set(list.map((c) => c.id));
  // Полнотекстовый поиск по сообщениям на сервере: добавляем чаты, которых нет в локальной выдаче
  const remoteHits = remoteActive ? (sr.results || []).filter((r) => r && r.id && !localIds.has(r.id)) : [];
  const itemHtml = (c) => `<div class="conv-item ${state.current?.id === c.id ? 'active' : ''}" data-id="${esc(c.id)}" title="Двойной клик — переименовать">
      <div class="conv-title-row">${c.pinned ? `<span class="conv-pin-ic">${icon('pin')}</span>` : ''}<span class="conv-title">${esc(c.title || 'Новый чат')}</span></div>
      <span class="conv-preview">${esc(c.preview || 'Нет сообщений')}${c.preview ? ' · ' : ''}${esc(relTime(c.updatedAt))}</span>
      <div class="conv-actions">
        <button data-action="conv-pin" data-id="${esc(c.id)}" title="${c.pinned ? 'Открепить' : 'Закрепить'}">${icon('pin')}</button>
        <button class="danger" data-action="conv-del" data-id="${esc(c.id)}" title="Удалить">${icon('trash')}</button>
      </div>
    </div>`;
  const hitHtml = (r) => {
    const snip = String(r.preview || r.match?.snippet || '').replace(/\s+/g, ' ').trim();
    const badge = r.matches > 1 ? `<span class="badge">${r.matches} совп.</span>` : '';
    return `<div class="conv-item search-hit ${state.current?.id === r.id ? 'active' : ''}" data-id="${esc(r.id)}" title="Найдено в переписке — нажмите, чтобы открыть">
      <div class="conv-title-row">${icon('search', 'search-hit-ic')}<span class="conv-title">${esc(r.title || 'Новый чат')}</span>${badge}</div>
      <span class="conv-preview">${esc(snip)}${snip ? ' · ' : ''}${esc(relTime(r.updatedAt))}</span>
    </div>`;
  };
  const pinned = list.filter((c) => c.pinned), rest = list.filter((c) => !c.pinned);
  let html = '';
  html += pinned.length ? `<div class="conv-group">Закреплённые</div>${pinned.map(itemHtml).join('')}` : '';
  html += rest.length ? `${pinned.length ? '<div class="conv-group">Чаты</div>' : ''}${rest.map(itemHtml).join('')}` : '';
  if (remoteActive && remoteHits.length) {
    html += `<div class="conv-group">${icon('search', 'conv-group-ic')}Найдено в сообщениях</div>${remoteHits.map(hitHtml).join('')}`;
  }
  if (!html) {
    if (q.length >= 2 && (!remoteActive || sr.loading)) {
      box.innerHTML = `<div class="conv-empty">${icon('loader', 'spin')}Ищем по сообщениям…</div>`;
    } else {
      box.innerHTML = `<div class="conv-empty">${state.conversations.length ? 'Ничего не найдено' : 'Пока нет чатов.<br>Начните новый разговор!'}</div>`;
    }
    return;
  }
  if (remoteActive && sr.loading) html += '<div class="conv-search-note"><span class="spin-ic">⟳</span> Ищем по сообщениям…</div>';
  box.innerHTML = html;
}

function scheduleRemoteSearch(raw) {
  const term = String(raw || '').trim();
  if (state.searchTimer) { clearTimeout(state.searchTimer); state.searchTimer = null; }
  const seq = ++state.searchSeq;
  if (term.length < 2) {
    state.searchRemote = { q: term, results: [], loading: false, error: false };
    return;
  }
  state.searchRemote = { ...(state.searchRemote || {}), q: term, loading: true, error: false };
  renderConvList();
  state.searchTimer = setTimeout(async () => {
    state.searchTimer = null;
    try {
      const r = await api(`/api/conversations/search?q=${encodeURIComponent(term)}&limit=30`, { timeoutMs: 9000 });
      if (seq !== state.searchSeq) return;
      state.searchRemote = { q: term, results: Array.isArray(r?.results) ? r.results : [], loading: false, error: false };
    } catch {
      if (seq !== state.searchSeq) return;
      state.searchRemote = { q: term, results: [], loading: false, error: true };
    }
    renderConvList();
  }, 260);
}

function updateConvSummary() {
  const c = state.current;
  if (!c) return;
  const entry = state.conversations.find((x) => x.id === c.id);
  if (entry) {
    entry.title = c.title || 'Новый чат';
    entry.model = c.model || null;
    entry.updatedAt = new Date().toISOString();
    const last = [...(c.messages || [])].reverse().find((m) => m.role === 'user' || m.role === 'assistant');
    entry.preview = last ? String(last.content || '').replace(/\s+/g, ' ').slice(0, 120) : '';
    entry.messageCount = (c.messages || []).filter((m) => m.role === 'user' || m.role === 'assistant').length;
    state.conversations.sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || (new Date(b.updatedAt) - new Date(a.updatedAt)));
  }
  renderConvList();
}

function renderAll() {
  ensureModel();
  renderModelsButton();
  updateTitle();
  renderMessages();
  updateConvAutoApprove();
  updateStreamingUI();
  renderMermaidBlocks().catch(() => {});
}

async function openConversation(id) {
  // Клиент лишь отцепляется от хода — генерация на сервере продолжает работать
  detachLiveUI();
  closePopover(); clearApprovals(); closeSidebar();
  try {
    const { conversation } = await api(`/api/conversations/${id}`);
    state.current = conversation;
    state.renderLimit = 16;
    state.ui.msgChunks = new Map();
    state.ui.msgFull = new Set();
    state.toolStore = new Map();
    state.live = null;
    state.liveStatus = null;
    state.processes = [];
    updateProcBar();
    try { localStorage.setItem('nexus.lastConv', id); } catch { /* ignore */ }
    if (astralNativeAvailable()) astralNative('configure', { visibleConversation: id }).catch(() => {});
    if (findModel(conversation.model)) {
      state.currentModel = { providerId: conversation.model.providerId, modelId: conversation.model.modelId };
      try { localStorage.setItem('nexus.lastModel', JSON.stringify(state.currentModel)); } catch { /* ignore */ }
    } else if (!findModel(state.currentModel)) {
      state.currentModel = autoPickModel() || pickDefaultModel();
    }
    renderAll();
    // Если в этом чате уже идёт ход (наш или автономки) — подключаемся к нему вживую
    checkRunningStream(id).catch(() => {});
    renderConvList();
    setSidebarTab('chats');
    state.stickBottom = true;
    requestAnimationFrame(() => scrollToBottom(true));
  } catch (e) {
    toast('Не удалось открыть чат: ' + e.message, 'err');
  }
}

async function newChat() {
  detachLiveUI(); // ход на сервере не отменяем — только отцепляемся от него
  closePopover(); closeSidebar();
  if (state.current && (state.current.messages || []).length === 0) { $('#input')?.focus(); return; }
  try {
    ensureModel();
    const { conversation } = await api('/api/conversations', { method: 'POST', body: JSON.stringify({ model: state.currentModel }) });
    state.current = conversation;
    state.renderLimit = 16;
    state.live = null;
    try { localStorage.setItem('nexus.lastConv', conversation.id); } catch { /* ignore */ }
    if (astralNativeAvailable()) astralNative('configure', { visibleConversation: conversation.id }).catch(() => {});
    state.conversations.unshift({ id: conversation.id, title: conversation.title, createdAt: conversation.createdAt, updatedAt: conversation.updatedAt, model: conversation.model, pinned: false, messageCount: 0, preview: '' });
    renderAll();
    renderConvList();
    setSidebarTab('chats');
    $('#input')?.focus();
  } catch (e) {
    toast('Не удалось создать чат: ' + e.message, 'err');
  }
}

async function deleteConversation(id) {
  const c = state.conversations.find((x) => x.id === id) || (state.current?.id === id ? state.current : null);
  if (!confirm(`Удалить чат «${c?.title || 'Новый чат'}»? Это действие необратимо.`)) return;
  try {
    if (state.current?.id === id && state.streaming) await stopStreamAndWait();
    await api(`/api/conversations/${id}`, { method: 'DELETE' });
    state.conversations = state.conversations.filter((x) => x.id !== id);
    if (state.current?.id === id) {
      state.current = null; state.live = null;
      const next = state.conversations[0];
      if (next) await openConversation(next.id); else await newChat();
    } else renderConvList();
    toast('Чат удалён', 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

async function togglePin(id) {
  const c = state.conversations.find((x) => x.id === id);
  if (!c) return;
  const pinned = !c.pinned;
  try {
    await api(`/api/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ pinned }) });
    c.pinned = pinned;
    state.conversations.sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || (new Date(b.updatedAt) - new Date(a.updatedAt)));
    renderConvList();
  } catch (e) { toast(e.message, 'err'); }
}

async function renameConversation(id) {
  const c = state.conversations.find((x) => x.id === id) || (state.current?.id === id ? state.current : null);
  if (!c) return;
  const title = prompt('Название чата:', c.title || 'Новый чат');
  if (title === null) return;
  const clean = title.trim().slice(0, 120) || 'Новый чат';
  try {
    await api(`/api/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ title: clean }) });
    if (state.current?.id === id) { state.current.title = clean; updateTitle(); }
    const entry = state.conversations.find((x) => x.id === id);
    if (entry) entry.title = clean;
    renderConvList();
  } catch (e) { toast(e.message, 'err'); }
}

/* ============================================================
 *  Пустой экран и подсказки
 * ============================================================ */
const SUGGESTIONS = [
  { icon: 'sparkles', title: 'Придумай идеи', sub: '5 нестандартных идей на вечер', text: 'Предложи 5 нестандартных идей для проекта, который можно сделать за один вечер. Для каждой — краткое описание и первый шаг.' },
  { icon: 'server', title: 'Проверь SSH-сервер', sub: 'диагностика через агента', text: 'Проверь мои SSH-серверы: покажи их список, затем на первом доступном посмотри имя хоста, свободное место на диске и загрузку CPU. Расскажи кратко, всё ли в порядке.' },
  { icon: 'eye', title: 'Собери артефакт', sub: 'HTML-страница с предпросмотром', text: 'Напиши красивую одностраничную HTML-страницу «Карточка профиля» с аватаром, статистикой и плавной анимацией появления на чистом CSS. Верни полный HTML-код в одном блоке.' },
  { icon: 'tool', title: 'Что ты умеешь?', sub: 'инструменты и возможности', text: 'Перечисли доступные тебе инструменты (SSH, MCP-серверы, плагины) и кратко объясни, какие задачи с их помощью можно решить.' },
];
function renderSuggestions() {
  const box = $('#suggestions');
  if (!box) return;
  box.innerHTML = SUGGESTIONS.map((s, i) => `<button class="suggestion" data-action="suggest" data-idx="${i}"><span class="s-ic">${icon(s.icon)}</span><span><strong>${s.title}</strong><span class="s-sub">${s.sub}</span></span></button>`).join('');
}
async function loadPromptFromFile(file) {
  if (!file) return;
  if (file.size > 512 * 1024) { toast(`Файл «${file.name}» больше 512 КБ — промпт не влезет в контекст`, 'warn', 5000); return; }
  try {
    const content = (await readAsText(file)).replace(/\s+$/, '');
    if (!content.trim()) { toast(`Файл «${file.name}» пустой`, 'warn'); return; }
    const input = $('#input');
    const prev = input.value.trim();
    input.value = prev ? (prev + '\n\n' + content) : content;
    autosizeInput();
    closeSidebar();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    toast(`Промпт из «${file.name}» загружен — проверь и отправь`, 'ok', 3200);
  } catch (e) {
    toast(`Не удалось прочитать «${file.name}»: ${e.message}`, 'err');
  }
}

async function importZipProject(file) {
  if (!file) return;
  if (!/\.zip$/i.test(file.name)) { toast('Ожидается файл .zip', 'warn'); return; }
  if (file.size > 100 * 1024 * 1024) { toast('Архив больше 100 МБ', 'warn'); return; }
  setBusy($('#btn-zip-import'), true);
  try {
    const buf = await file.arrayBuffer();
    let bin = '';
    const bytes = new Uint8Array(buf);
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    const res = await api('/api/projects/import', {
      method: 'POST',
      body: JSON.stringify({ name: file.name, dataBase64: btoa(bin) }),
    });
    const mb = (res.totalBytes / 1048576).toFixed(1);
    toast(`Проект «${res.dir}» импортирован: ${res.fileCount} файлов (${mb} МБ)`, 'ok', 5000);
    const input = $('#input');
    const head = res.files.slice(0, 12).map((f) => f.rel).join('\n');
    input.value = `Проект «${res.dir}» импортирован в workspace (${res.fileCount} файлов, ${mb} МБ).\nПервые файлы:\n${head}${res.fileCount > 12 ? `\n…и ещё ${res.fileCount - 12}` : ''}\n\n`;
    autosizeInput();
    closeSidebar();
    input.focus();
  } catch (e) {
    toast(e.message, 'err', 6000);
  } finally {
    setBusy($('#btn-zip-import'), false);
  }
}

async function openOpenCodeImport() {
  closeSidebar();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal-card oc-modal">
    <div class="modal-head"><span data-icon="sparkles"></span><h3>Импорт из OpenCode</h3>
      <button class="icon-btn" data-action="close-modal">${icon('x')}</button></div>
    <div class="oc-body">
      <div class="oc-note">Беседы найдены в базе OpenCode на сервере. Импортируемые чаты появятся в боковой панели.</div>
      <div class="oc-list" id="oc-list"><div class="oc-empty">Загрузка…</div></div>
    </div>
    <div class="oc-foot">
      <button class="btn ghost" id="oc-select-all">Выбрать все</button>
      <button class="btn primary" id="oc-import-btn" disabled>Импортировать</button>
    </div>
  </div>`;
  $('#modal-root').appendChild(overlay);
  hydrateIcons(overlay);
  const list = overlay.querySelector('#oc-list');
  const importBtn = overlay.querySelector('#oc-import-btn');
  const selectAllBtn = overlay.querySelector('#oc-select-all');
  let sessions = [];
  const updateBtn = () => {
    const n = list.querySelectorAll('.oc-item input:checked').length;
    importBtn.disabled = !n;
    importBtn.textContent = n ? `Импортировать (${n})` : 'Импортировать';
  };
  try {
    const res = await api('/api/opencode/sessions');
    sessions = res.sessions || [];
    if (!res.available) {
      list.innerHTML = '<div class="oc-empty">OpenCode на этом сервере не найден.</div>';
      return;
    }
    if (!sessions.length) {
      list.innerHTML = '<div class="oc-empty">В базе OpenCode нет бесед с сообщениями.</div>';
      return;
    }
    list.innerHTML = sessions.map((x) => `<label class="oc-item">
      <input type="checkbox" value="${esc(x.id)}" checked>
      <span class="oc-info">
        <span class="oc-title">${esc(x.title)}</span>
        <span class="oc-meta">${esc(relTime(new Date(x.timeCreated).toISOString()))} · ${x.messageCount} сообщений${x.directory ? ' · ' + esc(x.directory) : ''}</span>
      </span>
    </label>`).join('');
    list.querySelectorAll('input').forEach((c) => c.addEventListener('change', updateBtn));
    updateBtn();
  } catch (e) {
    list.innerHTML = `<div class="oc-empty">${esc(e.message)}</div>`;
  }
  selectAllBtn.addEventListener('click', () => {
    const boxes = [...list.querySelectorAll('input')];
    const allChecked = boxes.length && boxes.every((b) => b.checked);
    boxes.forEach((b) => { b.checked = !allChecked; });
    updateBtn();
    selectAllBtn.textContent = allChecked ? 'Выбрать все' : 'Снять все';
  });
  importBtn.addEventListener('click', async () => {
    const ids = [...list.querySelectorAll('input:checked')].map((b) => b.value);
    if (!ids.length) return;
    setBusy(importBtn, true);
    importBtn.disabled = true;
    try {
      const res = await api('/api/opencode/import', { method: 'POST', body: JSON.stringify({ sessionIds: ids }) });
      await loadConversations();
      renderAll();
      if (overlay.isConnected) animateModalClose(overlay);
      const n = (res.imported || []).length;
      toast(res.errors?.length ? `Импортировано ${n}, ошибок: ${res.errors.length}` : `Импортировано бесед: ${n}`, res.errors?.length ? 'warn' : 'ok', 4000);
    } catch (e) {
      toast(e.message, 'err', 6000);
      setBusy(importBtn, false);
      importBtn.disabled = false;
    }
  });
}

function useSuggestion(idx) {
  const s = SUGGESTIONS[idx];
  if (!s) return;
  const input = $('#input');
  input.value = s.text;
  autosizeInput();
  closeSidebar();
  input.focus();
}

/* ============================================================
 *  Отправка сообщений и потоковая обработка
 * ============================================================ */
function setBusy(btn, busy) {
  if (!btn) return;
  btn.classList.toggle('busy', Boolean(busy));
  if (busy) btn.disabled = true; else btn.disabled = false;
}

function emptyDraft() {
  return { content: '', reasoning: '', toolCalls: [], streaming: true, model: state.currentModel ? { ...state.currentModel } : null, createdAt: new Date().toISOString() };
}

async function readSSE(res, onEvent) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        for (const line of block.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (!data) continue;
          let ev;
          try { ev = JSON.parse(data); } catch { continue; }
          try { onEvent(ev); } catch (e) { console.error('SSE handler error', e); }
        }
      }
    }
  } finally {
    try { reader.releaseLock(); } catch { /* ignore */ }
  }
}

function findLiveToolCall(id) {
  if (!state.live) return null;
  for (const seg of state.live.segments || []) {
    const t = (seg.toolCalls || []).find((x) => x.id === id);
    if (t) return t;
  }
  return (state.live.draft?.toolCalls || []).find((x) => x.id === id) || null;
}

let draftRaf = null, draftTimer = null, draftLastAt = 0, draftReasoningDirty = false;
function scheduleDraftDelta() {
  if (draftRaf || draftTimer) return;
  // Не чаще ~12 раз в секунду: длинный markdown/размышления не обязаны перерисовываться на каждый кадр
  const wait = Math.max(0, 80 - (performance.now() - draftLastAt));
  draftTimer = setTimeout(() => {
    draftTimer = null;
    draftRaf = requestAnimationFrame(() => {
      draftRaf = null;
      draftLastAt = performance.now();
      flushDraftDelta();
    });
  }, wait);
}

function draftReasoningDisplay(d) {
  const segs = state.live?.segments || [];
  const raw = [...segs.map((s) => s.reasoning || ''), d.reasoning || ''].filter(Boolean).join('\n\n');
  const MAX = 12000;
  return raw.length > MAX ? `… (показаны последние ${MAX.toLocaleString('ru-RU')} из ${raw.length.toLocaleString('ru-RU')} симв.)\n${raw.slice(-MAX)}` : raw;
}

function flushDraftDelta() {
  const d = state.live?.draft;
  if (!d) return;
  const msgEl = document.querySelector('#live-run .msg.draft');
  if (!msgEl) { if (state.live) updateLiveRunDom(); return; }
  const md = msgEl.querySelector('[data-draft-md]');
  if (md && d.content) {
    const body = d.content.length > 24000 ? `…\n${d.content.slice(-16000)}` : d.content;
    md.innerHTML = renderMarkdown(body);
    enhanceRich(md, { light: true });
  } else if (d.content && !md) {
    updateLiveRunDom();
    return;
  }
  if (draftReasoningDirty) {
    draftReasoningDirty = false;
    const rb = msgEl.querySelector('.draft-reasoning-text');
    if (rb) rb.textContent = clipReasoning(d.reasoning || '', true);
  }
  const dots = msgEl.querySelector('.typing-dots');
  if (dots && (d.reasoning || d.content)) dots.remove();
  scrollToBottom(false);
}

function updateDraftReasoning() {
  draftReasoningDirty = false;
  const d = state.live?.draft;
  if (!d) return;
  const msgEl = document.querySelector('#live-run .msg.draft');
  if (!msgEl) return;
  const rb = msgEl.querySelector('.draft-reasoning-text');
  if (rb) rb.textContent = clipReasoning(d.reasoning || '', true);
  const dots = msgEl.querySelector('.typing-dots');
  if (dots && (d.reasoning || d.content)) dots.remove();
  scrollToBottom(false);
}

function handleChatEvent(ev) {
  const convId = state.current?.id;
  // События чужого хода (пользователь переключил чат до отцепления) — игнорируем
  if (state.liveAttach && convId && state.liveAttach.convId !== convId) return;
  switch (ev.type) {
    case 'snapshot': {
      // Полный снимок идущего хода от сервера (переподключение после сна/вкладки)
      const snap = ev.snapshot;
      if (!snap) break;
      const draft = snap.draft || emptyDraft();
      state.live = { segments: snap.segments || [], draft };
      state.liveStatus = snap.live || state.liveStatus;
      if (snap.startedAt) state.turnStartedAt = snap.startedAt;
      if (snap.title && state.current) { state.current.title = snap.title; updateTitle(); }
      const msgs = state.current?.messages;
      if (msgs && Array.isArray(snap.extras)) {
        for (const m of snap.extras) {
          if (m && !msgs.some((x) => x.id === m.id)) msgs.push(m);
        }
      }
      const tools = [];
      for (const seg of snap.segments || []) tools.push(...(seg.toolCalls || []));
      tools.push(...(draft.toolCalls || []));
      for (const tc of tools) {
        if (tc.status !== 'awaiting' || !tc.approvalId) continue;
        if (state.activeApproval?.approvalId === tc.approvalId) continue;
        if (state.approvals.some((a) => a.approvalId === tc.approvalId)) continue;
        enqueueApproval({ approvalId: tc.approvalId, toolCallId: tc.id, name: tc.name, title: tc.title, source: tc.source, description: tc.description, arguments: tc.arguments });
      }
      renderMessages();
      updateLiveStatusBar();
      scrollToBottom(true);
      break;
    }
    case 'start':
      state.live = { segments: [], draft: emptyDraft() };
      state.turnStartedAt = Date.now();
      updateLiveRunDom();
      scrollToBottom(true);
      break;
    case 'title':
      if (state.current) {
        state.current.title = ev.title || state.current.title;
        updateTitle();
      }
      break;
    case 'step': {
      const live = state.live || (state.live = { segments: [], draft: null });
      const d = live.draft;
      if (d && (d.content || d.reasoning || d.toolCalls.length)) {
        d.streaming = false;
        live.segments.push(d);
      }
      live.draft = emptyDraft();
      scheduleLiveRunUpdate();
      break;
    }
    case 'delta': {
      if (!state.live) break;
      const d = state.live.draft || (state.live.draft = emptyDraft());
      d.content += ev.text || '';
      scheduleDraftDelta();
      break;
    }
    case 'reasoning': {
      if (!state.live) break;
      const d = state.live.draft || (state.live.draft = emptyDraft());
      const first = !d.reasoning;
      d.reasoning += ev.text || '';
      // Храним и показываем хвост длинных размышлений: DOM не должен пухнуть от сотен КБ текста
      if (d.reasoning.length > 150000) d.reasoning = `…\n${d.reasoning.slice(-140000)}`;
      if (first) scheduleLiveRunUpdate();
      else { draftReasoningDirty = true; scheduleDraftDelta(); }
      break;
    }
    case 'tool_call': {
      if (!state.live) break;
      const d = state.live.draft || (state.live.draft = emptyDraft());
      d.toolCalls.push({ id: ev.toolCallId, name: ev.name, title: ev.title, source: ev.source, arguments: ev.arguments, status: 'pending', requiresApproval: Boolean(ev.requiresApproval) });
      scheduleLiveRunUpdate();
      break;
    }
    case 'approval_request': {
      const tc = findLiveToolCall(ev.toolCallId);
      if (tc) { tc.status = 'awaiting'; tc.approvalId = ev.approvalId; tc.description = ev.description; state.ui.closedTools.delete(tc.id); }
      enqueueApproval(ev);
      scheduleLiveRunUpdate();
      break;
    }
    case 'approval_resolved': {
      const tc = findLiveToolCall(ev.toolCallId);
      if (tc && ev.decision) tc.decision = ev.decision;
      break;
    }
    case 'tool_running': {
      const tc = findLiveToolCall(ev.toolCallId);
      if (tc) tc.status = 'running';
      scheduleLiveRunUpdate();
      break;
    }
    case 'tool_result': {
      const tc = findLiveToolCall(ev.toolCallId);
      if (tc) {
        tc.status = ev.status || (ev.isError ? 'error' : 'ok');
        tc.result = ev.content;
        tc.isError = Boolean(ev.isError);
        tc.durationMs = ev.durationMs;
        if (ev.isError) forceOpenTool(tc.id);
      }
      scheduleLiveRunUpdate();
      break;
    }
    case 'usage':
      if (state.current && ev.total) state.current.usage = ev.total;
      break;
    case 'notice':
      toast(ev.text || '', 'info', 4000);
      break;
    case 'live': {
      // Живой статус хода от сервера: думает / инструмент / ждёт подтверждения
      state.liveStatus = ev.live || null;
      updateLiveStatusBar();
      break;
    }
    case 'processes': {
      state.processes = Array.isArray(ev.processes) ? ev.processes : [];
      updateProcBar();
      break;
    }
    case 'extra': {
      // Дополнение задания принято сервером — фиксируем в истории
      const msgs = state.current?.messages;
      if (msgs && ev.message) {
        const m = ev.message;
        const lastEx = msgs[msgs.length - 1];
        const replace = Boolean(lastEx?.kind === 'extra' && lastEx.role === 'user' && lastEx.content === m.content);
        if (replace) msgs[msgs.length - 1] = m;
        else msgs.push(m);
        appendExtraMessageToDom(m, replace);
        scrollToBottom(false);
      }
      break;
    }
    case 'idle':
      break;
    case 'error':
      haptic('error');
      showFinalStatus('Ошибка: ' + (ev.message || 'неизвестная').slice(0, 90), 'error', 'alert');
      toast('Ошибка: ' + (ev.message || 'неизвестная'), 'err', 7000);
      break;
    case 'aborted':
      showFinalStatus('Остановлено', 'aborted', 'x');
      break;
    case 'done': {
      haptic('success');
      const steps = (state.live?.segments?.length || 0) + 1;
      const dur = state.turnStartedAt ? fmtElapsed(Date.now() - state.turnStartedAt) : '';
      showFinalStatus(`Готово · ${steps} ${steps === 1 ? 'шаг' : 'шага'}${dur ? ' · ' + dur : ''}`);
      break;
    }
    default:
      break;
  }
}

async function reloadCurrentConversation() {
  const id = state.current?.id;
  if (!id) return;
  const { conversation } = await api(`/api/conversations/${id}`);
  if (state.current?.id !== id) return;
  state.current = conversation;
  if (findModel(conversation.model)) state.currentModel = { providerId: conversation.model.providerId, modelId: conversation.model.modelId };
  renderAll();
  updateConvSummary();
  requestAnimationFrame(() => scrollToBottom(false));
}

/* ============================================================
 *  Режим автономной работы: агент работает до заданного времени МСК
 * ============================================================ */
const MSK_OFFSET_MS = 3 * 3600e3; // UTC+3, без сезонных переходов
function mskTimeString(ts = Date.now()) {
  return new Date(ts + MSK_OFFSET_MS).toISOString().slice(11, 16);
}
function nextMskDeadline(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const utcHour = (h + 24 - 3) % 24;
  const now = Date.now();
  for (let day = 0; day <= 1; day++) {
    const d = new Date();
    d.setUTCHours(utcHour, min, 0, 0);
    d.setUTCDate(d.getUTCDate() + day);
    if (d.getTime() > now + 60e3) return d.getTime();
  }
  return null;
}
function startWorkMode(hhmm) {
  const deadline = nextMskDeadline(hhmm);
  if (!deadline) { toast('Укажите время до которого работать, например 09:00', 'warn', 4000); return; }
  const convId = state.current?.id;
  if (!convId) { toast('Сначала откройте чат, в котором агент будет работать', 'warn', 4000); return; }
  stopWorkMode(true);
  const mins = Math.max(1, Math.round((deadline - Date.now()) / 60e3));
  api('/api/autowork', { method: 'POST', body: JSON.stringify({ conversationId: convId, until: deadline }) })
    .then(() => {
      state.workUntil = deadline;
      toast(`Автономная работа до ${String(hhmm).trim()} МСК (~${mins} мин) — работает даже если закрыть приложение`, 'ok', 4500);
      updateWorkIndicator();
    })
    .catch((e) => toast('Не удалось включить автономную работу: ' + (e?.message || e), 'err', 5000));
}
function stopWorkMode(silent = false) {
  state.workUntil = null;
  api('/api/autowork/stop', { method: 'POST' }).catch(() => {});
  updateWorkIndicator();
  if (!silent) toast('Автономная работа остановлена', 'ok', 2200);
}
async function syncWorkStatus() {
  try {
    const st = await api('/api/autowork');
    if (st?.active && st.until > Date.now()) {
      state.workUntil = st.until; // сервер работает даже без открытого клиента
      updateWorkIndicator();
    } else if (state.workUntil && !st?.active) {
      state.workUntil = null;
      updateWorkIndicator();
    }
  } catch { /* ignore */ }
}
function updateWorkIndicator() {
  const el = $('#work-ind');
  if (!el) return;
  if (!state.workUntil) { el.classList.add('hidden'); return; }
  const left = state.workUntil - Date.now();
  if (left <= 0) { stopWorkMode(true); toast('Автономная работа завершена: время истекло', 'ok', 3500); return; }
  const hhmm = mskTimeString(state.workUntil);
  let hours = Math.floor(left / 3600e3);
  let mins = Math.round((left % 3600e3) / 60e3);
  if (mins === 60) { hours++; mins = 0; }
  const leftStr = hours > 0 ? `${hours} ч ${mins} мин` : `${Math.max(1, mins)} мин`;
  const t = $('#work-ind-text');
  if (t) t.textContent = `до ${hhmm} МСК · ${leftStr}`;
  el.classList.remove('hidden');
}
function buildWorkPing() { /* пинг делает сервер (автономка серверная) */ }

/* ============================================================
 *  Живой ход: подключение к серверной генерации, статус, дополнения
 *  (как в OpenCode: ход живёт на сервере, клиент лишь наблюдает,
 *  может дополнить задание по ходу и остановить)
 * ============================================================ */

/** Отцепить клиент от хода (НЕ отменяя генерацию на сервере). */
function detachLiveUI() {
  // Новый токен делает finally старого соединения неактуальным (иначе его
  // завершение затрёт состояние нового подключения — гонка при переподключении)
  state.runToken = (Number(state.runToken) || 0) + 1;
  if (state.liveAttach?.abort) { try { state.liveAttach.abort(); } catch { /* ignore */ } }
  state.liveAttach = null;
  if (state.abortController && !state.abortRequested) { try { state.abortController.abort(); } catch { /* ignore */ } }
  state.abortController = null;
  if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
  if (draftRaf) { cancelAnimationFrame(draftRaf); draftRaf = null; }
  if (liveRunRaf) { cancelAnimationFrame(liveRunRaf); liveRunRaf = null; }
  state.streaming = false;
  state.live = null;
  state.liveStatus = null;
  updateStreamingUI();
  updateLiveStatusBar();
}

/** Есть ли на сервере идущий ход для чата? Если да — подключаемся вживую. */
async function checkRunningStream(convId) {
  let info = null;
  try {
    const st = await api(`/api/chat/status?conversationId=${encodeURIComponent(convId)}`);
    info = st?.stream || null;
    if (Array.isArray(st?.processes)) { state.processes = st.processes; updateProcBar(); }
  } catch { return null; }
  if (info?.active) {
    if (state.liveAttach?.convId === convId) return info;
    if (state.current?.id !== convId) return info; // пользователь уже ушёл из чата
    attachToRun(convId, info);
  }
  return info;
}

/** Подключение к идущему серверному ходу: догоняем пропущенное и смотрим вживую. */
async function attachToRun(convId, info) {
  detachLiveUI();
  const token = state.runToken;
  state.streaming = true;
  state.abortRequested = false;
  state.live = { segments: [], draft: emptyDraft() };
  state.liveStatus = info?.live || null;
  state.turnStartedAt = info?.startedAt || Date.now();
  state.stickBottom = true;
  clearApprovals();
  updateStreamingUI();
  updateLiveStatusBar();
  renderMessages();
  scrollToBottom(true);
  const ctrl = new AbortController();
  state.liveAttach = { convId, abort: () => ctrl.abort(), token };
  const headers = {};
  if (state.token) headers['X-Access-Token'] = state.token;
  let terminal = false;
  const onEv = (ev) => {
    if (ev.type === 'done' || ev.type === 'error' || ev.type === 'aborted' || ev.type === 'idle') terminal = true;
    handleChatEvent(ev);
  };
  try {
    const res = await fetch(apiUrl(`/api/chat/events?conversationId=${encodeURIComponent(convId)}`), { headers, signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    await readSSE(res, onEv);
  } catch { /* тихо: проверим статус ниже */ }
  finally {
    // Соединение уже заменено другим (переподключение/смена чата) — не трогаем новое состояние
    if (state.runToken !== token) return;
    if (!terminal && !state.abortRequested) {
      // Поток оборвался без финального события (сон/сеть/вкладка) — ход на сервере жив.
      let st = null;
      try { st = await api(`/api/chat/status?conversationId=${encodeURIComponent(convId)}`, { timeoutMs: 6000 }); } catch { /* ignore */ }
      if (state.runToken !== token) return;
      if (st?.stream?.active) {
        state.liveAttach = null;
        const retry = () => {
          if (state.runToken !== token) return;
          if (state.current?.id !== convId) return;
          if (state.abortRequested) {
            state.streaming = false;
            state.abortRequested = false;
            state.live = null;
            state.liveStatus = null;
            clearApprovals();
            updateStreamingUI();
            updateLiveStatusBar();
            reloadCurrentConversation().catch(() => {});
            return;
          }
          attachToRun(convId, st.stream).catch(() => {});
        };
        setTimeout(retry, 350);
        return;
      }
    }
    const wasAborted = state.abortRequested;
    state.abortRequested = false;
    state.liveAttach = null;
    if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
    if (draftRaf) { cancelAnimationFrame(draftRaf); draftRaf = null; }
    if (liveRunRaf) { cancelAnimationFrame(liveRunRaf); liveRunRaf = null; }
    state.streaming = false;
    state.live = null;
    state.liveStatus = null;
    clearApprovals();
    updateStreamingUI();
    updateLiveStatusBar();
    if (state.current?.id === convId) {
      try { await reloadCurrentConversation(); } catch { /* ignore */ }
      loadConversations().catch(() => {});
    }
    // Нажали ■ во время хода автономки — останавливаем и её
    if (wasAborted && state.workUntil) {
      stopWorkMode(true);
      toast('Автономная работа остановлена (Стоп)', 'warn', 3000);
    }
  }
}

/** Дополнение задания по ходу работы — ход не прерывается (как «steer» в OpenCode). */
async function sendSteer(textOverride) {
  const conv = state.current;
  if (!conv) return;
  const input = $('#input');
  const text = textOverride !== undefined && textOverride !== null ? String(textOverride) : input.value.trim();
  if (!text) { toast('Напишите текст дополнения — он попадёт к агенту на ближайшем шаге', 'info', 3200); return; }
  try {
    await api('/api/chat/extra', { method: 'POST', body: JSON.stringify({ conversationId: conv.id, text }), timeoutMs: 8000 });
    input.value = '';
    autosizeInput();
    state.pendingAttachments = [];
    renderAttachments();
    const m = { id: 'local-x-' + uid(), role: 'user', kind: 'extra', content: text, createdAt: new Date().toISOString() };
    conv.messages.push(m);
    appendExtraMessageToDom(m, false);
    scrollToBottom(false);
    toast('Дополнение передано — агент учтёт его на ближайшем шаге', 'ok', 2600);
  } catch (e) {
    toast(e.message, 'err', 4000);
  }
}

const LIVE_STATUS_LABEL = {
  thinking: 'Думает',
  writing: 'Пишет ответ',
  tool: 'Работает с инструментом',
  awaiting: 'Ждёт подтверждения',
  done: 'Готово',
  error: 'Ошибка',
  aborted: 'Остановлено',
};

function fmtElapsed(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s} с`;
}

/** Единая строка статуса хода: «Думает · шаг 2 · 1:32». Обновляется раз в секунду. */
function updateLiveStatusBar() {
  const el = $('#live-status');
  if (!el) return;
  const txt = $('#live-status-text');
  const final = state.finalStatus;
  if (!state.streaming) {
    if (final && Date.now() - final.at < 6000) {
      el.className = 'live-status show ' + (final.cls || 'done');
      el.querySelector('.ls-ic').innerHTML = icon(final.icon || 'check');
      if (txt) txt.textContent = final.text;
      return;
    }
    if (final && Date.now() - final.at >= 6000) state.finalStatus = null;
    el.className = 'live-status hidden';
    return;
  }
  const st = state.liveStatus || {};
  const label = LIVE_STATUS_LABEL[st.status] || 'Работает';
  const step = st.step ? ` · шаг ${st.step}` : '';
  let detail = '';
  if (st.status === 'tool' && (st.toolName || st.detail)) detail = ` · ${[st.toolName, st.detail].filter(Boolean).join(': ')}`;
  else if (st.status === 'awaiting' && st.toolName) detail = ` · ${st.toolName}`;
  else if (st.status === 'error' && st.detail) detail = ` · ${st.detail}`;
  const elapsed = state.turnStartedAt ? fmtElapsed(Date.now() - state.turnStartedAt) : '';
  el.className = 'live-status show ' + (st.status || 'thinking');
  el.querySelector('.ls-ic').innerHTML = icon(st.status === 'awaiting' ? 'lock' : st.status === 'error' ? 'alert' : 'loader');
  if (txt) txt.textContent = `${label}${step}${detail}${elapsed ? ' · ' + elapsed : ''}`;
}

function showFinalStatus(text, cls = 'done', iconId = 'check') {
  state.finalStatus = { text, cls, icon: iconId, at: Date.now() };
  updateLiveStatusBar();
}

function updateProcBar() {
  const el = $("#proc-bar");
  if (!el) return;
  const now = Date.now();
  const list = (state.processes || []).filter((p) => p.status === "running" || (p.finishedAt && now - p.finishedAt < 15000));
  if (!list.length) {
    el.className = "proc-bar hidden";
    el.innerHTML = "";
    return;
  }
  el.className = "proc-bar";
  el.innerHTML = list.slice(0, 4).map((p) => {
    const running = p.status === "running";
    const err = p.status === "error";
    const cls = running ? "running" : (err ? "error" : "done");
    const ic = running ? `<span class="spin" style="display:inline-flex">${icon("loader")}</span>` : icon(err ? "alert" : "check");
    const dur = running ? fmtElapsed(now - p.startedAt) : fmtElapsed(p.durationMs || 0);
    const target = p.target ? `<span class="proc-target">${esc(p.target)}</span>` : "";
    const cmd = p.command ? ` title="${esc(p.command)}"` : "";
    return `<div class="proc-chip ${cls}"${cmd}>
      <span class="proc-ic">${ic}</span>
      <span class="proc-name">${esc(p.name || "Процесс")}</span>
      ${target}
      <span class="proc-dur">${dur}</span>
    </div>`;
  }).join("");
}



async function sendMessage(textOverride, { regenerate = false, cont = false } = {}) {
  haptic('light');
  // Во время работы можно ДОПОЛНЯТЬ задание, не прерывая ход (как в OpenCode)
  if (state.streaming) {
    if (!regenerate && !cont) return sendSteer(textOverride);
    return; // «заново»/«продолжить» во время хода недоступны
  }
  if (!state.current) await newChat();
  const conv = state.current;
  if (!conv) return;
  ensureModel();
  if (!findModel(state.currentModel)) {
    toast('Сначала выберите модель (нужен провайдер с API-ключом и моделью)', 'warn', 4000);
    toggleModelPopover();
    return;
  }
  const input = $('#input');
  const text = textOverride !== undefined && textOverride !== null ? String(textOverride) : input.value.trim();
  const att = [...state.pendingAttachments];
  if (!regenerate && !cont && !text && !att.length) return;

  if (!regenerate && conv.messages.length === 0 && (!conv.title || conv.title === 'Новый чат') && text) {
    const firstLine = text.split('\n')[0].replace(/\s+/g, ' ');
    conv.title = firstLine.length > 60 ? firstLine.slice(0, 57) + '…' : firstLine;
  }
  const images = att.filter((a) => a.kind === 'image').map((a) => ({ name: a.name, dataUrl: a.dataUrl }));
  const attachments = att.filter((a) => a.kind === 'text').map((a) => ({ name: a.name, content: a.content }));

  if (!regenerate && !cont) {
    let display = text;
    for (const a of attachments) display += `\n\n[Вложение: ${a.name}]\n\`\`\`\n${a.content.slice(0, 4000)}${a.content.length > 4000 ? '\n…' : ''}\n\`\`\``;
    conv.messages.push({ id: 'local-' + uid(), role: 'user', content: display, images, createdAt: new Date().toISOString() });
    input.value = '';
    autosizeInput();
    state.pendingAttachments = [];
    renderAttachments();
  } else {
    let lastUser = -1;
    for (let i = conv.messages.length - 1; i >= 0; i--) if (conv.messages[i].role === 'user') { lastUser = i; break; }
    if (lastUser < 0) { toast('Нет сообщения для повторной генерации', 'warn'); return; }
    conv.messages = conv.messages.slice(0, lastUser + 1);
  }

  clearApprovals();
  state.live = null;
  state.stickBottom = true;
  state.streaming = true;
  state.turnStartedAt = Date.now();
  state.abortRequested = false;
  state.pendingError = null;
  const token = (state.runToken = (Number(state.runToken) || 0) + 1);
  const ctrl = new AbortController();
  state.abortController = ctrl;
  updateStreamingUI();
  renderAll();
  scrollToBottom(true);

  const convId = conv.id;
  const body = { conversationId: convId, model: state.currentModel, regenerate, continue: cont, content: text, images, attachments };
  let terminal = false;
  const onEv = (ev) => {
    if (ev.type === 'done' || ev.type === 'error' || ev.type === 'aborted') terminal = true;
    handleChatEvent(ev);
  };
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) headers['X-Access-Token'] = state.token;
    const res = await fetch(apiUrl('/api/chat'), { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const t = await res.text();
        try { msg = JSON.parse(t).error || msg; } catch { msg = t || msg; }
      } catch { /* ignore */ }
      throw new Error(msg);
    }
    await readSSE(res, onEv);
  } catch (e) {
    if (!(e.name === 'AbortError' || state.abortRequested)) {
      if (state.backgroundDrop) {
        // Вкладка была свёрнута: Android/браузер приостанавливают сеть — это не ошибка сервера.
        state.pendingError = null;
        state.networkPaused = true;
      } else {
        const m = e.message === 'Failed to fetch' ? 'Нет связи с сервером' : (e.message || String(e));
        toast('Ошибка: ' + m, 'err', 6000);
        state.pendingError = m;
      }
    }
  } finally {
    // Если за это время подключились заново или сменили чат — не затираем новое состояние
    if (state.runToken !== token) return;
    if (!terminal && !state.abortRequested) {
      // Поток закрылся без финального события, но ход мог остаться на сервере
      let st = null;
      try { st = await api(`/api/chat/status?conversationId=${encodeURIComponent(convId)}`, { timeoutMs: 6000 }); } catch { /* ignore */ }
      if (state.runToken !== token) return;
      if (st?.stream?.active) {
        state.abortController = null;
        state.pendingError = null;
        attachToRun(convId, st.stream).catch(() => {});
        return;
      }
    }
    const wasAborted = state.abortRequested;
    state.streaming = false;
    state.abortController = null;
    state.abortRequested = false;
    state.live = null;
    state.liveStatus = null;
    clearApprovals();
    updateStreamingUI();
    if (state.current?.id === convId) {
      try { await reloadCurrentConversation(); } catch { renderAll(); }
      if (state.pendingError) {
        const msgs = state.current.messages;
        const last = msgs[msgs.length - 1];
        if (!last || !last.error) {
          msgs.push({ id: 'local-err-' + uid(), role: 'assistant', content: '', error: state.pendingError, createdAt: new Date().toISOString() });
          renderAll();
          scrollToBottom(false);
        }
        state.pendingError = null;
      }
      loadConversations().catch(() => {});
      // Связь падала/вкладка спала, а ход на сервере мог жить дальше — переподключаемся
      if (state.networkPaused || state.backgroundDrop) {
        resumeAfterBackground();
      }
    }
    // Режим автономной работы — сервер пингует агента сам; клиент только показывает индикатор
    if (state.workUntil) {
      if (wasAborted) { stopWorkMode(true); toast('Автономная работа остановлена (Стоп)', 'warn', 3000); }
      updateWorkIndicator();
    }
  }
}

function stopStream() {
  if (!state.streaming) return;
  haptic('medium');
  state.abortRequested = true;
  const id = state.current?.id;
  try { state.abortController?.abort(); } catch { /* ignore */ }
  try { state.liveAttach?.abort?.(); } catch { /* ignore */ }
  if (id) api('/api/chat/stop', { method: 'POST', body: JSON.stringify({ conversationId: id }), timeoutMs: 5000 }).catch(() => {});
  clearApprovals();
}

async function stopStreamAndWait() {
  if (!state.streaming) return;
  stopStream();
  for (let i = 0; i < 80 && state.streaming; i++) await sleep(50);
  if (state.streaming) {
    state.streaming = false;
    state.live = null;
    updateStreamingUI();
    renderMessages();
  }
}

function updateStreamingUI() {
  const btn = $('#btn-send');
  if (!btn) return;
  document.body.classList.toggle('is-streaming', !!state.streaming);
  btn.classList.toggle('stop', state.streaming);
  btn.title = state.streaming ? 'Остановить генерацию' : 'Отправить (Enter)';
  const ic = $('#send-icon');
  if (ic) ic.innerHTML = icon(state.streaming ? 'stop' : 'send');
  const hint = $('#composer-hint');
  if (hint) {
    const s = state.data?.settings || {};
    hint.textContent = state.streaming
      ? 'Работает… ■ — остановить · напишите и нажмите Enter — дополнит задание по ходу'
      : (s.sendOnEnter === false ? 'Ctrl+Enter — отправить · Enter — новая строка' : 'Enter — отправить · Shift+Enter — новая строка');
  }
  updateLiveStatusBar();
}

/* ============================================================
 *  Подтверждение инструментов (approval)
 * ============================================================ */
function enqueueApproval(ev) {
  state.approvals.push(ev);
  if (!state.activeApproval) showNextApproval();
}

function showNextApproval() {
  const ev = state.approvals.shift();
  if (!ev || !state.live) {
    state.activeApproval = null;
    state.approvals = [];
    closeApprovalModal();
    return;
  }
  haptic('medium');
  state.activeApproval = ev;
  renderApprovalModal(ev);
}

function renderApprovalModal(ev) {
  let overlay = $('#approval-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'approval-overlay';
    $('#modal-root').appendChild(overlay);
  }
  const src = TOOL_SRC_ICON[ev.source] ? ev.source : 'plugin';
  const srcLabel = src === 'ssh' ? 'SSH' : src === 'mcp' ? 'MCP' : src === 'plugin' ? 'Плагин' : 'Инструмент';
  const badgeCls = src === 'ssh' ? 'cyan' : src === 'mcp' ? 'violet' : src === 'plugin' ? 'amber' : '';
  overlay.innerHTML = `<div class="modal-card approval-card">
    <div class="approval-top">
      <div class="approval-ic">${icon('lock')}</div>
      <div style="flex:1;min-width:0">
        <h3>Разрешить выполнение инструмента?</h3>
        <div class="approval-sub"><span class="badge ${badgeCls}">${srcLabel}</span><strong>${esc(ev.title || ev.name)}</strong><code>${esc(ev.name)}</code></div>
      </div>
    </div>
    <div class="approval-body">
      ${ev.description ? `<p class="approval-desc">${esc(String(ev.description).slice(0, 600))}</p>` : ''}
      <div class="tool-section-title">Аргументы</div>
      <pre class="tool-pre">${esc(prettyArgs(ev.arguments))}</pre>
    </div>
    ${state.approvals.length ? `<div class="queue-note">Ещё запросов в очереди: ${state.approvals.length}</div>` : ''}
    <div class="approval-foot">
      <button class="btn ghost" data-approve="deny">Отклонить</button>
      <button class="btn" data-approve="always" title="Не спрашивать подтверждение для этого инструмента в этом чате">Всегда разрешать</button>
      <button class="btn primary" data-approve="allow">Разрешить</button>
    </div>
  </div>`;
}

function closeApprovalModal() {
  const o = $('#approval-overlay');
  if (o) o.remove();
}

async function decideApproval(decision) {
  const ev = state.activeApproval;
  if (!ev) return;
  state.activeApproval = null;
  closeApprovalModal();
  if (decision === 'deny') {
    const tc = findLiveToolCall(ev.toolCallId);
    if (tc) { tc.status = 'denied'; forceOpenTool(tc.id); }
    renderMessages();
    scrollToBottom(false);
  }
  try {
    await api('/api/chat/approve', { method: 'POST', body: JSON.stringify({ approvalId: ev.approvalId, decision }) });
  } catch (e) {
    toast('Не удалось отправить решение: ' + e.message, 'err');
  }
  showNextApproval();
}

function clearApprovals() {
  state.approvals = [];
  state.activeApproval = null;
  closeApprovalModal();
}

/* ============================================================
 *  Композер и вложения
 * ============================================================ */
function autosizeInput() {
  const el = $('#input');
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 220) + 'px';
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('ошибка чтения'));
    fr.readAsDataURL(file);
  });
}
function readAsText(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('ошибка чтения'));
    fr.readAsText(file);
  });
}

async function handleFiles(fileList) {
  const files = [...(fileList || [])];
  if (!files.length) return;
  for (const f of files) {
    try {
      if (/^image\//.test(f.type)) {
        if (f.size > 8 * 1024 * 1024) { toast(`Изображение «${f.name}» больше 8 МБ`, 'warn'); continue; }
        const dataUrl = await readAsDataURL(f);
        state.pendingAttachments.push({ kind: 'image', name: f.name, dataUrl });
      } else if (/^(text\/|application\/(json|xml|javascript|x-yaml|x-sh))/.test(f.type) || /\.(txt|md|markdown|json|ya?ml|toml|ini|conf|cfg|js|mjs|cjs|ts|tsx|jsx|py|rb|go|rs|java|kt|c|h|cpp|hpp|cs|php|sh|bash|zsh|sql|html?|css|scss|xml|csv|log|env|gitignore)$/i.test(f.name)) {
        if (f.size > 1024 * 1024) { toast(`Файл «${f.name}» больше 1 МБ`, 'warn'); continue; }
        const content = await readAsText(f);
        state.pendingAttachments.push({ kind: 'text', name: f.name, content: content.slice(0, 120000) });
      } else if (/\.zip$/i.test(f.name)) {
        await importZipProject(f);
      } else {
        toast(`Неподдерживаемый тип файла: ${f.name}. Поддерживаются изображения, текстовые файлы и .zip.`, 'warn', 5000);
      }
    } catch (e) { toast(`Не удалось прочитать «${f.name}»: ${e.message}`, 'err'); }
  }
  renderAttachments();
  $('#input')?.focus();
}

function renderAttachments() {
  const box = $('#attachments');
  if (!box) return;
  const list = state.pendingAttachments;
  box.classList.toggle('hidden', !list.length);
  box.innerHTML = list.map((a, i) => `<div class="attachment">
    ${a.kind === 'image' ? `<img src="${esc(a.dataUrl)}" alt="">` : `<span class="file-ic">${icon('file')}</span>`}
    <span title="${esc(a.name)}">${esc(a.name)}</span>
    <button data-action="remove-attachment" data-idx="${i}" title="Убрать">${icon('x')}</button>
  </div>`).join('');
}

function removeAttachment(idx) {
  state.pendingAttachments.splice(idx, 1);
  renderAttachments();
}

/* ============================================================
 *  Библиотека промптов (поповер)
 * ============================================================ */
function togglePromptPopover() {
  if (state.popover?.type === 'prompts') { closePopover(); return; }
  const prompts = state.data?.prompts || [];
  const el = document.createElement('div');
  el.className = 'popover prompt-pop';
  el.innerHTML = `<div class="pop-list">${prompts.length
    ? prompts.map((p, i) => `<button class="prompt-item" data-action="insert-prompt" data-idx="${i}"><strong>${esc(p.title)}</strong><span>${esc(p.text)}</span></button>`).join('')
    : '<div class="pop-empty">Нет сохранённых промптов.<br>Добавьте их в настройках.</div>'}</div>
    <div class="pop-foot"><button class="btn sm" data-action="manage-prompts">${icon('settings')}Управлять промптами</button></div>`;
  showPopover(el, $('#btn-prompt-lib'), { type: 'prompts' });
}

function insertPrompt(idx) {
  const p = state.data?.prompts?.[idx];
  if (!p) return;
  const input = $('#input');
  input.value = input.value.trim() ? input.value.replace(/\s*$/, '') + '\n' + p.text : p.text;
  autosizeInput();
  closePopover();
  input.focus();
  try { input.setSelectionRange(input.value.length, input.value.length); } catch { /* ignore */ }
}

/* ============================================================
 *  Настройки чата (поповер) и действия с чатом
 * ============================================================ */
function toggleConvPopover() {
  if (state.popover?.type === 'conv') { closePopover(); return; }
  const conv = state.current;
  if (!conv) return;
  const s = state.data?.settings || {};
  const auto = conv.autoApprove === true || (conv.autoApprove == null && s.autoApproveTools === true);
  const el = document.createElement('div');
  el.className = 'popover conv-pop';
  el.innerHTML = `<div class="conv-pop-inner">
    <div class="field"><span>Системный промпт чата</span><textarea id="cs-system" placeholder="${esc(s.defaultSystemPrompt ? 'По умолчанию — из настроек' : 'Например: Ты — опытный DevOps-инженер…')}">${esc(conv.systemPrompt || '')}</textarea></div>
    <div class="field-row">
      <label class="field"><span>Температура</span><input id="cs-temp" type="number" min="0" max="1" step="0.1" value="${conv.temperature ?? ''}" placeholder="${esc(s.temperature ?? 0.7)}"><span class="field-hint">Безопасный диапазон 0–1. Выше 1 модель может рассыпаться в смесь языков.</span></label>
      <label class="field"><span>Макс. токенов ответа</span><input id="cs-maxtokens" type="number" min="64" max="32768" step="256" value="${conv.maxTokens ?? ''}" placeholder="${esc(s.maxTokens ?? 4096)}"><span class="field-hint">До 32 768 токенов.</span></label>
      <label class="field"><span>Раздумия модели</span><select id="cs-reasoning">
        <option value="" ${!conv.reasoningEffort ? 'selected' : ''}>По умолчанию</option>
        <option value="high" ${conv.reasoningEffort === 'high' ? 'selected' : ''}>Высокие — глубокие размышления</option>
        <option value="medium" ${conv.reasoningEffort === 'medium' ? 'selected' : ''}>Средние</option>
        <option value="low" ${conv.reasoningEffort === 'low' ? 'selected' : ''}>Низкие — быстрые ответы</option>
      </select><span class="field-hint">Для моделей с режимом размышлений (GLM, GPT-o, DeepSeek R). Высокие — дольше, но качественнее.</span></label>
    </div>
    <div class="form-section-title">Агент</div>
    <label class="field"><span>Профиль поведения чата</span><select id="cs-agent">
      <option value="">По умолчанию (системный промпт чата)</option>
      ${(state.data?.agents || []).map((a) => `<option value="${esc(a.id)}" ${conv.agentId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
    </select></label>
    <label class="checkbox-row"><input type="checkbox" id="cs-autoapprove" ${auto ? 'checked' : ''}> Авто-подтверждение инструментов</label>
    <div class="form-section-title">Автономная работа</div>
    <div class="field-row">
      <label class="field" style="flex:0 0 150px"><span>Работать до (МСК)</span><input id="cs-work" type="time" value="${state.workUntil ? mskTimeString(state.workUntil) : ''}"></label>
      <div class="work-actions">
        <button class="btn sm" data-action="start-work">${icon('zap')}Включить</button>
        ${state.workUntil ? `<button class="btn sm danger" data-action="stop-work">${icon('x')}Стоп</button>` : ''}
      </div>
    </div>
    <p class="field-hint">Агент будет работать до указанного времени по МСК без остановки — <strong>сервер продолжит работу, даже если закрыть приложение</strong>: когда он решит, что закончил, ему придёт системное уведомление «продолжай работать до ЧЧ:ММ МСК — улучшай и добавляй», и он продолжит. Инструменты подтверждаются автоматически. Кнопка «Стоп» отключает режим.</p>
    <div class="form-actions">
      <button class="btn primary sm" data-action="save-conv-settings">${icon('check')}Сохранить</button>
      <button class="btn sm ghost" data-action="export-chat">${icon('download')}Экспорт .md</button>
      <button class="btn sm ghost" data-action="clear-chat">${icon('erase')}Очистить</button>
      <button class="btn sm danger" data-action="delete-chat">${icon('trash')}Удалить</button>
    </div>
    <p class="field-hint" style="margin-top:9px">Модель: ${esc(state.currentModel ? `${state.currentModel.providerId} / ${state.currentModel.modelId}` : 'не выбрана')}. Пустые поля — значения по умолчанию из общих настроек.</p>
  </div>`;
  showPopover(el, $('#btn-conv-settings'), { type: 'conv', align: 'right' });
}

async function saveConvSettings() {
  const conv = state.current;
  if (!conv) return;
  const patch = {
    systemPrompt: $('#cs-system')?.value ?? '',
    autoApprove: Boolean($('#cs-autoapprove')?.checked),
    agentId: $('#cs-agent')?.value || null,
  };
  const t = $('#cs-temp')?.value.trim();
  const mt = $('#cs-maxtokens')?.value.trim();
  patch.temperature = t === '' ? null : Math.min(1, Math.max(0, Number(t)));
  patch.maxTokens = mt === '' ? null : Math.min(32768, Math.max(64, Math.round(Number(mt))));
  const re = $('#cs-reasoning')?.value || '';
  patch.reasoningEffort = ['high', 'medium', 'low'].includes(re) ? re : null;
  if (Number.isNaN(patch.temperature)) patch.temperature = null;
  if (Number.isNaN(patch.maxTokens)) patch.maxTokens = null;
  try {
    await api(`/api/conversations/${conv.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    Object.assign(conv, patch);
    closePopover();
    updateConvAutoApprove();
    toast('Настройки чата сохранены', 'ok', 1800);
  } catch (e) { toast(e.message, 'err'); }
}

async function exportChat() {
  const c = state.current;
  if (!c) return;
  const lines = [`# ${c.title || 'Чат'}`, '', `Модель: ${c.model ? `${c.model.providerName || c.model.providerId} / ${c.model.modelId}` : '—'}`, `Дата: ${new Date(c.createdAt).toLocaleString('ru-RU')}`, ''];
  for (const m of c.messages || []) {
    if (m.role === 'user') {
      lines.push('## Пользователь', '', m.content || '', '');
    } else if (m.role === 'assistant') {
      if (m.content) lines.push('## Astral', '', m.content, '');
      if (m.error) lines.push(`> **Ошибка:** ${m.error}`, '');
      for (const tc of m.toolCalls || []) {
        const t = (c.messages || []).find((x) => x.role === 'tool' && x.toolCallId === tc.id);
        lines.push(`<details><summary>Инструмент: ${tc.title || tc.name} (${tc.name})</summary>`, '', 'Аргументы:', '', '```json', prettyArgs(tc.arguments), '```', '');
        if (t) lines.push('Результат:', '', '```', t.content || '', '```', '');
        lines.push('</details>', '');
      }
    }
  }
  const base = (c.title || 'chat').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40) || 'chat';
  downloadText(`${base}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
  closePopover();
  toast('Чат экспортирован в Markdown', 'ok', 1800);
}

async function clearCurrentChat() {
  const c = state.current;
  if (!c) return;
  if (!confirm('Очистить все сообщения в этом чате?')) return;
  try {
    const { conversation } = await api(`/api/conversations/${c.id}`, { method: 'PATCH', body: JSON.stringify({ messages: [], usage: { promptTokens: 0, completionTokens: 0 } }) });
    state.current = conversation;
    closePopover();
    renderAll();
    updateConvSummary();
    toast('Чат очищен', 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

async function deleteCurrentChat() {
  const c = state.current;
  if (!c) return;
  closePopover();
  await deleteConversation(c.id);
}

function editUserMessage(index) {
  const conv = state.current;
  if (!conv || state.streaming) return;
  const m = conv.messages[index];
  if (!m || m.role !== 'user') return;
  const bubble = document.querySelector(`.msg.user[data-index="${index}"] .bubble`);
  if (!bubble || bubble.querySelector('.edit-msg-input')) return;
  const original = String(m.content || '');
  bubble.innerHTML = `<div class="edit-wrap"><textarea class="edit-msg-input"></textarea><div class="edit-hint">Enter — сохранить и отправить · Esc — отмена</div></div>`;
  const ta = bubble.querySelector('.edit-msg-input');
  ta.value = original;
  const autosize = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 280) + 'px'; };
  autosize();
  ta.focus();
  try { ta.setSelectionRange(original.length, original.length); } catch { /* ignore */ }
  ta.addEventListener('input', autosize);
  let closed = false;
  const close = () => { if (closed) return; closed = true; renderMessages(); };
  const commit = async () => {
    if (closed) return;
    const clean = ta.value.trim();
    if (!clean || clean === original) { close(); return; }
    closed = true;
    const remaining = conv.messages.slice(0, index);
    try {
      await api(`/api/conversations/${conv.id}`, { method: 'PATCH', body: JSON.stringify({ messages: remaining }) });
      conv.messages = remaining;
      renderAll();
      await sendMessage(clean);
    } catch (e) { toast(e.message, 'err'); renderMessages(); }
  };
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
}

async function deleteMessage(index) {
  const conv = state.current;
  if (!conv || state.streaming) return;
  const m = conv.messages[index];
  if (!m) return;
  let end = index + 1;
  if (m.role === 'assistant') while (end < conv.messages.length && conv.messages[end].role === 'tool') end += 1;
  if (!confirm('Удалить это сообщение?')) return;
  const remaining = conv.messages.slice(0, index).concat(conv.messages.slice(end));
  try {
    await api(`/api/conversations/${conv.id}`, { method: 'PATCH', body: JSON.stringify({ messages: remaining }) });
    conv.messages = remaining;
    renderAll();
    updateConvSummary();
    toast('Сообщение удалено', 'ok', 1500);
  } catch (e) { toast(e.message, 'err'); }
}

/* ============================================================
 *  Сайдбар (мобильный) и копирование
 * ============================================================ */
function openSidebar() {
  $('#sidebar').classList.add('open');
  $('#sidebar-backdrop').classList.remove('hidden');
}
function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebar-backdrop').classList.add('hidden');
}

/* Вкладки сайдбара MD3: «Начало» и «Чаты» */
function setSidebarTab(tab) {
  state.sidebarTab = tab === 'chats' ? 'chats' : 'home';
  try { localStorage.setItem('nexus.sbTab', state.sidebarTab); } catch { /* ignore */ }
  document.querySelectorAll('.sidebar-tabs .side-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.sidebarTab));
  $('#sb-home')?.classList.toggle('hidden', state.sidebarTab !== 'home');
  $('#sb-chats')?.classList.toggle('hidden', state.sidebarTab !== 'chats');
}
function initSidebarTabs() {
  document.querySelectorAll('.sidebar-tabs .side-tab').forEach((b) => b.addEventListener('click', () => setSidebarTab(b.dataset.tab)));
  setSidebarTab(localStorage.getItem('nexus.sbTab') || 'home');
  $('#hc-terminal')?.addEventListener('click', () => { const p = $('#right-panel'); if (!p.classList.contains('open')) p.classList.add('open'); });
  $('#hc-settings')?.addEventListener('click', () => openSettings('providers'));
  $('#hc-agents')?.addEventListener('click', () => openSettings('agents'));
  $('#hc-theme')?.addEventListener('click', toggleTheme);
}

async function copyText(text, okMsg = 'Скопировано') {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else throw new Error('no clipboard');
    toast(okMsg, 'ok', 1400);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) { toast(okMsg, 'ok', 1400); return true; }
    } catch { /* ignore */ }
    toast('Не удалось скопировать', 'err');
    return false;
  }
}

/* ============================================================
 *  Правая панель: терминал и инструменты
 * ============================================================ */
function openPanel(tab = 'terminal') {
  closePopover();
  const panel = $('#right-panel');
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  $('#panel-backdrop').classList.remove('hidden');
  $('#btn-terminal').classList.add('active');
  switchPanelTab(tab);
}

function closePanel() {
  const panel = $('#right-panel');
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  $('#panel-backdrop').classList.add('hidden');
  $('#btn-terminal').classList.remove('active');
}

function switchPanelTab(tab) {
  state.panelTab = tab;
  $$('.tab[data-panel-tab]').forEach((b) => b.classList.toggle('active', b.dataset.panelTab === tab));
  $('#panel-terminal').classList.toggle('hidden', tab !== 'terminal');
  $('#panel-tools').classList.toggle('hidden', tab !== 'tools');
  if (tab === 'terminal') {
    requestAnimationFrame(async () => {
      await ensureXterm().catch(() => null);
      initTerminal();
      try { state.fit?.fit(); } catch { /* ignore */ }
      flushTermPending(false);
    });
  } else {
    renderToolsPanel();
  }
}

function toggleTerminalPanel() {
  const open = $('#right-panel').classList.contains('open');
  if (open && state.panelTab === 'terminal') closePanel();
  else openPanel('terminal');
}

function renderToolsChip() {
  const n = state.tools?.length || 0;
  const el = $('#tools-count');
  if (el) el.textContent = String(n);
  $('#btn-tools-chip')?.classList.toggle('has-tools', n > 0);
}

function renderToolsPanel() {
  const box = $('#tools-panel-content');
  if (!box) return;
  const tools = state.tools || [];
  const cfg = state.data || {};
  const groups = [
    { key: 'ssh', title: 'SSH-серверы', icon: 'server', empty: (cfg.sshServers || []).length ? 'Нет доступных SSH-инструментов.' : 'SSH-серверы не настроены. Добавьте сервер в настройках — и модель сможет выполнять команды, читать и писать файлы, а у вас появится полноценный терминал.' },
    { key: 'mcp', title: 'MCP-серверы', icon: 'plug', empty: 'Нет подключённых MCP-серверов. Подключите MCP-сервер в настройках, и его инструменты станут доступны модели.' },
    { key: 'plugin', title: 'Плагины', icon: 'puzzle', empty: 'Нет активных плагинов. Включите плагины в настройках.' },
  ];
  let html = `<div class="panel-note">${icon('info')} <strong>Как это работает.</strong> Модель сама вызывает инструменты, когда они нужны для ответа. Опасные действия отмечены ${icon('lock')} и требуют подтверждения — его можно отключить переключателем «Авто-подтверждение» под полем ввода или в настройках. Рабочая папка: <code>${esc(cfg.workspaceDir || '')}</code></div>`;
  for (const g of groups) {
    const list = tools.filter((t) => t.source === g.key);
    html += `<div class="tools-group"><div class="tools-group-title">${icon(g.icon)}${g.title} <span class="badge">${list.length}</span></div>`;
    if (!list.length) {
      html += `<div class="panel-note" style="margin-bottom:0">${esc(g.empty)}</div>`;
    } else {
      html += list.map((t) => `<div class="tool-row">
        <div class="tool-row-top"><span class="tool-row-title">${esc(t.title)}</span>${t.requiresApproval ? `<span class="badge amber">${icon('lock')}подтверждение</span>` : ''}</div>
        <div class="tool-row-desc">${esc(t.description)}</div>
        <div class="tool-row-name" style="color:var(--text-faint);margin-top:5px;font-weight:500">${esc(t.name)}</div>
      </div>`).join('');
    }
    html += '</div>';
  }
  box.innerHTML = html;
  hydrateIcons(box);
}

/* ---------- SSH-терминал ---------- */
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function b64decodeToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function populateTermSelect() {
  const sel = $('#term-server');
  if (!sel || !state.data) return;
  const servers = state.data.sshServers || [];
  const prev = state.termConnected || state.termWs ? (state.termServerId || sel.value) : (state.termSelected || state.termServerId || sel.value);
  if (!servers.length) {
    sel.innerHTML = '<option value="">Нет SSH-серверов</option>';
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  sel.innerHTML = servers.map((s) => `<option value="${esc(s.id)}">${esc(s.name || s.host)} — ${esc(s.username)}@${esc(s.host)}</option>`).join('');
  if (prev && servers.some((s) => s.id === prev)) sel.value = prev;
  state.termSelected = sel.value;
}

let xtermLoading = null;
function ensureXterm() {
  if (typeof Terminal !== 'undefined' && typeof FitAddon !== 'undefined') return Promise.resolve();
  if (!xtermLoading) {
    xtermLoading = new Promise((resolve, reject) => {
      const load = (src) => new Promise((ok, bad) => {
        const sc = document.createElement('script');
        sc.src = src;
        sc.onload = () => ok();
        sc.onerror = () => bad(new Error('Не удалось загрузить ' + src));
        document.head.appendChild(sc);
      });
      load('/vendor/xterm.js')
        .then(() => load('/vendor/xterm-addon-fit.js'))
        .then(resolve)
        .catch((e) => { xtermLoading = null; reject(e); });
    });
  }
  return xtermLoading;
}

function initTerminal() {
  if (state.term) { try { state.fit?.fit(); } catch { /* ignore */ } return; }
  if (typeof Terminal === 'undefined' || typeof FitAddon === 'undefined') return;
  const el = $('#terminal-container');
  if (!el || el.clientWidth === 0) return;
  const term = new Terminal({
    cursorBlink: true,
    fontSize: 13,
    fontFamily: "'JetBrains Mono', 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
    theme: {
      background: '#0d0d10', foreground: '#e8e8ea', cursor: '#f4f4f5', cursorAccent: '#0d0d10',
      selectionBackground: 'rgba(255,255,255,0.22)', black: '#161b22', red: '#ff7b72', green: '#3fb950',
      yellow: '#d29922', blue: '#58a6ff', magenta: '#bc8cff', cyan: '#39c5cf', white: '#b1bac4',
      brightBlack: '#6e7681', brightRed: '#ffa198', brightGreen: '#56d364', brightYellow: '#e3b341',
      brightBlue: '#79c0ff', brightMagenta: '#d2a8ff', brightCyan: '#56d4dd', brightWhite: '#ffffff',
    },
    scrollback: 5000,
    allowProposedApi: true,
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.open(el);
  state.term = term;
  state.fit = fit;
  flushTermPending(false);
  term.onData((data) => {
    const ws = state.termWs;
    if (ws && ws.readyState === 1 && state.termConnected) {
      try { ws.send(JSON.stringify({ type: 'input', data: b64encode(data) })); } catch { /* ignore */ }
    }
  });
  term.onResize(({ cols, rows }) => {
    const ws = state.termWs;
    if (ws && ws.readyState === 1 && state.termConnected) {
      try { ws.send(JSON.stringify({ type: 'resize', cols, rows })); } catch { /* ignore */ }
    }
  });
  try {
    const ro = new ResizeObserver(() => {
      if (state.term && el.clientWidth > 0) { try { fit.fit(); } catch { /* ignore */ } }
    });
    ro.observe(el);
  } catch { /* ignore */ }
  try { fit.fit(); } catch { /* ignore */ }
}

function setTermStatus(text, cls = '') {
  const el = $('#term-status');
  if (!el) return;
  el.textContent = text;
  el.className = 'term-status' + (cls ? ' ' + cls : '');
}

function updateTermButton() {
  const label = $('#term-connect-label');
  const btn = $('#btn-term-connect');
  if (!label || !btn) return;
  if (state.termWs) {
    label.textContent = state.termConnected ? 'Отключить' : 'Подключение…';
    btn.classList.toggle('danger', state.termConnected);
    btn.classList.remove('primary');
  } else {
    label.textContent = 'Подключить';
    btn.classList.add('primary');
    btn.classList.remove('danger');
  }
}

function flushTermPending(onlyCheck = false) {
  // Пока вкладка скрыта, вывод копится в памяти и не теряется: xterm внутри
  // скрытой вкладки может не успевать отрисовывать. Покажем при возврате.
  if (onlyCheck || document.hidden) return;
  if (!state.term) return;
  const pending = state.termPending || [];
  if (!pending.length) return;
  state.termPending = [];
  try { state.term.write(pending.join('')); } catch { /* ignore */ }
}

function disconnectTerminal(note, sendDisconnect = true, { keepWanted = false } = {}) {
  if (!keepWanted) {
    state.termWanted = false;
    if (state.termReconnectTimer) { clearTimeout(state.termReconnectTimer); state.termReconnectTimer = null; }
    state.termReconnectTries = 0;
  }
  const ws = state.termWs;
  state.termWs = null;
  state.termConnected = false;
  updateTermButton();
  if (ws) {
    if (sendDisconnect) { try { ws.send(JSON.stringify({ type: 'disconnect' })); } catch { /* ignore */ } }
    try { ws.close(); } catch { /* ignore */ }
  }
  if (!keepWanted) {
    state.termSessionId = null;
    state.termOffset = 0;
    state.termPending = [];
  }
  if (note) setTermStatus(note, 'warn');
  else if (note === '') setTermStatus('');
  if (state.term) { try { state.term.write('\r\n\x1b[2m[session closed]\x1b[0m\r\n'); } catch { /* ignore */ } }
}

function scheduleTermReconnect() {
  if (!state.termWanted || state.termReconnectTimer || state.termWs) return;
  if (state.termReconnectTries >= 6) {
    state.termWanted = false;
    state.termSessionId = null;
    state.termOffset = 0;
    setTermStatus('Соединение потеряно — нажмите «Подключить»', 'err');
    updateTermButton();
    return;
  }
  if (document.hidden) {
    // Не крутим попытки в фоне: продолжим сразу после возврата в приложение
    setTermStatus('Соединение потеряно — переподключимся при возврате', 'warn');
    return;
  }
  const delay = Math.min(6000, Math.round(500 * Math.pow(1.6, state.termReconnectTries)));
  state.termReconnectTries += 1;
  setTermStatus('Соединение потеряно — переподключение…', 'warn');
  state.termReconnectTimer = setTimeout(() => {
    state.termReconnectTimer = null;
    if (!state.termWanted || state.termWs) return;
    if (document.hidden) { scheduleTermReconnect(); return; }
    const id = $('#term-server')?.value || state.termServerId || state.termSelected;
    if (!id) { state.termWanted = false; updateTermButton(); return; }
    connectTerminal(id);
  }, delay);
}

async function connectTerminal(id) {
  await ensureXterm().catch(() => null);
  initTerminal();
  const term = state.term;
  if (!term) { setTermStatus('Терминал недоступен', 'err'); return; }
  try { state.fit?.fit(); } catch { /* ignore */ }
  const base = (state.serverBase || location.origin).replace(/^http/i, 'ws');
  const sid = state.termSessionId || '';
  const url = `${base}/ws/ssh?id=${encodeURIComponent(id)}&cols=${term.cols || 100}&rows=${term.rows || 30}${state.token ? `&token=${encodeURIComponent(state.token)}` : ''}` +
    (sid ? `&sessionId=${encodeURIComponent(sid)}&since=${Number(state.termOffset) || 0}` : '');
  let ws;
  try { ws = new WebSocket(url); } catch (e) {
    setTermStatus('Ошибка: ' + e.message, 'err');
    if (state.termWanted) scheduleTermReconnect();
    return;
  }
  state.termWs = ws;
  state.termConnected = false;
  state.termDecoder = new TextDecoder('utf-8');
  state.termServerId = id;
  state.termSelected = id;
  const sel = $('#term-server');
  state.termServerName = (sel && sel.value === id ? sel.selectedOptions[0]?.textContent : '') || state.data?.sshServers?.find((s) => s.id === id)?.name || id;
  setTermStatus('Подключение…', 'warn');
  updateTermButton();
  ws.onopen = () => { if (!state.termConnected) setTermStatus('Устанавливаем SSH-сессию…', 'warn'); };
  ws.onmessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }
    if (msg.type === 'status') {
      if (msg.status === 'connected') {
        state.termConnected = true;
        state.termWanted = true;
        state.termReconnectTries = 0;
        if (msg.sessionId) state.termSessionId = msg.sessionId;
        setTermStatus(`Подключено: ${state.termServerName}${msg.resumed ? ' · сессия восстановлена' : ''}`, 'ok');
        updateTermButton();
        flushTermPending(false);
        try { term.focus(); } catch { /* ignore */ }
      } else if (msg.status === 'error') {
        state.termWanted = false;
        if (state.termReconnectTimer) { clearTimeout(state.termReconnectTimer); state.termReconnectTimer = null; }
        state.termSessionId = null;
        state.termOffset = 0;
        setTermStatus('Ошибка: ' + (msg.error || 'неизвестная ошибка'), 'err');
        toast('SSH: ' + (msg.error || 'неизвестная ошибка'), 'err', 7000);
        disconnectTerminal(null, false);
      } else if (msg.status === 'disconnected') {
        state.termWanted = false;
        if (state.termReconnectTimer) { clearTimeout(state.termReconnectTimer); state.termReconnectTimer = null; }
        state.termSessionId = null;
        state.termOffset = 0;
        disconnectTerminal('Сессия завершена', false);
      } else if (msg.status === 'connecting') {
        if (!state.termConnected) setTermStatus('Подключение…', 'warn');
      }
    } else if (msg.type === 'data' && msg.data) {
      try {
        const text = state.termDecoder.decode(b64decodeToBytes(msg.data), { stream: true });
        if (typeof msg.seq === 'number') state.termOffset = msg.seq;
        if (document.hidden || !state.term) {
          state.termPending.push(text);
          if (state.termPending.length > 4000) state.termPending.splice(0, state.termPending.length - 4000);
        } else {
          try { state.term.write(text); } catch { state.termPending.push(text); }
        }
        state.stickBottom = true;
      } catch { /* ignore */ }
    }
  };
  ws.onclose = () => {
    if (state.termWs !== ws) return;
    const wasConnected = state.termConnected;
    state.termWs = null;
    state.termConnected = false;
    updateTermButton();
    if (state.termWanted) {
      scheduleTermReconnect();
    } else if (wasConnected) {
      setTermStatus('Соединение закрыто', 'warn');
    }
  };
  ws.onerror = () => {
    if (state.termWs === ws) {
      if (state.termWanted) setTermStatus('Соединение потеряно — переподключение…', 'warn');
      else setTermStatus('Ошибка соединения с сервером Astral', 'err');
    }
  };
}

function termToggleConnect() {
  if (state.termWs) { disconnectTerminal('Отключено пользователем'); return; }
  const sel = $('#term-server');
  const id = sel?.value;
  if (!id) {
    toast('Сначала добавьте SSH-сервер в настройках', 'warn');
    openSettings('ssh');
    return;
  }
  if (state.termReconnectTimer) { clearTimeout(state.termReconnectTimer); state.termReconnectTimer = null; }
  state.termReconnectTries = 0;
  state.termWanted = true;
  // Ручное подключение начинает новую сессию
  state.termSessionId = null;
  state.termOffset = 0;
  state.termPending = [];
  connectTerminal(id);
}

function openTerminalFor(serverId) {
  state.termSelected = serverId;
  openPanel('terminal');
  populateTermSelect();
  const sel = $('#term-server');
  if (sel) sel.value = serverId;
  state.termSelected = serverId;
  requestAnimationFrame(async () => {
    await ensureXterm().catch(() => null);
    initTerminal();
    try { state.fit?.fit(); } catch { /* ignore */ }
    flushTermPending(false);
    if (!state.termWs) {
      if (state.termWanted && state.termServerId === serverId) scheduleTermReconnect();
      else termToggleConnect();
    }
  });
}

/* ============================================================
 *  Модальное окно настроек
 * ============================================================ */
const settingsState = { tab: 'providers', editing: null, form: null, formTitle: '', search: '', memEditId: null };
const SETTINGS_GROUPS = [
  { id: 'ai', label: 'Модели и агенты' },
  { id: 'connect', label: 'Подключения' },
  { id: 'system', label: 'Система' },
];
const SETTINGS_TABS = [
  { id: 'providers', label: 'Провайдеры', title: 'Провайдеры и модели', icon: 'sparkles', group: 'ai', desc: 'API-подключения, ключи, списки моделей и статистика обращений.' },
  { id: 'agents', label: 'Агенты', title: 'Агенты', icon: 'bot', group: 'ai', desc: 'Профили поведения со своим системным промптом для разных задач.' },
  { id: 'prompts', label: 'Промпты', title: 'Промпты', icon: 'message', group: 'ai', desc: 'Библиотека готовых подсказок, доступная по кнопке «/» в поле ввода.' },
  { id: 'ssh', label: 'SSH', title: 'SSH-серверы', icon: 'server', group: 'connect', desc: 'Удалённые машины для терминала и выполнения команд агента.' },
  { id: 'mcp', label: 'MCP', title: 'MCP-серверы', icon: 'plug', group: 'connect', desc: 'Внешние инструменты и данные по Model Context Protocol.' },
  { id: 'plugins', label: 'Плагины', title: 'Плагины', icon: 'puzzle', group: 'connect', desc: 'Расширения сервера Astral, которые добавляют агенту новые инструменты.' },
  { id: 'notifications', label: 'Уведомления', title: 'Уведомления и звук', icon: 'bell', group: 'system', desc: 'Системные уведомления об ответах, ошибках и автономной работе, звук и поведение в открытом чате.' },
  { id: 'device', label: 'Устройство', title: 'Управление устройством', icon: 'smartphone', group: 'system', desc: 'Команды root/shell на Android через фоновый мост APK, проверка root и журнал выполнения.' },
  { id: 'memory', label: 'Память', title: 'Долговременная память', icon: 'database', group: 'system', desc: 'Факты и заметки, которые агент помнит между чатами и учитывает в ответах.' },
  { id: 'general', label: 'Общие', title: 'Общие настройки', icon: 'sliders', group: 'system', desc: 'Интерфейс, поведение агента, контекст, веб-поиск, устойчивость стрима и доступ к серверу.' },
];

function openSettings(tab = 'providers') {
  closePopover();
  closeSidebar();
  settingsState.tab = SETTINGS_TABS.some((t) => t.id === tab) ? tab : 'providers';
  settingsState.editing = null;
  settingsState.form = null;
  settingsState.formTitle = '';
  settingsState.search = '';
  settingsState.memEditId = null;
  renderSettingsModal();
  if (settingsState.tab === 'providers') loadModelStats().catch(() => {});
  if (settingsState.tab === 'notifications') refreshNotifyPermission().then(() => { if ($('#settings-overlay') && settingsState.tab === 'notifications') renderSettingsModal({ keepScroll: true }); }).catch(() => {});
  if (settingsState.tab === 'device') refreshDeviceState().catch(() => {});
  if (settingsState.tab === 'memory') refreshMemories().catch(() => {});
}

function closeSettings() {
  const o = $('#settings-overlay');
  if (o) animateModalClose(o);
  settingsState.editing = null; settingsState.form = null; settingsState.formTitle = ''; settingsState.memEditId = null;
}

function showSettingsError(msg) {
  const el = $('#settings-error');
  if (el) {
    el.textContent = msg || '';
    el.classList.toggle('hidden', !msg);
    if (msg) { try { el.scrollIntoView({ block: 'nearest' }); } catch { /* ignore */ } }
  } else if (msg) toast(msg, 'err', 6000);
}

function settingsCounts() {
  const d = state.data || {};
  const connected = (d.mcpStatus || []).filter((s) => s.status === 'connected').length;
  const pluginsOn = (d.pluginsList || []).filter((p) => p.enabled && !p.error).length;
  return {
    providers: (d.providers || []).length,
    ssh: (d.sshServers || []).length,
    mcp: `${connected}/${(d.mcpServers || []).length}`,
    plugins: `${pluginsOn}/${(d.pluginsList || []).length}`,
    prompts: (d.prompts || []).length,
    notifications: d.settings?.notifications?.enabled === false ? 'выкл' : '',
    device: state.deviceState?.online ? String(state.deviceState.online) : '',
    memory: (d.memories || []).length || '',
    general: '',
  };
}

function settingsFooterHtml() {
  if (settingsState.editing !== null) return '';
  let btn = '';
  if (settingsState.tab === 'general') btn = `<button class="btn primary" data-action="save-general">${icon('check')}Сохранить настройки</button>`;
  else if (settingsState.tab === 'notifications') btn = `<button class="btn primary" data-action="save-notifications">${icon('check')}Сохранить уведомления</button>`;
  else if (settingsState.tab === 'device') btn = `<button class="btn primary" data-action="save-device">${icon('check')}Сохранить настройки устройства</button>`;
  else if (settingsState.tab === 'memory') btn = `<button class="btn primary" data-action="save-memory-settings">${icon('check')}Сохранить настройки памяти</button>`;
  if (!btn) return '';
  return `<div class="settings-footer"><span class="settings-footer-hint">${icon('info')}Изменения применяются на сервере Astral</span><div class="settings-footer-actions">${btn}</div></div>`;
}

function filterSettingsNav() {
  const q = (settingsState.search || '').trim().toLowerCase();
  const nav = $('#settings-overlay .settings-nav');
  if (!nav) return;
  $$('.settings-nav-group-wrap', nav).forEach((wrap) => {
    let any = false;
    $$('.nav-item', wrap).forEach((btn) => {
      const tab = SETTINGS_TABS.find((t) => t.id === btn.dataset.tab);
      const hay = tab ? `${tab.label} ${tab.title} ${tab.desc || ''}`.toLowerCase() : '';
      const ok = !q || hay.includes(q);
      btn.classList.toggle('hidden', !ok);
      if (ok) any = true;
    });
    wrap.classList.toggle('hidden', !any);
  });
  const visibleCount = $$('.nav-item:not(.hidden)', nav).length;
  $('#settings-nav-empty')?.classList.toggle('hidden', !(q && visibleCount === 0));
}

function renderSettingsModal({ keepScroll = false } = {}) {
  if (!state.data) return;
  let overlay = $('#settings-overlay');
  let prevScroll = 0;
  if (overlay && keepScroll) prevScroll = $('#settings-body')?.scrollTop || 0;
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'settings-overlay';
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeSettings(); });
    $('#modal-root').appendChild(overlay);
  }
  const counts = settingsCounts();
  const tabMeta = SETTINGS_TABS.find((t) => t.id === settingsState.tab) || SETTINGS_TABS[0];
  const isEditing = settingsState.editing !== null;
  const title = isEditing ? settingsState.formTitle : (state.data.tokenFromEnv && settingsState.tab === 'general' ? 'Общие' : (tabMeta.title || tabMeta.label));
  const nav = SETTINGS_GROUPS.map((g) => {
    const tabs = SETTINGS_TABS.filter((t) => t.group === g.id);
    if (!tabs.length) return '';
    return `<div class="settings-nav-group-wrap" data-group="${g.id}">
      <div class="settings-nav-group">${esc(g.label)}</div>
      <div class="settings-nav-items">${tabs.map((t) => `<button class="nav-item ${settingsState.tab === t.id ? 'active' : ''}" data-action="settings-tab" data-tab="${t.id}" title="${esc(t.desc || t.title || t.label)}">${icon(t.icon)}<span>${t.label}</span>${counts[t.id] !== '' && counts[t.id] !== undefined ? `<span class="nav-count">${esc(String(counts[t.id] ?? ''))}</span>` : ''}</button>`).join('')}</div>
    </div>`;
  }).join('');
  overlay.innerHTML = `<div class="modal-card settings-modal" role="dialog" aria-modal="true">
    <aside class="settings-nav">
      <div class="settings-nav-head"><span>Настройки</span><span class="settings-nav-ver">Astral</span></div>
      <div class="settings-nav-search"><span data-icon="search"></span><input id="settings-search" type="search" placeholder="Поиск раздела…" value="${esc(settingsState.search || '')}" autocomplete="off" spellcheck="false"></div>
      <div class="settings-nav-list" id="settings-nav-list">${nav}<div class="settings-nav-empty hidden" id="settings-nav-empty">Раздел не найден</div></div>
      <div class="settings-nav-foot">Astral AI 1.0.19<br>Сервер: <code>${esc(state.serverBase || location.host)}</code></div>
    </aside>
    <div class="settings-content">
      <div class="settings-content-head">
        ${isEditing ? `<button class="icon-btn" data-action="settings-back" title="Назад к списку">${icon('arrow-left')}</button>` : ''}
        <div class="settings-head-text">
          <h2>${esc(title)}</h2>
          ${!isEditing && tabMeta.desc && !(state.data.tokenFromEnv && settingsState.tab === 'general') ? `<p class="settings-tab-desc">${esc(tabMeta.desc)}</p>` : ''}
        </div>
        <button class="icon-btn" data-action="close-settings" title="Закрыть (Esc)">${icon('x')}</button>
      </div>
      <div class="settings-scroll" id="settings-body">${renderSettingsBody()}</div>
      ${settingsFooterHtml()}
    </div>
  </div>`;
  hydrateIcons(overlay);
  filterSettingsNav();
  if (keepScroll && prevScroll) { const b = $('#settings-body'); if (b) b.scrollTop = prevScroll; }
}

function renderSettingsBody() {
  if (!state.data) return '';
  switch (settingsState.tab) {
    case 'providers': return settingsState.editing !== null ? providerFormHtml() : providersListHtml();
    case 'ssh': return settingsState.editing !== null ? sshFormHtml() : sshListHtml();
    case 'mcp': return settingsState.editing !== null ? mcpFormHtml() : mcpListHtml();
    case 'plugins': return pluginsHtml();
    case 'prompts': return settingsState.editing !== null ? promptFormHtml() : promptsHtml();
    case 'agents': return settingsState.editing !== null ? agentFormHtml() : agentsListHtml();
    case 'notifications': return notificationsHtml();
    case 'device': return deviceHtml();
    case 'memory': return memoryHtml();
    case 'general': return generalHtml();
    default: return '';
  }
}

function itemCard({ title, badges = '', sub = '', extra = '', actions = '', disabled = false }) {
  return `<div class="item-card ${disabled ? 'disabled' : ''}">
    <div class="item-main"><div class="item-title">${title}${badges}</div><div class="item-sub">${sub}</div>${extra}</div>
    <div class="item-actions">${actions}</div>
  </div>`;
}

/* ---------- Провайдеры ---------- */
function providersListHtml() {
  const providers = state.data.providers || [];
  let html = '<p class="settings-desc">Подключите любые модели: OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek, Groq, Ollama, LM Studio или любой OpenAI-совместимый API. Ключи хранятся только на вашем сервере Astral и не передаются в браузер.</p>';
  if (!providers.length) html += '<div class="list-empty">Провайдеры не добавлены.</div>';
  html += providers.map((p) => {
    const typeLabel = p.type === 'anthropic' ? 'Anthropic API' : p.type === 'ollama' ? 'Ollama' : 'OpenAI-совместимый';
    const keyBadge = p.type === 'ollama' && !p.hasKey ? '<span class="badge">без ключа</span>' : (p.hasKey ? '<span class="badge green">ключ сохранён</span>' : '<span class="badge amber">нет ключа</span>');
    const models = p.models || [];
    const chips = models.slice(0, 8).map((m) => `<span class="tool-chip">${esc(m.id)}</span>`).join('') + (models.length > 8 ? `<span class="tool-chip">+${models.length - 8}</span>` : '');
    return itemCard({
      title: esc(p.name || p.id),
      badges: `<span class="badge accent">${typeLabel}</span>${keyBadge}${p.enabled === false ? '<span class="badge">выключен</span>' : ''}`,
      sub: `<code>${esc(p.baseUrl)}</code> · моделей: ${models.length}`,
      extra: chips ? `<div class="tool-chips">${chips}</div>` : '',
      disabled: p.enabled === false,
      actions: `<button class="btn sm" data-action="refresh-provider" data-id="${esc(p.id)}" title="Проверить подключение и загрузить список моделей">${icon('refresh')}Модели</button><button class="btn sm" data-action="edit-provider" data-id="${esc(p.id)}">${icon('edit')}Изменить</button><button class="btn sm danger" data-action="del-provider" data-id="${esc(p.id)}" title="Удалить">${icon('trash')}</button>`,
    });
  }).join('');
  html += `<button class="btn primary" data-action="add-provider">${icon('plus')}Добавить провайдера</button>`;
  html += modelStatsHtml();
  return html;
}

async function loadModelStats() {
  try {
    const r = await api('/api/stats/models', { timeoutMs: 8000 });
    state.modelStats = r?.providers && typeof r.providers === 'object' ? r.providers : {};
  } catch {
    if (!state.modelStats) state.modelStats = {};
  }
  if ($('#settings-overlay') && settingsState.tab === 'providers' && settingsState.editing === null) {
    renderSettingsModal({ keepScroll: true });
  }
}

function modelStatsHtml() {
  let html = `<div class="form-section-title settings-section-row"><span>Статистика обращений к моделям</span><button class="btn sm ghost" data-action="refresh-model-stats">${icon('refresh')}Обновить</button></div>`;
  const stats = state.modelStats;
  if (!stats) return html + '<div class="list-empty" style="padding:16px">Загрузка статистики…</div>';
  const entries = Object.entries(stats);
  if (!entries.length) return html + '<div class="list-empty" style="padding:16px">Пока нет данных — статистика появится после первых ответов моделей.</div>';
  const provName = (id) => (state.data?.providers || []).find((p) => p.id === id)?.name || id;
  html += entries.map(([pid, p]) => {
    const models = Object.values(p.models || {});
    const modelsHtml = models.slice(0, 8).map((m) => `<div class="stats-line"><code>${esc(m.modelId || '')}</code><span>${Number(m.requests) || 0} запр.${m.errors ? ` · ${m.errors} ошиб.` : ''} · ${fmtDur(m.avgMs || 0)}</span></div>`).join('');
    return `<div class="stats-card">
      <div class="stats-card-head"><strong>${esc(provName(pid))}</strong><span class="badge ${p.errors ? 'amber' : 'green'}">${Number(p.requests) || 0} запросов${p.errors ? ` · ${p.errors} ошибок` : ''}</span></div>
      <div class="stats-meta"><span>Среднее: ${fmtDur(p.avgMs || 0)}</span><span>Токенов: ${(Number(p.tokens) || 0).toLocaleString('ru-RU')}</span>${p.fallbacks ? `<span>Резерв: ${p.fallbacks}</span>` : ''}${p.lastAt ? `<span>${esc(relTime(p.lastAt))}</span>` : ''}</div>
      ${modelsHtml}
    </div>`;
  }).join('');
  return html;
}

function providerFormFrom(p, typedKey = '') {
  return { id: p.id, name: p.name || '', type: p.type || 'openai', baseUrl: p.baseUrl || '', apiKey: typedKey, clearKey: false, enabled: p.enabled !== false, models: (p.models || []).map((m) => m.id), newModel: '', hasKey: Boolean(p.hasKey) };
}

function startProviderForm(p) {
  settingsState.tab = 'providers';
  settingsState.editing = p ? p.id : 'new';
  settingsState.formTitle = p ? 'Редактирование провайдера' : 'Новый провайдер';
  settingsState.form = p ? providerFormFrom(p) : { id: null, name: '', type: 'openai', baseUrl: '', apiKey: '', clearKey: false, enabled: true, models: [], newModel: '', hasKey: false };
  renderSettingsModal();
}

function providerFormHtml() {
  const f = settingsState.form;
  const keyPlaceholder = f.clearKey ? 'Сохранённый ключ будет удалён' : (f.hasKey ? 'Ключ сохранён — оставьте пустым, чтобы не менять' : (f.type === 'ollama' ? 'Для Ollama ключ обычно не нужен' : 'Вставьте API-ключ'));
  let keyNote = '';
  if (f.clearKey) keyNote = `<div class="form-error" style="color:var(--amber)">Сохранённый ключ будет удалён при сохранении. <button class="btn sm ghost" data-action="provider-undo-clear" style="padding:2px 6px">Отменить</button></div>`;
  else if (f.hasKey) keyNote = `<div class="field-hint"><button class="btn sm ghost" data-action="provider-clear-key" style="padding:2px 6px">${icon('trash')}Очистить сохранённый ключ</button></div>`;
  return `<div class="settings-form">
    <div class="field-row">
      <label class="field"><span>Название</span><input id="pf-name" value="${esc(f.name)}" placeholder="Например, OpenRouter"></label>
      <label class="field"><span>Тип API</span><select id="pf-type">
        <option value="openai" ${f.type === 'openai' ? 'selected' : ''}>OpenAI-совместимый</option>
        <option value="anthropic" ${f.type === 'anthropic' ? 'selected' : ''}>Anthropic (Messages API)</option>
        <option value="ollama" ${f.type === 'ollama' ? 'selected' : ''}>Ollama (локально)</option>
      </select></label>
    </div>
    <label class="field"><span>Base URL</span><input id="pf-baseurl" class="mono" value="${esc(f.baseUrl)}" placeholder="https://api.openai.com/v1" autocomplete="off" spellcheck="false"><span class="field-hint">OpenAI-совместимые API обычно заканчиваются на <code>/v1</code>. Anthropic: <code>https://api.anthropic.com</code>. Ollama: <code>http://127.0.0.1:11434</code>.</span></label>
    <label class="field"><span>API-ключ</span><input id="pf-apikey" type="password" placeholder="${esc(keyPlaceholder)}" autocomplete="new-password" spellcheck="false" ${f.clearKey ? 'disabled' : ''}>${keyNote}</label>
    <label class="checkbox-row"><input type="checkbox" id="pf-enabled" ${f.enabled ? 'checked' : ''}> Провайдер включён</label>
    <div class="form-section-title">Модели (${f.models.length})</div>
    <div class="model-chips">${f.models.length ? f.models.map((id, i) => `<span class="model-chip"><span>${esc(id)}</span><button data-action="del-model-chip" data-idx="${i}" title="Убрать">${icon('x')}</button></span>`).join('') : '<span class="field-hint">Список пуст — добавьте модель вручную или нажмите «Проверить и загрузить модели».</span>'}</div>
    <div class="add-row"><input id="pf-newmodel" class="input mono" placeholder="id модели, например gpt-4o-mini" autocomplete="off" spellcheck="false"><button class="btn sm" data-action="add-model-chip">${icon('plus')}Добавить</button></div>
    <div class="form-error hidden" id="settings-error"></div>
    <div class="form-actions" style="margin-top:14px">
      <button class="btn primary" data-action="save-provider">${icon('check')}Сохранить</button>
      <button class="btn" data-action="refresh-provider" title="Сохранить и запросить список моделей у API">${icon('refresh')}Проверить и загрузить модели</button>
      <button class="btn ghost" data-action="settings-back">Отмена</button>
    </div>
    <p class="field-hint" style="margin-top:10px">«Проверить и загрузить модели» сохранит провайдера и запросит список моделей у API — это удобнее ручного ввода для OpenRouter, Groq, Ollama и других.</p>
  </div>`;
}

function syncProviderForm() {
  const f = settingsState.form;
  if (!f) return;
  const g = (id) => $('#' + id);
  if (g('pf-name')) f.name = g('pf-name').value;
  if (g('pf-type')) f.type = g('pf-type').value;
  if (g('pf-baseurl')) f.baseUrl = g('pf-baseurl').value;
  if (g('pf-apikey') && !g('pf-apikey').disabled) f.apiKey = g('pf-apikey').value;
  if (g('pf-enabled')) f.enabled = g('pf-enabled').checked;
  if (g('pf-newmodel')) f.newModel = g('pf-newmodel').value;
}

function addModelChip() {
  syncProviderForm();
  const f = settingsState.form;
  if (!f) return;
  const id = String(f.newModel || '').trim();
  if (!id) return;
  if (!f.models.includes(id)) f.models.push(id);
  f.newModel = '';
  renderSettingsModal({ keepScroll: true });
  $('#pf-newmodel')?.focus();
}

function removeModelChip(idx) {
  syncProviderForm();
  const f = settingsState.form;
  if (!f) return;
  f.models.splice(Number(idx), 1);
  renderSettingsModal({ keepScroll: true });
}

async function saveProviderForm(thenRefresh = false) {
  syncProviderForm();
  const f = settingsState.form;
  if (!f) return;
  const btn = $(`[data-action="${thenRefresh ? 'refresh-provider' : 'save-provider'}"]`);
  setBusy(btn, true);
  const existing = state.data.providers.find((p) => p.id === f.id);
  const meta = new Map((existing?.models || []).map((m) => [m.id, m]));
  const typedKey = String(f.apiKey || '').trim();
  const payload = {
    name: String(f.name || '').trim() || f.baseUrl || 'Провайдер',
    type: f.type, baseUrl: String(f.baseUrl || '').trim(), enabled: Boolean(f.enabled),
    apiKey: f.clearKey ? CLEAR : (typedKey ? typedKey : KEEP),
    models: f.models.map((id) => ({ ...(meta.get(id) || {}), id })),
  };
  try {
    if (!payload.baseUrl) throw new Error('Укажите Base URL провайдера');
    let savedId = f.id;
    if (f.id) await api(`/api/providers/${f.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    else { const r = await api('/api/providers', { method: 'POST', body: JSON.stringify(payload) }); savedId = r.provider.id; f.id = savedId; }
    if (thenRefresh) {
      let r;
      try {
        r = await api(`/api/providers/${savedId}/models/refresh`, { method: 'POST', timeoutMs: 45000 });
      } catch (e) {
        await refreshState();
        const p = state.data.providers.find((x) => x.id === savedId);
        settingsState.editing = savedId; settingsState.formTitle = 'Редактирование провайдера';
        if (p) settingsState.form = providerFormFrom(p);
        renderSettingsModal({ keepScroll: true });
        showSettingsError('Провайдер сохранён, но не удалось загрузить модели: ' + e.message);
        return;
      }
      await refreshState();
      const p = state.data.providers.find((x) => x.id === savedId);
      settingsState.editing = savedId; settingsState.formTitle = 'Редактирование провайдера';
      if (p) settingsState.form = providerFormFrom(p);
      renderSettingsModal({ keepScroll: true });
      toast(`Подключение успешно. Загружено моделей: ${r.count}`, 'ok');
    } else {
      await refreshState();
      settingsState.editing = null; settingsState.form = null;
      renderSettingsModal({ keepScroll: true });
      toast('Провайдер сохранён', 'ok');
    }
  } catch (e) {
    showSettingsError(e.message);
    setBusy(btn, false);
  }
}

async function refreshProvider(id, btn) {
  setBusy(btn, true);
  try {
    const r = await api(`/api/providers/${id}/models/refresh`, { method: 'POST', timeoutMs: 45000 });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast(`Модели загружены: ${r.count}`, 'ok');
  } catch (e) {
    setBusy(btn, false);
    toast('Не удалось загрузить модели: ' + e.message, 'err', 7000);
  }
}

async function deleteProvider(id) {
  const p = state.data.providers.find((x) => x.id === id);
  if (!confirm(`Удалить провайдера «${p?.name || id}» и его список моделей?`)) return;
  try {
    await api(`/api/providers/${id}`, { method: 'DELETE' });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast('Провайдер удалён', 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

/* ---------- SSH-серверы ---------- */
function sshListHtml() {
  const list = state.data.sshServers || [];
  let html = '<p class="settings-desc">SSH-серверы дают две возможности: интерактивный терминал в браузере/APK и инструменты для ИИ (выполнение команд, чтение и запись файлов через SFTP). Данные хранятся только на сервере Astral.</p>';
  if (!list.length) html += '<div class="list-empty">SSH-серверы не добавлены.<br>Добавьте сервер — и сможете подключаться к нему терминалом или поручить работу ИИ-агенту.</div>';
  html += list.map((s) => {
    const hasKey = s.hasPrivateKey || s.privateKeyPath;
    const auth = s.authType === 'key' ? 'по ключу' : 'по паролю';
    const warn = (s.authType === 'password' && !s.hasPassword) || (s.authType === 'key' && !hasKey);
    return itemCard({
      title: esc(s.name || s.host),
      badges: `<span class="badge ${s.authType === 'key' ? 'violet' : 'cyan'}">${auth}</span>${warn ? '<span class="badge amber">нет учётных данных</span>' : ''}`,
      sub: `<code>${esc(s.username)}@${esc(s.host)}:${esc(s.port || 22)}</code>${s.defaultDir ? ` · каталог <code>${esc(s.defaultDir)}</code>` : ''}`,
      actions: `<button class="btn sm primary" data-action="term-ssh" data-id="${esc(s.id)}" title="Открыть интерактивный терминал">${icon('terminal')}Терминал</button><button class="btn sm" data-action="test-ssh" data-id="${esc(s.id)}">${icon('plug')}Проверить</button><button class="btn sm" data-action="edit-ssh" data-id="${esc(s.id)}">${icon('edit')}Изменить</button><button class="btn sm danger" data-action="del-ssh" data-id="${esc(s.id)}" title="Удалить">${icon('trash')}</button>`,
    });
  }).join('');
  html += `<button class="btn primary" data-action="add-ssh">${icon('plus')}Добавить SSH-сервер</button>`;
  return html;
}

function startSshForm(s) {
  settingsState.tab = 'ssh';
  settingsState.editing = s ? s.id : 'new';
  settingsState.formTitle = s ? 'Редактирование SSH-сервера' : 'Новый SSH-сервер';
  settingsState.form = s ? {
    id: s.id, name: s.name || '', host: s.host || '', port: s.port || 22, username: s.username || '',
    authType: s.authType === 'key' ? 'key' : 'password', password: '', privateKeyPath: s.privateKeyPath || '',
    privateKey: '', passphrase: '', defaultDir: s.defaultDir || '', timeout: s.timeout || 15000,
    hasPassword: Boolean(s.hasPassword), hasPassphrase: Boolean(s.hasPassphrase), hasPrivateKey: Boolean(s.hasPrivateKey), clear: {},
  } : {
    id: null, name: '', host: '', port: 22, username: '', authType: 'password', password: '',
    privateKeyPath: '', privateKey: '', passphrase: '', defaultDir: '', timeout: 15000,
    hasPassword: false, hasPassphrase: false, hasPrivateKey: false, clear: {},
  };
  renderSettingsModal();
}

function secretInputHtml(f, field, label, placeholder, isTextarea = false) {
  const has = Boolean(f['has' + field[0].toUpperCase() + field.slice(1)]);
  const clearing = Boolean(f.clear[field]);
  const ph = clearing ? 'Сохранённое значение будет удалено' : (has ? placeholder.saved : placeholder.empty);
  const note = clearing
    ? `<div class="form-error" style="color:var(--amber)">Будет удалено при сохранении. <button class="btn sm ghost" data-action="ssh-undo-clear" data-field="${field}" style="padding:2px 6px">Отменить</button></div>`
    : (has ? `<div class="field-hint"><button class="btn sm ghost" data-action="ssh-clear-secret" data-field="${field}" style="padding:2px 6px">${icon('trash')}Очистить сохранённое</button></div>` : '');
  if (isTextarea) {
    return `<label class="field"><span>${label}</span><textarea id="sf-${field}" class="mono" rows="3" placeholder="${esc(ph)}" spellcheck="false" autocomplete="off" ${clearing ? 'disabled' : ''}></textarea>${note}</label>`;
  }
  return `<label class="field"><span>${label}</span><input id="sf-${field}" type="${field === 'privateKeyPath' ? 'text' : 'password'}" placeholder="${esc(ph)}" spellcheck="false" autocomplete="new-password" ${clearing ? 'disabled' : ''}>${note}</label>`;
}

function sshFormHtml() {
  const f = settingsState.form;
  const isKey = f.authType === 'key';
  return `<div class="settings-form">
    <div class="field-row">
      <label class="field"><span>Название</span><input id="sf-name" value="${esc(f.name)}" placeholder="Например, Production"></label>
      <label class="field"><span>Пользователь</span><input id="sf-username" value="${esc(f.username)}" placeholder="root" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    </div>
    <div class="field-row">
      <label class="field" style="flex:3"><span>Хост (IP или домен)</span><input id="sf-host" value="${esc(f.host)}" placeholder="192.168.1.10 или server.example.com" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label class="field" style="flex:1"><span>Порт</span><input id="sf-port" type="number" min="1" max="65535" value="${esc(f.port)}"></label>
    </div>
    <div class="field"><span>Способ входа</span>
      <div class="seg">
        <button type="button" class="${!isKey ? 'active' : ''}" data-action="ssh-auth-type" data-type="password">По паролю</button>
        <button type="button" class="${isKey ? 'active' : ''}" data-action="ssh-auth-type" data-type="key">По ключу</button>
      </div>
    </div>
    ${!isKey ? secretInputHtml(f, 'password', 'Пароль', { saved: 'Пароль сохранён — оставьте пустым, чтобы не менять', empty: 'Пароль SSH' }) : `
      <label class="field"><span>Путь к приватному ключу на сервере Astral <em>(необязательно)</em></span><input id="sf-privateKeyPath" class="mono" value="${esc(f.privateKeyPath)}" placeholder="/root/.ssh/id_ed25519" autocomplete="off" spellcheck="false"><span class="field-hint">Используется, если не вставлено содержимое ключа. Файл должен быть доступен серверу Astral на чтение.</span></label>
      ${secretInputHtml(f, 'privateKey', 'Содержимое приватного ключа <em>(необязательно, если указан путь)</em>', { saved: 'Ключ сохранён — оставьте пустым, чтобы не менять', empty: '-----BEGIN OPENSSH PRIVATE KEY-----…' }, true)}
      ${secretInputHtml(f, 'passphrase', 'Парольная фраза ключа <em>(если есть)</em>', { saved: 'Фраза сохранена — оставьте пустым, чтобы не менять', empty: 'Необязательно' })}
    `}
    <div class="field-row">
      <label class="field"><span>Рабочий каталог <em>(необязательно)</em></span><input id="sf-defaultDir" class="mono" value="${esc(f.defaultDir)}" placeholder="/var/www/app (по умолчанию — домашний каталог)"></label>
      <label class="field" style="flex:0 0 150px"><span>Таймаут, мс</span><input id="sf-timeout" type="number" min="3000" step="1000" value="${esc(f.timeout)}"></label>
    </div>
    <div class="form-error hidden" id="settings-error"></div>
    <div class="form-actions">
      <button class="btn primary" data-action="save-ssh">${icon('check')}Сохранить</button>
      <button class="btn ghost" data-action="settings-back">Отмена</button>
    </div>
  </div>`;
}

function syncSshForm() {
  const f = settingsState.form;
  if (!f) return;
  const g = (id) => $('#' + id);
  if (g('sf-name')) f.name = g('sf-name').value;
  if (g('sf-username')) f.username = g('sf-username').value;
  if (g('sf-host')) f.host = g('sf-host').value;
  if (g('sf-port')) f.port = g('sf-port').value;
  if (g('sf-privateKeyPath')) f.privateKeyPath = g('sf-privateKeyPath').value;
  if (g('sf-defaultDir')) f.defaultDir = g('sf-defaultDir').value;
  if (g('sf-timeout')) f.timeout = g('sf-timeout').value;
  for (const field of ['password', 'privateKey', 'passphrase']) {
    const el = g('sf-' + field);
    if (el && !el.disabled) f[field] = el.value;
  }
}

function sshSecretValue(f, field) {
  if (f.clear[field]) return CLEAR;
  const v = f[field];
  if (v !== undefined && v !== null && String(v) !== '') return String(v);
  const has = Boolean(f['has' + field[0].toUpperCase() + field.slice(1)]);
  return has ? KEEP : '';
}

async function saveSshForm() {
  syncSshForm();
  const f = settingsState.form;
  if (!f) return;
  const btn = $('[data-action="save-ssh"]');
  setBusy(btn, true);
  const payload = {
    name: String(f.name || '').trim() || String(f.host || '').trim(),
    host: String(f.host || '').trim(), port: Number(f.port) || 22, username: String(f.username || '').trim(),
    authType: f.authType === 'key' ? 'key' : 'password',
    privateKeyPath: String(f.privateKeyPath || '').trim(), defaultDir: String(f.defaultDir || '').trim(),
    timeout: Number(f.timeout) || 15000,
    password: sshSecretValue(f, 'password'), passphrase: sshSecretValue(f, 'passphrase'), privateKey: sshSecretValue(f, 'privateKey'),
  };
  try {
    if (!payload.host) throw new Error('Укажите хост сервера');
    if (!payload.username) throw new Error('Укажите имя пользователя');
    if (f.id) await api(`/api/ssh/${f.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    else await api('/api/ssh', { method: 'POST', body: JSON.stringify(payload) });
    await refreshState();
    settingsState.editing = null; settingsState.form = null;
    renderSettingsModal({ keepScroll: true });
    toast('SSH-сервер сохранён. Нажмите «Проверить», чтобы протестировать подключение.', 'ok', 4000);
  } catch (e) {
    showSettingsError(e.message);
    setBusy(btn, false);
  }
}

async function testSsh(id, btn) {
  setBusy(btn, true);
  try {
    const r = await api(`/api/ssh/${id}/test`, { method: 'POST', timeoutMs: 30000 });
    toast(`Подключение успешно: ${r.user}@${r.host || ''} ${r.home || ''} ${r.system || ''}`.replace(/\s+/g, ' ').trim(), 'ok', 6000);
  } catch (e) {
    toast('Не удалось подключиться: ' + e.message, 'err', 8000);
  } finally {
    setBusy(btn, false);
  }
}

async function deleteSsh(id) {
  const s = state.data.sshServers.find((x) => x.id === id);
  if (!confirm(`Удалить SSH-сервер «${s?.name || id}»?`)) return;
  try {
    await api(`/api/ssh/${id}`, { method: 'DELETE' });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast('SSH-сервер удалён', 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

/* ---------- MCP-серверы ---------- */
const MCP_PRESETS = [
  { id: 'fs', label: 'Файлы (workspace)', name: 'Файлы', command: 'npx', args: (d) => `-y @modelcontextprotocol/server-filesystem ${d.workspaceDir || '.'}`, desc: 'Чтение и запись файлов в рабочей папке сервера' },
  { id: 'memory', label: 'Память (knowledge graph)', name: 'Память', command: 'npx', args: () => '-y @modelcontextprotocol/server-memory', desc: 'Постоянная память агента между диалогами' },
  { id: 'thinking', label: 'Sequential Thinking', name: 'Sequential Thinking', command: 'npx', args: () => '-y @modelcontextprotocol/server-sequential-thinking', desc: 'Пошаговое структурированное рассуждение' },
  { id: 'everything', label: 'Everything (демо)', name: 'Everything (демо)', command: 'npx', args: () => '-y @modelcontextprotocol/server-everything', desc: 'Тестовый сервер со всеми возможностями MCP' },
];

function mcpListHtml() {
  const list = state.data.mcpServers || [];
  const statuses = new Map((state.data.mcpStatus || []).map((s) => [s.id, s]));
  let html = '<p class="settings-desc">MCP (Model Context Protocol) подключает к модели внешние инструменты и данные: файловые системы, базы данных, GitHub, браузер и тысячи готовых серверов. Для stdio-серверов на машине должен быть установлен <code>npx</code> (Node.js) или другая команда запуска.</p>';
  html += `<div class="tool-chips" style="margin-bottom:14px">${MCP_PRESETS.map((p) => `<button class="btn sm" data-action="mcp-preset" data-preset="${p.id}" title="${esc(p.desc)}">${icon('plus')}${esc(p.label)}</button>`).join('')}</div>`;
  if (!list.length) html += '<div class="list-empty">MCP-серверы не добавлены.<br>Нажмите на готовый шаблон выше или «Добавить MCP-сервер».</div>';
  html += list.map((m) => {
    const st = statuses.get(m.id) || { status: 'disconnected' };
    const connected = st.status === 'connected';
    const badge = connected ? '<span class="badge green">подключён</span>'
      : st.status === 'connecting' ? '<span class="badge accent">подключение…</span>'
      : st.status === 'error' ? '<span class="badge red">ошибка</span>' : '<span class="badge">отключён</span>';
    const transport = m.transport === 'stdio' ? 'stdio' : m.transport === 'sse' ? 'SSE' : 'HTTP';
    const cmd = m.transport === 'stdio' ? [m.command, ...(m.args || [])].join(' ') : m.url;
    const tools = st.tools || [];
    const extra = connected && tools.length
      ? `<div class="tool-chips">${tools.slice(0, 10).map((t) => `<span class="tool-chip" title="${esc(t.description || '')}">${esc(t.name)}</span>`).join('')}${tools.length > 10 ? `<span class="tool-chip">+${tools.length - 10}</span>` : ''}</div>`
      : '';
    const err = st.error ? `<div class="form-error" style="margin-top:8px;white-space:pre-wrap">${esc(String(st.error).slice(0, 500))}</div>` : '';
    return itemCard({
      title: esc(m.name || m.id),
      badges: `<span class="badge accent">${transport}</span>${badge}${m.enabled === false ? '<span class="badge">выключен</span>' : ''}${m.autoApprove ? `<span class="badge amber">${icon('lock')}без подтверждения</span>` : ''}`,
      sub: `<code style="word-break:break-all">${esc(cmd)}</code>`,
      extra: extra + err,
      disabled: m.enabled === false,
      actions: `${connected
        ? `<button class="btn sm" data-action="disconnect-mcp" data-id="${esc(m.id)}">${icon('x')}Отключить</button>`
        : `<button class="btn sm primary" data-action="connect-mcp" data-id="${esc(m.id)}">${icon('plug')}Подключить</button>`}
        <button class="btn sm" data-action="edit-mcp" data-id="${esc(m.id)}">${icon('edit')}Изменить</button>
        <button class="btn sm danger" data-action="del-mcp" data-id="${esc(m.id)}" title="Удалить">${icon('trash')}</button>`,
    });
  }).join('');
  html += `<button class="btn primary" data-action="add-mcp">${icon('plus')}Добавить MCP-сервер</button>`;
  return html;
}

function envToText(env) {
  return Object.entries(env || {}).map(([k, v]) => `${k}=${v}`).join('\n');
}
function parseEnvText(text) {
  const out = {};
  for (const line of String(text || '').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i <= 0) continue;
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if (v === SECRET_MASK || v === '••••••••') v = SECRET_MASK;
    if (k) out[k] = v;
  }
  return out;
}
function emptyMcpForm() {
  return { id: null, name: '', transport: 'stdio', command: '', args: '', envText: '', cwd: '', url: '', enabled: true, autoStart: true, autoApprove: false, timeout: 30000 };
}
function startMcpForm(m, preset) {
  settingsState.tab = 'mcp';
  settingsState.editing = m ? m.id : 'new';
  settingsState.formTitle = m ? 'Редактирование MCP-сервера' : 'Новый MCP-сервер';
  if (m) {
    settingsState.form = {
      id: m.id, name: m.name || '', transport: m.transport || 'stdio', command: m.command || '',
      args: (m.args || []).join(' '), envText: envToText(m.env), cwd: m.cwd || '', url: m.url || '',
      enabled: m.enabled !== false, autoStart: m.autoStart !== false, autoApprove: m.autoApprove === true, timeout: m.timeout || 30000,
    };
  } else {
    settingsState.form = emptyMcpForm();
    if (preset) {
      settingsState.form.name = preset.name;
      settingsState.form.command = preset.command;
      settingsState.form.args = preset.args(state.data || {});
    }
  }
  renderSettingsModal();
}

function mcpFormHtml() {
  const f = settingsState.form;
  const isStdio = f.transport === 'stdio';
  return `<div class="settings-form">
    <div class="field-row">
      <label class="field"><span>Название</span><input id="mf-name" value="${esc(f.name)}" placeholder="Например, Файлы проекта"></label>
      <label class="field" style="flex:0 0 190px"><span>Транспорт</span><select id="mf-transport">
        <option value="stdio" ${f.transport === 'stdio' ? 'selected' : ''}>stdio (локальный процесс)</option>
        <option value="http" ${f.transport === 'http' ? 'selected' : ''}>Streamable HTTP</option>
        <option value="sse" ${f.transport === 'sse' ? 'selected' : ''}>SSE (устаревший)</option>
      </select></label>
    </div>
    ${isStdio ? `
      <label class="field"><span>Команда запуска</span><input id="mf-command" class="mono" value="${esc(f.command)}" placeholder="npx" autocomplete="off" spellcheck="false"></label>
      <label class="field"><span>Аргументы <em>(через пробел, кавычки поддерживаются)</em></span><input id="mf-args" class="mono" value="${esc(f.args)}" placeholder="-y @modelcontextprotocol/server-filesystem /path/to/folder" autocomplete="off" spellcheck="false"></label>
      <label class="field"><span>Переменные окружения <em>(по одной KEY=VALUE на строку)</em></span><textarea id="mf-env" class="mono" rows="3" placeholder="GITHUB_TOKEN=ghp_…&#10;LOG_LEVEL=info" spellcheck="false" autocomplete="off">${esc(f.envText)}</textarea><span class="field-hint">Секретные значения хранятся на сервере Astral и в браузер возвращаются в виде ••••••••. Оставьте •••••••• без изменений, чтобы не менять сохранённое значение.</span></label>
      <label class="field"><span>Рабочий каталог процесса <em>(необязательно)</em></span><input id="mf-cwd" class="mono" value="${esc(f.cwd)}" placeholder="Пусто — каталог сервера Astral" autocomplete="off" spellcheck="false"></label>
    ` : `
      <label class="field"><span>URL MCP-сервера</span><input id="mf-url" class="mono" value="${esc(f.url)}" placeholder="https://example.com/mcp" autocomplete="off" spellcheck="false"></label>
    `}
    <div class="field-row">
      <label class="field" style="flex:0 0 180px"><span>Таймаут, мс</span><input id="mf-timeout" type="number" min="3000" step="1000" value="${esc(f.timeout)}"></label>
      <div class="field" style="justify-content:flex-end;gap:6px">
        <label class="checkbox-row"><input type="checkbox" id="mf-enabled" ${f.enabled ? 'checked' : ''}> Включён</label>
        <label class="checkbox-row"><input type="checkbox" id="mf-autostart" ${f.autoStart ? 'checked' : ''}> Подключать при старте сервера</label>
        <label class="checkbox-row" title="Инструменты этого сервера будут выполняться без запроса подтверждения"><input type="checkbox" id="mf-autoapprove" ${f.autoApprove ? 'checked' : ''}> Без подтверждения инструментов</label>
      </div>
    </div>
    <div class="form-error hidden" id="settings-error"></div>
    <div class="form-actions">
      <button class="btn primary" data-action="save-mcp">${icon('check')}Сохранить и подключить</button>
      <button class="btn ghost" data-action="settings-back">Отмена</button>
    </div>
    <p class="field-hint" style="margin-top:10px">После сохранения Astral сразу попробует подключиться к серверу и загрузить список его инструментов. Для stdio-серверов команда запускается на машине, где работает Astral.</p>
  </div>`;
}

function syncMcpForm() {
  const f = settingsState.form;
  if (!f) return;
  const set = (id, key) => { const el = $('#' + id); if (el) f[key] = el.value; };
  const chk = (id, key) => { const el = $('#' + id); if (el) f[key] = el.checked; };
  set('mf-name', 'name'); set('mf-transport', 'transport');
  set('mf-command', 'command'); set('mf-args', 'args'); set('mf-env', 'envText'); set('mf-cwd', 'cwd'); set('mf-url', 'url'); set('mf-timeout', 'timeout');
  chk('mf-enabled', 'enabled'); chk('mf-autostart', 'autoStart'); chk('mf-autoapprove', 'autoApprove');
}

async function saveMcpForm() {
  syncMcpForm();
  const f = settingsState.form;
  if (!f) return;
  const btn = $('[data-action="save-mcp"]');
  setBusy(btn, true);
  const payload = {
    name: String(f.name || '').trim() || String(f.command || f.url || 'MCP').trim(),
    transport: f.transport, command: String(f.command || '').trim(), args: String(f.args || '').trim(),
    env: parseEnvText(f.envText), cwd: String(f.cwd || '').trim(), url: String(f.url || '').trim(),
    enabled: Boolean(f.enabled), autoStart: Boolean(f.autoStart), autoApprove: Boolean(f.autoApprove),
    timeout: Number(f.timeout) || 30000, autoConnect: true,
  };
  try {
    if (payload.transport === 'stdio' && !payload.command) throw new Error('Укажите команду запуска MCP-сервера');
    if (payload.transport !== 'stdio' && !payload.url) throw new Error('Укажите URL MCP-сервера');
    let r;
    if (f.id) r = await api(`/api/mcp/${f.id}`, { method: 'PUT', body: payload });
    else r = await api('/api/mcp', { method: 'POST', body: payload, timeoutMs: 60000 });
    await refreshState();
    // после сохранения остаёмся на форме, если подключение не удалось — показываем ошибку
    const updated = state.data.mcpServers.find((x) => x.id === (f.id || r.server?.id));
    const st = updated ? (state.data.mcpStatus || []).find((s) => s.id === updated.id) : null;
    if (st && st.status === 'error') {
      settingsState.editing = updated.id; settingsState.formTitle = 'Редактирование MCP-сервера';
      settingsState.form = { id: updated.id, name: updated.name || '', transport: updated.transport || 'stdio', command: updated.command || '', args: (updated.args || []).join(' '), envText: envToText(updated.env), cwd: updated.cwd || '', url: updated.url || '', enabled: updated.enabled !== false, autoStart: updated.autoStart !== false, autoApprove: updated.autoApprove === true, timeout: updated.timeout || 30000 };
      renderSettingsModal({ keepScroll: true });
      showSettingsError('Сервер сохранён, но подключиться не удалось: ' + (st.error || 'неизвестная ошибка') + (st.stderr ? `\n${st.stderr}` : ''));
      return;
    }
    settingsState.editing = null; settingsState.form = null;
    renderSettingsModal({ keepScroll: true });
    toast(st && st.status === 'connected' ? `MCP-сервер подключён. Инструментов: ${(st.tools || []).length}` : 'MCP-сервер сохранён', 'ok', 3500);
  } catch (e) {
    showSettingsError(e.message);
    setBusy(btn, false);
  }
}

async function connectMcp(id, btn) {
  setBusy(btn, true);
  try {
    const r = await api(`/api/mcp/${id}/connect`, { method: 'POST', timeoutMs: 60000 });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    if (r.status?.status === 'connected') toast(`MCP подключён. Инструментов: ${(r.status.tools || []).length}`, 'ok', 3500);
    else toast('Не удалось подключиться: ' + (r.status?.error || 'неизвестная ошибка'), 'err', 8000);
  } catch (e) {
    setBusy(btn, false);
    toast(e.message, 'err', 7000);
  }
}

async function disconnectMcp(id) {
  try {
    await api(`/api/mcp/${id}/disconnect`, { method: 'POST' });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast('MCP-сервер отключён', 'ok', 2000);
  } catch (e) { toast(e.message, 'err'); }
}

async function deleteMcp(id) {
  const m = state.data.mcpServers.find((x) => x.id === id);
  if (!confirm(`Удалить MCP-сервер «${m?.name || id}»?`)) return;
  try {
    await api(`/api/mcp/${id}`, { method: 'DELETE' });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast('MCP-сервер удалён', 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

function openMcpPreset(presetId) {
  const p = MCP_PRESETS.find((x) => x.id === presetId);
  if (p) startMcpForm(null, p);
}

/* ---------- Плагины ---------- */
function pluginsHtml() {
  const list = state.data.pluginsList || [];
  let html = `<p class="settings-desc">Плагины — это обычные JS-файлы в папке <code>${esc(state.data.pluginsDir || 'plugins')}</code> на сервере Astral. Каждый плагин добавляет инструменты, которые модель может вызывать. Включённые плагины отмечены переключателем.</p>`;
  html += list.map((p) => itemCard({
    title: `${esc(p.name || p.id)}${p.version ? ` <span class="badge">v${esc(p.version)}</span>` : ''}`,
    badges: p.error ? '<span class="badge red">ошибка загрузки</span>' : (p.enabled ? '<span class="badge green">включён</span>' : '<span class="badge">выключен</span>'),
    sub: `${esc(p.description || 'Без описания')} <span class="muted">· <code>${esc(p.id)}.js</code></span>`,
    extra: p.error
      ? `<pre class="tool-pre" style="margin-top:8px;color:var(--red)">${esc(String(p.error).slice(0, 1200))}</pre>`
      : (p.tools?.length ? `<div class="tool-chips">${p.tools.map((t) => `<span class="tool-chip" title="${esc(t.description || '')}">${icon('tool')}${esc(t.name)}${t.requiresApproval ? ' 🔒' : ''}</span>`).join('')}</div>` : ''),
    disabled: !p.enabled,
    actions: `<button class="btn sm ${p.enabled ? '' : 'primary'}" data-action="toggle-plugin" data-id="${esc(p.id)}" data-enabled="${p.enabled ? 'false' : 'true'}">${icon(p.enabled ? 'x' : 'check')}${p.enabled ? 'Выключить' : 'Включить'}</button>
      <button class="btn sm" data-action="reload-plugin" data-id="${esc(p.id)}" title="Перезагрузить плагин с диска">${icon('refresh')}</button>
      <button class="btn sm danger" data-action="del-plugin" data-id="${esc(p.id)}" title="Удалить файл плагина">${icon('trash')}</button>`,
  })).join('');
  if (!list.length) html += '<div class="list-empty">В папке плагинов пока нет файлов.<br>Скопируйте туда <code>.js</code>-файл с <code>export default { name, description, tools: [...] }</code> и нажмите «Перезагрузить».</div>';
  html += `<div class="form-actions" style="margin-top:14px"><button class="btn" data-action="reload-plugins">${icon('refresh')}Перезагрузить все плагины</button></div>
    <p class="field-hint" style="margin-top:10px">🔒 — инструмент требует подтверждения перед выполнением (по умолчанию). Плагины выполняются на сервере Astral с его правами — устанавливайте только доверенный код.</p>`;
  return html;
}

async function togglePlugin(id, enabled) {
  try {
    const r = await api(`/api/plugins/${id}`, { method: 'PATCH', body: { enabled } });
    const list = r.plugins || [];
    state.data.pluginsList = list;
    state.data.plugins = Object.fromEntries(list.map((p) => [p.id, { enabled: p.enabled }]));
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast(enabled ? 'Плагин включён' : 'Плагин выключен', 'ok', 1800);
  } catch (e) { toast(e.message, 'err'); }
}

async function reloadPlugins(id, btn) {
  setBusy(btn, true);
  try {
    const r = await api('/api/plugins/reload', { method: 'POST', body: id ? { id } : {}, timeoutMs: 30000 });
    state.data.pluginsList = r.plugins || [];
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    const broken = (r.plugins || []).filter((p) => p.error).length;
    toast(broken ? `Плагины перезагружены, с ошибками: ${broken}` : 'Плагины перезагружены', broken ? 'warn' : 'ok', 3000);
  } catch (e) {
    toast('Не удалось перезагрузить плагины: ' + e.message, 'err', 6000);
    setBusy(btn, false);
  }
}

async function deletePlugin(id) {
  const p = (state.data.pluginsList || []).find((x) => x.id === id);
  if (!confirm(`Удалить файл плагина «${p?.name || id}» с сервера? Плагин будет выключен и удалён из папки plugins.`)) return;
  try {
    await api(`/api/plugins/${id}`, { method: 'DELETE' });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast('Плагин удалён', 'ok');
  } catch (e) { toast(e.message, 'err'); }
}

/* ---------- Промпты ---------- */
function promptsHtml() {
  const list = state.data.prompts || [];
  let html = '<p class="settings-desc">Библиотека готовых промптов доступна по кнопке <strong>/</strong> в поле ввода. Нажмите на промпт, чтобы вставить его текст в сообщение.</p>';
  html += list.map((p) => itemCard({
    title: esc(p.title || 'Без названия'),
    sub: esc(String(p.text || '').slice(0, 260)) + (String(p.text || '').length > 260 ? '…' : ''),
    actions: `<button class="btn sm" data-action="use-prompt" data-id="${esc(p.id)}">${icon('plus')}Вставить</button><button class="btn sm" data-action="edit-prompt" data-id="${esc(p.id)}">${icon('edit')}Изменить</button><button class="btn sm danger" data-action="del-prompt" data-id="${esc(p.id)}" title="Удалить">${icon('trash')}</button>`,
  })).join('');
  if (!list.length) html += '<div class="list-empty">Промптов пока нет.</div>';
  html += `<button class="btn primary" data-action="add-prompt">${icon('plus')}Добавить промпт</button>`;
  return html;
}
function startPromptForm(p) {
  settingsState.tab = 'prompts';
  settingsState.editing = p ? p.id : 'new';
  settingsState.formTitle = p ? 'Редактирование промпта' : 'Новый промпт';
  settingsState.form = p ? { id: p.id, title: p.title || '', text: p.text || '' } : { id: null, title: '', text: '' };
  renderSettingsModal();
}

/* ============================================================
 *  Агенты: профили поведения с собственным системным промптом
 * ============================================================ */
function agentsListHtml() {
  const list = state.data.agents || [];
  let html = '<p class="settings-desc">Агент — профиль поведения со своим системным промптом. Назначьте агента чату в настройках чата (иконка ползунков в тапбаре). ИИ тоже умеет работать с агентами: создавать специализированных (Кодер, Тестировщик…) и назначать их чату прямо во время работы. Базовых агентов удалить нельзя.</p>';
  html += list.map((a) => itemCard({
    title: esc(a.name || 'Агент'),
    sub: esc(String(a.profile || '').slice(0, 260)) + (String(a.profile || '').length > 260 ? '…' : ''),
    actions: `<button class="btn sm" data-action="edit-agent" data-id="${esc(a.id)}">${icon('edit')}Изменить</button>` +
      (!['ai', 'manager'].includes(a.id) ? `<button class="btn sm danger" data-action="del-agent" data-id="${esc(a.id)}" title="Удалить">${icon('trash')}</button>` : ''),
  })).join('');
  if (!list.length) html += '<div class="list-empty">Агентов пока нет.</div>';
  html += `<button class="btn primary" data-action="add-agent">${icon('plus')}Создать агента</button>`;
  return html;
}
function startAgentForm(a) {
  settingsState.tab = 'agents';
  settingsState.editing = a ? a.id : 'new';
  settingsState.formTitle = a ? 'Редактирование агента' : 'Новый агент';
  settingsState.form = a ? { id: a.id, name: a.name || '', profile: a.profile || '' } : { id: null, name: '', profile: '' };
  renderSettingsModal();
}
function agentFormHtml() {
  const f = settingsState.form;
  return `<div class="settings-form">
    <label class="field"><span>Имя агента</span><input id="af-name" value="${esc(f.name)}" placeholder="Например, Кодер"></label>
    <label class="field"><span>Профиль (системный промпт)</span><textarea id="af-profile" rows="9" placeholder="Роль, правила, стиль работы…">${esc(f.profile)}</textarea></label>
    <div class="form-actions">
      <button class="btn ghost" data-action="settings-back">Отмена</button>
      <button class="btn primary" data-action="save-agent">Сохранить</button>
    </div>
  </div>`;
}
async function saveAgentForm() {
  const f = settingsState.form;
  if (!f) return;
  const name = ($('#af-name')?.value || '').trim();
  const profile = $('#af-profile')?.value || '';
  if (!name) { showSettingsError('Укажите имя агента'); return; }
  if (!profile.trim()) { showSettingsError('Опишите профиль агента — что он делает и как работает'); return; }
  try {
    const body = JSON.stringify({ name, profile });
    if (f.id) await api(`/api/agents/${f.id}`, { method: 'PUT', body });
    else await api('/api/agents', { method: 'POST', body });
    await refreshState();
    settingsState.editing = null; settingsState.form = null;
    renderSettingsModal({ keepScroll: true });
    toast('Агент сохранён', 'ok', 1800);
  } catch (e) { showSettingsError(e.message); }
}
async function deleteAgent(id) {
  const a = (state.data.agents || []).find((x) => x.id === id);
  if (!confirm(`Удалить агента «${a?.name || id}»?`)) return;
  try {
    await api(`/api/agents/${id}`, { method: 'DELETE' });
    await refreshState();
    if (state.current?.agentId === id) { state.current.agentId = null; renderAll(); }
    renderSettingsModal({ keepScroll: true });
    toast('Агент удалён', 'ok', 1600);
  } catch (e) { showSettingsError(e.message); }
}
function promptFormHtml() {
  const f = settingsState.form;
  return `<div class="settings-form">
    <label class="field"><span>Название</span><input id="prf-title" value="${esc(f.title)}" placeholder="Например, Код-ревью"></label>
    <label class="field"><span>Текст промпта</span><textarea id="prf-text" rows="7" placeholder="Текст, который будет вставлен в поле ввода…">${esc(f.text)}</textarea></label>
    <div class="form-error hidden" id="settings-error"></div>
    <div class="form-actions">
      <button class="btn primary" data-action="save-prompt">${icon('check')}Сохранить</button>
      <button class="btn ghost" data-action="settings-back">Отмена</button>
    </div>
  </div>`;
}
async function savePromptForm() {
  const f = settingsState.form;
  if (!f) return;
  const title = ($('#prf-title')?.value || '').trim();
  const text = $('#prf-text')?.value || '';
  if (!title) { showSettingsError('Укажите название промпта'); return; }
  if (!text.trim()) { showSettingsError('Введите текст промпта'); return; }
  try {
    if (f.id) await api(`/api/prompts/${f.id}`, { method: 'PUT', body: { title, text } });
    else await api('/api/prompts', { method: 'POST', body: { title, text } });
    await refreshState();
    settingsState.editing = null; settingsState.form = null;
    renderSettingsModal({ keepScroll: true });
    toast('Промпт сохранён', 'ok', 1800);
  } catch (e) { showSettingsError(e.message); }
}
async function deletePrompt(id) {
  const p = (state.data.prompts || []).find((x) => x.id === id);
  if (!confirm(`Удалить промпт «${p?.title || id}»?`)) return;
  try {
    await api(`/api/prompts/${id}`, { method: 'DELETE' });
    await refreshState();
    renderSettingsModal({ keepScroll: true });
    toast('Промпт удалён', 'ok', 1800);
  } catch (e) { toast(e.message, 'err'); }
}

/* ---------- Уведомления ---------- */
function notificationsHtml() {
  const ns = notifySettings();
  const perm = state.notifyPerm || 'unknown';
  const native = astralNativeAvailable();
  const permLabel = perm === 'granted' ? 'разрешены' : perm === 'denied' ? 'запрещены в системе' : perm === 'unsupported' ? 'не поддерживаются браузером' : 'ещё не запрошены';
  const permBadge = perm === 'granted' ? '<span class="badge green">разрешены</span>' : perm === 'denied' ? '<span class="badge red">запрещены</span>' : '<span class="badge amber">не запрошены</span>';
  return `<div class="settings-form">
    <div class="settings-banner">${icon(native ? 'smartphone' : 'bell')}
      <div><strong>${native ? 'Android: фоновый мост Astral' : 'Браузер: уведомления на этом устройстве'}</strong>
      <span>${native
        ? 'Ответы, ошибки, подтверждения и завершение автономной работы приходят как системные уведомления, даже когда приложение свёрнуто или закрыто. Фоновый мост работает в постоянном уведомлении; звук — мягкий фирменный звон A5→E6.'
        : 'Пока вкладка открыта, клиент опрашивает сервер, показывает системные уведомления (если разрешены) и играет звук. Для уведомлений при полностью закрытом приложении установите APK Astral и включите фоновый мост.'}</span></div>
    </div>
    <div class="form-section-title">Основное</div>
    <label class="checkbox-row"><input type="checkbox" id="nf-enabled" ${ns.enabled ? 'checked' : ''}> <span class="cb-label">Уведомления об ответах и событиях <span class="muted">— главный выключатель</span></span></label>
    <div class="field-row">
      <label class="field" style="flex:0 0 280px"><span>Звук уведомлений</span><select id="nf-sound">
        <option value="chime" ${ns.sound === 'chime' ? 'selected' : ''}>Фирменный звон (A5 → E6) — рекомендуется</option>
        <option value="system" ${ns.sound === 'system' ? 'selected' : ''}>Системный звук Android / браузера</option>
        <option value="none" ${ns.sound === 'none' ? 'selected' : ''}>Без звука</option>
      </select><span class="field-hint">Звон — две мягкие ноты с плавным затуханием, не резкий.</span></label>
      <div class="field" style="flex:1"><span>Проверка и разрешение</span>
        <div class="settings-inline-actions">
          <button type="button" class="btn sm" data-action="test-notification">${icon('volume')}Проверить звук</button>
          <button type="button" class="btn sm ghost" data-action="request-notify-permission">${icon('bell')}Разрешить уведомления</button>
        </div>
        <span class="field-hint">Разрешение системы: ${esc(permLabel)} ${permBadge}</span>
      </div>
    </div>
    <label class="checkbox-row"><input type="checkbox" id="nf-whenOpen" ${ns.notifyWhenOpen ? 'checked' : ''}> <span class="cb-label">Озвучивать ответы, даже когда этот чат уже открыт <span class="muted">— иначе открытый чат не дублирует уведомление и звук</span></span></label>
    <label class="checkbox-row"><input type="checkbox" id="nf-hideText" ${ns.hideText ? 'checked' : ''}> <span class="cb-label">Скрывать текст уведомления на экране блокировки <span class="muted">— показывать «Новое уведомление Astral»</span></span></label>
    <div class="form-section-title">Какие события уведомляют</div>
    <div class="settings-check-grid">
      <label class="checkbox-row"><input type="checkbox" id="nf-ev-answer" ${ns.events.answer ? 'checked' : ''}> Ответы ИИ</label>
      <label class="checkbox-row"><input type="checkbox" id="nf-ev-error" ${ns.events.error ? 'checked' : ''}> Ошибки моделей и инструментов</label>
      <label class="checkbox-row"><input type="checkbox" id="nf-ev-approval" ${ns.events.approval ? 'checked' : ''}> Запросы подтверждения инструментов</label>
      <label class="checkbox-row"><input type="checkbox" id="nf-ev-autowork" ${ns.events.autowork ? 'checked' : ''}> Завершение и ошибки автономной работы</label>
    </div>
    <div class="panel-note" style="margin-top:14px">${icon('info')} Автономная работа уведомляет о завершении по дедлайну и об ошибках, а не о каждом шаге. В открытом чате при выключенной опции «Озвучивать…» системное уведомление подавляется, чтобы не мешать чтению.</div>
  </div>`;
}

async function saveNotifications() {
  const g = (id) => $('#' + id);
  const btn = $('[data-action="save-notifications"]');
  setBusy(btn, true);
  const payload = {
    enabled: Boolean(g('nf-enabled')?.checked),
    sound: g('nf-sound')?.value || 'chime',
    notifyWhenOpen: Boolean(g('nf-whenOpen')?.checked),
    hideText: Boolean(g('nf-hideText')?.checked),
    events: {
      answer: Boolean(g('nf-ev-answer')?.checked),
      error: Boolean(g('nf-ev-error')?.checked),
      approval: Boolean(g('nf-ev-approval')?.checked),
      autowork: Boolean(g('nf-ev-autowork')?.checked),
    },
  };
  try {
    const r = await api('/api/settings', { method: 'PATCH', body: { notifications: payload } });
    state.data.settings = r.settings;
    await syncNativeBridge();
    renderSettingsModal({ keepScroll: true });
    toast('Настройки уведомлений сохранены', 'ok', 1800);
  } catch (e) {
    showSettingsError(e.message);
    toast(e.message, 'err', 5000);
    setBusy(btn, false);
  }
}

/* ---------- Устройство (root/shell через фоновый мост) ---------- */
async function refreshDeviceState() {
  try {
    const [st, cmds] = await Promise.all([
      api('/api/device/state', { timeoutMs: 8000 }),
      api('/api/device/commands?limit=25', { timeoutMs: 8000 }),
    ]);
    state.deviceState = st || { devices: [], online: 0 };
    state.deviceCommands = Array.isArray(cmds?.commands) ? cmds.commands : [];
  } catch { /* оставляем прежние данные */ }
  if (astralNativeAvailable()) {
    try { state.nativeStatus = await astralNative('bridgeStatus', {}); } catch { /* ignore */ }
  }
  if ($('#settings-overlay') && settingsState.tab === 'device' && settingsState.editing === null) {
    renderSettingsModal({ keepScroll: true });
  }
}

function cmdOutputText(r) {
  if (!r) return '';
  const parts = [];
  if (r.command && r.kind !== 'root') parts.push(`$ ${r.root === false ? '' : 'su -c '}${r.command}`);
  if (r.stdout) parts.push(r.stdout);
  if (r.stderr) parts.push(r.stderr);
  if (r.output && !r.stdout) parts.push(r.output);
  if (r.error) parts.push(`Ошибка: ${r.error}`);
  if (r.timedOut) parts.push('Команда остановлена по таймауту');
  const text = parts.join('\n').trim();
  return text.length > 6000 ? `${text.slice(0, 6000)}\n… (вывод сокращён)` : text;
}

function localResultHtml() {
  const r = state.nativeCmdResult || state.rootResult;
  if (!r) return '';
  const isRootCheck = r.kind === 'root';
  const ok = isRootCheck ? Boolean(r.root) : (r.exitCode === 0 && !r.error && !r.timedOut);
  const header = isRootCheck
    ? (r.root ? 'Root-доступ подтверждён' : 'Root-доступ недоступен')
    : `Команда завершена · код ${r.exitCode ?? '—'}${r.durationMs != null ? ` · ${fmtDur(r.durationMs)}` : ''}`;
  const out = cmdOutputText(r);
  return `<div class="device-result ${ok ? 'ok' : 'err'}" id="device-local-result">
    <div class="device-result-head">${icon(ok ? 'check' : 'alert')}<span>${esc(header)}</span></div>
    ${out ? `<pre class="tool-pre">${esc(out)}</pre>` : ''}
  </div>`;
}

function serverResultHtml() {
  const r = state.deviceLastResult;
  if (!r) return '';
  const status = r.status || (r.error ? 'error' : 'done');
  const ok = status === 'done' && r.exitCode === 0 && !r.error && !r.timedOut;
  const header = status === 'queued' ? 'Команда в очереди' : status === 'running' ? 'Команда выполняется…'
    : r.error && r.exitCode == null ? 'Ошибка запуска' : `Код ${r.exitCode ?? '—'}${r.durationMs != null ? ` · ${fmtDur(r.durationMs)}` : ''}`;
  const out = cmdOutputText(r);
  return `<div class="device-result ${ok ? 'ok' : 'err'}" id="device-server-result">
    <div class="device-result-head">${icon(ok ? 'check' : 'alert')}<span>${esc(header)}</span></div>
    ${out ? `<pre class="tool-pre">${esc(out)}</pre>` : ''}
  </div>`;
}

function deviceHtml() {
  const s = state.data.settings || {};
  const enabled = s.deviceControlEnabled !== false;
  const native = astralNativeAvailable();
  const ns = state.nativeStatus || {};
  const ds = state.deviceState || { devices: [], online: 0 };
  const devices = ds.devices || [];
  const onlineDevices = devices.filter((d) => d.online);
  const cmds = state.deviceCommands || [];
  const devName = (id) => devices.find((d) => d.id === id)?.name || id;
  let html = `<div class="settings-form">
    <div class="settings-banner">${icon('smartphone')}<div><strong>Управление Android-устройством через фоновый мост</strong>
      <span>APK Astral поддерживает постоянное соединение с сервером и выполняет команды root (<code>su -c</code>) или обычного shell (<code>sh -c</code>). Агент использует инструменты <code>device_info</code> и <code>device_exec</code> (с подтверждением), а вы можете запускать команды вручную ниже.</span></div></div>
    <label class="checkbox-row"><input type="checkbox" id="df-enabled" ${enabled ? 'checked' : ''}> <span class="cb-label">Разрешить управление Android-устройством <span class="muted">— выполнение root/shell-команд с сервера и агентом</span></span></label>`;

  if (native) {
    const rootBadge = ns.root ? '<span class="badge green">root доступен</span>' : '<span class="badge amber">root не проверен</span>';
    const runBadge = ns.running ? '<span class="badge green">мост активен</span>' : '<span class="badge">мост остановлен</span>';
    html += `<div class="form-section-title">Это Android-устройство</div>
    ${itemCard({
      title: 'Фоновый мост Astral',
      badges: `${runBadge}${rootBadge}`,
      sub: `ID устройства: <code>${esc(ns.deviceId || '—')}</code> · Android SDK ${esc(String(ns.sdk ?? '—'))}`,
      extra: `<div class="field-hint">Мост отвечает за уведомления в фоне и long-poll команд устройства. Остановка моста отключает и то, и другое до следующего запуска.</div>`,
      actions: `<button class="btn sm" data-action="device-check-root">${icon('shield')}Проверить root</button>` +
        (ns.running
          ? `<button class="btn sm danger" data-action="device-bridge-stop">${icon('stop')}Остановить мост</button>`
          : `<button class="btn sm primary" data-action="device-bridge-start">${icon('play')}Запустить мост</button>`),
    })}
    <div class="field-row">
      <label class="field"><span>Тестовая команда на этом устройстве</span><input id="df-local-command" class="mono" value="id" placeholder="id или getprop ro.product.model" autocomplete="off" spellcheck="false"><span class="field-hint">Выполняется локально в приложении, работает даже без фонового моста.</span></label>
      <div class="field" style="flex:0 0 150px"><span>От root</span><div class="settings-inline-actions"><label class="checkbox-inline"><input type="checkbox" id="df-local-root" checked> su -c</label></div></div>
    </div>
    <div class="form-actions" style="margin-bottom:10px"><button class="btn sm" data-action="device-run-local">${icon('terminal')}Выполнить локально</button></div>
    ${localResultHtml()}`;
  } else {
    html += `<div class="panel-note" style="margin:12px 0 14px">${icon('info')} Вы открыли настройки в браузере. Чтобы управлять Android-устройством, установите APK Astral на телефон, подключитесь к этому серверу и включите фоновый мост — устройство появится в списке ниже. Отсюда можно отправлять ему команды.</div>`;
  }

  html += `<div class="form-section-title settings-section-row"><span>Команда на подключённом устройстве</span><button class="btn sm ghost" data-action="device-refresh">${icon('refresh')}Обновить</button></div>
    <div class="field-row">
      <label class="field" style="flex:0 0 240px"><span>Устройство</span><select id="df-device" ${onlineDevices.length ? '' : 'disabled'}>
        ${onlineDevices.length ? onlineDevices.map((d) => `<option value="${esc(d.id)}">${esc(d.name || d.id)}${d.model ? ` · ${esc(d.model)}` : ''}${d.root ? ' · root' : ''}</option>`).join('') : '<option value="">Нет устройств на связи</option>'}
      </select><span class="field-hint">${ds.online ? `На связи: ${ds.online}` : 'Подключённых устройств нет'}</span></label>
      <label class="field"><span>Команда</span><input id="df-command" class="mono" value="getprop ro.product.model" placeholder="Например: pm list packages -3" autocomplete="off" spellcheck="false"></label>
    </div>
    <div class="field-row">
      <label class="field" style="flex:0 0 140px"><span>Таймаут, с</span><input id="df-timeout" type="number" min="1" max="300" value="30"></label>
      <div class="field" style="flex:0 0 160px"><span>Права</span><div class="settings-inline-actions"><label class="checkbox-inline"><input type="checkbox" id="df-root-srv" checked> root (su)</label></div></div>
      <div class="field" style="flex:1;justify-content:flex-end"><div class="settings-inline-actions"><button class="btn primary sm" data-action="device-run-server" ${onlineDevices.length ? '' : 'disabled'}>${icon('terminal')}Выполнить на устройстве</button></div></div>
    </div>
    ${serverResultHtml()}
    <div class="form-section-title">Подключённые устройства</div>`;
  if (!devices.length) {
    html += '<div class="list-empty">Пока нет зарегистрированных Android-устройств.<br>Установите APK Astral, подключитесь к серверу и откройте этот раздел — фоновый мост зарегистрирует устройство автоматически.</div>';
  } else {
    html += devices.map((d) => itemCard({
      title: esc(d.name || d.id),
      badges: `${d.online ? '<span class="badge green">на связи</span>' : '<span class="badge">не в сети</span>'}${d.root ? '<span class="badge accent">root</span>' : '<span class="badge amber">без root</span>'}`,
      sub: `${[d.manufacturer, d.model].filter(Boolean).map(esc).join(' ') || 'Android'}${d.android ? ` · Android ${esc(d.android)}` : ''}${d.sdk ? ` (SDK ${esc(String(d.sdk))})` : ''}`,
      extra: `<div class="field-hint"><code>${esc(d.id)}</code>${d.lastSeen ? ` · был(а) в сети ${esc(relTime(new Date(d.lastSeen).toISOString()))}` : ''}</div>`,
    })).join('');
  }
  html += `<div class="form-section-title">Журнал команд</div>`;
  if (!cmds.length) {
    html += '<div class="list-empty" style="padding:16px">Команды ещё не выполнялись.</div>';
  } else {
    html += cmds.map((c) => {
      const st = c.status || 'queued';
      const ok = st === 'done' && c.exitCode === 0 && !c.error && !c.timedOut;
      const stLabel = st === 'queued' ? 'в очереди' : st === 'running' ? 'выполняется' : st === 'done' ? (c.exitCode === 0 ? 'готово' : `код ${c.exitCode}`) : st === 'timeout' ? 'таймаут' : 'ошибка';
      const stCls = ok ? 'green' : (st === 'queued' || st === 'running') ? 'accent' : 'red';
      const srcLabel = c.source === 'agent' ? 'агент' : c.source === 'api' ? 'API' : 'вручную';
      const out = cmdOutputText(c);
      return itemCard({
        title: `<code>${esc(String(c.command || '').slice(0, 140))}</code>`,
        badges: `<span class="badge ${stCls}">${esc(stLabel)}</span>${c.root ? '<span class="badge accent">root</span>' : '<span class="badge">shell</span>'}<span class="badge">${esc(srcLabel)}</span>`,
        sub: `${esc(devName(c.deviceId))} · ${esc(relTime(c.createdAt ? new Date(c.createdAt).toISOString() : ''))}${c.durationMs != null ? ` · ${esc(fmtDur(c.durationMs))}` : ''}`,
        extra: out ? `<pre class="tool-pre cmd-output">${esc(out.slice(0, 3500))}${out.length > 3500 ? '\n…' : ''}</pre>` : '',
      });
    }).join('');
  }
  html += '</div>';
  return html;
}

async function saveDeviceSettings() {
  const btn = $('[data-action="save-device"]');
  setBusy(btn, true);
  const payload = { deviceControlEnabled: Boolean($('#df-enabled')?.checked) };
  try {
    const r = await api('/api/settings', { method: 'PATCH', body: payload });
    state.data.settings = r.settings;
    await syncNativeBridge();
    await refreshDeviceState().catch(() => {});
    renderSettingsModal({ keepScroll: true });
    toast(payload.deviceControlEnabled ? 'Управление устройством включено' : 'Управление устройством отключено', 'ok', 2000);
  } catch (e) {
    showSettingsError(e.message);
    toast(e.message, 'err', 5000);
    setBusy(btn, false);
  }
}

async function deviceCheckRoot(btn) {
  if (!astralNativeAvailable()) return;
  setBusy(btn, true);
  try {
    const r = await astralNative('checkRoot', {});
    state.rootResult = { kind: 'root', root: Boolean(r?.root), exitCode: r?.exitCode, output: r?.output || '', error: r?.error || '' };
    state.nativeCmdResult = null;
    try { state.nativeStatus = await astralNative('bridgeStatus', {}); } catch { /* ignore */ }
    renderSettingsModal({ keepScroll: true });
    toast(r?.root ? 'Root-доступ подтверждён' : 'Root-доступ недоступен (проверьте su/Magisk)', r?.root ? 'ok' : 'warn', 3000);
  } catch (e) {
    state.rootResult = { kind: 'root', root: false, output: '', error: e.message || String(e) };
    renderSettingsModal({ keepScroll: true });
    toast('Не удалось проверить root: ' + (e.message || e), 'err', 5000);
  }
}

async function deviceRunLocal(btn) {
  if (!astralNativeAvailable()) return;
  const command = ($('#df-local-command')?.value || '').trim();
  const root = Boolean($('#df-local-root')?.checked);
  if (!command) { toast('Введите команду', 'warn'); return; }
  setBusy(btn, true);
  try {
    const r = await astralNative('runCommand', { command, root, timeoutSec: 30 });
    state.nativeCmdResult = { kind: 'cmd', command, root, exitCode: r?.exitCode, stdout: r?.stdout || '', stderr: r?.stderr || '', error: r?.error || '', timedOut: Boolean(r?.timedOut), durationMs: r?.durationMs };
    state.rootResult = null;
    renderSettingsModal({ keepScroll: true });
    if (r?.exitCode === 0 && !r?.error) toast('Команда выполнена', 'ok', 1800);
    else toast(r?.error || `Команда завершилась с кодом ${r?.exitCode ?? '—'}`, 'warn', 3500);
  } catch (e) {
    state.nativeCmdResult = { kind: 'cmd', command, root, exitCode: -1, stdout: '', stderr: '', error: e.message || String(e), timedOut: false };
    renderSettingsModal({ keepScroll: true });
    toast('Ошибка выполнения: ' + (e.message || e), 'err', 5000);
  }
}

async function deviceRunServer(btn) {
  if (!astralNativeAvailable() && !(state.deviceState?.online)) { /* всё равно пробуем — устройство может появиться */ }
  const deviceId = $('#df-device')?.value || '';
  const command = ($('#df-command')?.value || '').trim();
  const root = Boolean($('#df-root-srv')?.checked);
  const timeoutSec = Math.max(1, Math.min(300, Number($('#df-timeout')?.value) || 30));
  if (!command) { toast('Введите команду', 'warn'); return; }
  setBusy(btn, true);
  try {
    const r = await api('/api/device/exec', {
      method: 'POST',
      body: { deviceId: deviceId || null, command, root, timeoutSec },
      timeoutMs: (timeoutSec + 15) * 1000,
    });
    state.deviceLastResult = r?.command || null;
    await refreshDeviceState().catch(() => {});
    renderSettingsModal({ keepScroll: true });
    const c = state.deviceLastResult;
    if (c?.status === 'done' && c.exitCode === 0) toast('Команда выполнена на устройстве', 'ok', 2000);
    else toast(c?.error || `Команда завершилась с кодом ${c?.exitCode ?? '—'}`, 'warn', 4000);
  } catch (e) {
    state.deviceLastResult = { command, root, status: 'error', error: e.message || String(e), exitCode: null };
    renderSettingsModal({ keepScroll: true });
    toast('Не удалось выполнить: ' + (e.message || e), 'err', 6000);
  }
}

async function deviceBridgeStart(btn) {
  setBridgeEnabled(true);
  setBusy(btn, true);
  try {
    await syncNativeBridge({ restart: true });
    renderSettingsModal({ keepScroll: true });
    toast('Фоновый мост запущен', 'ok', 2200);
  } catch (e) { toast('Не удалось запустить мост: ' + (e.message || e), 'err', 5000); setBusy(btn, false); }
}

async function deviceBridgeStop(btn) {
  setBridgeEnabled(false);
  setBusy(btn, true);
  try {
    await syncNativeBridge();
    renderSettingsModal({ keepScroll: true });
    toast('Фоновый мост остановлен', 'ok', 2200);
  } catch (e) { toast('Не удалось остановить мост: ' + (e.message || e), 'err', 5000); setBusy(btn, false); }
}

/* ---------- Память ---------- */
async function refreshMemories() {
  try {
    const r = await api('/api/memories', { timeoutMs: 8000 });
    if (state.data) state.data.memories = Array.isArray(r?.memories) ? r.memories : [];
  } catch { /* ignore */ }
  if ($('#settings-overlay') && settingsState.tab === 'memory' && settingsState.editing === null) {
    renderSettingsModal({ keepScroll: true });
  }
}

function memoryHtml() {
  const s = state.data.settings || {};
  const enabled = s.memoryEnabled !== false;
  const list = state.data.memories || [];
  let html = `<div class="settings-form">
    <div class="settings-banner">${icon('database')}<div><strong>Что помнит агент</strong>
      <span>Записи отсюда автоматически добавляются в системный промпт каждого чата и доступны агенту через инструменты <code>memory_save</code>, <code>memory_list</code> и <code>memory_delete</code>. Агент сам сохраняет важные факты о вас и проекте, а вы можете добавлять и исправлять их вручную.</span></div></div>
    <label class="checkbox-row"><input type="checkbox" id="mf-enabled" ${enabled ? 'checked' : ''}> <span class="cb-label">Использовать долговременную память <span class="muted">— внедрять записи в промпт и разрешить инструменты памяти</span></span></label>
    <div class="form-section-title">Добавить запись</div>
    <div class="memory-add">
      <textarea id="mf-new-text" rows="2" maxlength="800" placeholder="Например: предпочитает краткие ответы и тёмную тему"></textarea>
      <button class="btn primary sm" data-action="memory-add">${icon('plus')}Добавить</button>
    </div>
    <div class="form-section-title settings-section-row"><span>Сохранённые записи</span><button class="btn sm ghost" data-action="memory-refresh">${icon('refresh')}Обновить</button></div>`;
  if (!list.length) {
    html += '<div class="list-empty">Память пока пуста.<br>Добавьте факт вручную выше или просто попросите агента запомнить что-то важное.</div>';
  } else {
    html += list.map((m) => {
      const editing = settingsState.memEditId === m.id;
      const source = m.source === 'agent' ? '<span class="badge accent">агент</span>' : '<span class="badge">вы</span>';
      if (editing) {
        return `<div class="memory-item editing">
          <textarea id="mf-edit-text" rows="2" maxlength="800">${esc(m.text || '')}</textarea>
          <div class="memory-item-foot"><span class="field-hint">Измените текст и сохраните</span><div class="settings-inline-actions"><button class="btn sm ghost" data-action="memory-cancel-edit">Отмена</button><button class="btn sm primary" data-action="memory-save-edit" data-id="${esc(m.id)}">${icon('check')}Сохранить</button></div></div>
        </div>`;
      }
      return `<div class="memory-item">
        <div class="memory-text">${esc(m.text || '')}</div>
        <div class="memory-item-foot"><span class="field-hint">${source}${m.createdAt ? ` · ${esc(relTime(m.createdAt))}` : ''}${m.updatedAt ? ' · изменено' : ''}</span>
          <div class="settings-inline-actions"><button class="btn sm ghost" data-action="memory-edit" data-id="${esc(m.id)}" title="Изменить">${icon('edit')}</button><button class="btn sm ghost danger" data-action="memory-delete" data-id="${esc(m.id)}" title="Удалить">${icon('trash')}</button></div>
        </div>
      </div>`;
    }).join('');
  }
  html += '</div>';
  return html;
}

async function saveMemorySettings() {
  const btn = $('[data-action="save-memory-settings"]');
  setBusy(btn, true);
  try {
    const r = await api('/api/settings', { method: 'PATCH', body: { memoryEnabled: Boolean($('#mf-enabled')?.checked) } });
    state.data.settings = r.settings;
    renderSettingsModal({ keepScroll: true });
    toast('Настройки памяти сохранены', 'ok', 1800);
  } catch (e) { showSettingsError(e.message); toast(e.message, 'err', 5000); setBusy(btn, false); }
}

async function memoryAdd(btn) {
  const ta = $('#mf-new-text');
  const text = (ta?.value || '').trim();
  if (!text) { toast('Введите текст записи', 'warn'); return; }
  setBusy(btn, true);
  try {
    const r = await api('/api/memories', { method: 'POST', body: { text } });
    state.data.memories = Array.isArray(r?.memories) ? r.memories : [];
    renderSettingsModal({ keepScroll: true });
    toast('Запись добавлена в память', 'ok', 1800);
  } catch (e) { toast(e.message, 'err', 5000); setBusy(btn, false); }
}

async function memorySaveEdit(id, btn) {
  const text = ($('#mf-edit-text')?.value || '').trim();
  if (!text) { toast('Введите текст записи', 'warn'); return; }
  setBusy(btn, true);
  try {
    const r = await api(`/api/memories/${encodeURIComponent(id)}`, { method: 'PUT', body: { text } });
    state.data.memories = Array.isArray(r?.memories) ? r.memories : [];
    settingsState.memEditId = null;
    renderSettingsModal({ keepScroll: true });
    toast('Запись обновлена', 'ok', 1800);
  } catch (e) { toast(e.message, 'err', 5000); setBusy(btn, false); }
}

async function memoryDelete(id) {
  const item = (state.data.memories || []).find((m) => m.id === id);
  if (!confirm(`Удалить запись из памяти?\n\n«${(item?.text || '').slice(0, 160)}»`)) return;
  try {
    const r = await api(`/api/memories/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.data.memories = Array.isArray(r?.memories) ? r.memories : [];
    if (settingsState.memEditId === id) settingsState.memEditId = null;
    renderSettingsModal({ keepScroll: true });
    toast('Запись удалена', 'ok', 1600);
  } catch (e) { toast(e.message, 'err', 5000); }
}

/* ---------- Общие настройки ---------- */
function fallbackOptionsHtml(fb) {
  const selected = fb?.providerId && fb?.modelId ? `${fb.providerId}::${fb.modelId}` : '';
  let html = `<option value="" ${!selected ? 'selected' : ''}>Не использовать резервную модель</option>`;
  let found = !selected;
  for (const p of state.data.providers || []) {
    for (const m of p.models || []) {
      const val = `${p.id}::${m.id}`;
      const sel = val === selected;
      if (sel) found = true;
      html += `<option value="${esc(val)}" ${sel ? 'selected' : ''}>${esc(p.name || p.id)} — ${esc(m.name || m.id)}</option>`;
    }
  }
  if (!found) html += `<option value="${esc(selected)}" selected>Текущая резервная модель (${esc(selected.replace('::', ' / '))})</option>`;
  return html;
}

function generalHtml() {
  const s = state.data.settings || {};
  const st = s.streaming || {};
  const t = document.documentElement.dataset.theme || s.theme || 'dark';
  return `<div class="settings-form">
    <div class="form-section-title">Интерфейс</div>
    <div class="field"><span>Тема оформления</span>
      <div class="seg theme-seg">
        <button type="button" data-action="set-theme" data-theme="dark" class="${t === 'dark' ? 'active' : ''}">${icon('moon')}Тёмная</button>
        <button type="button" data-action="set-theme" data-theme="light" class="${t === 'light' ? 'active' : ''}">${icon('sun')}Светлая</button>
      </div>
      <span class="field-hint">Применяется сразу и сохраняется на сервере.</span>
    </div>
    <div class="field-row">
      <label class="field"><span>Поведение клавиши Enter</span><select id="gf-sendOnEnter">
        <option value="true" ${s.sendOnEnter !== false ? 'selected' : ''}>Enter — отправить, Shift+Enter — новая строка</option>
        <option value="false" ${s.sendOnEnter === false ? 'selected' : ''}>Ctrl+Enter — отправить, Enter — новая строка</option>
      </select></label>
    </div>
    <div class="form-section-title">Агент и инструменты</div>
    <label class="checkbox-row"><input type="checkbox" id="gf-autoApprove" ${s.autoApproveTools ? 'checked' : ''}> <span class="cb-label">Авто-подтверждение инструментов по умолчанию <span class="muted">(можно переопределить для каждого чата)</span></span></label>
    <label class="checkbox-row"><input type="checkbox" id="gf-showReasoning" ${s.showReasoning !== false ? 'checked' : ''}> Показывать размышления моделей</label>
    <div class="field-row">
      <label class="field"><span>Системный промпт по умолчанию</span><textarea id="gf-defaultSystemPrompt" rows="3" placeholder="Например: Ты — полезный ассистент. Отвечай кратко и по делу.">${esc(s.defaultSystemPrompt || '')}</textarea></label>
    </div>
    <div class="form-section-title">Контекст и память</div>
    <label class="checkbox-row"><input type="checkbox" id="gf-autoCompact" ${s.autoCompact !== false ? 'checked' : ''}> <span class="cb-label">Автосжатие контекста <span class="muted">(при ~80% лимита модели старые сообщения заменяются резюме; история в чате сохраняется полностью)</span></span></label>
    <div class="field-row">
      <label class="field" style="flex:0 0 220px"><span>Лимит контекста модели (токены)</span><input id="gf-contextWindow" type="number" min="2000" step="1000" value="${esc(s.contextWindow ?? 32000)}"><span class="field-hint">Примерное окно контекста модели: 8 000–32 000 для малых, 128 000+ для больших. Сжатие срабатывает на 80% от этого значения.</span></label>
    </div>
    <div class="form-section-title">Веб-поиск для ИИ</div>
    <div class="field-row">
      <label class="field" style="flex:0 0 260px"><span>Поисковый движок</span><select id="gf-ws-provider">
        <option value="auto" ${['auto', 'duckduckgo'].includes(s.webSearch?.provider || 'auto') ? 'selected' : ''}>Авто — Google News + Википедия + StackOverflow (без ключа)</option>
        <option value="searxng" ${s.webSearch?.provider === 'searxng' ? 'selected' : ''}>SearXNG — свой инстанс</option>
        <option value="brave" ${s.webSearch?.provider === 'brave' ? 'selected' : ''}>Brave Search API — по ключу</option>
      </select><span class="field-hint">Даёт агенту инструменты web_search и web_fetch.</span></label>
      <label class="field" style="flex:0 0 260px"><span>Адрес SearXNG</span><input id="gf-ws-searxng" class="mono" value="${esc(s.webSearch?.searxngUrl || '')}" placeholder="http://searxng.example.ru"><span class="field-hint">Только для SearXNG: адрес вашего инстанса с включённым JSON-форматом.</span></label>
      <label class="field" style="flex:0 0 260px"><span>Ключ Brave API ${s.webSearch?.hasBraveApiKey ? '(задан)' : ''}</span><input id="gf-ws-brave" type="password" placeholder="${s.webSearch?.hasBraveApiKey ? 'Ключ задан — оставьте пустым, чтобы не менять' : 'Только для Brave Search API'}" autocomplete="new-password"><span class="field-hint">Ключ хранится только на сервере.</span></label>
    </div>
    <div class="form-section-title">Параметры генерации по умолчанию</div>
    <div class="field-row">
      <label class="field" style="flex:0 0 200px"><span>Температура</span><input id="gf-temperature" type="number" min="0" max="1" step="0.1" value="${esc(s.temperature ?? 0.7)}"><span class="field-hint">0–1. Выше 1 модель начинает смешивать языки и рассыпаться.</span></label>
      <label class="field" style="flex:0 0 220px"><span>Макс. токенов ответа</span><input id="gf-maxTokens" type="number" min="256" max="32768" step="256" value="${esc(s.maxTokens ?? 4096)}"><span class="field-hint">До 32 768 токенов.</span></label>
    </div>
    <div class="form-section-title">Устойчивость стрима</div>
    <p class="settings-desc" style="margin-bottom:10px">Защита от зависаний: если провайдер молчит дольше таймаута или модель бесконечно «думает» без ответа, запрос прерывается и один раз повторяется — при настроенной резервной модели на ней.</p>
    <div class="field-row">
      <label class="field" style="flex:0 0 170px"><span>Таймаут подключения, с</span><input id="gf-connectTimeout" type="number" min="5" max="300" value="${esc(st.connectTimeoutSec ?? 45)}"></label>
      <label class="field" style="flex:0 0 170px"><span>Таймаут простоя, с</span><input id="gf-idleTimeout" type="number" min="10" max="600" value="${esc(st.idleTimeoutSec ?? 90)}"><span class="field-hint">Сколько ждать данных от модели без ответа.</span></label>
      <label class="field" style="flex:0 0 190px"><span>Лимит размышлений, симв.</span><input id="gf-reasoningMaxChars" type="number" min="10000" max="1000000" step="10000" value="${esc(st.reasoningMaxChars ?? 120000)}"><span class="field-hint">Сторож прервёт бесконечные размышления без ответа.</span></label>
      <label class="field" style="flex:0 0 170px"><span>Таймаут размышлений, с</span><input id="gf-reasoningTimeout" type="number" min="30" max="1800" step="10" value="${esc(st.reasoningTimeoutSec ?? 240)}"></label>
    </div>
    <label class="checkbox-row"><input type="checkbox" id="gf-retryOnce" ${st.retryOnce !== false ? 'checked' : ''}> Повторить запрос один раз при обрыве, таймауте или зависании</label>
    <div class="field-row">
      <label class="field"><span>Резервная модель на случай сбоя основной</span><select id="gf-fallback">${fallbackOptionsHtml(st.fallback)}</select><span class="field-hint">Используется только при повторе после ошибки или зависания основной модели.</span></label>
    </div>
    <div class="form-error hidden" id="settings-error"></div>

    <div class="form-section-title" style="margin-top:26px">Доступ к серверу Astral</div>
    <p class="settings-desc" style="margin-bottom:10px">Ключ доступа запрашивается при подключении к серверу (заголовок <code>X-Access-Token</code>). Если ключ задан, без него API и WebSocket-терминал недоступны. Храните ключ в секрете и используйте HTTPS при работе через интернет.</p>
    ${s.tokenFromEnv ? `<div class="panel-note">${icon('lock')} Ключ доступа задан переменной окружения <code>NEXUS_ACCESS_TOKEN</code> на сервере. Изменить или удалить его здесь нельзя.</div>` : `
      <div class="field-row">
        <label class="field"><span>${s.hasAccessToken ? 'Новый ключ доступа' : 'Ключ доступа'}</span><input id="gf-accessToken" type="password" placeholder="${s.hasAccessToken ? 'Ключ задан — оставьте пустым, чтобы не менять' : 'Пусто — доступ без ключа (только для доверенной локальной сети)'}" autocomplete="new-password" spellcheck="false"><span class="field-hint">${s.hasAccessToken ? `<button class="btn sm ghost" data-action="clear-access-token" style="padding:2px 6px">${icon('trash')}Убрать ключ доступа</button>` : 'После сохранения ключа это устройство продолжит работать — оно уже использует его.'}</span></label>
      </div>`}
    <div class="field-row">
      <label class="field"><span>Адрес сервера Astral <em>(для этого клиента)</em></span><input id="gf-serverUrl" class="mono" value="${esc(state.serverBase || location.origin)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label class="field"><span>Ключ доступа этого клиента</span><input id="gf-clientToken" type="password" value="${esc(state.token)}" placeholder="Необязательно" autocomplete="off" spellcheck="false"></label>
    </div>
    <div class="form-actions">
      <button class="btn" data-action="client-server-apply">${icon('plug')}Переподключиться к серверу</button>
    </div>
    <div class="panel-note" style="margin-top:18px">${icon('info')} Версия Astral AI 1.0.0 · рабочая папка: <code>${esc(state.data.workspaceDir || '')}</code><br>APK-приложение является клиентом: сам агент, MCP-серверы, SSH и плагины работают на сервере Astral (компьютер, VPS или Termux).</div>
  </div>`;
}

async function saveGeneral() {
  const s = state.data.settings;
  const g = (id) => $('#' + id);
  const btn = $('[data-action="save-general"]');
  setBusy(btn, true);
  const payload = {
    sendOnEnter: g('gf-sendOnEnter')?.value !== 'false',
    autoApproveTools: Boolean(g('gf-autoApprove')?.checked),
    showReasoning: Boolean(g('gf-showReasoning')?.checked),
    autoCompact: g('gf-autoCompact')?.checked !== false,
    contextWindow: Math.max(2000, Math.round(Number(g('gf-contextWindow')?.value) || 32000)),
    webSearch: {
      provider: g('gf-ws-provider')?.value || 'duckduckgo',
      searxngUrl: g('gf-ws-searxng')?.value || '',
      braveApiKey: g('gf-ws-brave')?.value || '',
    },
    defaultSystemPrompt: g('gf-defaultSystemPrompt')?.value || '',
    temperature: Math.min(1, Math.max(0, Number(g('gf-temperature')?.value) || 0)),
    maxTokens: Math.min(32768, Math.max(256, Math.round(Number(g('gf-maxTokens')?.value) || 4096))),
  };
  const clampNum = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : def; };
  const fbRaw = g('gf-fallback')?.value || '';
  const fbIdx = fbRaw.indexOf('::');
  payload.streaming = {
    connectTimeoutSec: clampNum(g('gf-connectTimeout')?.value, 5, 300, 45),
    idleTimeoutSec: clampNum(g('gf-idleTimeout')?.value, 10, 600, 90),
    reasoningMaxChars: clampNum(g('gf-reasoningMaxChars')?.value, 10000, 1000000, 120000),
    reasoningTimeoutSec: clampNum(g('gf-reasoningTimeout')?.value, 30, 1800, 240),
    retryOnce: Boolean(g('gf-retryOnce')?.checked),
    fallback: fbIdx > 0 ? { providerId: fbRaw.slice(0, fbIdx), modelId: fbRaw.slice(fbIdx + 2) } : null,
  };
  const newToken = g('gf-accessToken')?.value.trim();
  if (newToken) payload.accessToken = newToken;
  try {
    const r = await api('/api/settings', { method: 'PATCH', body: payload });
    state.data.settings = r.settings;
    if (newToken) {
      // Сервер теперь требует новый ключ — обновляем токен этого клиента, чтобы не потерять доступ.
      state.token = newToken;
      try { localStorage.setItem('nexus.token', newToken); } catch { /* ignore */ }
    }
    updateStreamingUI();
    renderSettingsModal({ keepScroll: true });
    toast('Настройки сохранены', 'ok', 1800);
  } catch (e) {
    showSettingsError(e.message);
    setBusy(btn, false);
  }
}

async function clearAccessToken() {
  if (!confirm('Убрать ключ доступа? Сервер станет доступен без ключа всем, кто знает его адрес (в пределах сети).')) return;
  try {
    const r = await api('/api/settings', { method: 'PATCH', body: { accessToken: CLEAR } });
    state.data.settings = r.settings;
    // если этот клиент использовал тот же ключ — очищаем и его
    try { localStorage.removeItem('nexus.token'); } catch { /* ignore */ }
    state.token = '';
    renderSettingsModal({ keepScroll: true });
    toast('Ключ доступа убран', 'ok', 2500);
  } catch (e) { showSettingsError(e.message); }
}

async function applyClientServer() {
  const urlRaw = $('#gf-serverUrl')?.value || '';
  const tok = $('#gf-clientToken')?.value || '';
  const url = normalizeServerUrl(urlRaw);
  const prevBase = state.serverBase;
  const prevToken = state.token;
  const prevMode = state.serverMode;
  state.serverBase = url === normalizeServerUrl(location.origin) && !isNativePlatform() ? '' : url;
  state.token = tok.trim();
  state.connected = false;
  state.serverMode = 'url';
  try {
    await connectAndLoad();
    await stopSshTunnel();
    localStorage.setItem('nexus.serverMode', 'url');
    localStorage.setItem('nexus.serverUrl', state.serverBase);
    localStorage.setItem('nexus.token', state.token);
    closeSettings();
    toast('Подключение установлено', 'ok', 2000);
  } catch (e) {
    state.serverBase = prevBase;
    state.serverMode = prevMode;
    state.token = prevToken;
    if (e.authRequired) showSettingsError('Сервер требует другой ключ доступа: ' + e.message);
    else showSettingsError('Не удалось подключиться: ' + e.message);
  }
}

async function reconnectFromPill() {
  try {
    let info;
    try {
      info = await api('/api/health', { timeoutMs: 6000 });
    } catch (e) {
      // Если SSH-туннель оборвался (например, сменился IP или уснул телефон) — поднимаем заново.
      if (state.serverMode === 'ssh' && sshPluginAvailable()) {
        const cfg = getSshConfig();
        if (cfg.host && (cfg.password || cfg.privateKey)) await connectSshTunnel(cfg);
        else throw e;
        info = await api('/api/health', { timeoutMs: 8000 });
      } else throw e;
    }
    await refreshState();
    const where = state.serverMode === 'ssh' ? `${state.sshHost || 'SSH'} · SSH` : (state.serverBase || location.origin);
    toast(`Сервер доступен: ${where} · Astral ${info.version || ''}`, 'ok', 2500);
  } catch (e) {
    if (e.authRequired) showServerScreen('Требуется ключ доступа');
    else { updateServerPill(false); toast('Нет связи с сервером: ' + e.message, 'err', 5000); showServerScreen(e.message); }
  }
}

/* ============================================================
 *  Командная палитра
 * ============================================================ */
function paletteCommands() {
  const cmds = [
    { group: 'Чат', title: 'Новый чат', sub: 'Ctrl+N', icon: 'plus', run: () => newChat() },
    { group: 'Чат', title: 'Перейти к полю ввода', sub: '', icon: 'message', run: () => $('#input')?.focus() },
    { group: 'Чат', title: 'Выбрать модель', sub: 'Провайдеры и модели', icon: 'sparkles', run: () => toggleModelPopover() },
    { group: 'Чат', title: 'Библиотека промптов', sub: '', icon: 'message', run: () => togglePromptPopover() },
    { group: 'Чат', title: 'Настройки текущего чата', sub: 'Системный промпт, температура, экспорт', icon: 'sliders', run: () => toggleConvPopover() },
    { group: 'Чат', title: 'Экспортировать чат в Markdown', sub: '', icon: 'download', run: () => exportChat() },
    { group: 'Чат', title: 'Перегенерировать последний ответ', sub: '', icon: 'refresh', run: () => sendMessage(null, { regenerate: true }) },
    { group: 'Инструменты', title: 'Терминал SSH', sub: 'Открыть правую панель', icon: 'terminal', run: () => openPanel('terminal') },
    { group: 'Инструменты', title: 'Список инструментов', sub: 'SSH, MCP, плагины', icon: 'tool', run: () => openPanel('tools') },
    { group: 'Инструменты', title: 'Обновить модели всех провайдеров', sub: '', icon: 'refresh', run: () => { toggleModelPopover(); setTimeout(() => refreshAllModels($('[data-action="refresh-all-models"]')), 80); } },
    { group: 'Инструменты', title: 'Переподключиться к серверу', sub: 'Проверить связь', icon: 'plug', run: () => reconnectFromPill() },
    { group: 'Настройки', title: 'Провайдеры и модели', sub: 'Настройки', icon: 'sparkles', run: () => openSettings('providers') },
    { group: 'Настройки', title: 'SSH-серверы', sub: 'Настройки', icon: 'server', run: () => openSettings('ssh') },
    { group: 'Настройки', title: 'MCP-серверы', sub: 'Настройки', icon: 'plug', run: () => openSettings('mcp') },
    { group: 'Настройки', title: 'Плагины', sub: 'Настройки', icon: 'puzzle', run: () => openSettings('plugins') },
    { group: 'Настройки', title: 'Промпты', sub: 'Настройки', icon: 'message', run: () => openSettings('prompts') },
    { group: 'Настройки', title: 'Уведомления и звук', sub: 'Разрешения, звон, события', icon: 'bell', run: () => openSettings('notifications') },
    { group: 'Настройки', title: 'Управление устройством', sub: 'Root/shell-команды Android', icon: 'smartphone', run: () => openSettings('device') },
    { group: 'Настройки', title: 'Долговременная память', sub: 'Что агент помнит о вас', icon: 'database', run: () => openSettings('memory') },
    { group: 'Настройки', title: 'Общие настройки', sub: 'Тема, агент, доступ', icon: 'sliders', run: () => openSettings('general') },
    { group: 'Настройки', title: 'Переключить тему оформления', sub: 'Тёмная / светлая', icon: 'moon', run: () => toggleTheme() },
  ];
  for (const c of state.conversations || []) {
    cmds.push({ group: 'Чаты', title: c.title || 'Новый чат', sub: c.preview || '', icon: c.pinned ? 'pin' : 'message', run: () => openConversation(c.id) });
  }
  return cmds;
}

function closeCommandPalette() {
  const o = $('#cmdk-overlay');
  if (o) animateModalClose(o);
}

function openCommandPalette() {
  if ($('#cmdk-overlay')) return;
  closePopover();
  closeSidebar();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay cmdk-overlay';
  overlay.id = 'cmdk-overlay';
  overlay.innerHTML = `<div class="cmdk" role="dialog" aria-modal="true" aria-label="Командная палитра">
    <div class="cmdk-input-row">${icon('search')}<input id="cmdk-input" placeholder="Команда или чат…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
    <div class="cmdk-list" id="cmdk-list"></div>
    <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> навигация</span><span><kbd>Enter</kbd> выполнить</span><span><kbd>Esc</kbd> закрыть</span></div>
  </div>`;
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeCommandPalette(); });
  $('#modal-root').appendChild(overlay);
  hydrateIcons(overlay);
  const input = overlay.querySelector('#cmdk-input');
  const listEl = overlay.querySelector('#cmdk-list');
  const all = paletteCommands();
  let filtered = [];
  let sel = 0;
  const render = () => {
    const q = input.value.trim().toLowerCase();
    filtered = all.filter((c) => !q || `${c.group} ${c.title} ${c.sub}`.toLowerCase().includes(q) || (c.group === 'Чаты' && q.split(/\s+/).every((w) => `${c.title} ${c.sub}`.toLowerCase().includes(w))));
    if (sel >= filtered.length) sel = Math.max(0, filtered.length - 1);
    if (!filtered.length) { listEl.innerHTML = '<div class="pop-empty">Ничего не найдено</div>'; return; }
    let html = '';
    let lastGroup = '';
    filtered.forEach((c, i) => {
      if (c.group !== lastGroup) { html += `<div class="pop-group">${esc(c.group)}</div>`; lastGroup = c.group; }
      html += `<button class="cmdk-item ${i === sel ? 'selected' : ''}" data-idx="${i}"><span class="cmdk-ic">${icon(c.icon)}</span><span class="cmdk-text"><strong>${esc(c.title)}</strong>${c.sub ? `<span>${esc(c.sub)}</span>` : ''}</span><span class="cmdk-enter">${icon('chevron-right')}</span></button>`;
    });
    listEl.innerHTML = html;
    const active = listEl.querySelector('.cmdk-item.selected');
    if (active) active.scrollIntoView({ block: 'nearest' });
  };
  const exec = (i) => {
    const c = filtered[i];
    if (!c) return;
    closeCommandPalette();
    setTimeout(() => { try { c.run(); } catch (e) { toast(e.message || String(e), 'err'); } }, 0);
  };
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (filtered.length) { sel = (sel + 1) % filtered.length; render(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (filtered.length) { sel = (sel - 1 + filtered.length) % filtered.length; render(); } }
    else if (e.key === 'Enter') { e.preventDefault(); exec(sel); }
  });
  listEl.addEventListener('mousemove', (e) => {
    const item = e.target.closest('.cmdk-item');
    if (item && Number(item.dataset.idx) !== sel) { sel = Number(item.dataset.idx); render(); }
  });
  listEl.addEventListener('click', (e) => {
    const item = e.target.closest('.cmdk-item');
    if (item) exec(Number(item.dataset.idx));
  });
  render();
  setTimeout(() => input.focus(), 30);
}

/* ============================================================
 *  Обработчики действий
 * ============================================================ */
const CODE_EXT = { html: 'html', htm: 'html', svg: 'svg', js: 'js', javascript: 'js', ts: 'ts', typescript: 'ts', jsx: 'jsx', tsx: 'tsx', py: 'py', python: 'py', json: 'json', css: 'css', bash: 'sh', sh: 'sh', shell: 'sh', zsh: 'sh', sql: 'sql', yaml: 'yml', yml: 'yml', xml: 'xml', md: 'md', markdown: 'md', go: 'go', rust: 'rs', rs: 'rs', java: 'java', kotlin: 'kt', kt: 'kt', c: 'c', cpp: 'cpp', 'c++': 'cpp', cs: 'cs', php: 'php', ruby: 'rb', rb: 'rb', dockerfile: 'Dockerfile', ini: 'ini', toml: 'toml', diff: 'diff' };

function toggleReasoning(btn) {
  const box = btn.closest('.reasoning');
  if (box) box.classList.toggle('open');
}

function toggleRunTrace(el) {
  haptic('light');
  const key = el.dataset.runKey;
  if (!key) return;
  if (state.ui.openRuns.has(key)) state.ui.openRuns.delete(key);
  else state.ui.openRuns.add(key);
  if (key === 'live') updateLiveRunDom();
  else renderMessages();
}

function toggleToolCard(el) {
  const id = el.dataset.toolId;
  if (!id) return;
  const card = el.closest('.tool-card');
  if (!card) return;
  const willOpen = !card.classList.contains('open');
  card.classList.toggle('open', willOpen);
  if (willOpen) {
    const det = card.querySelector('.tool-details');
    if (det && !det.firstElementChild) {
      const html = state.toolStore.get(id);
      if (html) det.innerHTML = html;
    }
    state.ui.openTools.add(id); state.ui.closedTools.delete(id);
  } else { state.ui.openTools.delete(id); state.ui.closedTools.add(id); }
}

async function handleAction(action, el, e) {
  switch (action) {
    case 'copy-code': {
      const item = state.codeStore.get(el.dataset.codeId);
      if (item) { haptic('light'); await copyText(item.code, 'Код скопирован'); el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 1200); }
      break;
    }
    case 'preview-code': openPreview(el.dataset.codeId); break;
    case 'preview-download': {
      const item = state.codeStore.get(el.dataset.codeId);
      if (!item) break;
      const ext = CODE_EXT[item.lang] || (item.lang ? item.lang.replace(/[^a-z0-9]/gi, '') : 'txt') || 'txt';
      downloadText(`nexus-code.${ext}`, item.code, 'text/plain;charset=utf-8');
      break;
    }
    case 'close-modal': animateModalClose(el.closest('.modal-overlay')); break;
    case 'toggle-reasoning': toggleReasoning(el); break;
    case 'toggle-run-trace': toggleRunTrace(el); break;
    case 'zoom-image': { const img = el.closest('img'); if (img) openImageModal(img.src); break; }
    case 'copy-msg': {
      const m = state.current?.messages?.[Number(el.dataset.index)];
      if (m) { haptic('light'); el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 1200); await copyText(m.content || '', 'Сообщение скопировано'); }
      break;
    }
    case 'edit-msg': editUserMessage(Number(el.dataset.index)); break;
    case 'regenerate': sendMessage(null, { regenerate: true }); break;
    case 'continue-msg': sendMessage(null, { cont: true }); break;
    case 'del-msg': deleteMessage(Number(el.dataset.index)); break;
    case 'toggle-tool': toggleToolCard(el); break;
    case 'load-earlier': loadEarlierMessages(); break;
    case 'more-msg': {
      const key = el.dataset.msgKey;
      if (!key) break;
      state.ui.msgChunks.set(key, (Number(state.ui.msgChunks.get(key)) || 1) + 1);
      updateLongMsgDom(key);
      break;
    }
    case 'all-msg': {
      const key = el.dataset.msgKey;
      if (!key) break;
      state.ui.msgFull.add(key);
      updateLongMsgDom(key);
      break;
    }
    case 'select-model': chooseModel(el.dataset.provider, el.dataset.model); break;
    case 'open-model-settings': closePopover(); openSettings('providers'); break;
    case 'refresh-all-models': refreshAllModels(el); break;
    case 'conv-pin': togglePin(el.dataset.id); break;
    case 'conv-del': deleteConversation(el.dataset.id); break;
    case 'suggest': useSuggestion(Number(el.dataset.idx)); break;
    case 'conv-stats': openStatsPanel(el); break;
    case 'remove-attachment': removeAttachment(Number(el.dataset.idx)); break;
    case 'insert-prompt': insertPrompt(Number(el.dataset.idx)); break;
    case 'manage-prompts': closePopover(); openSettings('prompts'); break;
    case 'save-conv-settings': saveConvSettings(); break;
    case 'start-work': startWorkMode($('#cs-work')?.value || ''); closePopover(); break;
    case 'stop-work': stopWorkMode(); closePopover(); break;
    case 'export-chat': exportChat(); break;
    case 'clear-chat': closePopover(); clearCurrentChat(); break;
    case 'delete-chat': deleteCurrentChat(); break;
    // настройки
    case 'settings-tab': {
      const tab = el.dataset.tab;
      if (!SETTINGS_TABS.some((t) => t.id === tab)) break;
      const prevTab = settingsState.tab;
      settingsState.tab = tab; settingsState.editing = null; settingsState.form = null; settingsState.formTitle = ''; settingsState.memEditId = null;
      if (prevTab !== tab) settingsState.search = '';
      renderSettingsModal();
      if (tab === 'providers') loadModelStats().catch(() => {});
      if (tab === 'notifications') refreshNotifyPermission().then(() => { if ($('#settings-overlay') && settingsState.tab === 'notifications') renderSettingsModal({ keepScroll: true }); }).catch(() => {});
      if (tab === 'device') refreshDeviceState().catch(() => {});
      if (tab === 'memory') refreshMemories().catch(() => {});
      break;
    }
    case 'settings-back': settingsState.editing = null; settingsState.form = null; settingsState.formTitle = ''; settingsState.memEditId = null; renderSettingsModal(); break;
    case 'refresh-model-stats': await loadModelStats(); break;
    case 'save-notifications': await saveNotifications(); break;
    case 'test-notification': await testNotificationSound(); break;
    case 'request-notify-permission': {
      await requestNotifyPermission();
      await refreshNotifyPermission();
      if ($('#settings-overlay') && settingsState.tab === 'notifications') renderSettingsModal({ keepScroll: true });
      toast(state.notifyPerm === 'granted' ? 'Уведомления разрешены' : 'Разрешение не выдано', state.notifyPerm === 'granted' ? 'ok' : 'warn', 2600);
      break;
    }
    case 'save-device': await saveDeviceSettings(); break;
    case 'device-refresh': await refreshDeviceState(); break;
    case 'device-check-root': await deviceCheckRoot(el); break;
    case 'device-run-local': await deviceRunLocal(el); break;
    case 'device-run-server': await deviceRunServer(el); break;
    case 'device-bridge-start': await deviceBridgeStart(el); break;
    case 'device-bridge-stop': await deviceBridgeStop(el); break;
    case 'save-memory-settings': await saveMemorySettings(); break;
    case 'memory-add': await memoryAdd(el); break;
    case 'memory-edit': {
      settingsState.memEditId = el.dataset.id || null;
      renderSettingsModal({ keepScroll: true });
      requestAnimationFrame(() => { const ta = $('#mf-edit-text'); if (ta) { ta.focus(); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch { /* ignore */ } } });
      break;
    }
    case 'memory-cancel-edit': settingsState.memEditId = null; renderSettingsModal({ keepScroll: true }); break;
    case 'memory-save-edit': await memorySaveEdit(el.dataset.id, el); break;
    case 'memory-delete': await memoryDelete(el.dataset.id); break;
    case 'memory-refresh': await refreshMemories(); break;
    case 'close-settings': closeSettings(); break;
    case 'add-provider': startProviderForm(null); break;
    case 'edit-provider': { const p = state.data.providers.find((x) => x.id === el.dataset.id); if (p) startProviderForm(p); break; }
    case 'refresh-provider': {
      if (settingsState.editing !== null) await saveProviderForm(true);
      else await refreshProvider(el.dataset.id, el);
      break;
    }
    case 'del-provider': deleteProvider(el.dataset.id); break;
    case 'save-provider': saveProviderForm(false); break;
    case 'provider-clear-key': syncProviderForm(); if (settingsState.form) { settingsState.form.clearKey = true; settingsState.form.apiKey = ''; settingsState.form.hasKey = false; } renderSettingsModal({ keepScroll: true }); break;
    case 'provider-undo-clear': syncProviderForm(); if (settingsState.form) { settingsState.form.clearKey = false; settingsState.form.hasKey = Boolean(state.data.providers.find((p) => p.id === settingsState.form.id)?.hasKey); } renderSettingsModal({ keepScroll: true }); break;
    case 'add-model-chip': addModelChip(); break;
    case 'del-model-chip': removeModelChip(el.dataset.idx); break;
    case 'add-ssh': startSshForm(null); break;
    case 'edit-ssh': { const s = state.data.sshServers.find((x) => x.id === el.dataset.id); if (s) startSshForm(s); break; }
    case 'test-ssh': testSsh(el.dataset.id, el); break;
    case 'del-ssh': deleteSsh(el.dataset.id); break;
    case 'term-ssh': closeSettings(); openTerminalFor(el.dataset.id); break;
    case 'ssh-auth-type': {
      syncSshForm();
      if (settingsState.form) settingsState.form.authType = el.dataset.type === 'key' ? 'key' : 'password';
      renderSettingsModal({ keepScroll: true });
      break;
    }
    case 'ssh-clear-secret': {
      syncSshForm();
      const field = el.dataset.field;
      if (settingsState.form && field) { settingsState.form.clear[field] = true; settingsState.form[field] = ''; }
      renderSettingsModal({ keepScroll: true });
      break;
    }
    case 'ssh-undo-clear': {
      syncSshForm();
      const field = el.dataset.field;
      if (settingsState.form && field) settingsState.form.clear[field] = false;
      renderSettingsModal({ keepScroll: true });
      break;
    }
    case 'save-ssh': saveSshForm(); break;
    case 'add-mcp': startMcpForm(null, null); break;
    case 'edit-mcp': { const m = state.data.mcpServers.find((x) => x.id === el.dataset.id); if (m) startMcpForm(m); break; }
    case 'mcp-preset': openMcpPreset(el.dataset.preset); break;
    case 'save-mcp': saveMcpForm(); break;
    case 'connect-mcp': connectMcp(el.dataset.id, el); break;
    case 'disconnect-mcp': disconnectMcp(el.dataset.id); break;
    case 'del-mcp': deleteMcp(el.dataset.id); break;
    case 'toggle-plugin': togglePlugin(el.dataset.id, el.dataset.enabled === 'true'); break;
    case 'reload-plugin': reloadPlugins(el.dataset.id, el); break;
    case 'reload-plugins': reloadPlugins(null, el); break;
    case 'del-plugin': deletePlugin(el.dataset.id); break;
    case 'add-prompt': startPromptForm(null); break;
    case 'add-agent': startAgentForm(null); break;
    case 'edit-agent': { const a = (state.data.agents || []).find((x) => x.id === el.dataset.id); if (a) startAgentForm(a); break; }
    case 'del-agent': deleteAgent(el.dataset.id); break;
    case 'save-agent': saveAgentForm(); break;
    case 'edit-prompt': { const p = state.data.prompts.find((x) => x.id === el.dataset.id); if (p) startPromptForm(p); break; }
    case 'del-prompt': deletePrompt(el.dataset.id); break;
    case 'save-prompt': savePromptForm(); break;
    case 'use-prompt': {
      const idx = (state.data.prompts || []).findIndex((p) => p.id === el.dataset.id);
      if (idx >= 0) { closeSettings(); insertPrompt(idx); }
      break;
    }
    case 'save-general': saveGeneral(); break;
    case 'set-theme': setTheme(el.dataset.theme || 'dark'); renderSettingsModal({ keepScroll: true }); break;
    case 'clear-access-token': clearAccessToken(); break;
    case 'client-server-apply': applyClientServer(); break;
    default: break;
  }
}

function bindEvents() {
  // Клики по действиям
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el) {
      e.preventDefault();
      handleAction(el.dataset.action, el, e).catch((err) => toast(err?.message || String(err), 'err', 5000));
      return;
    }
    const convItem = e.target.closest('#conv-list .conv-item');
    if (convItem && convItem.dataset.id && convItem.dataset.id !== state.current?.id) openConversation(convItem.dataset.id);
    const approveBtn = e.target.closest('[data-approve]');
    if (approveBtn) { decideApproval(approveBtn.dataset.approve); return; }
    const tabBtn = e.target.closest('.tab[data-panel-tab]');
    if (tabBtn) { switchPanelTab(tabBtn.dataset.panelTab); return; }
    if (e.target.closest('#popover-root')) return;
    if (!e.target.closest('.popover') && !e.target.closest('.active')) closePopover();
  });

  // Переименование двойным кликом
  document.addEventListener('dblclick', (e) => {
    const convItem = e.target.closest('#conv-list .conv-item');
    if (convItem && !e.target.closest('[data-action]')) renameConversation(convItem.dataset.id);
  });

  // Закрытие поповеров кликом вне
  document.addEventListener('mousedown', (e) => {
    if (!state.popover) return;
    if (e.target.closest('#popover-root') || e.target.closest('.popover')) return;
    if (e.target.closest('.active')) return;
    closePopover();
  });

  // Кнопки с id
  $('#btn-new-chat')?.addEventListener('click', () => newChat());
  $('#btn-settings')?.addEventListener('click', () => openSettings(settingsState.tab || 'providers'));
  $('#btn-theme-toggle')?.addEventListener('click', toggleTheme);
  $('#work-ind')?.addEventListener('click', () => {
    // Чип выглядит как статус — случайный тап не должен убивать работу агента
    const left = state.workUntil ? Math.round((state.workUntil - Date.now()) / 60e3) : 0;
    if (left > 0 && confirm(`Остановить автономную работу?\n\nОсталось работать: ~${left} мин. Агент закончит текущий ход и остановится.`)) stopWorkMode();
  });
  initSidebarTabs();
  setInterval(() => { if (state.workUntil) updateWorkIndicator(); syncWorkStatus(); }, 30e3);
  syncWorkStatus();
  // Секундный тикер живого статуса хода («Думает · шаг 2 · 1:32»)
  setInterval(() => { if (state.streaming || state.finalStatus) updateLiveStatusBar(); if (state.processes?.length) updateProcBar(); }, 1000);
  // Нативные системные отступы (Android): env() в WebView отдаёт 0, поэтому
  // спрашиваем реальный insets у нативного плагина уже после загрузки страницы
  try {
    const SA = window.Capacitor?.Plugins?.SafeArea;
    if (SA?.get) {
      SA.get().then((v) => {
        const map = { top: '--sat', bottom: '--sab', left: '--sal', right: '--sar' };
        for (const [k, cssVar] of Object.entries(map)) {
          if (Number(v?.[k]) > 0) document.documentElement.style.setProperty(cssVar, v[k] + 'px');
        }
      }).catch(() => {});
    }
  } catch { /* браузер — env()-фолбэк из CSS */ }
  $('#btn-sidebar')?.addEventListener('click', openSidebar);
  $('#btn-sidebar-close')?.addEventListener('click', closeSidebar);
  $('#sidebar-backdrop')?.addEventListener('click', closeSidebar);
  $('#btn-model')?.addEventListener('click', toggleModelPopover);
  $('#btn-tools-chip')?.addEventListener('click', () => openPanel('tools'));
  $('#btn-conv-settings')?.addEventListener('click', toggleConvPopover);
  $('#btn-terminal')?.addEventListener('click', toggleTerminalPanel);
  $('#btn-cmdk')?.addEventListener('click', openCommandPalette);
  $('#btn-prompt-lib')?.addEventListener('click', togglePromptPopover);
  $('#btn-panel-close')?.addEventListener('click', closePanel);
  $('#panel-backdrop')?.addEventListener('click', closePanel);
  $('#btn-term-connect')?.addEventListener('click', termToggleConnect);
  $('#btn-term-clear')?.addEventListener('click', () => { try { state.term?.clear(); } catch { /* ignore */ } });
  $('#term-server')?.addEventListener('change', (e) => {
    state.termSelected = e.target.value;
    state.termServerId = e.target.value;
    if (state.termWs) disconnectTerminal('Выбран другой сервер — подключитесь заново');
    setTermStatus('Выберите «Подключить», чтобы открыть сессию.');
  });
  $('#server-pill')?.addEventListener('click', reconnectFromPill);
  $('#btn-server-connect')?.addEventListener('click', async () => {
    const btn = $('#btn-server-connect');
    const errEl = $('#server-screen-error');
    const token = ($('#server-token-input')?.value || '').trim();
    setBusy(btn, true);
    errEl.classList.add('hidden');
    try {
      if (state.serverMode === 'ssh') {
        if (!sshPluginAvailable()) throw new Error('Прямое SSH-подключение доступно только в Android-приложении. Здесь используйте вкладку «IP : порт».');
        const cfg = readSshForm();
        if (!cfg.host) throw new Error('Укажите адрес SSH, например root@192.168.1.10');
        if (cfg.auth === 'password' && !cfg.password) throw new Error('Введите пароль SSH или выберите вход по ключу');
        if (cfg.auth === 'key' && !cfg.privateKey.trim()) throw new Error('Вставьте приватный SSH-ключ');
        state.token = token;
        state.serverMode = 'ssh';
        await connectSshTunnel(cfg);
        await connectAndLoad();
        saveSshConfig(cfg);
        try { localStorage.setItem('nexus.serverMode', 'ssh'); localStorage.setItem('nexus.token', state.token); } catch { /* ignore */ }
        errEl.classList.add('hidden');
        toast('Подключено через SSH', 'ok', 2200);
      } else {
        const raw = $('#server-url-input')?.value || '';
        const url = normalizeServerUrl(raw);
        if (!url) throw new Error('Укажите адрес сервера, например http://192.168.1.10:8787');
        state.serverBase = (!isNativePlatform() && url === normalizeServerUrl(location.origin)) ? '' : url;
        state.token = token;
        state.serverMode = 'url';
        await connectAndLoad();
        await stopSshTunnel();
        try { localStorage.setItem('nexus.serverMode', 'url'); localStorage.setItem('nexus.serverUrl', state.serverBase); localStorage.setItem('nexus.token', state.token); } catch { /* ignore */ }
        errEl.classList.add('hidden');
        toast('Подключено к серверу Astral', 'ok', 2200);
      }
    } catch (e) {
      errEl.textContent = e.authRequired ? 'Сервер требует ключ доступа. Проверьте ключ и попробуйте снова.' : (e.message || String(e));
      errEl.classList.remove('hidden');
      updateServerPill(false);
    } finally {
      setBusy(btn, false);
    }
  });
  $$('.pw-toggle').forEach((b) => b.addEventListener('click', () => {
    const inp = $('#' + b.dataset.pwToggleFor);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    b.innerHTML = icon(show ? 'eye-off' : 'eye');
    b.title = show ? 'Скрыть' : 'Показать';
  }));
  $$('#server-mode-seg [data-server-mode]').forEach((b) => b.addEventListener('click', () => setServerMode(b.dataset.serverMode)));
  $$('#ssh-auth-seg [data-ssh-auth]').forEach((b) => b.addEventListener('click', () => setSshAuth(b.dataset.sshAuth)));
  ['#ssh-password-input', '#ssh-passphrase-input'].forEach((sel) => $(sel)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btn-server-connect')?.click(); }));
  $('#server-url-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btn-server-connect')?.click(); });
  $('#server-token-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btn-server-connect')?.click(); });

  // Поиск по разделам настроек
  document.addEventListener('input', (e) => {
    if (e.target?.id === 'settings-search') {
      settingsState.search = e.target.value || '';
      filterSettingsNav();
    }
  });
  // Возврат в приложение из уведомления: открываем нужный чат и обновляем видимость для моста
  window.addEventListener('focus', () => {
    if (!isNativePlatform()) return;
    astralNative('configure', { appVisible: true, visibleConversation: state.current?.id || '' }).catch(() => {});
    checkPendingConversation().catch(() => {});
  });

  // Поиск по чатам: мгновенно по названиям/превью + полнотекстовый по сообщениям на сервере
  $('#conv-search')?.addEventListener('input', (e) => {
    state.search = e.target.value || '';
    renderConvList();
    scheduleRemoteSearch(state.search);
  });

  // Композер
  const input = $('#input');
  input?.addEventListener('input', autosizeInput);
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      const sendOnEnter = state.data?.settings?.sendOnEnter !== false;
      const shouldSend = sendOnEnter ? (!e.shiftKey && !e.ctrlKey && !e.metaKey) : (e.ctrlKey || e.metaKey);
      if (shouldSend) { e.preventDefault(); sendMessage(); }
      else if (sendOnEnter && (e.ctrlKey || e.metaKey) && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    }
  });
  $('#btn-send')?.addEventListener('click', () => {
    if (state.streaming) {
      // Есть текст → дополнить задание по ходу; пусто → остановить ход
      if (($('#input')?.value.trim() || state.pendingAttachments?.length)) sendMessage();
      else stopStream();
    } else sendMessage();
  });
  $('#btn-attach')?.addEventListener('click', () => $('#file-input')?.click());
  $('#file-input')?.addEventListener('change', async (e) => { await handleFiles(e.target.files); e.target.value = ''; });
  $('#btn-prompt-file')?.addEventListener('click', () => $('#prompt-file-input')?.click());
  $('#prompt-file-input')?.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) await loadPromptFromFile(f);
    e.target.value = '';
  });
  $('#btn-zip-import')?.addEventListener('click', () => $('#zip-input')?.click());
  $('#zip-input')?.addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) await importZipProject(f);
    e.target.value = '';
  });
  $('#btn-opencode-import')?.addEventListener('click', openOpenCodeImport);
  $('#conv-autoapprove')?.addEventListener('change', async (e) => {
    const conv = state.current;
    if (!conv) { e.target.checked = false; return; }
    const val = Boolean(e.target.checked);
    try {
      await api(`/api/conversations/${conv.id}`, { method: 'PATCH', body: { autoApprove: val } });
      conv.autoApprove = val;
      toast(val ? 'Инструменты в этом чате будут выполняться без подтверждения' : 'Подтверждение инструментов включено', 'ok', 2400);
    } catch (err) { e.target.checked = !val; toast(err.message, 'err'); }
  });

  // Прокрутка
  $('#messages')?.addEventListener('scroll', () => {
    const box = $('#messages');
    state.stickBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  });

  // Drag & drop и вставка изображений
  let dragDepth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth += 1; $('#drop-overlay')?.classList.remove('hidden'); });
  window.addEventListener('dragover', (e) => { if (hasFiles(e) || e.dataTransfer?.types?.length) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#drop-overlay')?.classList.add('hidden'); });
  window.addEventListener('drop', (e) => {
    e.preventDefault(); dragDepth = 0;
    $('#drop-overlay')?.classList.add('hidden');
    if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  });
  document.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.some((f) => /^image\//.test(f.type))) {
      e.preventDefault();
      handleFiles(files.filter((f) => /^image\//.test(f.type)));
    }
  });

  // Свёрнутая вкладка: сеть замирает, ошибки не считаем фатальными
  document.addEventListener('visibilitychange', () => {
    if (astralNativeAvailable()) {
      astralNative('configure', {
        appVisible: document.visibilityState !== 'hidden',
        visibleConversation: state.current?.id || '',
      }).catch(() => {});
    }
    if (document.visibilityState === 'hidden') {
      state.backgroundDrop = true;
      flushTermPending(true);
      return;
    }
    flushTermPending(false);
    if (state.termWanted) {
      const tws = state.termWs;
      if (tws && tws.readyState >= 2) {
        // Сокет умер, пока приложение было свёрнуто — переподключаемся к той же сессии
        state.termWs = null;
        state.termConnected = false;
        updateTermButton();
        const idx = state.termServerId || state.termSelected;
        if (idx && document.visibilityState !== 'hidden') {
          state.termReconnectTimer = setTimeout(() => {
            state.termReconnectTimer = null;
            if (state.termWanted && !state.termWs) connectTerminal(idx);
          }, 200);
        }
      } else if (!tws) scheduleTermReconnect();
    }
    resumeAfterBackground();
  });
  window.addEventListener('online', () => resumeAfterBackground());
  window.addEventListener('pageshow', () => resumeAfterBackground());

  // Клавиатура
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') {
      if ($('#approval-overlay')) return;
      if ($('#settings-overlay')) { closeSettings(); return; }
      if ($('#cmdk-overlay')) { closeCommandPalette(); return; }
      if (state.popover) { closePopover(); return; }
      const modal = $$('#modal-root .modal-overlay').pop();
      if (modal) { closeTopModal(modal); return; }
      if ($('#right-panel')?.classList.contains('open')) { closePanel(); return; }
      closeSidebar();
      return;
    }
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); if ($('#cmdk-overlay')) closeCommandPalette(); else openCommandPalette(); return; }
    if (mod && e.key.toLowerCase() === 'n' && !e.shiftKey && !e.altKey) {
      // не мешаем браузеру, только если фокус не в поле ввода
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag !== 'input' && tag !== 'textarea') { e.preventDefault(); newChat(); }
      return;
    }
    if (mod && e.key === ',') {
      e.preventDefault();
      if ($('#settings-overlay')) closeSettings(); else openSettings(settingsState.tab || 'providers');
      return;
    }
  });

  // Размер окна
  window.addEventListener('resize', () => {
    try { if (state.term && $('#right-panel')?.classList.contains('open')) state.fit?.fit(); } catch { /* ignore */ }
    if (state.popover?.el && state.popover?.anchor) positionPopover(state.popover.el, state.popover.anchor, state.popover.align || 'left');
    if (window.innerWidth >= 900) closeSidebar();
  });
}

/* ============================================================
 *  Запуск
 * ============================================================ */
async function boot() {
  try { applyTheme(localStorage.getItem('nexus.theme') || 'dark'); } catch { applyTheme('dark'); }
  hydrateIcons(document);
  renderSuggestions();
  renderAttachments();
  bindEvents();
  if (isNativePlatform()) {
    const savedCfg = getSshConfig();
    const mode = state.serverMode || (state.serverBase ? 'url' : 'ssh');
    const hasSshCreds = Boolean(savedCfg.host && (savedCfg.password || savedCfg.privateKey));
    if (mode === 'ssh' && hasSshCreds && sshPluginAvailable()) {
      state.serverMode = 'ssh';
      try {
        await connectSshTunnel(savedCfg);
        await connectAndLoad();
        return;
      } catch (e) {
        state.connected = false;
        updateServerPill(false);
        showServerScreen(e.authRequired ? 'Сервер требует ключ доступа. Введите его ниже.' : (e.message || String(e)));
        return;
      }
    }
    if (!state.serverBase) {
      updateServerPill(false);
      showServerScreen();
      return;
    }
  }
  try {
    await connectAndLoad();
  } catch (e) {
    updateServerPill(false);
    showServerScreen(e.authRequired ? 'Сервер требует ключ доступа. Введите его ниже.' : (e.message || String(e)));
  }
}

boot();
