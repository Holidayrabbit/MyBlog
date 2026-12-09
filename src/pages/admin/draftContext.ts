import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GitHubError, commitRepoFiles } from '../../utils/githubApi';
import type { RepoFile } from '../../utils/githubApi';

export type AdminModule = 'articles' | 'academic' | 'projects' | 'resume' | 'navigation';

export const MODULE_LABELS: Record<AdminModule, string> = {
  articles: '文章',
  academic: '学术',
  projects: '项目',
  resume: '简历',
  navigation: '首页导航',
};

/** 一个模块在「保存全部」时交出来的文件。message 只在它是唯一改动时用作 commit 说明。 */
export interface DraftPayload {
  files: RepoFile[];
  label: string;
  message: string;
}

export interface DraftHandle {
  id: AdminModule;
  dirty: boolean;
  collect: () => Promise<DraftPayload>;
  markSaved: () => void;
}

interface Registry {
  register: (id: AdminModule, get: () => DraftHandle) => () => void;
  setDirty: (id: AdminModule, dirty: boolean) => void;
  snapshot: () => DraftHandle[];
  dirty: Partial<Record<AdminModule, boolean>>;
}

export const DraftContext = createContext<Registry | null>(null);

export function useDraftRegistryState(): Registry {
  const getters = useRef(new Map<AdminModule, () => DraftHandle>());
  const [dirty, setDirtyState] = useState<Partial<Record<AdminModule, boolean>>>({});

  const register = useCallback((id: AdminModule, get: () => DraftHandle) => {
    getters.current.set(id, get);
    return () => {
      getters.current.delete(id);
      setDirtyState((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    };
  }, []);

  const setDirty = useCallback((id: AdminModule, value: boolean) => {
    setDirtyState((prev) => (prev[id] === value ? prev : { ...prev, [id]: value }));
  }, []);

  const snapshot = useCallback(() => [...getters.current.values()].map((get) => get()), []);

  return useMemo(
    () => ({ register, setDirty, snapshot, dirty }),
    [register, setDirty, snapshot, dirty],
  );
}

export function useSaveRegistry(): Registry {
  const registry = useContext(DraftContext);
  if (!registry) throw new Error('保存登记不在管理后台里');
  return registry;
}

/** 把当前模块的未保存内容和提交方法登记到顶部的「保存全部」。 */
export function useRegisterDraft(handle: DraftHandle): void {
  const { register, setDirty } = useSaveRegistry();
  const handleRef = useRef(handle);
  handleRef.current = handle;

  useEffect(() => register(handle.id, () => handleRef.current), [register, handle.id]);
  useEffect(() => {
    setDirty(handle.id, handle.dirty);
  }, [setDirty, handle.id, handle.dirty]);
}

export function jsonRepoFile(path: string, data: unknown): RepoFile {
  return { path, content: `${JSON.stringify(data, null, 2)}\n`, encoding: 'utf-8' };
}

export function useUnifiedSave(token: string, onInvalid?: (id: AdminModule) => void) {
  const { dirty, snapshot } = useSaveRegistry();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dirtyIds = (Object.keys(MODULE_LABELS) as AdminModule[]).filter((id) => dirty[id]);

  useEffect(() => {
    if (dirtyIds.length === 0) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirtyIds.length]);

  const saveAll = useCallback(async () => {
    const handles = snapshot().filter((handle) => handle.dirty);
    if (handles.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const files: RepoFile[] = [];
    const labels: string[] = [];
    const messages: string[] = [];
    try {
      for (const handle of handles) {
        let payload: DraftPayload;
        try {
          payload = await handle.collect();
        } catch (err) {
          const message = err instanceof Error ? err.message : '还有未填的内容';
          setError(`${MODULE_LABELS[handle.id]}：${message}`);
          onInvalid?.(handle.id);
          return;
        }
        files.push(...payload.files);
        labels.push(payload.label);
        messages.push(payload.message);
      }
      if (files.length === 0) return;

      if (import.meta.env.DEV && token === 'dev-preview') {
        setNotice(`本地预览不会提交。本次将写入：${files.map((file) => file.path).join('、')}`);
        return;
      }

      const message = messages.length === 1 ? messages[0] : `content: 更新${labels.join('、')}`;
      const commit = await commitRepoFiles(token, message, files);
      handles.forEach((handle) => handle.markSaved());
      setNotice(`已提交 ${commit.sha.slice(0, 7)}（${labels.join('、')}）。部署完成后网站会更新，通常需要一两分钟。`);
    } catch (err) {
      setError(err instanceof GitHubError ? err.message : err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }, [onInvalid, saving, snapshot, token]);

  return { dirtyIds, saving, error, notice, saveAll };
}
