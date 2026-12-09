import type { LogoTone } from '../../data/navigation';

/** 随仓库打包的品牌标。图标文件在 public/brand-logos/，不从 CDN 引用。 */
export interface BrandLogo {
  id: string;
  name: string;
  file: string;
  tone: LogoTone;
}

export const BRAND_LOGOS: BrandLogo[] = [
  { id: 'x', name: 'X', file: 'brand-logos/x.svg', tone: 'mono' },
  { id: 'weibo', name: '微博', file: 'brand-logos/weibo.svg', tone: 'brand' },
  { id: 'zhihu', name: '知乎', file: 'brand-logos/zhihu.svg', tone: 'brand' },
  { id: 'bilibili', name: 'Bilibili', file: 'brand-logos/bilibili.svg', tone: 'brand' },
  { id: 'reddit', name: 'Reddit', file: 'brand-logos/reddit.svg', tone: 'brand' },
  { id: 'linkedin', name: 'LinkedIn', file: 'brand-logos/linkedin.svg', tone: 'brand' },
  { id: 'hackernews', name: 'Hacker News', file: 'brand-logos/hackernews.svg', tone: 'brand' },
  { id: 'miracleplus', name: '奇绩创坛', file: 'brand-logos/miracleplus.svg', tone: 'brand' },
  { id: 'github', name: 'GitHub', file: 'brand-logos/github.svg', tone: 'mono' },
  { id: 'juejin', name: '掘金', file: 'brand-logos/juejin.svg', tone: 'brand' },
  { id: 'v2ex', name: 'V2EX', file: 'brand-logos/v2ex.svg', tone: 'mono' },
  { id: 'stackoverflow', name: 'Stack Overflow', file: 'brand-logos/stackoverflow.svg', tone: 'brand' },
  { id: 'sspai', name: '少数派', file: 'brand-logos/sspai.png', tone: 'brand' },
  { id: 'producthunt', name: 'Product Hunt', file: 'brand-logos/producthunt.svg', tone: 'brand' },
];
