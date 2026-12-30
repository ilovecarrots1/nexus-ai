import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  getConfig, saveConfig, publicState, publicProvider, publicSsh, publicMcp,
  applySecrets, uid, KEEP, CLEAR, SECRET_MASK, WORKSPACE_DIR,
} from './config.js';
import * as store from './store.js';
import * as providers from './providers.js';
import * as ssh from './ssh.js';
import * as notify from './notify.js';
import * as device from './device.js';
import * as metrics from './metrics.js';
import { listProcesses } from './processes.js';
import { stripControlChars, clampTemperature, clampMaxTokens } from './sanitize.js';
import { handleChat, resolveApproval, stopChat, getStreamInfo, getStreamSnapshot, subscribeStream, addStreamExtra } from './chat.js';
import { startAutowork, stopAutowork, getAutoworkStatus } from './autowork.js';
import { buildRegistry } from './tools.js';
import { listOpenCodeSessions, readOpenCodeSession } from './opencode.js';
import { unzipTo } from './unzip.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function applyMcpEnv(existing, incoming) {
  const out = {};
  for (const [k, v] of Object.entries(incoming || {})) {
    if (!k) continue;
    if (v === SECRET_MASK) out[k] = existing?.env?.[k] || '';
    else out[k] = String(v ?? '');
  }
  return out;
}

