import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  SAFE_TEMPERATURE_MAX, SAFE_TEMPERATURE_DEFAULT, SAFE_MAX_TOKENS, SAFE_MAX_TOKENS_DEFAULT,
  clampMaxTokens,
} from './sanitize.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = process.env.NEXUS_DATA_DIR || path.join(ROOT, 'data');
export const CONV_DIR = path.join(DATA_DIR, 'conversations');
export const PLUGINS_DIR = process.env.NEXUS_PLUGINS_DIR || path.join(ROOT, 'plugins');
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const WORKSPACE_DIR = process.env.NEXUS_WORKSPACE_DIR || path.join(ROOT, 'workspace');
export const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

export const KEEP = '__KEEP__';
export const CLEAR = '__CLEAR__';
export const SECRET_MASK = '••••••••';

export const uid = () => crypto.randomBytes(6).toString('hex');

fs.mkdirSync(CONV_DIR, { recursive: true });
fs.mkdirSync(WORKSPACE_DIR, { recursive: true });

function defaultConfig() {
  return {
    settings: {
      theme: 'dark',
      language: 'ru',
      autoApproveTools: false,
      autoCompact: true,
      contextWindow: 32000,
      webSearch: { provider: 'auto', searxngUrl: '', braveApiKey: '' },
      showReasoning: true,
      sendOnEnter: true,
      defaultSystemPrompt: '',
      temperature: 0.7,
      maxTokens: 4096,
      accessToken: '',
      // Устойчивость стрима: таймауты подключения/простоя, сторож долгих размышлений
      // и резервная модель, если основная зависла или вернула ошибку.
      streaming: {
        connectTimeoutSec: 45,
        idleTimeoutSec: 90,
        reasoningMaxChars: 120000,
        reasoningTimeoutSec: 240,
        retryOnce: true,
        fallback: null, // { providerId, modelId }
      },
      notifications: {
        enabled: true,
        sound: 'chime',
        notifyWhenOpen: false,
        hideText: false,
        events: { answer: true, error: true, approval: true, autowork: true },
      },
      deviceControlEnabled: true,
      memoryEnabled: true,
    },
    providers: [
      { id: 'openai', name: 'OpenAI', type: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: '', enabled: true, models: [
        { id: 'gpt-4o' }, { id: 'gpt-4o-mini' }, { id: 'gpt-4.1' }, { id: 'o4-mini' },
      ] },
      { id: 'anthropic', name: 'Anthropic', type: 'anthropic', baseUrl: 'https://api.anthropic.com', apiKey: '', enabled: true, models: [
        { id: 'claude-sonnet-4-5' }, { id: 'claude-opus-4-1' }, { id: 'claude-3-5-haiku-latest' },
      ] },
      { id: 'gemini', name: 'Google Gemini', type: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', apiKey: '', enabled: true, models: [
        { id: 'gemini-2.5-pro' }, { id: 'gemini-2.5-flash' },
      ] },
      { id: 'openrouter', name: 'OpenRouter', type: 'openai', baseUrl: 'https://openrouter.ai/api/v1', apiKey: '', enabled: true, models: [] },
      { id: 'deepseek', name: 'DeepSeek', type: 'openai', baseUrl: 'https://api.deepseek.com/v1', apiKey: '', enabled: true, models: [
        { id: 'deepseek-chat' }, { id: 'deepseek-reasoner' },
      ] },
      { id: 'groq', name: 'Groq', type: 'openai', baseUrl: 'https://api.groq.com/openai/v1', apiKey: '', enabled: true, models: [] },
      { id: 'ollama', name: 'Ollama (локально)', type: 'ollama', baseUrl: 'http://127.0.0.1:11434', apiKey: '', enabled: true, models: [] },
      { id: 'lmstudio', name: 'LM Studio (локально)', type: 'openai', baseUrl: 'http://127.0.0.1:1234/v1', apiKey: '', enabled: true, models: [] },
    ],
    sshServers: [],
    mcpServers: [],
    plugins: {},
    agents: [
      {
        id: 'ai',
        name: 'ИИ',
        profile: 'Ты — ИИ-ассистент Astral. Отвечай ясно и по делу, на языке пользователя. Используй инструменты, когда это нужно.',
      },
      {
        id: 'manager',
        name: 'Руководитель',
        profile: 'Ты — Руководитель: главный агент, который организует всю работу.\n\n' +
          'Твоя роль:\n' +
          '- разбивай большие задачи на этапы и руководи их выполнением;\n' +
          '- для каждого типа работы подбирай или СОЗДАВАЙ специализированного агента (инструмент agent_create): Кодер, Тестировщик, Аналитик, Техписатель и т.п.;\n' +
          '- назначай подходящего агента текущему чату (инструмент agent_set), если профиль специализации повышает качество;\n' +
          '- можешь писать плагины для самого себя (инструмент plugin_create), чтобы получить новые возможности;\n' +
          '- отчитывайся пользователю кратко: что сделано, что дальше.\n\n' +
          'Не делегируй словесно — создавай реальных агентов и инструменты.',
      },
    ],
    prompts: [
      { id: 'p-explain', title: 'Объясни просто', text: 'Объясни это простыми словами, как для новичка, с примерами.' },
      { id: 'p-review', title: 'Ревью кода', text: 'Сделай подробное ревью кода: баги, безопасность, производительность, читаемость. Предложи исправления.' },
      { id: 'p-summary', title: 'Кратко резюмируй', text: 'Сделай краткое структурированное резюме по пунктам.' },
    ],
    memories: [],
  };
}

