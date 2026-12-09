import type { Language } from './text';

/**
 * 首页「网站导航」在 public/content/navigation.json。
 * logo 是相对 public/ 的路径（例如 brand-logos/github.svg）。
 * logoTone 为 mono 的纯黑图标会在深色主题下反色。
 */

export type { Language };

export type LogoTone = 'mono' | 'brand';

export interface NavLinkItem {
  name: string;
  url: string;
  logo: string;
  logoTone?: LogoTone;
  desc: Record<Language, string>;
}

export interface NavLinkGroup {
  key: string;
  name: Record<Language, string>;
  links: NavLinkItem[];
}

export interface NavigationContent {
  groups: NavLinkGroup[];
}
