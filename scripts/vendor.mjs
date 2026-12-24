// Копирует браузерные библиотеки из node_modules в public/vendor (чтобы приложение работало офлайн).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'vendor');
fs.mkdirSync(out, { recursive: true });

const files = [
  ['node_modules/marked/lib/marked.esm.js', 'marked.esm.js'],
  ['node_modules/dompurify/dist/purify.min.js', 'purify.min.js'],
  ['node_modules/@highlightjs/cdn-assets/highlight.min.js', 'highlight.min.js'],
  ['node_modules/@highlightjs/cdn-assets/styles/github-dark.min.css', 'hljs-github-dark.min.css'],
  ['node_modules/@highlightjs/cdn-assets/styles/github.min.css', 'hljs-github.min.css'],
  ['node_modules/xterm/lib/xterm.js', 'xterm.js'],
  ['node_modules/xterm/css/xterm.css', 'xterm.css'],
  ['node_modules/xterm-addon-fit/lib/xterm-addon-fit.js', 'xterm-addon-fit.js'],
];

for (const [src, dst] of files) {
  const from = path.join(root, src);
  if (!fs.existsSync(from)) { console.error('НЕ НАЙДЕНО:', src); process.exitCode = 1; continue; }
  fs.copyFileSync(from, path.join(out, dst));
  console.log('vendor ←', dst);
}
