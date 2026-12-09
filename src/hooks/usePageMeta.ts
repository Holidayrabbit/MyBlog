import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { canonicalUrl } from '../utils/siteUrl';

const SITE_TITLE = "ZhaoQie's Blog";

export interface PageMetaOptions {
  /** article 页用 article，其余页面用 website */
  type?: 'website' | 'article';
  publishedTime?: string;
  jsonLd?: Record<string, unknown> | null;
}

function upsertMeta(attribute: 'name' | 'property', key: string, content: string | null) {
  const selector = `meta[${attribute}="${key}"]`;
  const existing = document.head.querySelector(selector);
  if (!content) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.setAttribute('content', content);
    return;
  }
  const meta = document.createElement('meta');
  meta.setAttribute(attribute, key);
  meta.setAttribute('content', content);
  document.head.appendChild(meta);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | null) {
  const existing = document.getElementById('page-jsonld');
  if (!data) {
    existing?.remove();
    return;
  }
  const script = existing ?? document.createElement('script');
  script.id = 'page-jsonld';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(script);
}

/**
 * 更新 title、description，以及当前页自己的 canonical / og:url。
 * 预渲染时这些 effect 会写进静态 HTML；站内跳转后同样会更新。
 */
export function usePageMeta(title?: string, description?: string, options?: PageMetaOptions) {
  const { pathname } = useLocation();
  const type = options?.type ?? 'website';
  const publishedTime = options?.publishedTime;
  const jsonLdKey = options?.jsonLd ? JSON.stringify(options.jsonLd) : '';

  useEffect(() => {
    const pageTitle = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
    const url = canonicalUrl(pathname);
    document.title = pageTitle;
    upsertMeta('property', 'og:title', pageTitle);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:type', type);
    upsertCanonical(url);
    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
    }
    upsertMeta('property', 'article:published_time', type === 'article' ? publishedTime ?? null : null);
    upsertJsonLd(jsonLdKey ? (JSON.parse(jsonLdKey) as Record<string, unknown>) : null);
  }, [title, description, pathname, type, publishedTime, jsonLdKey]);
}
