// Статистика обращений к провайдерам/моделям: запросы, ошибки, задержка, токены.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './config.js';

const FILE = path.join(DATA_DIR, 'metrics.json');
let data = { models: {} };
let saveTimer = null;

try {
  if (fs.existsSync(FILE)) {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (parsed && parsed.models && typeof parsed.models === 'object') data = parsed;
  }
} catch { data = { models: {} }; }

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const tmp = FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
      fs.renameSync(tmp, FILE);
    } catch { /* ignore */ }
  }, 400);
  saveTimer.unref?.();
}

export function recordModelCall({ providerId = 'unknown', modelId = 'unknown', ok = true, latencyMs = 0, error = null, tokens = 0, fallback = false } = {}) {
  const key = `${providerId}::${modelId}`;
  const cur = data.models[key] || {
    providerId, modelId, requests: 0, errors: 0, totalMs: 0, tokens: 0,
    lastAt: null, lastError: null, fallbacks: 0,
  };
  cur.requests += 1;
  if (!ok) { cur.errors += 1; cur.lastError = String(error || 'ошибка').slice(0, 300); }
  cur.totalMs += Math.max(0, Number(latencyMs) || 0);
  cur.tokens += Math.max(0, Number(tokens) || 0);
  cur.fallbacks += fallback ? 1 : 0;
  cur.lastAt = new Date().toISOString();
  data.models[key] = cur;
  save();
  return cur;
}

export function getModelStats(providerId = null, modelId = null) {
  if (providerId && modelId) return data.models[`${providerId}::${modelId}`] || null;
  return Object.values(data.models);
}

export function summaryByProvider() {
  const out = {};
  for (const m of Object.values(data.models)) {
    const p = out[m.providerId] || { requests: 0, errors: 0, totalMs: 0, tokens: 0, avgMs: 0, fallbacks: 0, lastAt: null, models: {} };
    p.requests += m.requests;
    p.errors += m.errors;
    p.totalMs += m.totalMs;
    p.tokens += m.tokens;
    p.fallbacks += m.fallbacks || 0;
    if (!p.lastAt || (m.lastAt && m.lastAt > p.lastAt)) p.lastAt = m.lastAt;
    p.models[m.modelId] = { ...m, avgMs: m.requests ? Math.round(m.totalMs / m.requests) : 0 };
    out[m.providerId] = p;
  }
  for (const p of Object.values(out)) p.avgMs = p.requests ? Math.round(p.totalMs / p.requests) : 0;
  return out;
}
