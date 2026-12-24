// Единый реестр инструментов для агентного режима: SSH, MCP, плагины.
import * as ssh from './ssh.js';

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
