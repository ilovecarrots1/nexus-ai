// Импорт сессий из OpenCode (локальная база ~/.local/share/opencode/opencode.db).
// Читаем базу в режиме только-чтение через python3 (SQLite с WAL), ответ — JSON.
import { execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const PY = process.env.OPENCODE_PYTHON || 'python3';
const DB_CANDIDATES = [
  process.env.OPENCODE_DB,
  path.join(os.homedir(), '.local', 'share', 'opencode', 'opencode.db'),
].filter(Boolean);

export function opencodeDbPath() {
  for (const p of DB_CANDIDATES) {
    try { if (fs.existsSync(p)) return p; } catch { /* ignore */ }
  }
  return null;
}

const PY_SNIPPET = `
import sqlite3, json, sys
db = sqlite3.connect('file:' + sys.argv[1] + '?mode=ro', uri=True)
db.row_factory = sqlite3.Row
sql = sys.argv[2]
args = sys.argv[3:]
rows = [dict(r) for r in db.execute(sql, args)]
print(json.dumps(rows, ensure_ascii=False))
`;

function query(dbPath, sql, args = []) {
  return new Promise((resolve, reject) => {
    execFile(PY, ['-c', PY_SNIPPET, dbPath, sql, ...args.map(String)], {
      maxBuffer: 64 * 1024 * 1024,
      timeout: 20000,
    }, (err, stdout, stderr) => {
      if (err) return reject(new Error('Не удалось прочитать базу OpenCode: ' + (stderr || err.message).slice(0, 300)));
      try { resolve(JSON.parse(stdout)); } catch (e) { reject(new Error('Некорректный ответ читалки OpenCode')); }
    });
  });
}

export async function listOpenCodeSessions() {
  const db = opencodeDbPath();
  if (!db) return { db: null, sessions: [] };
  const rows = await query(db, `SELECT s.id, s.title, s.directory, s.time_created,
    (SELECT COUNT(*) FROM session_message m WHERE m.session_id = s.id AND m.type = 'user') AS user_count,
    (SELECT COUNT(*) FROM session_message m WHERE m.session_id = s.id AND m.type = 'assistant') AS assistant_count
    FROM session_v2 s ORDER BY s.time_created DESC`);
  const sessions = rows
    .map((r) => ({
      id: r.id,
      title: r.title || 'Без названия',
      directory: r.directory || '',
      timeCreated: Number(r.time_created) || 0,
      messageCount: Number(r.user_count) + Number(r.assistant_count),
    }))
    .filter((s) => s.messageCount > 0);
  return { db, sessions };
}

export async function readOpenCodeSession(sessionId) {
  const db = opencodeDbPath();
  if (!db) throw new Error('База OpenCode не найдена на этом сервере');
  const safeId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '');
  const msgs = await query(db,
    `SELECT id, type, time_created, data FROM session_message
     WHERE session_id = ? AND type IN ('user','assistant') ORDER BY seq`, [safeId]);
  const out = [];
  for (const m of msgs) {
    let data = {};
    try { data = JSON.parse(m.data || '{}'); } catch { /* ignore */ }
    const createdAt = new Date(Number(m.time_created) || Date.now()).toISOString();
    if (m.type === 'user') {
      const text = String(data.text || data.metadata?.displayText || '').trim();
      if (text) out.push({ role: 'user', content: text, createdAt });
    } else {
      const parts = await query(db,
        `SELECT type, data FROM session_part WHERE message_id = ? ORDER BY ordinal`, [m.id]);
      let content = '';
      let reasoning = '';
      for (const p of parts) {
        let pd = {};
        try { pd = JSON.parse(p.data || '{}'); } catch { /* ignore */ }
        if (p.type === 'text' && pd.text) {
          const t = String(pd.text).trim();
          if (t && !/native/i.test(t)) content += (content ? '\n\n' : '') + t;
        } else if (p.type === 'reasoning' && pd.text) {
          const t = String(pd.text).trim();
          if (t) reasoning += (reasoning ? '\n\n' : '') + t;
        }
      }
      if (content || reasoning) {
        out.push({
          role: 'assistant',
          content,
          reasoning: reasoning || undefined,
          model: data.model?.id ? { providerId: 'opencode', modelId: data.model.id } : undefined,
          createdAt,
        });
      }
    }
  }
  return out;
}
