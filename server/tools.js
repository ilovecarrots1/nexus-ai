// Единый реестр инструментов для агентного режима: SSH, MCP, плагины, агенты.
import * as ssh from './ssh.js';
import { uid } from './config.js';

export function sanitizeToolName(raw) {
  let s = String(raw || 'tool').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if (!s) s = 'tool';
  if (s.length > 64) s = s.slice(0, 64);
  return s;
}

function resolveServer(cfg, ref) {
  const list = cfg.sshServers || [];
  if (!list.length) throw new Error('SSH-серверы не настроены. Попросите пользователя добавить сервер в разделе «SSH-серверы».');
  if (!ref) {
    if (list.length === 1) return list[0];
    throw new Error(`Укажите сервер. Доступные: ${list.map((s) => `${s.id} (${s.name || s.host})`).join(', ')}`);
  }
  const r = String(ref).toLowerCase();
  const found = list.find((s) => s.id === ref || (s.name || '').toLowerCase() === r || s.host.toLowerCase() === r || `${s.username}@${s.host}`.toLowerCase() === r);
  if (!found) throw new Error(`SSH-сервер «${ref}» не найден. Доступные: ${list.map((s) => `${s.id} (${s.name || s.host})`).join(', ')}`);
  return found;
}

/**
 * Собирает актуальный список инструментов.
 * @returns {{name: string, title: string, description: string, parameters: object, requiresApproval: boolean, source: string, execute: Function}[]}
 */
