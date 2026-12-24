// SSH-менеджер: выполнение команд, работа с файлами через SFTP и интерактивный shell.
import ssh2 from 'ssh2';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { Client } = ssh2;

const expandHome = (p) => (p && p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);

function buildConnectConfig(server) {
  const cfg = {
    host: server.host,
    port: Number(server.port) || 22,
    username: server.username,
    readyTimeout: Number(server.timeout) || 15000,
    keepaliveInterval: 15000,
    keepaliveCountMax: 4,
  };
  const keyPath = server.privateKeyPath ? expandHome(server.privateKeyPath) : '';
  let key = server.privateKey || '';
  if (!key && keyPath) {
    if (!fs.existsSync(keyPath)) throw new Error(`Файл ключа не найден: ${keyPath}`);
    key = fs.readFileSync(keyPath, 'utf8');
  }
  if (server.authType === 'key' || (!server.password && key)) {
    if (!key) throw new Error('Не указан приватный ключ (путь или содержимое)');
    cfg.privateKey = key;
    if (server.passphrase) cfg.passphrase = server.passphrase;
  } else {
    if (!server.password) throw new Error('Не указан пароль');
    cfg.password = server.password;
  }
  if (server.authType === 'password' && server.tryAgent) cfg.agent = process.env.SSH_AUTH_SOCK;
  return cfg;
}

function connect(server) {
  return new Promise((resolve, reject) => {
    const cfg = buildConnectConfig(server);
    const client = new Client();
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { client.end(); } catch { /* ignore */ }
      reject(new Error('Таймаут подключения'));
    }, cfg.readyTimeout + 2000);
    client.once('ready', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(client);
    });
    client.once('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const map = {
        ECONNREFUSED: 'Соединение отклонено (неверный порт или SSH-сервер не запущен)',
        ENOTFOUND: 'Хост не найден (проверьте адрес)',
        ETIMEDOUT: 'Таймаут подключения',
        EAI_AGAIN: 'Ошибка DNS',
      };
      const hint = map[err.code] ? `${map[err.code]} (${err.code})` : err.message;
      reject(new Error(hint));
    });
    try {
      client.connect(cfg);
    } catch (e) {
      settled = true;
      clearTimeout(timer);
      reject(e);
    }
  });
}

function runCommand(client, command, { timeoutMs = 60000, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const full = cwd ? `cd ${shellQuote(cwd)} && ${command}` : command;
    client.exec(full, (err, stream) => {
      if (err) return reject(err);
      let out = '';
      let errOut = '';
      let ended = false;
      let exitCode = null;
      const finish = () => {
        if (ended) return;
        ended = true;
        clearTimeout(timer);
        resolve({ stdout: out, stderr: errOut, code: exitCode });
      };
      const timer = setTimeout(() => {
        out += `\n[таймаут ${Math.round(timeoutMs / 1000)} с — команда прервана]`;
        try { stream.signal('KILL'); } catch { /* ignore */ }
        try { stream.close(); } catch { /* ignore */ }
        finish();
      }, timeoutMs);
      stream.on('data', (d) => { if (out.length < 400000) out += d.toString('utf8'); });
      stream.stderr.on('data', (d) => { if (errOut.length < 200000) errOut += d.toString('utf8'); });
      stream.on('close', (code) => { exitCode = code; finish(); });
      stream.on('exit', (code) => { if (typeof code === 'number') exitCode = code; });
    });
  });
}

const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

// ---------- Публичные операции ----------

export async function testConnection(server) {
  const client = await connect(server);
  try {
    const res = await runCommand(client, 'echo NEXUS_OK; whoami; pwd; uname -sr 2>/dev/null || true; echo "SHELL=$SHELL"', { timeoutMs: 15000 });
    const lines = res.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
    return {
      ok: true,
      user: lines[1] || server.username,
      home: lines[2] || '',
      system: lines[3] || '',
      shell: (lines.find((l) => l.startsWith('SHELL=')) || '').slice(6),
    };
  } finally {
    client.end();
  }
}

export async function execCommand(server, command, opts = {}) {
  const client = await connect(server);
  try {
    const res = await runCommand(client, command, { timeoutMs: opts.timeoutMs || 60000, cwd: opts.cwd });
    return res;
  } finally {
    client.end();
  }
}

export async function execFormatted(server, command, opts = {}) {
  const res = await execCommand(server, command, opts);
  const parts = [];
  if (res.stdout.trim()) parts.push(res.stdout.trimEnd());
  if (res.stderr.trim()) parts.push(`[stderr]\n${res.stderr.trimEnd()}`);
  parts.push(`[exit code: ${res.code ?? '?'}]`);
  return parts.join('\n');
}

