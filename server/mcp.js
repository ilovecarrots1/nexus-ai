// Менеджер MCP-серверов (Model Context Protocol): stdio, Streamable HTTP и SSE.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';

export class McpManager {
  constructor(getConfig) {
    this.getConfig = getConfig;
    this.entries = new Map(); // id -> { client, transport, status, error, tools, resources, prompts, connectedAt, stderr }
  }

  getServer(id) {
    return this.getConfig().mcpServers.find((s) => s.id === id) || null;
  }

  statusOf(id) {
    const e = this.entries.get(id);
    if (!e) return { id, status: 'disconnected', error: null, tools: [], resources: [], prompts: [], connectedAt: null };
    return {
      id,
      status: e.status,
      error: e.error || null,
      tools: e.tools || [],
      resources: e.resources || [],
      prompts: e.prompts || [],
      connectedAt: e.connectedAt || null,
      stderr: e.status === 'error' ? (e.stderr || '').slice(-1000) : undefined,
    };
  }

  allStatus() {
    const cfg = this.getConfig();
    const ids = new Set([...cfg.mcpServers.map((s) => s.id), ...this.entries.keys()]);
    return [...ids].map((id) => this.statusOf(id));
  }

  async connect(id) {
    const server = this.getServer(id);
    if (!server) throw new Error('MCP-сервер не найден');
    if (!server.enabled === false) { /* noop */ }
    await this.disconnect(id, true);

    const entry = { client: null, transport: null, status: 'connecting', error: null, tools: [], resources: [], prompts: [], connectedAt: null, stderr: '' };
    this.entries.set(id, entry);

    try {
      const transport = this.createTransport(server, entry);
      const client = new Client({ name: 'nexus-ai', version: '1.0.0' }, { capabilities: {} });
      entry.transport = transport;
      entry.client = client;

      const timeout = Number(server.timeout) || 30000;
      let timer;
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Таймаут подключения ${Math.round(timeout / 1000)} с`)), timeout);
      });
      try {
        await Promise.race([client.connect(transport), timeoutPromise]);
      } finally {
        clearTimeout(timer);
      }
      // Если за время подключения запись заменили (disconnect/повторный connect) — закрываем лишнее.
      if (this.entries.get(id) !== entry) {
        try { await client.close(); } catch { /* ignore */ }
        return this.statusOf(id);
      }

      client.onclose = () => {
        const cur = this.entries.get(id);
        if (cur === entry && cur.status === 'connected') {
          cur.status = 'disconnected';
          cur.error = 'Соединение закрыто сервером';
          cur.tools = [];
        }
      };
      client.onerror = (err) => {
        const cur = this.entries.get(id);
        if (cur === entry) cur.error = err?.message || String(err);
      };

      const toolsRes = await client.listTools();
      entry.tools = (toolsRes.tools || []).map((t) => ({ name: t.name, description: t.description || '', inputSchema: t.inputSchema || { type: 'object', properties: {} } }));
      try {
        const r = await client.listResources();
        entry.resources = (r.resources || []).map((x) => ({ uri: x.uri, name: x.name || x.uri, description: x.description || '', mimeType: x.mimeType || '' }));
      } catch { entry.resources = []; }
      try {
        const p = await client.listPrompts();
        entry.prompts = (p.prompts || []).map((x) => ({ name: x.name, description: x.description || '' }));
      } catch { entry.prompts = []; }

      entry.status = 'connected';
      entry.connectedAt = new Date().toISOString();
      entry.error = null;
      return this.statusOf(id);
    } catch (err) {
      entry.status = 'error';
      entry.error = err?.message || String(err);
      try { await entry.client?.close(); } catch { /* ignore */ }
      return this.statusOf(id);
    }
  }

  createTransport(server, entry) {
    const kind = server.transport || 'stdio';
    if (kind === 'stdio') {
      if (!server.command) throw new Error('Не указана команда запуска MCP-сервера');
      const env = {};
      for (const [k, v] of Object.entries(server.env || {})) {
        if (k && v !== '' && v !== undefined && v !== null) env[k] = String(v);
      }
      const transport = new StdioClientTransport({
        command: server.command,
        args: Array.isArray(server.args) ? server.args : [],
        env,
        cwd: server.cwd || undefined,
        stderr: 'pipe',
      });
      // Собираем stderr для диагностики
      const origStart = transport.start.bind(transport);
      transport.start = async () => {
        await origStart();
        if (transport.stderr) {
          transport.stderr.on('data', (chunk) => {
            entry.stderr = (entry.stderr + chunk.toString('utf8')).slice(-4000);
          });
          transport.stderr.on('error', () => {});
        }
      };
      return transport;
    }
    if (kind === 'sse') {
      if (!server.url) throw new Error('Не указан URL MCP-сервера');
      return new SSEClientTransport(new URL(server.url), {
        requestInit: { headers: server.headers || {} },
      });
    }
    if (!server.url) throw new Error('Не указан URL MCP-сервера');
    return new StreamableHTTPClientTransport(new URL(server.url), {
      requestInit: { headers: server.headers || {} },
    });
  }

  async disconnect(id, silent = false) {
    const e = this.entries.get(id);
    if (!e) return;
    this.entries.delete(id);
    e.status = 'disconnected';
    try { await e.client?.close(); } catch { /* ignore */ }
    try { await e.transport?.close(); } catch { /* ignore */ }
    if (!silent) void 0;
  }

  async reconnect(id) {
    return this.connect(id);
  }

  async remove(id) {
    await this.disconnect(id);
  }

  async ensureConnected(id) {
    const e = this.entries.get(id);
    if (e && e.status === 'connected') return e;
    await this.connect(id);
    const fresh = this.entries.get(id);
    if (!fresh || fresh.status !== 'connected') {
      const err = fresh?.error || 'не удалось подключиться';
      throw new Error(`MCP-сервер недоступен: ${err}${fresh?.stderr ? `\n${fresh.stderr.slice(-500)}` : ''}`);
    }
    return fresh;
  }

  async callTool(serverId, toolName, args) {
    const e = await this.ensureConnected(serverId);
    const res = await e.client.callTool({ name: toolName, arguments: args || {} }, undefined, { timeout: 180000 });
    return { text: formatToolResult(res), isError: Boolean(res.isError) };
  }

  async readResource(serverId, uri) {
    const e = await this.ensureConnected(serverId);
    const res = await e.client.readResource({ uri });
    const contents = res.contents || [];
    return contents.map((c) => {
      if (c.text !== undefined) return `[${c.uri}${c.mimeType ? ` (${c.mimeType})` : ''}]\n${c.text}`;
      if (c.blob) return `[${c.uri}: бинарные данные ${Math.round((c.blob.length * 3) / 4)} байт]`;
      return JSON.stringify(c);
    }).join('\n\n');
  }

  async startAuto() {
    const servers = this.getConfig().mcpServers || [];
    await Promise.allSettled(servers.filter((s) => s.enabled !== false && s.autoStart !== false).map((s) => this.connect(s.id)));
  }

  async stopAll() {
    await Promise.allSettled([...this.entries.keys()].map((id) => this.disconnect(id)));
  }
}

export function formatToolResult(res) {
  if (!res) return '';
  if (res.structuredContent && !res.content?.length) return JSON.stringify(res.structuredContent, null, 2);
  const content = res.content || [];
  const parts = [];
  for (const c of content) {
    if (c.type === 'text') parts.push(c.text ?? '');
    else if (c.type === 'image') parts.push(`[изображение ${c.mimeType || ''}, ${c.data ? Math.round((c.data.length * 3) / 4) : 0} байт]`);
    else if (c.type === 'audio') parts.push(`[аудио ${c.mimeType || ''}]`);
    else if (c.type === 'resource') {
      const r = c.resource || {};
      parts.push(r.text !== undefined ? `[ресурс ${r.uri || ''}]\n${r.text}` : `[ресурс ${r.uri || ''}: бинарные данные]`);
    } else if (c.type === 'resource_link') parts.push(`[ссылка на ресурс: ${c.uri || c.name || ''}]`);
    else parts.push(JSON.stringify(c));
  }
  return parts.join('\n');
}
