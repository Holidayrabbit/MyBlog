import { useEffect, useMemo, useState } from 'react';
import type { Article } from '../types';
import { fetchArticles } from '../utils/articles';
import { getArticlesSync } from '../utils/siteData';

function useArticleList() {
  const initial = getArticlesSync();
  const [articles, setArticles] = useState<Article[]>(initial ?? []);
  const [loading, setLoading] = useState(initial == null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cached = getArticlesSync();
    if (cached) {
      setArticles(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchArticles()
      .then((data) => {
        if (cancelled) return;
        setArticles(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load articles');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { articles, loading, error };
}

export function useArticles() {
  return useArticleList();
}

export function useArticle(id: string) {
  const { articles, loading, error } = useArticleList();
  const article = articles.find((item) => item.id === id) ?? null;
  const missing = !loading && articles.length > 0 && !article;
  return {
    article,
    loading,
    error: error ?? (missing ? '文章不存在' : null),
  };
}

export function useLatestArticles(limit: number = 2) {
  const { articles, loading, error } = useArticleList();
  return { articles: articles.slice(0, limit), loading, error };
}

export function useTags() {
  const { articles, loading, error } = useArticleList();
  const tags = useMemo(
    () => Array.from(new Set(articles.flatMap((article) => article.tags))).sort(),
    [articles],
  );
  return { tags, loading, error };
}

export function useArticleStats() {
  const { articles, loading, error } = useArticleList();
  const tags = useMemo(
    () => new Set(articles.flatMap((article) => article.tags)),
    [articles],
  );
  return {
    stats: {
      totalArticles: articles.length,
      totalTags: tags.size,
      latestUpdate: articles[0]?.date || '',
      latestUpdateSort: articles[0]?.dateSort || '',
    },
    loading,
    error,
  };
}
