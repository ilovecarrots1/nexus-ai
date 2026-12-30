// Единый реестр инструментов для агентного режима: SSH, MCP, плагины, агенты.
import * as ssh from './ssh.js';
import * as device from './device.js';
import { searchConversations } from './store.js';
import { uid, saveConfig } from './config.js';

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
          label: { type: 'string', description: 'Короткое имя процесса для статуса в UI (например: «Сборка APK», «Проверка логов»)' },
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

  // ----- Веб-поиск и чтение страниц (для всех агентов) -----
  const ws = cfg.settings?.webSearch || {};
  add({
    name: 'web_search',
    title: 'Поиск в интернете',
    description: 'Ищет в интернете по запросу и возвращает результаты (заголовок, ссылка, сниппет): свежие статьи из Google News, факты из Википедии, решения со StackOverflow. Можно подключить Brave API или SearXNG в настройках. Для чтения найденной страницы используй web_fetch.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Поисковый запрос' },
        count: { type: 'number', description: 'Сколько результатов вернуть (по умолчанию 6, максимум 10)' },
      },
      required: ['query'],
    },
    requiresApproval: false,
    source: 'tool',
    execute: async (args) => {
      const query = String(args.query || '').trim().slice(0, 400);
      if (!query) return 'Укажите query.';
      const count = Math.max(1, Math.min(10, Number(args.count) || 6));
      const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
      let items = [];
      try {
        if (ws.provider === 'brave' && ws.braveApiKey) {
          const r = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${count}`, {
            headers: { 'Accept': 'application/json', 'X-Subscription-Token': String(ws.braveApiKey) }, signal: AbortSignal.timeout(15000),
          });
          if (!r.ok) throw new Error(`Brave API ${r.status}`);
          const j = await r.json();
          items = (j.web?.results || []).slice(0, count).map((x) => ({ title: x.title, url: x.url, snippet: x.description || '' }));
        } else if (ws.provider === 'searxng' && ws.searxngUrl) {
          const base = String(ws.searxngUrl).replace(/\/+$/, '');
          const r = await fetch(`${base}/search?q=${encodeURIComponent(query)}&format=json`, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(15000) });
          if (!r.ok) throw new Error(`SearXNG ${r.status}`);
          const j = await r.json();
          items = (j.results || []).slice(0, count).map((x) => ({ title: x.title, url: x.url, snippet: x.content || '' }));
        } else {
          // Авто-режим без ключа: Google News RSS + Википедия + StackOverflow.
          // Датацентровые IP блочат обычные поисковики (DDG/Bing/Google HTML отдают
          // анти-бот страницы), поэтому используем открытые API с реальными данными.
          const dec = (s) => String(s || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
            .replace(/\s+/g, ' ').trim();
          const jobs = [];
          // 1) Google News RSS — свежие статьи по теме
          jobs.push((async () => {
            try {
              const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ru&gl=RU&ceid=RU:ru`, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(12000) });
              const xml = await r.text();
              const out = [];
              let m; const re = /<item>([\s\S]*?)<\/item>/g;
              while ((m = re.exec(xml)) && out.length < count) {
                const t = /<title>([\s\S]*?)<\/title>/.exec(m[1]);
                const l = /<link>([\s\S]*?)<\/link>/.exec(m[1]);
                const src = /<source[^>]+url="([^"]+)"/.exec(m[1]); // прямой адрес статьи
                const d = /<pubDate>([\s\S]*?)<\/pubDate>/.exec(m[1]);
                if (l?.[1]) out.push({
                  title: dec(t?.[1] || ''),
                  url: (src?.[1] || l[1]).trim(),
                  snippet: `Свежая публикация${d?.[1] ? ` (${d[1].trim().slice(5, 16)})` : ''}`,
                });
              }
              return out;
            } catch { return []; }
          })());
          // 2) Википедия (ru + en) — энциклопедические факты.
          // Wikimedia блочит браузерные UA с датацентров по рейту — шлём описательный
          const uaWiki = 'AstralAI/1.1 (+https://github.com/ilovecarrots1/nexus-ai; web_search tool)';
          for (const lang of ['ru', 'en']) {
            jobs.push((async () => {
              try {
                const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=3&utf8=1`, {
                  headers: { 'User-Agent': uaWiki }, signal: AbortSignal.timeout(10000),
                });
                const j = await r.json();
                return (j.query?.search || []).map((x) => ({
                  title: `${x.title} — Википедия (${lang})`,
                  url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(x.title).replace(/ /g, '_'))}`,
                  snippet: dec(x.snippet || ''),
                }));
              } catch { return []; }
            })());
          }
          // 3) StackOverflow — технические вопросы и решения
          jobs.push((async () => {
            try {
              const r = await fetch(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(query)}&site=stackoverflow&pagesize=${Math.min(count, 5)}`, {
                headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(10000),
              });
              const j = await r.json();
              return (j.items || []).map((x) => ({
                title: x.title,
                url: x.link,
                snippet: `StackOverflow · теги: ${(x.tags || []).join(', ')}`.replace(/, $/, ''),
              }));
            } catch { return []; }
          })());
          const settled = await Promise.allSettled(jobs);
          // по группе на источник — round-robin перемешивание для разнообразия
          const bySource = settled
            .filter((s) => s.status === 'fulfilled' && Array.isArray(s.value) && s.value.length)
            .map((s) => s.value);
          while (items.length < count && bySource.some((a) => a.length)) {
            for (const src of bySource) {
              const next = src.shift();
              if (next && items.length < count) items.push(next);
            }
          }
        }
      } catch (e) {
        return `Поиск не удался: ${String(e.message || e)}. Проверьте сеть/настройки веб-поиска.`;
      }
      if (!items.length) return `По запросу «${query}» ничего не найдено.`;
      return items.map((x, i) => `${i + 1}. ${x.title}\n   ${x.url}\n   ${x.snippet}`).join('\n');
    },
  });
  add({
    name: 'web_fetch',
    title: 'Открыть веб-страницу',
    description: 'Загружает веб-страницу по URL и возвращает её текст (без HTML-разметки). Используй после web_search, чтобы прочитать найденную статью или документацию.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Адрес страницы, http:// или https://' } },
      required: ['url'],
    },
    requiresApproval: false,
    source: 'tool',
    execute: async (args) => {
      const raw = String(args.url || '').trim();
      let u;
      try { u = new URL(raw); } catch { return 'Укажите корректный URL (http:// или https://).'; }
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'Поддерживаются только http и https.';
      try {
        const r = await fetch(u, {
          headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept': 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5' },
          redirect: 'follow', signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) return `Сервер ответил ${r.status}.`;
        const type = r.headers.get('content-type') || '';
        if (!/text\/|json|xml/.test(type)) return `Не текстовый контент (${type || 'неизвестный тип'}).`;
        const buf = await r.arrayBuffer();
        const text = new TextDecoder('utf-8').decode(buf.slice(0, 2 * 1024 * 1024));
        const plain = String(text)
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
          .replace(/<!--[\s\S]*?-->/g, ' ')
          .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, '\n')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
          .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n\s*\n\s*\n+/g, '\n\n')
          .trim();
        if (!plain) return 'Страница пуста или не содержит читаемого текста.';
        return plain.length > 9000 ? plain.slice(0, 9000) + '\n…[текст обрезан]' : plain;
      } catch (e) {
        return `Не удалось загрузить страницу: ${String(e.message || e)}`;
      }
    },
  });

  // ----- Управление Android-устройством (мост APK, root/shell) -----
  if (cfg.settings?.deviceControlEnabled !== false) {
    add({
      name: 'device_info',
      title: 'Android-устройство: информация',
      description: 'Показывает зарегистрированные Android-устройства пользователя (модель, версия Android, наличие root, онлайн-статус). Вызывай перед device_exec, чтобы узнать id устройства или проверить связь.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      requiresApproval: false,
      source: 'device',
      execute: async () => {
        const list = device.listDevices();
        if (!list.length) return 'Нет зарегистрированных Android-устройств. Установите APK Astral, подключитесь к этому серверу и включите «Настройки → Устройство → Фоновый мост».';
        return list.map((d) => `- id: ${d.id} | ${d.manufacturer ? d.manufacturer + ' ' : ''}${d.model || d.name} | Android ${d.android || '?'} (SDK ${d.sdk || '?'}) | root: ${d.root === true ? 'да' : d.root === false ? 'нет' : 'неизвестно'} | ${d.online ? 'онлайн' : 'офлайн (последний раз ' + new Date(d.lastSeen || d.registeredAt || Date.now()).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' }) + ' МСК)'}`).join('\n');
      },
    });
    add({
      name: 'device_exec',
      title: 'Команда на Android-устройстве',
      description: 'Выполняет shell-команду на Android-устройстве пользователя через мост APK. По умолчанию от имени root (su -c), если на устройстве есть root; иначе можно указать root=false. Возвращает код выхода, stdout и stderr. Подходит для управления телефоном: файлы, пакеты, настройки, перезагрузка, съёмка, ввод и т.п.',
      parameters: {
        type: 'object',
        properties: {
          device: { type: 'string', description: 'ID или имя устройства (необязательно — если оно одно онлайн)' },
          command: { type: 'string', description: 'Shell-команда для выполнения на Android' },
          label: { type: 'string', description: 'Короткое имя процесса для статуса в UI (например: «Установка APK», «Проверка логов»)' },
          root: { type: 'boolean', description: 'Выполнить через root (su -c). По умолчанию true' },
          timeout_sec: { type: 'number', description: 'Таймаут в секундах (по умолчанию 30, максимум 300)' },
        },
        required: ['command'],
      },
      requiresApproval: true,
      source: 'device',
      execute: async (args, ctx) => {
        if (cfg.settings?.deviceControlEnabled === false) throw new Error('Управление Android-устройством отключено в настройках');
        if (args.root === true && cfg.settings?.deviceRootRequired === true) { /* noop */ }
        const timeoutSec = Math.max(1, Math.min(300, Number(args.timeout_sec) || 30));
        const cmd = device.enqueueCommand({
          deviceId: args.device || null,
          command: String(args.command || ''),
          root: args.root !== false,
          timeoutSec,
          source: 'agent',
          conversationId: ctx?.conv?.id || null,
        });
        const final = await device.waitForResult(cmd.id, { timeoutMs: (timeoutSec + 10) * 1000 });
        const c = final || cmd;
        const lines = [`Команда #${c.id} · устройство ${c.deviceId} · статус: ${c.status}${c.exitCode !== null && c.exitCode !== undefined ? ` · код выхода: ${c.exitCode}` : ''}${c.durationMs != null ? ` · ${c.durationMs} мс` : ''}`];
        if (c.timedOut) lines.push('⚠️ Команда не завершилась за отведённый таймаут (или устройство не ответило вовремя).');
        if (c.error) lines.push(`Ошибка: ${c.error}`);
        if (c.stdout) lines.push(`--- stdout ---\n${String(c.stdout).slice(0, 20000)}`);
        if (c.stderr) lines.push(`--- stderr ---\n${String(c.stderr).slice(0, 8000)}`);
        if (!c.stdout && !c.stderr && !c.error) lines.push('(пустой вывод)');
        return lines.join('\n');
      },
    });
  }

  // ----- Долговременная память -----
  if (cfg.settings?.memoryEnabled !== false) {
    const liveCfg = (ctx) => { try { return ctx?.getConfig?.() || cfg; } catch { return cfg; } };
    add({
      name: 'memory_list',
      title: 'Долговременная память',
      description: 'Показывает сохранённые факты и предпочтения пользователя из долговременной памяти.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      requiresApproval: false,
      source: 'memory',
      execute: async (args, ctx) => {
        const mem = liveCfg(ctx).memories || [];
        if (!mem.length) return 'Память пуста.';
        return mem.map((m) => `- [${m.id}] ${m.text}`).join('\n');
      },
    });
    add({
      name: 'memory_save',
      title: 'Запомнить факт',
      description: 'Сохраняет важный факт о пользователе или его предпочтениях в долговременную память. Используй для стабильных сведений (имя, стиль общения, технологии, проекты), а не для временного контекста.',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string', description: 'Краткий факт для запоминания' } },
        required: ['text'],
      },
      requiresApproval: false,
      source: 'memory',
      execute: async (args, ctx) => {
        const c = liveCfg(ctx);
        const text = String(args.text || '').replace(/\s+/g, ' ').trim().slice(0, 800);
        if (!text) throw new Error('Укажите text');
        c.memories = Array.isArray(c.memories) ? c.memories : [];
        const dup = c.memories.find((m) => String(m.text || '').toLowerCase() === text.toLowerCase());
        if (dup) return `Уже сохранено в памяти (${dup.id}).`;
        if (c.memories.length >= 200) throw new Error('Память переполнена (200 записей) — попросите пользователя удалить лишнее в настройках.');
        const item = { id: 'mem_' + uid(), text, createdAt: new Date().toISOString(), source: 'agent' };
        c.memories.push(item);
        try { cfg._save?.(); } catch { /* ignore */ }
        return `Сохранено в память (${item.id}): ${text}`;
      },
    });
    add({
      name: 'memory_delete',
      title: 'Забыть факт',
      description: 'Удаляет запись из долговременной памяти по id или по тексту (частичное совпадение).',
      parameters: {
        type: 'object',
        properties: { id: { type: 'string', description: 'ID записи (необязательно)' }, query: { type: 'string', description: 'Текст или часть текста для удаления' } },
      },
      requiresApproval: false,
      source: 'memory',
      execute: async (args, ctx) => {
        const c = liveCfg(ctx);
        if (!Array.isArray(c.memories)) c.memories = [];
        const id = String(args.id || '').trim();
        const q = String(args.query || '').trim().toLowerCase();
        if (!id && !q) throw new Error('Укажите id или query');
        const before = c.memories.length;
        for (let i = c.memories.length - 1; i >= 0; i--) {
          const m = c.memories[i];
          if ((id && m.id === id) || (!id && q && String(m.text || '').toLowerCase().includes(q))) c.memories.splice(i, 1);
        }
        const removed = before - c.memories.length;
        if (!removed) return 'Ничего не найдено для удаления.';
        try { (c._save || saveConfig)(); } catch { /* ignore */ }
        return `Удалено записей из памяти: ${removed}`;
      },
    });
  }

  // ----- История чатов -----
  add({
    name: 'chat_search',
    title: 'Поиск по истории чатов',
    description: 'Полнотекстовый поиск по прошлым диалогам пользователя. Возвращает id чатов, заголовки, найденные фрагменты и число совпадений.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Что искать' },
        limit: { type: 'number', description: 'Максимум результатов (по умолчанию 8)' },
      },
      required: ['query'],
    },
    requiresApproval: false,
    source: 'tool',
    execute: async (args) => {
      const q = String(args.query || '').trim();
      if (!q) return 'Укажите query.';
      const limit = Math.max(1, Math.min(20, Number(args.limit) || 8));
      const res = searchConversations(q, { limit });
      if (!res.length) return `По запросу «${q}» ничего не найдено в истории чатов.`;
      return res.map((r, i) => `${i + 1}. ${r.title} (id: ${r.id}, совпадений: ${r.matches})\n   ${r.match?.role === 'title' ? 'заголовок' : r.match?.role === 'user' ? 'пользователь' : 'ассистент'}: ${r.match?.snippet || ''}`).join('\n');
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