function deepMergeDefaults(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (target[k] === undefined) {
      target[k] = structuredClone(v);
    } else if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) {
      deepMergeDefaults(target[k], v);
    }
  }
  return target;
}

let config = null;

export function loadConfig() {
  if (config) return config;
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    } catch (e) {
      console.error('[config] Не удалось прочитать config.json, используются значения по умолчанию:', e.message);
      config = defaultConfig();
    }
    deepMergeDefaults(config, defaultConfig());
  } else {
    config = defaultConfig();
    saveConfig();
  }
  let configDirty = false;
  // Лимит шагов агента убран: чистим устаревший ключ из старых конфигов
  if (config.settings && 'maxToolSteps' in config.settings) {
    delete config.settings.maxToolSteps;
    configDirty = true;
  }
  // Миграция опасных параметров генерации: temperature=2 и max_tokens=100000
  // вызывали рассыпание речи модели. Возвращаем безопасные значения навсегда.
  if (config.settings) {
    const t = Number(config.settings.temperature);
    if (!Number.isFinite(t) || t < 0 || t > SAFE_TEMPERATURE_MAX) {
      config.settings.temperature = SAFE_TEMPERATURE_DEFAULT;
      configDirty = true;
    }
    const mt = Number(config.settings.maxTokens);
    if (!Number.isFinite(mt) || mt < 64 || mt > SAFE_MAX_TOKENS) {
      config.settings.maxTokens = Number.isFinite(mt) && mt > SAFE_MAX_TOKENS
        ? clampMaxTokens(mt) : SAFE_MAX_TOKENS_DEFAULT;
      configDirty = true;
    }
  }
  if (configDirty) {
    try { saveConfig(); } catch { /* ignore */ }
  }
  // Сеяние базовых агентов для существующих конфигов (массив уже есть, но пустой)
  const def = defaultConfig();
  config.agents = Array.isArray(config.agents) ? config.agents : [];
  for (const base of def.agents) {
    if (!config.agents.some((a) => a.id === base.id)) config.agents.push(base);
  }
  config.memories = Array.isArray(config.memories) ? config.memories : [];
  return config;
}

export function saveConfig() {
  const tmp = CONFIG_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, CONFIG_FILE);
}

export function getConfig() {
  return config || loadConfig();
}

/** Секреты никогда не покидают сервер: заменяем на пустую строку + флаг наличия. */
export function publicProvider(p) {
  return { ...p, apiKey: '', hasKey: Boolean(p.apiKey) };
}

export function publicSsh(s) {
  return { ...s, password: '', passphrase: '', privateKey: '', hasPassword: Boolean(s.password), hasPassphrase: Boolean(s.passphrase), hasPrivateKey: Boolean(s.privateKey) };
}

export function publicMcp(m) {
  const env = m.env || {};
  return { ...m, env: Object.fromEntries(Object.keys(env).map((k) => [k, env[k] ? SECRET_MASK : ''])) };
}

/** Применяет входящие секретные поля к существующему объекту, учитывая KEEP/CLEAR. */
export function applySecrets(existing, incoming, fields) {
  const out = { ...incoming };
  for (const f of fields) {
    const v = incoming[f];
    if (v === undefined || v === null || v === KEEP) {
      out[f] = existing ? existing[f] : '';
    } else if (v === CLEAR) {
      out[f] = '';
    }
  }
  return out;
}

export function publicState() {
  const c = getConfig();
  const token = process.env.NEXUS_ACCESS_TOKEN || c.settings.accessToken || '';
  const ws = c.settings.webSearch || {};
  return {
    settings: {
      ...c.settings,
      accessToken: '', hasAccessToken: Boolean(token), tokenFromEnv: Boolean(process.env.NEXUS_ACCESS_TOKEN),
      webSearch: { ...ws, braveApiKey: '', hasBraveApiKey: Boolean(ws.braveApiKey) },
    },
    providers: c.providers.map(publicProvider),
    sshServers: c.sshServers.map(publicSsh),
    mcpServers: c.mcpServers.map(publicMcp),
    plugins: c.plugins,
    agents: c.agents || [],
    prompts: c.prompts,
    memories: c.memories || [],
    workspaceDir: WORKSPACE_DIR,
    pluginsDir: PLUGINS_DIR,
  };
}
