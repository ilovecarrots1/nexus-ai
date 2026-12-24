// Минимальный распаковщик ZIP без внешних зависимостей: центральный каталог + zlib.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;
const JUNK = ['node_modules/', '.git/', '__MACOSX/', '.DS_Store', 'Thumbs.db'];

function findEocd(buf) {
  const min = Math.max(0, buf.length - 66000);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  throw new Error('Это не ZIP-архив (не найден центральный каталог)');
}

export function listZipEntries(buf) {
  const eocd = findEocd(buf);
  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const entries = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== CEN_SIG) break;
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const lfhOffset = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    entries.push({ name, method, compSize, lfhOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  if (!entries.length) throw new Error('Пустой ZIP-архив');
  return entries;
}

function readEntryData(buf, entry) {
  const p = entry.lfhOffset;
  if (buf.readUInt32LE(p) !== LFH_SIG) throw new Error(`Повреждён ZIP: запись «${entry.name}»`);
  const nameLen = buf.readUInt16LE(p + 26);
  const extraLen = buf.readUInt16LE(p + 28);
  const dataStart = p + 30 + nameLen + extraLen;
  const raw = buf.slice(dataStart, dataStart + entry.compSize);
  if (entry.method === 0) return raw;               // store
  if (entry.method === 8) return zlib.inflateRawSync(raw); // deflate
  throw new Error(`Неподдерживаемый метод сжатия в «${entry.name}»`);
}

const normalize = (name) => name.replace(/\\/g, '/').replace(/^\/+/, '');

// Если почти все файлы лежат под одним корнем (project/src/…), срезаем его,
// чтобы проект распаковался прямо в целевую папку.
function commonRoot(entries) {
  const files = entries.filter((e) => {
    const n = normalize(e.name);
    return n && !n.endsWith('/');
  });
  const counts = new Map();
  for (const e of files) {
    const n = normalize(e.name);
    const top = n.includes('/') ? n.split('/')[0] + '/' : '';
    if (top) counts.set(top, (counts.get(top) || 0) + 1);
  }
  for (const [top, c] of counts) {
    if (c >= Math.ceil(files.length * 0.8)) return top;
  }
  return '';
}

export function unzipTo(buf, targetDir, { maxFiles = 6000, maxTotalBytes = 300 * 1024 * 1024, maxFileBytes = 100 * 1024 * 1024 } = {}) {
  const entries = listZipEntries(buf);
  if (entries.length > maxFiles) throw new Error(`Слишком много файлов в архиве (${entries.length}, максимум ${maxFiles})`);
  const root = commonRoot(entries);

  let total = 0;
  const files = [];
  for (const e of entries) {
    const name = normalize(e.name);
    if (!name || name.endsWith('/')) continue;
    if (JUNK.some((j) => name.includes(j))) continue;
    if (name.split('/').some((seg) => !seg || seg === '.' || seg === '..')) {
      throw new Error(`Небезопасный путь в архиве: «${e.name}»`);
    }
    const rel = root && name.startsWith(root) ? name.slice(root.length) : name;
    if (!rel) continue;

    const data = readEntryData(buf, e);
    if (data.length > maxFileBytes) throw new Error(`Файл «${rel}» больше ${Math.round(maxFileBytes / 1048576)} МБ`);
    total += data.length;
    if (total > maxTotalBytes) throw new Error('Распакованный проект больше 300 МБ — слишком большой');

    const abs = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, data);
    files.push({ rel, size: data.length });
  }
  if (!files.length) throw new Error('В архиве нет подходящих файлов');
  return { files, rootStripped: root };
}
