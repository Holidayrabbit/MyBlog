import { useEffect, useState } from 'react';
import type { AcademicContent } from '../data/academic';
import type { NavigationContent } from '../data/navigation';
import type { ProfileContent } from '../data/profile';
import type { ProjectsContent } from '../data/projects';
import { getSiteContentSync, rememberSiteContent } from '../utils/siteData';

export interface SiteContentMap {
  academic: AcademicContent;
  projects: ProjectsContent;
  profile: ProfileContent;
  navigation: NavigationContent;
}

export type SiteContentKey = keyof SiteContentMap;

export function publicAsset(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

/**
 * 读取 public/content/<key>.json。
 * 预渲染页面已经把 JSON 注入 #prerender-data，首屏直接用那份数据，不会先画出加载态。
 */
export function useSiteContent<K extends SiteContentKey>(key: K) {
  const initial = getSiteContentSync<SiteContentMap[K]>(key);
  const [data, setData] = useState<SiteContentMap[K] | null>(initial);
  const [loading, setLoading] = useState(initial == null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cached = getSiteContentSync<SiteContentMap[K]>(key);
    if (cached) {
      setData(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`${import.meta.env.BASE_URL}content/${key}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<SiteContentMap[K]>;
      })
      .then((json) => {
        if (cancelled) return;
        rememberSiteContent(key, json);
        setData(json);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [key]);

  return { data, loading, error };
}