async function withSftp(server, fn) {
  const client = await connect(server);
  try {
    const sftp = await new Promise((resolve, reject) => client.sftp((err, s) => (err ? reject(err) : resolve(s))));
    let home = '/';
    try { home = await new Promise((resolve) => sftp.realpath('.', (e, p) => resolve(e ? '/' : p))); } catch { /* ignore */ }
    return await fn(sftp, home);
  } finally {
    client.end();
  }
}

function resolveRemote(base, home, p) {
  let target = String(p || '.').trim();
  if (!target) target = '.';
  if (target === '~') target = home;
  else if (target.startsWith('~/')) target = path.posix.join(home, target.slice(2));
  if (!target.startsWith('/')) target = path.posix.join(base && base !== '~' ? base : home, target);
  return path.posix.normalize(target);
}

export async function listDir(server, remotePath) {
  return withSftp(server, async (sftp, home) => {
    const base = resolveRemote(server.defaultDir || home, home, remotePath || '.');
    const list = await new Promise((resolve, reject) => sftp.readdir(base, (e, l) => (e ? reject(new Error(`Не удалось прочитать каталог ${base}: ${e.message}`)) : resolve(l))));
    const rows = list.map((it) => {
      const isDir = it.attrs.isDirectory();
      const isLink = it.attrs.isSymbolicLink();
      return { name: it.filename, type: isDir ? 'dir' : isLink ? 'link' : 'file', size: it.attrs.size, mtime: it.attrs.mtime ? new Date(it.attrs.mtime * 1000).toISOString() : null };
    });
    rows.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1));
    return { path: base, entries: rows };
  });
}

export function formatDirListing({ path: p, entries }) {
  const lines = [`Каталог ${p}:`];
  for (const e of entries) {
    const suffix = e.type === 'dir' ? '/' : e.type === 'link' ? '@' : '';
    const size = e.type === 'file' ? `  (${e.size} байт)` : '';
    lines.push(`${e.type === 'dir' ? 'd' : e.type === 'link' ? 'l' : '-'} ${e.name}${suffix}${size}`);
  }
  if (!entries.length) lines.push('(пусто)');
  return lines.join('\n');
}

export async function readRemoteFile(server, remotePath, maxBytes = 300000) {
  return withSftp(server, async (sftp, home) => {
    const base = resolveRemote(server.defaultDir || home, home, ''); // default dir itself
    const target = resolveRemote(server.defaultDir || home, home, remotePath);
    const stat = await new Promise((resolve, reject) => sftp.stat(target, (e, s) => (e ? reject(new Error(`Файл не найден: ${target} (${e.message})`)) : resolve(s))));
    if (stat.isDirectory()) throw new Error(`${target} — это каталог, используйте ssh_list_dir`);
    if (stat.size > 5 * 1024 * 1024) throw new Error(`Файл слишком большой (${stat.size} байт), максимум 5 МБ`);
    const buf = await new Promise((resolve, reject) => sftp.readFile(target, (e, d) => (e ? reject(e) : resolve(d))));
    const truncated = buf.length > maxBytes;
    const text = buf.subarray(0, maxBytes).toString('utf8');
    return { path: target, base, size: buf.length, truncated, content: text };
  });
}

export async function writeRemoteFile(server, remotePath, content) {
  return withSftp(server, async (sftp, home) => {
    const target = resolveRemote(server.defaultDir || home, home, remotePath);
    const dir = path.posix.dirname(target);
    // создаём родительские каталоги
    const parts = dir.split('/').filter(Boolean);
    let cur = '';
    for (const part of parts) {
      cur += '/' + part;
      await new Promise((resolve) => sftp.stat(cur, (e) => (e ? sftp.mkdir(cur, () => resolve()) : resolve())));
    }
    await new Promise((resolve, reject) => sftp.writeFile(target, content, 'utf8', (e) => (e ? reject(new Error(`Не удалось записать ${target}: ${e.message}`)) : resolve())));
    return { path: target, bytes: Buffer.byteLength(content, 'utf8') };
  });
}

export async function openShell(server, { cols = 100, rows = 30 } = {}) {
  const client = await connect(server);
  return new Promise((resolve, reject) => {
    client.shell({ term: 'xterm-256color', cols, rows }, (err, stream) => {
      if (err) { client.end(); return reject(err); }
      if (server.defaultDir) {
        stream.write(`cd ${shellQuote(server.defaultDir)} 2>/dev/null || cd ~\n`);
      }
      resolve({ client, stream });
    });
  });
}

export async function uploadFile(server, remotePath, localBuffer) {
  return withSftp(server, async (sftp, home) => {
    const target = resolveRemote(server.defaultDir || home, home, remotePath);
    await new Promise((resolve, reject) => sftp.writeFile(target, localBuffer, (e) => (e ? reject(e) : resolve())));
    return { path: target, bytes: localBuffer.length };
  });
}