export function buildRegistry({ cfg, mcp, plugins }) {
  const tools = [];
  const used = new Set();
  const add = (def) => {
    let name = sanitizeToolName(def.name);
    if (used.has(name)) {
      let i = 2;
      while (used.has(`${name.slice(0, 60)}_${i}`)) i += 1;
      name = `${name.slice(0, 60)}_${i}`;
    }
    used.add(name);
    tools.push({ ...def, name });
  };

  // ----- SSH -----
  const servers = cfg.sshServers || [];
  const serverListText = servers.length
    ? servers.map((s) => `${s.id} — ${s.name || s.host} (${s.username}@${s.host}:${s.port || 22}${s.defaultDir ? `, каталог ${s.defaultDir}` : ''})`).join('; ')
    : 'серверы не настроены';
  const serverParam = {
    type: 'string',
    description: `ID или имя SSH-сервера. Доступные: ${serverListText}`,
  };

  add({
    name: 'ssh_list_servers',
    title: 'Список SSH-серверов',
    description: 'Показывает настроенные SSH-серверы (id, имя, хост, пользователь, рабочий каталог). Вызывай перед работой с серверами, если не знаешь их id.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    requiresApproval: false,
    source: 'ssh',
    execute: async () => {
      if (!servers.length) return 'SSH-серверы не настроены.';
      return servers.map((s) => `- id: ${s.id} | имя: ${s.name || '—'} | ${s.username}@${s.host}:${s.port || 22} | каталог: ${s.defaultDir || '~'}`).join('\n');
    },
  });
  if (servers.length) {
    add({
      name: 'ssh_exec',
      title: 'Команда на SSH-сервере',
      description: 'Выполняет shell-команду на удалённом сервере по SSH и возвращает stdout, stderr и код выхода. Подходит для диагностики, деплоя, работы с git, systemd, docker и т.п.',
      parameters: {
        type: 'object',
        properties: {
          server: serverParam,
          command: { type: 'string', description: 'Shell-команда для выполнения' },
          cwd: { type: 'string', description: 'Рабочий каталог (необязательно)' },
          timeout_sec: { type: 'number', description: 'Таймаут в секундах (по умолчанию 60, максимум 600)' },
        },
        required: ['server', 'command'],
      },
      requiresApproval: true,
      source: 'ssh',
      execute: async (args) => {
        const s = resolveServer(cfg, args.server);
        const timeout = Math.min(Math.max(Number(args.timeout_sec) || 60, 5), 600) * 1000;
        return ssh.execFormatted(s, String(args.command), { cwd: args.cwd || s.defaultDir || undefined, timeoutMs: timeout });
      },
    });
    add({
      name: 'ssh_list_dir',
      title: 'Список файлов на сервере',
      description: 'Показывает содержимое каталога на удалённом сервере (через SFTP). Путь может быть относительным (от рабочего каталога сервера), с ~ или абсолютным.',
      parameters: { type: 'object', properties: { server: serverParam, path: { type: 'string', description: 'Путь к каталогу, по умолчанию рабочий каталог' } }, required: ['server'] },
      requiresApproval: false,
      source: 'ssh',
      execute: async (args) => {
        const s = resolveServer(cfg, args.server);
        return ssh.formatDirListing(await ssh.listDir(s, args.path));
      },
    });
    add({
      name: 'ssh_read_file',
      title: 'Чтение файла на сервере',
      description: 'Читает текстовый файл с удалённого сервера (SFTP), до 300 КБ.',
      parameters: { type: 'object', properties: { server: serverParam, path: { type: 'string', description: 'Путь к файлу' }, max_bytes: { type: 'number', description: 'Максимум байт (по умолчанию 300000)' } }, required: ['server', 'path'] },
      requiresApproval: false,
      source: 'ssh',
      execute: async (args) => {
        const s = resolveServer(cfg, args.server);
        const r = await ssh.readRemoteFile(s, args.path, Math.min(Number(args.max_bytes) || 300000, 1000000));
        return `Файл ${r.path} (${r.size} байт${r.truncated ? ', обрезан' : ''}):\n${r.content}`;
      },
    });
    add({
      name: 'ssh_write_file',
      title: 'Запись файла на сервере',
      description: 'Создаёт или перезаписывает текстовый файл на удалённом сервере (SFTP). Родительские каталоги создаются автоматически.',
      parameters: { type: 'object', properties: { server: serverParam, path: { type: 'string', description: 'Путь к файлу' }, content: { type: 'string', description: 'Полное содержимое файла' } }, required: ['server', 'path', 'content'] },
      requiresApproval: true,
      source: 'ssh',
      execute: async (args) => {
        const s = resolveServer(cfg, args.server);
        const r = await ssh.writeRemoteFile(s, args.path, String(args.content ?? ''));
        return `Записано ${r.bytes} байт в ${r.path}`;
      },
    });
  }

  // ----- Агенты и саморасширение -----
  const agents = cfg.agents || [];
  const saveCfg = () => { try { cfg._save?.(); } catch { /* ignore */ } };
  add({
    name: 'agents_list',
    title: 'Список агентов',
    description: 'Показывает всех агентов (профили): базовых («ИИ», «Руководитель») и созданных. Используй перед назначением или созданием агента.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    requiresApproval: false,
    source: 'agents',
    execute: async () => agents.length
      ? agents.map((a) => `- ${a.name} (id: ${a.id}): ${String(a.profile || '').slice(0, 300).replace(/\n/g, ' ')}`).join('\n')
      : 'Агентов нет.',
  });
  add({
    name: 'agent_create',
    title: 'Создать агента',
    description: 'Создаёт специализированного агента с собственным профилем (роль, стиль, правила). Используй для специализации: Кодер, Тестировщик, Аналитик и т.п. Созданный агент появится у пользователя на вкладке «Агенты».',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Короткое имя агента, например «Кодер»' },
        profile: { type: 'string', description: 'Системный промпт агента: роль, правила, стиль работы' },
      },
      required: ['name', 'profile'],
    },
    requiresApproval: true,
    source: 'agents',
    execute: async (args) => {
      const name = String(args.name || '').trim().slice(0, 80);
      const profile = String(args.profile || '').slice(0, 8000);
      if (!name || !profile) throw new Error('Укажите name и profile');
      const id = 'agent_' + uid();
      agents.push({ id, name, profile });
      saveCfg();
      return `Агент «${name}» создан (${id}). Он появился у пользователя на вкладке «Агенты». Назначить его текущему чату можно инструментом agent_set.`;
    },
  });
  add({
    name: 'agent_set',
    title: 'Назначить агента чату',
    description: 'Назначает агента текущему чату: его профиль становится системным промптом всех следующих ответов. Так ты передаёшь специализацию: например, после делегирования «Кодеру» чат отвечает в его стиле.',
    parameters: {
      type: 'object',
      properties: { name: { type: 'string', description: 'Имя или id агента, например «Кодер»' } },
      required: ['name'],
    },
    requiresApproval: false,
    source: 'agents',
    execute: async (args, ctx) => {
      if (!ctx?.conv) return 'Нет текущего чата.';
      const ref = String(args.name || '').trim().toLowerCase();
      const a = agents.find((x) => x.id === ref || (x.name || '').toLowerCase() === ref);
      if (!a) return `Агент «${args.name}» не найден. Доступны: ${agents.map((x) => x.name).join(', ') || '—'}. Список: agents_list.`;
      ctx.conv.agentId = a.id;
      try { ctx.saveConversation?.(ctx.conv); } catch { /* ignore */ }
      return `Агент «${a.name}» назначен на этот чат. Все следующие ответы следуют его профилю.`;
    },
  });
  add({
    name: 'plugin_create',
    title: 'Написать плагин для себя',
    description: 'Создаёт JS-плагин с новыми инструментами для самого себя (файл в plugins/ на сервере, сразу активен). Формат: export default { tools: [{ name, description, parameters, requiresApproval, handler(args, ctx) }] }. handler — async-функция, возвращает строку. ctx: workspaceDir, getConfig(), log().',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Имя файла плагина латиницей, например "weather" или "code-review"' },
        code: { type: 'string', description: 'Полный JS-код плагина (ES-модуль, export default {...})' },
      },
      required: ['id', 'code'],
    },
    requiresApproval: true,
    source: 'plugins',
    execute: async (args, ctx) => {
      if (!ctx?.plugins) return 'Менеджер плагинов недоступен.';
      const list = await ctx.plugins.create(String(args.id || ''), String(args.code || ''));
      const p = list.find((x) => x.id === String(args.id));
      saveCfg();
      return `Плагин «${args.id}» создан и активен${p?.error ? `, но с ошибкой: ${p.error}` : `. Инструменты: ${(p?.tools || []).map((t) => t.name).join(', ') || 'нет'}. Новые инструменты появятся на следующем шаге.`}`;
    },
  });

  // ----- MCP -----
  let hasMcpResources = false;
  for (const server of cfg.mcpServers || []) {
    if (server.enabled === false) continue;
    const st = mcp.statusOf(server.id);
    if (st.status !== 'connected') continue;
    if (st.resources?.length) hasMcpResources = true;
    for (const t of st.tools || []) {
      add({
        name: `mcp_${server.id}_${t.name}`,
        title: `${server.name || server.id}: ${t.name}`,
        description: `[MCP-сервер ${server.name || server.id}] ${t.description || t.name}`,
        parameters: t.inputSchema || { type: 'object', properties: {} },
        requiresApproval: server.autoApprove === true ? false : true,
        source: 'mcp',
        execute: async (args) => {
          const res = await mcp.callTool(server.id, t.name, args || {});
          if (res.isError) throw new Error(res.text || 'Ошибка MCP-инструмента');
          return res.text || '(пустой результат)';
        },
      });
    }
  }
  if (hasMcpResources) {
    add({
      name: 'mcp_list_resources',
      title: 'Ресурсы MCP',
      description: 'Список ресурсов (файлов, документов, данных), доступных через подключённые MCP-серверы.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      requiresApproval: false,
      source: 'mcp',
      execute: async () => {
        const lines = [];
        for (const server of cfg.mcpServers || []) {
          const st = mcp.statusOf(server.id);
          for (const r of st.resources || []) lines.push(`- сервер: ${server.id} | uri: ${r.uri} | ${r.name}${r.description ? ` — ${r.description}` : ''}`);
        }
        return lines.join('\n') || 'Ресурсов нет.';
      },
    });
    add({
      name: 'mcp_read_resource',
      title: 'Чтение ресурса MCP',
      description: 'Читает ресурс MCP-сервера по URI (см. mcp_list_resources).',
      parameters: { type: 'object', properties: { server: { type: 'string', description: 'ID MCP-сервера' }, uri: { type: 'string', description: 'URI ресурса' } }, required: ['server', 'uri'] },
      requiresApproval: false,
      source: 'mcp',
      execute: async (args) => mcp.readResource(args.server, String(args.uri)),
    });
  }

  // ----- Плагины -----
  for (const plugin of plugins.activePlugins()) {
    for (const t of plugin.tools || []) {
      add({
        name: `plugin_${plugin.id}_${t.name}`,
        title: `${plugin.name}: ${t.name}`,
        description: `[Плагин ${plugin.name}] ${t.description || t.name}`,
        parameters: t.parameters || { type: 'object', properties: {} },
        requiresApproval: t.requiresApproval !== false,
        source: 'plugin',
        execute: async (args) => {
          const out = await t.handler(args || {}, {
            workspaceDir: cfg._workspaceDir,
            settings: cfg.settings,
            getConfig: () => cfg,
            log: (...a) => console.log(`[plugin:${plugin.id}:${t.name}]`, ...a),
          });
          if (typeof out === 'string') return out;
          if (out === undefined || out === null) return '(готово)';
          return JSON.stringify(out, null, 2);
        },
      });
    }
  }

  return { tools, byName: new Map(tools.map((t) => [t.name, t])) };
}

/** Для передачи модели: без служебных полей. */
export function toolsForLLM(tools) {
  return tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters }));
}
