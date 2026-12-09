#!/usr/bin/env node
// 从 articles.json 和 Markdown 生成 RSS 2.0。
// description 仍是摘要；content:encoded 是正文 HTML（含 GFM 与公式）。

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import { processMarkdownContent } from './lib/markdown.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const SITE_URL = 'https://holidayrabbit.github.io/MyBlog';
const SITE_ORIGIN = 'https://holidayrabbit.github.io';
const SITE_TITLE = "ZhaoQie's Blog";
const SITE_DESCRIPTION = '分享 AI Agent、大模型与编程技术的实践与思考';

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cdata(html) {
  return `<![CDATA[${String(html).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
}

function toRfc822Date(dateSort) {
  const date = new Date(dateSort);
  if (Number.isNaN(date.getTime())) return new Date().toUTCString();
  return date.toUTCString();
}

function absolutize(html) {
  return html.replace(/(src|href)="([^"]+)"/g, (match, attr, url) => {
    if (/^(https?:|mailto:|data:|#)/.test(url)) return match;
    if (url.startsWith('/MyBlog/')) return `${attr}="${SITE_ORIGIN}${url}"`;
    if (url.startsWith('/')) return `${attr}="${SITE_URL}${url}"`;
    return `${attr}="${SITE_URL}/${url.replace(/^\.\//, '')}"`;
  });
}

async function markdownToHtml(markdown) {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype)
    .use(rehypeKatex)
    .use(rehypeStringify)
    .process(markdown);
  return absolutize(String(file));
}

async function generateRss() {
  const articlesPath = path.join(rootDir, 'public', 'articles.json');
  if (!fs.existsSync(articlesPath)) {
    console.error('❌ 未找到 articles.json，请先运行 npm run articles:generate');
    process.exit(1);
  }

  const articles = JSON.parse(fs.readFileSync(articlesPath, 'utf-8'));
  const articlesDir = path.join(rootDir, 'public', 'articles');
  const lastBuildDate = new Date().toUTCString();

  const items = [];
  for (const article of articles) {
    const link = `${SITE_URL}/articles/${article.id}/`;
    const categories = article.tags.map((tag) => `    <category>${escapeXml(tag)}</category>`).join('\n');
    const sourcePath = path.join(articlesDir, article.filename);
    const raw = fs.readFileSync(sourcePath, 'utf-8');
    const html = await markdownToHtml(processMarkdownContent(raw));
    items.push(`  <item>
    <title>${escapeXml(article.title)}</title>
    <link>${escapeXml(link)}</link>
    <guid isPermaLink="true">${escapeXml(link)}</guid>
    <pubDate>${toRfc822Date(article.dateSort)}</pubDate>
    <description>${escapeXml(article.excerpt)}</description>
    <content:encoded>${cdata(html)}</content:encoded>
${categories}
  </item>`);
  }

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${SITE_URL}/</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
  </channel>
</rss>
`;

  const outputFile = path.join(rootDir, 'public', 'rss.xml');
  fs.writeFileSync(outputFile, rss, 'utf-8');
  console.log(`✅ RSS 已生成: ${outputFile}（${articles.length} 篇文章，含全文）`);
}

generateRss().catch((error) => {
  console.error('❌ 生成 RSS 时出错:', error);
  process.exit(1);
});