export function createRoutes({ mcp, plugins, workspaceDir }) {
  const r = express.Router();
  const deps = { getConfig, mcp, plugins, workspaceDir };
  const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '';

  r.get('/health', (req, res) => {
    res.json({ ok: true, name: 'Astral AI', version: '1.0.0', authRequired: Boolean(process.env.NEXUS_ACCESS_TOKEN || getConfig().settings.accessToken) });
  });

  r.get('/state', (req, res) => {
    res.json({
      ...publicState(),
      agents: getConfig().agents || [],
      mcpStatus: mcp.allStatus(),
      pluginsList: plugins.list(),
      sshDefaults: { workspaceDir },
    });
  });

  r.get('/tools', (req, res) => {
    const cfg = getConfig();
    const registry = buildRegistry({ cfg: { ...cfg, _workspaceDir: workspaceDir }, mcp, plugins });
    res.json({
      tools: registry.tools.map((t) => ({
        name: t.name, title: t.title, description: t.description, source: t.source, requiresApproval: Boolean(t.requiresApproval),
      })),
    });
  });

  // ---------- Настройки ----------
  r.patch('/settings', wrap(async (req, res) => {
    const cfg = getConfig();
    const b = req.body || {};
    const s = cfg.settings;
    const boolKeys = ['autoApproveTools', 'showReasoning', 'sendOnEnter', 'titleGeneration', 'autoCompact', 'deviceControlEnabled', 'memoryEnabled'];
    for (const k of boolKeys) if (b[k] !== undefined) s[k] = Boolean(b[k]);
    if (b.temperature !== undefined && Number.isFinite(Number(b.temperature))) s.temperature = clampTemperature(b.temperature);
    if (b.maxTokens !== undefined && Number.isFinite(Number(b.maxTokens))) s.maxTokens = clampMaxTokens(b.maxTokens);
    if (b.contextWindow !== undefined && Number.isFinite(Number(b.contextWindow))) {
      s.contextWindow = Math.max(2000, Math.min(2000000, Math.round(Number(b.contextWindow))));
    }
    if (b.webSearch && typeof b.webSearch === 'object') {
      const w = b.webSearch;
      const cur = s.webSearch || {};
      s.webSearch = { ...cur };
      if (['auto', 'duckduckgo', 'searxng', 'brave'].includes(w.provider)) s.webSearch.provider = w.provider;
      if (w.searxngUrl !== undefined) s.webSearch.searxngUrl = String(w.searxngUrl).trim().slice(0, 300);
      if (w.braveApiKey !== undefined) {
        if (w.braveApiKey === CLEAR) s.webSearch.braveApiKey = '';
        else if (w.braveApiKey === SECRET_MASK || w.braveApiKey === '') { /* не менять */ }
        else s.webSearch.braveApiKey = String(w.braveApiKey).trim().slice(0, 200);
      }
    }
    if (b.theme === 'dark' || b.theme === 'light') s.theme = b.theme;
    if (b.defaultSystemPrompt !== undefined) s.defaultSystemPrompt = String(b.defaultSystemPrompt ?? '');
    if (b.streaming && typeof b.streaming === 'object') {
      const cur = s.streaming || {};
      s.streaming = { ...cur };
      const clampNum = (key, min, max) => {
        if (b.streaming[key] === undefined) return;
        const n = Number(b.streaming[key]);
        if (Number.isFinite(n)) s.streaming[key] = Math.max(min, Math.min(max, Math.round(n)));
      };
      clampNum('connectTimeoutSec', 5, 300);
      clampNum('idleTimeoutSec', 10, 600);
      clampNum('reasoningMaxChars', 10000, 1000000);
      clampNum('reasoningTimeoutSec', 30, 1800);
      if (b.streaming.retryOnce !== undefined) s.streaming.retryOnce = Boolean(b.streaming.retryOnce);
      if (b.streaming.fallback !== undefined) {
        const f = b.streaming.fallback;
        if (!f || !f.providerId || !f.modelId) s.streaming.fallback = null;
        else {
          const pid = String(f.providerId).slice(0, 80);
          const mid = String(f.modelId).slice(0, 200);
          const prov = (cfg.providers || []).find((p) => p.id === pid);
          s.streaming.fallback = prov ? { providerId: pid, modelId: mid } : cur.fallback || null;
        }
      }
    }
    if (b.notifications && typeof b.notifications === 'object') {
      const cur = s.notifications || {};
      const n = b.notifications;
      s.notifications = { ...cur, events: { ...(cur.events || {}) } };
      if (n.enabled !== undefined) s.notifications.enabled = Boolean(n.enabled);
      if (['chime', 'system', 'none'].includes(n.sound)) s.notifications.sound = n.sound;
      if (n.notifyWhenOpen !== undefined) s.notifications.notifyWhenOpen = Boolean(n.notifyWhenOpen);
      if (n.hideText !== undefined) s.notifications.hideText = Boolean(n.hideText);
      if (n.events && typeof n.events === 'object') {
        for (const k of ['answer', 'error', 'approval', 'autowork']) {
          if (n.events[k] !== undefined) s.notifications.events[k] = Boolean(n.events[k]);
        }
      }
    }
    if (b.accessToken !== undefined) {
      if (b.accessToken === CLEAR) s.accessToken = '';
      else if (typeof b.accessToken === 'string' && b.accessToken.trim()) s.accessToken = b.accessToken.trim();
    }
    saveConfig();
    res.json({ settings: publicState().settings });
  }));

  // ---------- Провайдеры ----------
  r.post('/providers', wrap(async (req, res) => {
    const cfg = getConfig();
    const b = req.body || {};
    const p = {
      id: uid(),
      name: String(b.name || 'Провайдер').trim(),
      type: b.type === 'anthropic' ? 'anthropic' : b.type === 'ollama' ? 'ollama' : 'openai',
      baseUrl: String(b.baseUrl || '').trim(),
      apiKey: String(b.apiKey || ''),
      enabled: b.enabled !== false,
      headers: b.headers && typeof b.headers === 'object' ? b.headers : {},
      models: Array.isArray(b.models) ? b.models.filter((m) => m?.id).map((m) => ({ ...m, id: String(m.id).trim() })) : [],
    };
    if (!p.baseUrl) return res.status(400).json({ error: 'Укажите Base URL' });
    cfg.providers.push(p);
    saveConfig();
    res.json({ provider: publicProvider(p) });
  }));

  r.put('/providers/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const existing = cfg.providers.find((p) => p.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Провайдер не найден' });
    const b = req.body || {};
    const merged = applySecrets(existing, { ...existing, ...b }, ['apiKey']);
    const updated = {
      ...merged,
      id: existing.id,
      name: String(merged.name || existing.name).trim(),
      type: ['openai', 'anthropic', 'ollama'].includes(merged.type) ? merged.type : 'openai',
      baseUrl: String(merged.baseUrl || '').trim(),
      enabled: merged.enabled !== false,
      headers: merged.headers && typeof merged.headers === 'object' ? merged.headers : {},
      models: Array.isArray(merged.models) ? merged.models.filter((m) => m?.id).map((m) => ({ ...m, id: String(m.id).trim(), name: m.name ? String(m.name) : undefined })) : existing.models,
    };
    Object.assign(existing, updated);
    saveConfig();
    res.json({ provider: publicProvider(existing) });
  }));

  r.delete('/providers/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const idx = cfg.providers.findIndex((p) => p.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Провайдер не найден' });
    cfg.providers.splice(idx, 1);
    saveConfig();
    res.json({ ok: true });
  }));

  r.post('/providers/:id/models/refresh', wrap(async (req, res) => {
    const cfg = getConfig();
    const p = cfg.providers.find((x) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: 'Провайдер не найден' });
    try {
      const found = await providers.listModels(p);
      const old = new Map((p.models || []).map((m) => [m.id, m]));
      // Сохраняем ручные метаданные (vision, reasoning, contextWindow, name) для известных моделей
      p.models = found.map((m) => {
        const prev = old.get(m.id) || {};
        return { ...prev, ...m, name: prev.name || undefined };
      });
      saveConfig();
      res.json({ ok: true, count: found.length, provider: publicProvider(p) });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }));

  // ---------- SSH ----------
  const sshFields = ['password', 'passphrase', 'privateKey'];

  r.post('/ssh', wrap(async (req, res) => {
    const cfg = getConfig();
    const b = req.body || {};
    if (!b.host || !b.username) return res.status(400).json({ error: 'Укажите хост и пользователя' });
    const s = {
      id: uid(),
      name: String(b.name || b.host).trim(),
      host: String(b.host).trim(),
      port: Number(b.port) || 22,
      username: String(b.username).trim(),
      authType: b.authType === 'key' ? 'key' : 'password',
      password: String(b.password || ''),
      privateKeyPath: String(b.privateKeyPath || '').trim(),
      privateKey: String(b.privateKey || ''),
      passphrase: String(b.passphrase || ''),
      defaultDir: String(b.defaultDir || '').trim(),
      timeout: Number(b.timeout) || 15000,
    };
    cfg.sshServers.push(s);
    saveConfig();
    res.json({ server: publicSsh(s) });
  }));

  r.put('/ssh/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const existing = cfg.sshServers.find((s) => s.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Сервер не найден' });
    const b = req.body || {};
    const merged = applySecrets(existing, { ...existing, ...b }, sshFields);
    Object.assign(existing, merged, {
      id: existing.id,
      name: String(merged.name || merged.host).trim(),
      host: String(merged.host).trim(),
      port: Number(merged.port) || 22,
      username: String(merged.username).trim(),
      authType: merged.authType === 'key' ? 'key' : 'password',
      privateKeyPath: String(merged.privateKeyPath || '').trim(),
      defaultDir: String(merged.defaultDir || '').trim(),
    });
    saveConfig();
    res.json({ server: publicSsh(existing) });
  }));

  r.delete('/ssh/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const idx = cfg.sshServers.findIndex((s) => s.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Сервер не найден' });
    cfg.sshServers.splice(idx, 1);
    saveConfig();
    res.json({ ok: true });
  }));

  r.post('/ssh/:id/test', wrap(async (req, res) => {
    const server = getConfig().sshServers.find((s) => s.id === req.params.id);
    if (!server) return res.status(404).json({ error: 'Сервер не найден' });
    try {
      const info = await ssh.testConnection(server);
      res.json(info);
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }));

  // ---------- MCP ----------
  const parseArgs = (args) => {
    if (Array.isArray(args)) return args.map(String).filter((a) => a !== '');
    if (typeof args === 'string' && args.trim()) {
      // простой разбор строки с поддержкой кавычек
      const out = []; let cur = ''; let quote = null;
      for (const ch of args.trim()) {
        if (quote) { if (ch === quote) quote = null; else cur += ch; }
        else if (ch === '"' || ch === "'") quote = ch;
        else if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = ''; } }
        else cur += ch;
      }
      if (cur) out.push(cur);
      return out;
    }
    return [];
  };

  const normMcp = (b, existing) => ({
    id: existing?.id || uid(),
    name: String(b.name || b.command || b.url || 'MCP').trim(),
    transport: ['stdio', 'http', 'sse'].includes(b.transport) ? b.transport : 'stdio',
    command: String(b.command || '').trim(),
    args: parseArgs(b.args),
    env: applyMcpEnv(existing, b.env),
    cwd: String(b.cwd || '').trim(),
    url: String(b.url || '').trim(),
    headers: b.headers && typeof b.headers === 'object' ? b.headers : (existing?.headers || {}),
    enabled: b.enabled !== false,
    autoStart: b.autoStart !== false,
    autoApprove: b.autoApprove === true,
    timeout: Number(b.timeout) || 30000,
  });

  r.post('/mcp', wrap(async (req, res) => {
    const cfg = getConfig();
    const b = req.body || {};
    const m = normMcp(b, null);
    if (m.transport === 'stdio' && !m.command) return res.status(400).json({ error: 'Укажите команду запуска' });
    if (m.transport !== 'stdio' && !m.url) return res.status(400).json({ error: 'Укажите URL' });
    cfg.mcpServers.push(m);
    saveConfig();
    let status = mcp.statusOf(m.id);
    if (b.autoConnect !== false) status = await mcp.connect(m.id);
    res.json({ server: publicMcp(m), status });
  }));

  r.put('/mcp/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const existing = cfg.mcpServers.find((s) => s.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'MCP-сервер не найден' });
    const b = req.body || {};
    const updated = normMcp({ ...existing, ...b }, existing);
    const wasConnected = mcp.statusOf(existing.id).status === 'connected';
    Object.assign(existing, updated);
    saveConfig();
    // После изменения конфигурации переподключаем сервер, чтобы применить новые параметры.
    if (wasConnected || (b.autoConnect !== false && existing.enabled !== false)) {
      await mcp.disconnect(existing.id);
      await mcp.connect(existing.id);
    }
    res.json({ server: publicMcp(existing), status: mcp.statusOf(existing.id) });
  }));

  r.delete('/mcp/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const idx = cfg.mcpServers.findIndex((s) => s.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'MCP-сервер не найден' });
    await mcp.remove(req.params.id);
    cfg.mcpServers.splice(idx, 1);
    saveConfig();
    res.json({ ok: true });
  }));

  r.post('/mcp/:id/connect', wrap(async (req, res) => {
    if (!getConfig().mcpServers.find((s) => s.id === req.params.id)) return res.status(404).json({ error: 'MCP-сервер не найден' });
    const status = await mcp.connect(req.params.id);
    res.json({ status });
  }));

  r.post('/mcp/:id/disconnect', wrap(async (req, res) => {
    await mcp.disconnect(req.params.id);
    res.json({ status: mcp.statusOf(req.params.id) });
  }));

  // ---------- Плагины ----------
  r.get('/plugins', (req, res) => res.json({ plugins: plugins.list() }));

  r.post('/plugins/create', wrap(async (req, res) => {
    const list = await plugins.create(String(req.body?.id || ''), String(req.body?.code || ''));
    saveConfig();
    res.json({ plugins: list });
  }));

  r.get('/plugins/:id/code', wrap(async (req, res) => {
    const code = await plugins.readCode(req.params.id);
    res.json({ code });
  }));

  r.post('/plugins/reload', wrap(async (req, res) => {
    const list = await plugins.reload(req.body?.id);
    saveConfig();
    res.json({ plugins: list });
  }));

  r.patch('/plugins/:id', wrap(async (req, res) => {
    plugins.setEnabled(req.params.id, req.body?.enabled !== false);
    saveConfig();
    res.json({ plugins: plugins.list() });
  }));

  r.delete('/plugins/:id', wrap(async (req, res) => {
    const list = await plugins.remove(req.params.id);
    saveConfig();
    res.json({ plugins: list });
  }));

  // ---------- Промпты ----------
  r.post('/prompts', wrap(async (req, res) => {
    const cfg = getConfig();
    const p = { id: uid(), title: String(req.body?.title || 'Без названия').trim(), text: String(req.body?.text || '') };
    cfg.prompts.push(p);
    saveConfig();
    res.json({ prompt: p });
  }));

  r.put('/prompts/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const p = cfg.prompts.find((x) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: 'Промпт не найден' });
    if (req.body?.title !== undefined) p.title = String(req.body.title).trim();
    if (req.body?.text !== undefined) p.text = String(req.body.text);
    saveConfig();
    res.json({ prompt: p });
  }));

  r.delete('/prompts/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    cfg.prompts = cfg.prompts.filter((x) => x.id !== req.params.id);
    saveConfig();
    res.json({ ok: true });
  }));

  // ---------- Агенты ----------
  r.post('/agents', wrap(async (req, res) => {
    const cfg = getConfig();
    const a = {
      id: uid(),
      name: String(req.body?.name || 'Новый агент').trim().slice(0, 80) || 'Новый агент',
      profile: String(req.body?.profile || '').slice(0, 8000),
    };
    cfg.agents.push(a);
    saveConfig();
    res.json({ agent: a });
  }));

  r.put('/agents/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const a = cfg.agents.find((x) => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: 'Агент не найден' });
    if (req.body?.name !== undefined) a.name = String(req.body.name).trim().slice(0, 80) || 'Агент';
    if (req.body?.profile !== undefined) a.profile = String(req.body.profile).slice(0, 8000);
    saveConfig();
    res.json({ agent: a });
  }));

  r.delete('/agents/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    if (['ai', 'manager'].includes(req.params.id)) return res.status(400).json({ error: 'Базовых агентов (ИИ и Руководитель) удалить нельзя' });
    cfg.agents = cfg.agents.filter((x) => x.id !== req.params.id);
    saveConfig();
    res.json({ ok: true });
  }));

  // ---------- Диалоги ----------
  r.get('/conversations', (req, res) => res.json({ conversations: store.listConversations() }));

  r.post('/conversations', wrap(async (req, res) => {
    const conv = store.createConversation({ model: req.body?.model || null, systemPrompt: req.body?.systemPrompt, title: req.body?.title });
    res.json({ conversation: conv });
  }));

  r.get('/conversations/search', wrap(async (req, res) => {
    const q = String(req.query?.q || '').trim();
    const limit = Math.max(1, Math.min(60, Number(req.query?.limit) || 30));
    if (!q) return res.json({ results: [], query: '' });
    res.json({ results: store.searchConversations(q, { limit }), query: q });
  }));

  r.get('/conversations/:id', wrap(async (req, res) => {
    const conv = store.getConversation(req.params.id);
    if (!conv) return res.status(404).json({ error: 'Диалог не найден' });
    res.json({ conversation: conv });
  }));

  r.patch('/conversations/:id', wrap(async (req, res) => {
    const patch = {};
    const b = req.body || {};
    for (const k of ['title', 'pinned', 'model', 'systemPrompt', 'autoApprove', 'temperature', 'maxTokens', 'agentId', 'messages', 'usage']) if (b[k] !== undefined) patch[k] = b[k];
    if (patch.temperature !== undefined) {
      patch.temperature = (patch.temperature === null || patch.temperature === '') ? null : clampTemperature(patch.temperature);
    }
    if (patch.maxTokens !== undefined) {
      patch.maxTokens = (patch.maxTokens === null || patch.maxTokens === '') ? null : clampMaxTokens(patch.maxTokens);
    }
    if (['low', 'medium', 'high'].includes(b.reasoningEffort)) patch.reasoningEffort = b.reasoningEffort;
    else if (b.reasoningEffort === null || b.reasoningEffort === '') patch.reasoningEffort = null;
    const conv = store.updateConversation(req.params.id, patch);
    if (!conv) return res.status(404).json({ error: 'Диалог не найден' });
    res.json({ conversation: conv });
  }));

  r.delete('/conversations/:id', wrap(async (req, res) => {
    stopChat(req.params.id);
    store.deleteConversation(req.params.id);
    res.json({ ok: true });
  }));

  // ---------- Чат ----------
  // ===== Импорт из OpenCode =====
  r.get('/opencode/sessions', wrap(async (req, res) => {
    const { db, sessions } = await listOpenCodeSessions();
    res.json({ available: Boolean(db), sessions });
  }));

  r.post('/opencode/import', wrap(async (req, res) => {
    const ids = Array.isArray(req.body?.sessionIds) ? req.body.sessionIds.slice(0, 100) : [];
    if (!ids.length) return res.status(400).json({ error: 'Не выбраны сессии' });
    const imported = [];
    const errors = [];
    for (const sid of ids) {
      try {
        const msgs = await readOpenCodeSession(sid);
        if (!msgs.length) { errors.push({ id: sid, error: 'В сессии нет сообщений' }); continue; }
        const firstUser = msgs.find((m) => m.role === 'user');
        const conv = store.createConversation({
          title: (firstUser ? String(firstUser.content).slice(0, 60) : 'Сессия OpenCode') || 'Сессия OpenCode',
        });
        conv.messages = msgs;
        const last = msgs[msgs.length - 1];
        if (last?.createdAt) conv.updatedAt = last.createdAt;
        store.saveConversation(conv);
        imported.push({ id: conv.id, title: conv.title, messageCount: msgs.length });
      } catch (e) {
        errors.push({ id: sid, error: e.message || String(e) });
      }
    }
    res.json({ imported, errors });
  }));

  // ===== Импорт проекта из ZIP =====
  r.post('/projects/import', wrap(async (req, res) => {
    const nameRaw = String(req.body?.name || '').trim();
    const b64 = String(req.body?.dataBase64 || '');
    if (!nameRaw) return res.status(400).json({ error: 'Не передано имя архива' });
    if (!b64) return res.status(400).json({ error: 'Не передан файл' });
    if (!/\.zip$/i.test(nameRaw)) return res.status(400).json({ error: 'Ожидается файл .zip' });

    let buf;
    try {
      buf = Buffer.from(b64, 'base64');
    } catch { return res.status(400).json({ error: 'Не удалось декодировать файл' }); }
    if (!buf || buf.length < 30) return res.status(400).json({ error: 'Файл слишком мал' });
    if (buf.length > 100 * 1024 * 1024) return res.status(400).json({ error: 'Архив больше 100 МБ' });

    const safeName = (nameRaw.replace(/\.zip$/i, '').replace(/[^a-zA-Z0-9а-яА-ЯёЁ._ -]+/g, '_').replace(/^\.+/, '').trim() || 'project').slice(0, 60);
    const targetDir = path.join(workspaceDir, safeName);
    if (fs.existsSync(targetDir)) {
      return res.status(400).json({ error: `Папка «${safeName}» уже существует в workspace. Переименуйте архив.` });
    }
    fs.mkdirSync(targetDir, { recursive: true });
    try {
      const { files, rootStripped } = unzipTo(buf, targetDir);
      res.json({ dir: safeName, rootStripped, fileCount: files.length, totalBytes: files.reduce((a, f) => a + f.size, 0), files: files.slice(0, 400) });
    } catch (e) {
      try { fs.rmSync(targetDir, { recursive: true, force: true }); } catch { /* ignore */ }
      res.status(400).json({ error: e.message || 'Не удалось распаковать архив' });
    }
  }));

  r.post('/chat', wrap(async (req, res) => {
    await handleChat(req, res, deps, req.body || {});
  }));

  r.post('/chat/approve', (req, res) => {
    const { approvalId, decision } = req.body || {};
    const ok = resolveApproval(approvalId, decision);
    res.json({ ok });
  });

  r.post('/chat/stop', (req, res) => {
    res.json({ ok: stopChat(req.body?.conversationId) });
  });

  // ----- Живой ход: сервер владеет генерацией, клиенты лишь подписываются -----
  // Статус хода (для опроса при открытии чата / переподключении)
  r.get('/chat/status', (req, res) => {
    res.json({ stream: getStreamInfo(req.query?.conversationId), autowork: getAutoworkStatus(), processes: listProcesses(req.query?.conversationId) });
  });

  // Дополнение задания по ходу работы (как «steer» в OpenCode) — модель увидит
  // его на ближайшем шаге, ход НЕ прерывается
  r.post('/chat/extra', (req, res) => {
    const b = req.body || {};
    if (!b.conversationId || !String(b.text || '').trim()) return res.status(400).json({ error: 'Укажите conversationId и text' });
    const ok = addStreamExtra(b.conversationId, b.text);
    if (!ok) return res.status(409).json({ error: 'Сейчас агент не работает — отправьте обычным сообщением' });
    res.json({ ok: true });
  });

  // Подписка на события хода: переподключившийся клиент догоняет всё пропущенное
  r.get('/chat/events', (req, res) => {
    const convId = req.query?.conversationId;
    const afterSeq = Number(req.query?.afterSeq || 0) || 0;
    if (!convId) return res.status(400).json({ error: 'Укажите conversationId' });
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    const write = (obj) => {
      if (res.writableEnded || res.destroyed) return;
      try { res.write(`data: ${JSON.stringify(obj)}\n\n`); } catch { /* ignore */ }
    };
    const info = getStreamInfo(convId);
    if (!info) { write({ type: 'idle' }); try { res.end(); } catch { /* ignore */ } return; }
    // Если клиент подключается с начала или буфер уже вытеснил часть событий —
    // отдаём полный снимок хода и слушаем только новые события. Иначе догоняем по seq.
    let fromSeq = afterSeq;
    const oldest = Number(info.oldestSeq) || 1;
    if (!afterSeq || afterSeq < oldest - 1) {
      const snapshot = getStreamSnapshot(convId);
      if (snapshot) write({ type: 'snapshot', snapshot });
      fromSeq = Number(info.lastSeq) || 0;
    }
    let ended = false;
    const end = () => { if (ended) return; ended = true; try { res.end(); } catch { /* ignore */ } };
    const unsub = subscribeStream(convId, {
      afterSeq: fromSeq,
      onEvent: (ev) => {
        write(ev);
        if (ev.type === 'done' || ev.type === 'error' || ev.type === 'aborted') {
          // финальное событие — держим канал чуть открытым, потом закрываем
          setTimeout(end, 250);
        }
      },
    });
    res.on('close', () => { unsub(); end(); });
  });

  // ----- Уведомления (для браузера, APK foreground-service и автономной работы) -----
  r.get('/notifications', (req, res) => {
    const since = Math.max(0, Number(req.query?.since) || 0);
    const limit = Math.max(1, Math.min(100, Number(req.query?.limit) || 50));
    res.json({
      seq: notify.getSeq(),
      items: notify.listSince(since, limit),
      autowork: getAutoworkStatus(),
    });
  });
  r.get('/notifications/recent', (req, res) => {
    res.json({ seq: notify.getSeq(), items: notify.listRecent(Number(req.query?.limit) || 20) });
  });
  r.post('/notifications/clear', (req, res) => {
    res.json(notify.clearNotifications());
  });

  // ----- Мост управления Android-устройством (APK foreground-service) -----
  r.get('/device/state', (req, res) => {
    res.json({ ...device.getState(), enabled: getConfig().settings.deviceControlEnabled !== false });
  });

  r.post('/device/register', (req, res) => {
    const b = req.body || {};
    const info = { ...b, root: typeof b.root === 'boolean' ? b.root : (b.root === 'true' ? true : b.root === 'false' ? false : b.root) };
    const d = device.registerDevice(info, clientIp(req));
    res.json({ ok: true, device: d });
  });

  r.post('/device/poll', wrap(async (req, res) => {
    const b = req.body || {};
    const deviceId = String(b.deviceId || '').trim();
    if (!deviceId) return res.status(400).json({ error: 'Укажите deviceId' });
    const ctrl = new AbortController();
    let done = false;
    const onClose = () => { if (!done) { done = true; try { ctrl.abort(); } catch { /* ignore */ } } };
    res.on('close', onClose);
    try {
      const waitMs = Math.max(1000, Math.min(30000, Number(b.waitMs) || 15000));
      const cmd = await device.waitForCommand(deviceId, {
        waitMs,
        fallback: { ...(b.info || {}), name: b.name || b.info?.name, model: b.model || b.info?.model, manufacturer: b.manufacturer || b.info?.manufacturer, android: b.android || b.info?.android, sdk: b.sdk || b.info?.sdk, root: b.root !== undefined ? b.root : b.info?.root },
        ip: clientIp(req),
        signal: ctrl.signal,
      });
      done = true;
      res.json({ ok: true, command: cmd || null });
    } finally {
      res.removeListener?.('close', onClose);
    }
  }));

  r.post('/device/result', (req, res) => {
    const out = device.receiveResult(req.body || {});
    res.status(out.ok ? 200 : 400).json(out);
  });

  r.post('/device/exec', wrap(async (req, res) => {
    if (getConfig().settings.deviceControlEnabled === false) {
      return res.status(403).json({ error: 'Управление Android-устройством отключено в настройках' });
    }
    const b = req.body || {};
    const timeoutSec = Math.max(1, Math.min(300, Number(b.timeoutSec) || 30));
    let cmd;
    try {
      cmd = device.enqueueCommand({
        deviceId: b.deviceId || null,
        command: String(b.command || ''),
        root: b.root !== false,
        timeoutSec,
        source: b.source === 'api' ? 'api' : 'ui',
      });
    } catch (e) {
      return res.status(400).json({ error: e.message || String(e) });
    }
    if (b.wait === false) return res.json({ ok: true, command: cmd });
    const final = await device.waitForResult(cmd.id, { timeoutMs: (timeoutSec + 10) * 1000 });
    res.json({ ok: true, command: final || cmd });
  }));

  r.get('/device/commands', (req, res) => {
    res.json({ commands: device.listCommands(Number(req.query?.limit) || 30) });
  });

  // ----- Долговременная память -----
  r.get('/memories', (req, res) => {
    res.json({ memories: getConfig().memories || [] });
  });
  r.post('/memories', wrap(async (req, res) => {
    const cfg = getConfig();
    const text = stripControlChars(String(req.body?.text || '')).replace(/\s+/g, ' ').trim().slice(0, 800);
    if (!text) return res.status(400).json({ error: 'Введите текст записи' });
    cfg.memories = Array.isArray(cfg.memories) ? cfg.memories : [];
    if (cfg.memories.length >= 200) return res.status(400).json({ error: 'Память переполнена (максимум 200 записей)' });
    const item = { id: 'mem_' + uid(), text, createdAt: new Date().toISOString(), source: 'user' };
    cfg.memories.push(item);
    saveConfig();
    res.json({ memory: item, memories: cfg.memories });
  }));
  r.put('/memories/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    const item = (cfg.memories || []).find((m) => m.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Запись не найдена' });
    const text = stripControlChars(String(req.body?.text || '')).replace(/\s+/g, ' ').trim().slice(0, 800);
    if (!text) return res.status(400).json({ error: 'Введите текст записи' });
    item.text = text;
    item.updatedAt = new Date().toISOString();
    saveConfig();
    res.json({ memory: item, memories: cfg.memories });
  }));
  r.delete('/memories/:id', wrap(async (req, res) => {
    const cfg = getConfig();
    cfg.memories = (cfg.memories || []).filter((m) => m.id !== req.params.id);
    saveConfig();
    res.json({ ok: true, memories: cfg.memories });
  }));

  // ----- Статистика провайдеров/моделей -----
  r.get('/stats/models', (req, res) => {
    res.json({ providers: metrics.summaryByProvider() });
  });

  // ----- Серверная автономная работа (живёт без клиента) -----
  r.post('/autowork', wrap(async (req, res) => {
    const b = req.body || {};
    const out = startAutowork(deps, b);
    if (out.error) res.status(400).json(out);
    else res.json(out);
  }));
  r.get('/autowork', (req, res) => {
    res.json(getAutoworkStatus());
  });
  r.post('/autowork/stop', (req, res) => {
    res.json({ ok: stopAutowork() });
  });

  return r;
}
