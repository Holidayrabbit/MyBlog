import { useCallback, useEffect, useState } from 'react';
import { GitHubError, readRepoFile } from '../../utils/githubApi';

export function useRepoDocument<T>(token: string, repoPath: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const raw = await readRepoFile(token, repoPath);
      setData(JSON.parse(raw) as T);
      setEpoch((value) => value + 1);
    } catch (err) {
      setData(null);
      setError(err instanceof GitHubError ? err.message : err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [token, repoPath]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    readRepoFile(token, repoPath)
      .then((raw) => {
        if (cancelled) return;
        setData(JSON.parse(raw) as T);
        setEpoch((value) => value + 1);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setData(null);
        setError(err instanceof GitHubError ? err.message : err instanceof Error ? err.message : '加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, repoPath]);

  return { data, loading, error, epoch, reload };
}
