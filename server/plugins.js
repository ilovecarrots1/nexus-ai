// Загрузчик плагинов: любой .js/.mjs файл в папке plugins/ с default-экспортом.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export class PluginManager {
  constructor({ dir, getConfig, workspaceDir }) {
    this.dir = dir;
    this.getConfig = getConfig;
    this.workspaceDir = workspaceDir;
    this.loaded = new Map(); // id -> { meta, module }
    this.errors = new Map(); // id -> string
    fs.mkdirSync(dir, { recursive: true });
  }

  files() {
    if (!fs.existsSync(this.dir)) return [];
    return fs.readdirSync(this.dir).filter((f) => /\.(mjs|js|cjs)$/.test(f) && !f.startsWith('_') && !f.startsWith('.')).sort();
  }

  idFromFile(file) {
    return path.basename(file).replace(/\.(mjs|js|cjs)$/, '');
  }

  isEnabled(id) {
    const p = this.getConfig().plugins?.[id];
    return p?.enabled !== false;
  }

  async loadFile(file) {
    const id = this.idFromFile(file);
    try {
      const url = pathToFileURL(path.join(this.dir, file)).href + `?v=${Date.now()}-${Math.random()}`;
      const mod = await import(url);
      let def = mod.default ?? mod.plugin ?? null;
      if (typeof def === 'function') {
        def = await def({
          workspaceDir: this.workspaceDir,
          getConfig: this.getConfig,
          log: (...a) => console.log(`[plugin:${id}]`, ...a),
        });
      }
      if (!def || typeof def !== 'object') throw new Error('Плагин должен экспортировать объект (export default {...})');
      const tools = Array.isArray(def.tools) ? def.tools : [];
      for (const t of tools) {
        if (!t.name || typeof t.handler !== 'function') throw new Error(`Инструмент плагина должен иметь name и handler (${t.name || '?'})`);
      }
      this.loaded.set(id, { id, meta: { ...def, tools }, mod });
      this.errors.delete(id);
    } catch (e) {
      this.loaded.delete(id);
      this.errors.set(id, e?.stack || e?.message || String(e));
    }
  }

  async loadAll() {
    this.loaded.clear();
    this.errors.clear();
    const existing = new Set(this.files().map((f) => this.idFromFile(f)));
    for (const f of this.files()) await this.loadFile(f);
    // удаляем из конфига записи об удалённых плагинах
    const cfg = this.getConfig();
    let changed = false;
    for (const id of Object.keys(cfg.plugins || {})) {
      if (!existing.has(id)) { delete cfg.plugins[id]; changed = true; }
    }
    if (changed) cfg._dirty = true;
    return this.list();
  }

  async reload(id) {
    if (id) {
      const file = this.files().find((f) => this.idFromFile(f) === id);
      if (!file) throw new Error('Плагин не найден');
      await this.loadFile(file);
    } else {
      await this.loadAll();
    }
    return this.list();
  }

  setEnabled(id, enabled) {
    const cfg = this.getConfig();
    cfg.plugins = cfg.plugins || {};
    cfg.plugins[id] = { ...(cfg.plugins[id] || {}), enabled: Boolean(enabled) };
  }

  get(id) {
    return this.loaded.get(id) || null;
  }

  /** Удаляет файл плагина с диска (id строго соответствует имени файла без расширения). */
  async remove(id) {
    if (!/^[A-Za-z0-9._-]+$/.test(String(id || ''))) throw new Error('Некорректный идентификатор плагина');
    const file = this.files().find((f) => this.idFromFile(f) === id);
    if (!file) throw new Error('Плагин не найден');
    const full = path.join(this.dir, file);
    if (path.dirname(path.resolve(full)) !== path.resolve(this.dir)) throw new Error('Некорректный путь плагина');
    await fs.promises.unlink(full);
    const cfg = this.getConfig();
    if (cfg.plugins) delete cfg.plugins[id];
    await this.loadAll();
    return this.list();
  }

  /** Создаёт новый плагин из кода (для ИИ и редактора в UI). Имя файла — только латиница/цифры/-/_ . */
  async create(id, code) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(String(id || ''))) throw new Error('Имя плагина: латиница, цифры, - и _ (до 64 символов)');
    if (String(code || '').length > 512000) throw new Error('Код плагина слишком большой');
    const full = path.join(this.dir, `${id}.js`);
    if (path.dirname(path.resolve(full)) !== path.resolve(this.dir)) throw new Error('Некорректный путь плагина');
    await fs.promises.writeFile(full, String(code), 'utf8');
    await this.loadFile(`${id}.js`);
    const err = this.errors.get(id);
    if (err) {
      await fs.promises.unlink(full).catch(() => {});
      await this.loadAll();
      throw new Error(`Плагин не загрузился: ${String(err).slice(0, 400)}`);
    }
    const cfg = this.getConfig();
    cfg.plugins = cfg.plugins || {};
    cfg.plugins[id] = { ...(cfg.plugins[id] || {}), enabled: true };
    return this.list();
  }

  /** Читает код плагина с диска (для редактора). */
  async readCode(id) {
    if (!/^[A-Za-z0-9._-]+$/.test(String(id || ''))) throw new Error('Некорректный идентификатор плагина');
    const file = this.files().find((f) => this.idFromFile(f) === id);
    if (!file) throw new Error('Плагин не найден');
    return fs.promises.readFile(path.join(this.dir, file), 'utf8');
  }

  /** Список для UI (без секретов и функций). */
  list() {
    const ids = new Set([...this.files().map((f) => this.idFromFile(f)), ...this.loaded.keys(), ...this.errors.keys()]);
    return [...ids].sort().map((id) => {
      const p = this.loaded.get(id);
      if (!p) return { id, name: id, description: '', enabled: this.isEnabled(id), error: this.errors.get(id) || 'Не загружен', tools: [] };
      return {
        id,
        name: p.meta.name || id,
        description: p.meta.description || '',
        version: p.meta.version || '',
        author: p.meta.author || '',
        enabled: this.isEnabled(id),
        error: null,
        tools: p.meta.tools.map((t) => ({ name: t.name, description: t.description || '', requiresApproval: t.requiresApproval !== false })),
      };
    });
  }

  /** Активные инструменты для реестра инструментов. */
  activePlugins() {
    return [...this.loaded.values()].filter((p) => this.isEnabled(p.id)).map((p) => ({ id: p.id, name: p.meta.name || p.id, ...p.meta }));
  }
}
