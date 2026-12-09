/** 生产站点。canonical / og:url / JSON-LD 都基于这个地址，带尾部斜杠的目录 URL。 */
export const SITE_ORIGIN = 'https://holidayrabbit.github.io';
export const SITE_BASE_PATH = '/MyBlog';

/**
 * React Router 的 pathname 不含 basename（例如 `/articles/foo`）。
 * 静态页部署在目录里，对外 URL 使用尾部斜杠，和 sitemap、预渲染文件一致。
 */
export function canonicalUrl(pathname: string): string {
  if (!pathname || pathname === '/') {
    return `${SITE_ORIGIN}${SITE_BASE_PATH}/`;
  }
  const withSlash = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return `${SITE_ORIGIN}${SITE_BASE_PATH}${withSlash}`;
}
