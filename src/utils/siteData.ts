import type { Article } from '../types';

interface PrerenderPayload {
  articles?: Article[];
  filename?: string;
  content?: string;
}

let payloadCache: PrerenderPayload | null | undefined;
let articlesMemory: Article[] | null = null;
const contentMemory = new Map<string, string>();

function readPayload(): PrerenderPayload | null {
  if (payloadCache !== undefined) return payloadCache;
  if (typeof document === 'undefined') {
    payloadCache = null;
    return null;
  }
  const el = document.getElementById('prerender-data');
  if (!el?.textContent) {
    payloadCache = null;
    return null;
  }
  try {
    payloadCache = JSON.parse(el.textContent) as PrerenderPayload;
  } catch {
    payloadCache = null;
    return null;
  }
  if (payloadCache.articles?.length) {
    articlesMemory = payloadCache.articles;
  }
  if (payloadCache.filename && typeof payloadCache.content === 'string') {
    contentMemory.set(payloadCache.filename, payloadCache.content);
  }
  return payloadCache;
}

/** 预渲染页面注入的文章索引；没有注入时返回 null，调用方再去请求。 */
export function getArticlesSync(): Article[] | null {
  if (articlesMemory) return articlesMemory;
  readPayload();
  return articlesMemory;
}

export function rememberArticles(articles: Article[]): void {
  if (articles.length > 0) articlesMemory = articles;
}

/** 当前页注入的正文，或本次会话里已经取过的正文。 */
export function getContentSync(filename: string): string | null {
  if (contentMemory.has(filename)) return contentMemory.get(filename) ?? null;
  readPayload();
  return contentMemory.get(filename) ?? null;
}

export function rememberContent(filename: string, content: string): void {
  contentMemory.set(filename, content);
}
