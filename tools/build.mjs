#!/usr/bin/env node
// 唯一的构建脚本：content/posts/*.md -> blog/posts/*.html + blog/index.json + rss.xml + sitemap.xml
// 用法：npm run build
import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { SITE } from '../js/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'content', 'posts');
const OUT = path.join(ROOT, 'blog');
const POST_OUT = path.join(OUT, 'posts');

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stripTags = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function parseFrontMatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: raw };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 1 || line.trim().startsWith('#')) continue;
    const key = line.slice(0, i).trim();
    const val = line.slice(i + 1).trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      data[key] = val.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else {
      data[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { data, body: raw.slice(m[0].length) };
}

// 给 h2/h3 加锚点并收集目录
function withToc(html) {
  const toc = [];
  let n = 0;
  const out = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, level, inner) => {
    const id = `s-${++n}`;
    toc.push({ level: +level, text: stripTags(inner), id });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}

// 代码块包一层，加复制按钮
function wrapCode(html) {
  return html
    .replace(/<pre><code/g, '<div class="code"><button type="button" class="copy" data-copy>复制</button><pre><code')
    .replace(/<\/code><\/pre>/g, '</code></pre></div>');
}

const tpl = await readFile(path.join(ROOT, 'templates', 'post.html'), 'utf8');
const files = (await readdir(SRC)).filter(f => f.endsWith('.md'));
const posts = [];

for (const file of files) {
  const { data, body } = parseFrontMatter(await readFile(path.join(SRC, file), 'utf8'));
  const slug = file.replace(/\.md$/, '');
  const { html, toc } = withToc(wrapCode(marked.parse(body)));
  const text = stripTags(html);
  posts.push({
    slug,
    title: data.title || slug,
    date: data.date || new Date().toISOString().slice(0, 10),
    tags: Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : [],
    summary: data.summary || text.slice(0, 90),
    read: Math.max(1, Math.round(text.length / 400)),
    snippet: text.slice(0, 300),
    content: html,
    toc,
  });
}

posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

await rm(POST_OUT, { recursive: true, force: true });
await mkdir(POST_OUT, { recursive: true });

const fill = (tplStr, map) => tplStr.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in map ? map[k] : m));

for (const [i, p] of posts.entries()) {
  const newer = posts[i - 1];
  const older = posts[i + 1];
  const url = `/blog/posts/${p.slug}.html`;
  const html = fill(tpl, {
    TITLE: esc(p.title),
    DESC: esc(p.summary),
    SITE_NAME: esc(SITE.name),
    CANONICAL: `${SITE.url}${url}`,
    DATE: p.date,
    DATE_ISO: p.date,
    READ: String(p.read),
    TAGS: p.tags.length ? p.tags.map(t => `<a class="tag" href="/blog/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('') : '<span class="muted">未分类</span>',
    CONTENT: p.content,
    TOC: p.toc.length
      ? `<ol>${p.toc.map(t => `<li class="lv${t.level}"><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ol>`
      : '<p class="muted">这篇很短，不需要目录。</p>',
    PREV: newer ? `<a class="btn ghost" href="/blog/posts/${newer.slug}.html">上一篇：${esc(newer.title)}</a>` : '',
    NEXT: older ? `<a class="btn ghost" href="/blog/posts/${older.slug}.html">下一篇：${esc(older.title)}</a>` : '',
  });
  await writeFile(path.join(POST_OUT, `${p.slug}.html`), html);
}

const index = posts.map(({ slug, title, date, tags, summary, read, snippet }) => ({
  slug, title, date, tags, summary, read, snippet, url: `/blog/posts/${slug}.html`,
}));
await writeFile(path.join(OUT, 'index.json'), JSON.stringify(index));

const items = posts
  .map(p => `  <item>
    <title>${esc(p.title)}</title>
    <link>${SITE.url}/blog/posts/${p.slug}.html</link>
    <pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>
    <description>${esc(p.summary)}</description>
  </item>`)
  .join('\n');
await writeFile(path.join(ROOT, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>${esc(SITE.name)}</title>
  <link>${SITE.url}</link>
  <description>${esc(SITE.desc)}</description>
${items}
</channel></rss>
`);

const urls = [`${SITE.url}/`, `${SITE.url}/blog/`, `${SITE.url}/apps/`, ...posts.map(p => `${SITE.url}/blog/posts/${p.slug}.html`)];
await writeFile(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`);

console.log(`✅ 构建完成：${posts.length} 篇文章 -> blog/posts/，索引 blog/index.json，rss.xml，sitemap.xml`);
