#!/usr/bin/env node
// 构建后预渲染：用本机/CI 的 Chrome 加载构建产物里的真实页面，
// 把每个路由渲染成独立的静态 HTML 文件，供 GitHub Pages 直接返回。
//
// 产出：
//   dist/                      首页（含渲染后的内容）
//   dist/articles/<id>/        每篇文章一个 index.html
//   dist/{articles,academic,projects,resume}/  固定页面
//   dist/404.html              SPA 兜底（admin 等未预渲染路由由它加载应用）
//
// 说明：已预渲染的页面用 hydrateRoot 挂到现有 DOM 上。每个 HTML 在 </head> 前
// 注入 #prerender-data（文章索引，文章页再加正文），首屏渲染直接用这份数据，
// 不会先画出「正在加载」。不执行 JS 的爬虫拿到正文和该页自己的 canonical / OG。

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const BASE_PATH = '/MyBlog';
const PORT = 4573;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  const server = http.createServer((req, res) => {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath.startsWith(BASE_PATH)) urlPath = urlPath.slice(BASE_PATH.length) || '/';
    let filePath = path.join(distDir, path.normalize(urlPath).replace(/^([.][.][/\\])+/, ''));
    if (!filePath.startsWith(distDir)) filePath = path.join(distDir, 'index.html');
    // 首页预渲染会覆盖 dist/index.html。还没生成的路由必须回退到事先保存的
    // 空壳 404.html，否则会把首页 DOM 当成文章页去 hydrate，选择器永远等不到。
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, '404.html');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(fs.readFileSync(filePath));
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function resolveChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    '未找到 Chrome/Chromium。请安装 Chrome，或设置 CHROME_PATH 环境变量指向可执行文件。'
  );
}

function loadSiteContent() {
  const site = {};
  for (const name of ['academic', 'projects', 'profile', 'navigation']) {
    const file = path.join(distDir, 'content', `${name}.json`);
    if (!fs.existsSync(file)) {
      throw new Error(`未找到 ${file}，public/content 需要在构建时复制到 dist`);
    }
    site[name] = JSON.parse(fs.readFileSync(file, 'utf-8'));
  }
  return site;
}

function injectPrerenderData(html, route) {
  const articles = JSON.parse(fs.readFileSync(path.join(distDir, 'articles.json'), 'utf-8'));
  const payload = { articles, site: loadSiteContent() };
  const match = route.match(/^\/articles\/([^/]+)\/?$/);
  if (match) {
    const article = articles.find((item) => item.id === match[1]);
    const contentPath = path.join(distDir, 'article-content.json');
    if (article && fs.existsSync(contentPath)) {
      const contentMap = JSON.parse(fs.readFileSync(contentPath, 'utf-8'));
      if (typeof contentMap[article.filename] === 'string') {
        payload.filename = article.filename;
        payload.content = contentMap[article.filename];
      }
    }
  }
  // 正文里可能出现 </script>，必须转义，否则会提前结束脚本标签。
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  const tag = `<script type="application/json" id="prerender-data">${json}</script>`;
  if (html.includes('id="prerender-data"')) return html;
  return html.replace('</head>', `${tag}\n</head>`);
}

function collectRoutes() {
  const articlesPath = path.join(distDir, 'articles.json');
  if (!fs.existsSync(articlesPath)) {
    throw new Error('未找到 dist/articles.json，请先运行 npm run site:generate');
  }
  const articles = JSON.parse(fs.readFileSync(articlesPath, 'utf-8'));
  const routes = [
    { route: '/', file: 'index.html', expect: ['.article-card', '.nav-card'] },
    { route: '/articles/', file: 'articles/index.html', expect: '.article-item' },
    ...articles.map((article) => ({
      route: `/articles/${article.id}/`,
      file: `articles/${article.id}/index.html`,
      expect: '.article-content',
    })),
    { route: '/academic/', file: 'academic/index.html', expect: '.academic-card' },
    { route: '/projects/', file: 'projects/index.html', expect: '.project-card' },
    { route: '/resume/', file: 'resume/index.html', expect: '.profile-layout' },
  ];
  return routes;
}

async function main() {
  const { default: puppeteer } = await import('puppeteer-core');

  const routes = collectRoutes();

  // SPA 兜底页必须在首页被预渲染覆盖之前保存（纯外壳，不含首页内容）
  fs.copyFileSync(path.join(distDir, 'index.html'), path.join(distDir, '404.html'));

  const server = await startStaticServer();
  const browser = await puppeteer.launch({
    executablePath: resolveChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  let failed = 0;
  try {
    const page = await browser.newPage();
    for (const { route, file, expect } of routes) {
      const target = `http://127.0.0.1:${PORT}${BASE_PATH}${route === '/' ? '/' : route}`;
      try {
        await page.goto(target, { waitUntil: 'networkidle0', timeout: 30000 });
        const selectors = Array.isArray(expect) ? expect : [expect];
        for (const selector of selectors) {
          await page.waitForSelector(selector, { timeout: 15000 });
          await page.waitForFunction((current) => {
            const node = document.querySelector(current);
            if (!node) return false;
            const text = node.innerText || '';
            return text.trim().length > 0 && !text.includes('正在加载');
          }, { timeout: 15000 }, selector);
        }
        await page.waitForFunction((expectedRoute) => {
          const href = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
          if (expectedRoute === '/') return /\/MyBlog\/?$/.test(href);
          const slug = expectedRoute.replace(/^\//, '').replace(/\/$/, '');
          return href.includes(slug);
        }, { timeout: 15000 }, route);
        // giscus 会在评论容器里插入 iframe，和 React 首屏（空容器）不一致
        await page.evaluate(() => {
          document.querySelectorAll('.comments-container').forEach((el) => {
            el.innerHTML = '';
          });
          document.querySelectorAll('iframe.giscus-frame, script[src*="giscus.app"]').forEach((el) => {
            el.remove();
          });
        });
        const html = injectPrerenderData(await page.content(), route);
        const outPath = path.join(distDir, file);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, html);
        console.log(`  ✓ ${route}`);
      } catch (error) {
        failed += 1;
        console.error(`  ✗ ${route}: ${error.message}`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failed > 0) {
    throw new Error(`预渲染失败 ${failed} 个路由`);
  }
  console.log(`预渲染完成：${routes.length} 个路由 + 404.html 兜底`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
