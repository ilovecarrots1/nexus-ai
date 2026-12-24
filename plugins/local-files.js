// Плагин: работа с файлами в локальной рабочей папке (workspace) с песочницей.
import fs from 'node:fs';
import path from 'node:path';

function safeResolve(root, p) {
  const target = path.resolve(root, String(p || '.').replace(/^~?\/?/, (m) => (m.startsWith('~') ? '' : m)));
  const rel = path.relative(root, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`Путь вне рабочей папки: ${p}`);
  return target;
}

function walk(dir, root, out = [], depth = 0) {
  if (depth > 6) return out;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (['node_modules', '.git', '.cache', 'dist', 'build'].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    const rel = path.relative(root, full);
    if (e.isDirectory()) { out.push({ rel, type: 'dir' }); walk(full, root, out, depth + 1); }
    else if (e.isFile()) out.push({ rel, type: 'file', size: fs.statSync(full).size });
  }
  return out;
}

export default {
  name: 'Локальные файлы',
  description: 'Чтение, запись и поиск файлов в рабочей папке Nexus (workspace). Песочница не выпускает за её пределы.',
  version: '1.0.0',
  author: 'Nexus',
  tools: [
    {
      name: 'list_files',
      description: 'Список файлов и папок в рабочей директории (рекурсивно, до 6 уровней вложенности).',
      parameters: { type: 'object', properties: { path: { type: 'string', description: 'Подпапка (необязательно)' } } },
      requiresApproval: false,
      handler: async (args, ctx) => {
        const root = ctx.workspaceDir;
        const dir = args.path ? safeResolve(root, args.path) : root;
        const items = walk(dir, root);
        if (!items.length) return 'Папка пуста.';
        return items.slice(0, 300).map((i) => `${i.type === 'dir' ? '[dir] ' : '      '}${i.rel}${i.type === 'file' ? ` (${i.size} б)` : ''}`).join('\n');
      },
    },
    {
      name: 'read_file',
      description: 'Прочитать текстовый файл из рабочей директории. Возвращает содержимое с нумерацией строк.',
      parameters: { type: 'object', properties: { path: { type: 'string', description: 'Путь относительно рабочей директории' }, offset: { type: 'number', description: 'С какой строки начать (с 1)' }, limit: { type: 'number', description: 'Сколько строк прочитать (по умолчанию 400)' } }, required: ['path'] },
      requiresApproval: false,
      handler: async (args, ctx) => {
        const file = safeResolve(ctx.workspaceDir, args.path);
        const st = fs.statSync(file);
        if (st.isDirectory()) throw new Error('Это папка, используйте list_files');
        if (st.size > 2 * 1024 * 1024) throw new Error('Файл больше 2 МБ');
        const lines = fs.readFileSync(file, 'utf8').split('\n');
        const offset = Math.max(1, Number(args.offset) || 1);
        const limit = Math.min(Math.max(1, Number(args.limit) || 400), 2000);
        const slice = lines.slice(offset - 1, offset - 1 + limit);
        const body = slice.map((l, i) => `${String(offset + i).padStart(4, ' ')}| ${l}`).join('\n');
        return `${file} (строк: ${lines.length})\n${body}${offset - 1 + limit < lines.length ? '\n…(файл продолжается)' : ''}`;
      },
    },
    {
      name: 'write_file',
      description: 'Создать или полностью перезаписать текстовый файл в рабочей директории (родительские папки создаются автоматически).',
      parameters: { type: 'object', properties: { path: { type: 'string', description: 'Путь относительно рабочей директории' }, content: { type: 'string', description: 'Полное содержимое файла' } }, required: ['path', 'content'] },
      requiresApproval: true,
      handler: async (args, ctx) => {
        const file = safeResolve(ctx.workspaceDir, args.path);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, String(args.content ?? ''), 'utf8');
        return `Записано ${Buffer.byteLength(String(args.content ?? ''))} байт в ${file}`;
      },
    },
    {
      name: 'edit_file',
      description: 'Заменить фрагмент текста в файле. Фрагмент old_text должен встречаться в файле ровно один раз.',
      parameters: { type: 'object', properties: { path: { type: 'string', description: 'Путь к файлу' }, old_text: { type: 'string', description: 'Точный текст, который нужно заменить' }, new_text: { type: 'string', description: 'Новый текст' } }, required: ['path', 'old_text', 'new_text'] },
      requiresApproval: true,
      handler: async (args, ctx) => {
        const file = safeResolve(ctx.workspaceDir, args.path);
        const text = fs.readFileSync(file, 'utf8');
        const oldText = String(args.old_text ?? '');
        if (!oldText) throw new Error('old_text пуст');
        const first = text.indexOf(oldText);
        if (first < 0) throw new Error('Фрагмент old_text не найден в файле');
        if (text.indexOf(oldText, first + oldText.length) >= 0) throw new Error('Фрагмент old_text встречается несколько раз — уточните контекст');
        const updated = text.slice(0, first) + String(args.new_text ?? '') + text.slice(first + oldText.length);
        fs.writeFileSync(file, updated, 'utf8');
        return `Файл ${file} обновлён (заменено ${oldText.length} → ${String(args.new_text ?? '').length} символов)`;
      },
    },
    {
      name: 'search_files',
      description: 'Поиск по именам и содержимому текстовых файлов в рабочей директории.',
      parameters: { type: 'object', properties: { query: { type: 'string', description: 'Строка или регулярное выражение' }, path: { type: 'string', description: 'Подпапка (необязательно)' }, case_sensitive: { type: 'boolean', description: 'Учитывать регистр (по умолчанию нет)' } }, required: ['query'] },
      requiresApproval: false,
      handler: async (args, ctx) => {
        const root = ctx.workspaceDir;
        const dir = args.path ? safeResolve(root, args.path) : root;
        let re;
        try { re = new RegExp(String(args.query), args.case_sensitive ? '' : 'i'); } catch { re = new RegExp(String(args.query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), args.case_sensitive ? '' : 'i'); }
        const results = [];
        for (const item of walk(dir, root)) {
          if (item.type !== 'file' || item.size > 1024 * 1024) continue;
          const full = path.join(root, item.rel);
          let text;
          try { text = fs.readFileSync(full, 'utf8'); } catch { continue; }
          if (text.includes('\u0000')) continue;
          const lines = text.split('\n');
          for (let i = 0; i < lines.length; i++) {
            if (re.test(lines[i])) {
              results.push(`${item.rel}:${i + 1}: ${lines[i].trim().slice(0, 240)}`);
              if (results.length >= 60) break;
            }
          }
          if (results.length >= 60) break;
        }
        return results.length ? results.join('\n') : 'Совпадений не найдено.';
      },
    },
  ],
};
