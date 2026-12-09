import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Calendar, Clock, Tag } from 'lucide-react';
import { useArticle, useArticles } from '../hooks/useArticles';
import { fetchArticleContent } from '../utils/articles';
import { getContentSync } from '../utils/siteData';
import { usePageMeta } from '../hooks/usePageMeta';
import { canonicalUrl } from '../utils/siteUrl';
import { extractToc } from '../utils/toc';
import { readingTimeMinutes } from '../utils/readingTime';
import Markdown from '../components/Markdown';
import Comments from '../components/Comments';
import type { Article } from '../types';

function useArticleContent(filename: string | undefined) {
  const cached = filename ? getContentSync(filename) : null;
  const [state, setState] = useState(() => ({
    filename,
    content: cached ?? '',
    loading: Boolean(filename) && cached == null,
    error: null as string | null,
  }));

  if (state.filename !== filename) {
    const nextCached = filename ? getContentSync(filename) : null;
    setState({
      filename,
      content: nextCached ?? '',
      loading: Boolean(filename) && nextCached == null,
      error: null,
    });
  }

  useEffect(() => {
    if (!filename) return;
    const hit = getContentSync(filename);
    if (hit != null) {
      setState({ filename, content: hit, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((current) => ({ ...current, filename, loading: true, error: null }));
    fetchArticleContent(filename)
      .then((text) => {
        if (!cancelled) setState({ filename, content: text, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          filename,
          content: '',
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load content',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [filename]);

  return { content: state.content, loading: state.loading, error: state.error };
}

function blogPosting(article: Article, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.excerpt,
    datePublished: article.dateSort,
    dateModified: article.dateSort,
    keywords: article.tags.join(', '),
    inLanguage: 'zh-CN',
    url,
    mainEntityOfPage: url,
    image: 'https://holidayrabbit.github.io/MyBlog/fulin-avatar.jpg',
    author: {
      '@type': 'Person',
      name: 'Fulin Zhao',
      url: 'https://holidayrabbit.github.io/MyBlog/',
    },
  };
}

const ArticleDetail: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { article, loading: articleLoading, error: articleError } = useArticle(id);
  const { articles } = useArticles();
  const { content, loading: contentLoading, error: contentError } = useArticleContent(article?.filename);
  const pageUrl = canonicalUrl(id ? `/articles/${id}` : '/articles');

  usePageMeta(article?.title, article?.excerpt, {
    type: 'article',
    publishedTime: article?.dateSort,
    jsonLd: article ? blogPosting(article, pageUrl) : null,
  });

  const toc = useMemo(() => (content ? extractToc(content) : []), [content]);
  const minutes = content ? readingTimeMinutes(content) : null;

  const ordered = useMemo(
    () => [...articles].sort((a, b) => b.dateSort.localeCompare(a.dateSort)),
    [articles],
  );
  const index = article ? ordered.findIndex((item) => item.id === article.id) : -1;
  const newer = index > 0 ? ordered[index - 1] : null;
  const older = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null;

  if (articleLoading) {
    return (
      <div className="container">
        <div className="loading">正在加载文章...</div>
      </div>
    );
  }

  if (articleError || !article) {
    return (
      <div className="container">
        <div className="article-not-found">
          <h1>文章未找到</h1>
          <p>{articleError || '文章不存在'}</p>
          <Link to="/articles" className="back-link">
            <ArrowLeft size={18} />
            返回文章列表
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <article className="article-detail">
        <header className="article-header">
          <Link to="/articles" className="back-link">
            <ArrowLeft size={18} />
            {t('back')}
          </Link>

          <h1 className="article-title">{article.title}</h1>

          <div className="article-meta">
            <div className="meta-item">
              <Calendar size={16} />
              <span>{article.date}</span>
            </div>
            {minutes != null && !contentLoading && (
              <div className="meta-item">
                <Clock size={16} />
                <span>{t('readingTime', { count: minutes })}</span>
              </div>
            )}
            <div className="meta-item">
              <Tag size={16} />
              <div className="article-tags">
                {article.tags.map((tag: string) => (
                  <span key={tag} className="tag">{tag}</span>
                ))}
              </div>
            </div>
          </div>
        </header>

        {toc.length > 0 && (
          <nav className="article-toc" aria-label={t('toc')}>
            <h2 className="article-toc-title">{t('toc')}</h2>
            <ol className="article-toc-list">
              {toc.map((item) => (
                <li key={item.id} className={`toc-level-${item.level}`}>
                  <a href={`#${item.id}`}>{item.text}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="article-content">
          {contentLoading ? (
            <div className="loading">正在加载内容...</div>
          ) : contentError ? (
            <div className="error">
              <p>加载内容失败: {contentError}</p>
              <p>文章摘要：{article.excerpt}</p>
            </div>
          ) : (
            <Markdown content={content} />
          )}
        </div>

        {(newer || older) && (
          <nav className="article-pager" aria-label={t('articlePager')}>
            {newer ? (
              <Link
                to={`/articles/${newer.id}`}
                className="pager-link pager-prev"
                onMouseEnter={() => { void fetchArticleContent(newer.filename); }}
                onFocus={() => { void fetchArticleContent(newer.filename); }}
              >
                <span className="pager-label">{t('prevArticle')}</span>
                <span className="pager-title">{newer.title}</span>
              </Link>
            ) : <span className="pager-link pager-empty" />}
            {older ? (
              <Link
                to={`/articles/${older.id}`}
                className="pager-link pager-next"
                onMouseEnter={() => { void fetchArticleContent(older.filename); }}
                onFocus={() => { void fetchArticleContent(older.filename); }}
              >
                <span className="pager-label">{t('nextArticle')}</span>
                <span className="pager-title">{older.title}</span>
              </Link>
            ) : <span className="pager-link pager-empty" />}
          </nav>
        )}
      </article>

      <Comments key={article.filename} term={article.filename} />
    </div>
  );
};

export default ArticleDetail;
