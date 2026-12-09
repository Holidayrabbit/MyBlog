import { useCallback, useEffect, useState } from 'react';
import { GitHubError, commitRepoFiles, readRepoFile } from '../../utils/githubApi';
import type { RepoFile } from '../../utils/githubApi';

export function useRepoDocument<T>(token: string, repoPath: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  const save = useCallback(
    async (next: T, message: string, extras: RepoFile[] = []) => {
      setSaving(true);
      setError(null);
      setNotice(null);
      try {
        const content = `${JSON.stringify(next, null, 2)}\n`;
        const commit = await commitRepoFiles(token, message, [
          { path: repoPath, content, encoding: 'utf-8' },
          ...extras,
        ]);
        setData(next);
        setEpoch((value) => value + 1);
        setNotice(`已提交 ${commit.sha.slice(0, 7)}。部署完成后网站会更新，通常需要一两分钟。`);
        return commit;
      } catch (err) {
        const messageText = err instanceof GitHubError ? err.message : err instanceof Error ? err.message : '保存失败';
        setError(messageText);
        return null;
      } finally {
        setSaving(false);
      }
    },
    [token, repoPath],
  );

  return { data, loading, saving, error, notice, epoch, reload, save };
}
