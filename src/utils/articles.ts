import type { Article } from '../types';
import { getArticlesSync, getContentSync, rememberArticles, rememberContent } from './siteData';

/**
 * 获取所有文章数据。预渲染页面已把索引注入 HTML，这时直接返回，不再闪加载态。
 */
export async function fetchArticles(): Promise<Article[]> {
  const cached = getArticlesSync();
  if (cached) return cached;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}articles.json`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const articles = await response.json() as Article[];
    rememberArticles(articles);
    return articles;
  } catch (error) {
    console.error('Failed to fetch articles:', error);
    return [];
  }
}

/**
 * 根据ID获取单篇文章
 */
export async function fetchArticleById(id: string): Promise<Article | null> {
  try {
    const articles = await fetchArticles();
    return articles.find(article => article.id === id) || null;
  } catch (error) {
    console.error('Failed to fetch article:', error);
    return null;
  }
}

/**
 * 处理markdown内容：移除frontmatter和重复的h1标题。
 * 与 scripts/lib/markdown.mjs 的 processMarkdownContent 保持一致。
 */
function processMarkdownContent(content: string): string {
  // 移除frontmatter（如果存在）
  let processedContent = content;
  
  // 检查是否有frontmatter
  if (processedContent.startsWith('---')) {
    const frontmatterEnd = processedContent.indexOf('---', 3);
    if (frontmatterEnd !== -1) {
      // 移除frontmatter部分（包括分隔符和空行）
      processedContent = processedContent.substring(frontmatterEnd + 3).replace(/^\s*\n/, '');
    }
  }
  
  // 移除第一个h1标题（避免与页面标题重复）
  // 匹配行首的 # 标题
  processedContent = processedContent.replace(/^#\s+.+$/m, '');
  
  // 清理开头的空行
  processedContent = processedContent.replace(/^\s*\n+/, '');
  
  return processedContent;
}

/**
 * 获取文章内容（markdown）
 */
export async function fetchArticleContent(filename: string): Promise<string> {
  const cached = getContentSync(filename);
  if (cached != null) return cached;

  try {
    const response = await fetch(`${import.meta.env.BASE_URL}article-content.json`);
    if (response.ok) {
      const map = await response.json() as Record<string, string>;
      const text = map[filename];
      if (typeof text === 'string') {
        rememberContent(filename, text);
        return text;
      }
    }
  } catch (error) {
    console.error('Failed to fetch article-content.json:', error);
  }

  try {
    const response = await fetch(`${import.meta.env.BASE_URL}articles/${filename}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const processed = processMarkdownContent(await response.text());
    rememberContent(filename, processed);
    return processed;
  } catch (error) {
    console.error('Failed to fetch article content:', error);
    return '';
  }
}

/**
 * 获取最新的N篇文章
 */
export async function fetchLatestArticles(limit: number = 2): Promise<Article[]> {
  try {
    const articles = await fetchArticles();
    return articles.slice(0, limit);
  } catch (error) {
    console.error('Failed to fetch latest articles:', error);
    return [];
  }
}

/**
 * 获取所有标签
 */
export async function fetchAllTags(): Promise<string[]> {
  try {
    const articles = await fetchArticles();
    const allTags = articles.flatMap(article => article.tags);
    return Array.from(new Set(allTags)).sort();
  } catch (error) {
    console.error('Failed to fetch tags:', error);
    return [];
  }
}

/**
 * 获取文章统计信息
 */
export async function fetchArticleStats() {
  try {
    const articles = await fetchArticles();
    const allTags = await fetchAllTags();
    
    return {
      totalArticles: articles.length,
      totalTags: allTags.length,
      latestUpdate: articles[0]?.date || '',
      latestUpdateSort: articles[0]?.dateSort || ''
    };
  } catch (error) {
    console.error('Failed to fetch article stats:', error);
    return {
      totalArticles: 0,
      totalTags: 0,
      latestUpdate: '',
      latestUpdateSort: ''
    };
  }
}
