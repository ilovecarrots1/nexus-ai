// Плагин: загрузка веб-страниц и поиск в интернете (без API-ключей).
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function decodeEntities(s) {
  return String(s)
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function htmlToText(html) {
  const title = decodeEntities((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').trim();
  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|h[1-6]|li|tr|pre|blockquote)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, ' ');
  body = decodeEntities(body).replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();
  return { title, text: body };
}

function parseDuckDuckGo(html) {
  const results = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<div[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>)?/gi;
  let m;
  while ((m = re.exec(html)) && results.length < 10) {
    let url = decodeEntities(m[1]);
    try {
      const u = new URL(url, 'https://duckduckgo.com');
      const uddg = u.searchParams.get('uddg');
      if (uddg) url = decodeURIComponent(uddg);
    } catch { /* оставляем как есть */ }
    results.push({ url, title: decodeEntities(m[2].replace(/<[^>]+>/g, '')).trim(), snippet: decodeEntities((m[3] || m[4] || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() });
  }
  return results;
}

export default {
  name: 'Веб-инструменты',
  description: 'Загрузка веб-страниц и поиск в интернете (DuckDuckGo), без API-ключей.',
  version: '1.0.0',
  author: 'Nexus',
  tools: [
    {
      name: 'web_fetch',
      description: 'Загружает веб-страницу по URL и возвращает её заголовок и текст (HTML очищается от разметки). Для JSON/текста возвращает содержимое как есть.',
      parameters: { type: 'object', properties: { url: { type: 'string', description: 'Полный URL (http:// или https://)' }, max_chars: { type: 'number', description: 'Максимум символов (по умолчанию 15000)' } }, required: ['url'] },
      requiresApproval: false,
      handler: async (args) => {
        const url = String(args.url || '');
        if (!/^https?:\/\//i.test(url)) throw new Error('URL должен начинаться с http:// или https://');
        const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/json,text/plain,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
        const type = res.headers.get('content-type') || '';
        const max = Math.min(Math.max(Number(args.max_chars) || 15000, 500), 40000);
        const raw = (await res.text()).slice(0, max * 4);
        if (!res.ok) return `HTTP ${res.status} ${res.statusText}\n${raw.slice(0, 1000)}`;
        if (/json|text\/plain|text\/markdown|xml|javascript/i.test(type)) {
          return `URL: ${res.url}\nТип: ${type}\n\n${raw.slice(0, max)}`;
        }
        const { title, text } = htmlToText(raw);
        return `URL: ${res.url}\nЗаголовок: ${title || '(нет)'}\n\n${text.slice(0, max)}${text.length > max ? '\n…(обрезано)' : ''}`;
      },
    },
    {
      name: 'web_search',
      description: 'Ищет информацию в интернете через DuckDuckGo и возвращает список результатов (заголовок, URL, краткое описание). Используй вместе с web_fetch, чтобы прочитать найденные страницы.',
      parameters: { type: 'object', properties: { query: { type: 'string', description: 'Поисковый запрос' }, max_results: { type: 'number', description: 'Количество результатов (1–10)' } }, required: ['query'] },
      requiresApproval: false,
      handler: async (args) => {
        const q = String(args.query || '').trim();
        if (!q) throw new Error('Пустой запрос');
        const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': UA, 'Accept-Language': 'ru,en;q=0.8' }, signal: AbortSignal.timeout(20000) });
        if (!res.ok) return `Поиск недоступен: HTTP ${res.status}`;
        const html = await res.text();
        const results = parseDuckDuckGo(html).slice(0, Math.min(Math.max(Number(args.max_results) || 5, 1), 10));
        if (!results.length) {
          if (/captcha|anomaly|robot/i.test(html)) return 'Поисковик временно ограничил запросы (капча). Попробуй позже или используй web_fetch с известным URL.';
          return 'Ничего не найдено.';
        }
        return results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.url}${r.snippet ? `\n   ${r.snippet}` : ''}`).join('\n');
      },
    },
  ],
};
