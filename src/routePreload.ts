import type { ComponentType } from 'react';

export type RouteName =
  | 'home'
  | 'articles'
  | 'article'
  | 'academic'
  | 'projects'
  | 'resume'
  | 'admin';

const loaders: Record<RouteName, () => Promise<{ default: ComponentType }>> = {
  home: () => import('./pages/Home'),
  articles: () => import('./pages/Articles'),
  article: () => import('./pages/ArticleDetail'),
  academic: () => import('./pages/Academic'),
  projects: () => import('./pages/Projects'),
  resume: () => import('./pages/Resume'),
  admin: () => import('./pages/admin/Admin'),
};

const loaded: Partial<Record<RouteName, ComponentType>> = {};

export function routeNameFromPath(pathname: string): RouteName {
  const path = pathname.replace(/\/$/, '') || '/';
  if (path === '/') return 'home';
  if (path === '/articles') return 'articles';
  if (path.startsWith('/articles/')) return 'article';
  if (path === '/academic') return 'academic';
  if (path === '/projects') return 'projects';
  if (path === '/resume') return 'resume';
  if (path === '/admin') return 'admin';
  return 'home';
}

/** 用浏览器地址判断首屏路由（此时 Router 还没渲染）。 */
export function routeNameFromLocation(): RouteName {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  let path = window.location.pathname;
  if (base && path.startsWith(base)) path = path.slice(base.length) || '/';
  return routeNameFromPath(path);
}

export function getLoadedRoute(name: RouteName): ComponentType | null {
  return loaded[name] ?? null;
}

export async function preloadRoute(name: RouteName): Promise<void> {
  if (loaded[name]) return;
  const mod = await loaders[name]();
  loaded[name] = mod.default;
}

export function prefetchRoute(name: RouteName): void {
  void preloadRoute(name);
}
