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

/** 一个模块在「保存全部」时交出来的变更。message 只在它是唯一改动时用作 commit 说明。 */
export interface DraftPayload {
  files: RepoFile[];
  /**
   * 同一 commit 里要删掉的仓库路径。
   * 以 / 结尾的是目录（例如 public/images/<articleId>/），提交时展开成其中的文件。
   */
  deletions?: string[];
  label: string;
  message: string;
}

export interface DraftHandle {
  id: AdminModule;
  dirty: boolean;
  collect: () => Promise<DraftPayload>;
  markSaved: () => void;
}

interface DraftSlot {
  setDirty: (dirty: boolean) => void;
  unregister: () => void;
}

interface Registry {
  register: (id: AdminModule, get: () => DraftHandle) => DraftSlot;
  snapshot: () => DraftHandle[];
  dirty: Partial<Record<AdminModule, boolean>>;
}

export const DraftContext = createContext<Registry | null>(null);

export function useDraftRegistryState(): Registry {
  const slots = useRef(new Map<number, { id: AdminModule; get: () => DraftHandle }>());
  const dirtySlots = useRef(new Map<number, { id: AdminModule; dirty: boolean }>());
  const seq = useRef(0);
  const [dirty, setDirtyState] = useState<Partial<Record<AdminModule, boolean>>>({});

  const publishDirty = useCallback(() => {
    const next: Partial<Record<AdminModule, boolean>> = {};
    for (const slot of dirtySlots.current.values()) {
      if (slot.dirty) next[slot.id] = true;
    }
    setDirtyState((prev) => {
      const ids = Object.keys(MODULE_LABELS) as AdminModule[];
      const prevIds = ids.filter((id) => prev[id]);
      const nextIds = ids.filter((id) => next[id]);
      if (prevIds.length === nextIds.length && prevIds.every((id, index) => id === nextIds[index])) return prev;
      return next;
    });
  }, []);

  const register = useCallback((id: AdminModule, get: () => DraftHandle) => {
    const key = ++seq.current;
    slots.current.set(key, { id, get });
    dirtySlots.current.set(key, { id, dirty: false });
    return {
      setDirty: (value: boolean) => {
        const current = dirtySlots.current.get(key);
        if (!current || current.dirty === value) return;
        current.dirty = value;
        publishDirty();
      },
      unregister: () => {
        const current = dirtySlots.current.get(key);
        slots.current.delete(key);
        dirtySlots.current.delete(key);
        if (current?.dirty) publishDirty();
      },
    };
  }, [publishDirty]);

  const snapshot = useCallback(() => [...slots.current.values()].map((slot) => slot.get()), []);

  return useMemo(() => ({ register, snapshot, dirty }), [register, snapshot, dirty]);
}

export function useSaveRegistry(): Registry {
  const registry = useContext(DraftContext);
  if (!registry) throw new Error('保存登记不在管理后台里');
  return registry;
}

/**
 * 把当前模块的未保存内容和提交方法登记到顶部的「保存全部」。
 * 同一个模块可以登记多份（文章列表的待删除，和正在编辑的文章），保存时合并。
 */
export function useRegisterDraft(handle: DraftHandle): void {
  const { register } = useSaveRegistry();
  const handleRef = useRef(handle);
  handleRef.current = handle;
  const setDirtyRef = useRef<(dirty: boolean) => void>(() => {});

  useEffect(() => {
    const slot = register(handle.id, () => handleRef.current);
    setDirtyRef.current = slot.setDirty;
    slot.setDirty(handleRef.current.dirty);
    return () => {
      setDirtyRef.current = () => {};
      slot.unregister();
    };
  }, [register, handle.id]);

  useEffect(() => {
    setDirtyRef.current(handle.dirty);
  }, [handle.dirty]);
}

export function jsonRepoFile(path: string, data: unknown): RepoFile {
  return { path, content: `${JSON.stringify(data, null, 2)}\n`, encoding: 'utf-8' };
}

function previewPlanNotice(files: RepoFile[], deletions: string[]): string {
  const parts: string[] = [];
  if (files.length > 0) parts.push(`将写入：${files.map((file) => file.path).join('、')}`);
  if (deletions.length > 0) parts.push(`将删除：${deletions.join('、')}`);
  return `本地预览不会提交。本次${parts.join('；')}`;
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
    const deletions: string[] = [];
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
        if (payload.deletions?.length) deletions.push(...payload.deletions);
        labels.push(payload.label);
        messages.push(payload.message);
      }
      if (files.length === 0 && deletions.length === 0) return;

      if (import.meta.env.DEV && token === 'dev-preview') {
        setNotice(previewPlanNotice(files, deletions));
        return;
      }

      const message = messages.length === 1 ? messages[0] : `content: 更新${labels.join('、')}`;
      const commit = await commitRepoFiles(token, message, files, deletions);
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
