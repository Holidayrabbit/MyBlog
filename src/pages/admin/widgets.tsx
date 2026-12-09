import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import type { Text } from '../../data/text';
import { textPair } from '../../data/text';
import type { RepoFile } from '../../utils/githubApi';
import { useRepoDocument } from './useRepoDocument';

export function BilingualInput({
  label,
  value,
  onChange,
  multiline = false,
  hint,
}: {
  label: string;
  value: Text;
  onChange: (next: Text) => void;
  multiline?: boolean;
  hint?: string;
}) {
  const pair = textPair(value);
  const commit = (side: 'zh' | 'en', nextValue: string) => {
    const zh = side === 'zh' ? nextValue : pair.zh;
    const en = side === 'en' ? nextValue : pair.en;
    if (typeof value === 'string') {
      onChange(zh === en ? zh : { zh, en });
    } else {
      onChange({ zh, en });
    }
  };
  return (
    <label className="admin-field">
      <span>{label}</span>
      <div className="admin-bilingual">
        {multiline ? (
          <textarea className="admin-input" rows={3} placeholder="中文" value={pair.zh} onChange={(event) => commit('zh', event.target.value)} />
        ) : (
          <input className="admin-input" placeholder="中文" value={pair.zh} onChange={(event) => commit('zh', event.target.value)} />
        )}
        {multiline ? (
          <textarea className="admin-input" rows={3} placeholder="English" value={pair.en} onChange={(event) => commit('en', event.target.value)} />
        ) : (
          <input className="admin-input" placeholder="English" value={pair.en} onChange={(event) => commit('en', event.target.value)} />
        )}
      </div>
      {hint && <span className="admin-field-hint">{hint}</span>}
    </label>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      {multiline ? (
        <textarea className="admin-input" rows={4} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className="admin-input" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

export function TagsInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState(tags.join(', '));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(tags.join(', '));
  }, [tags, focused]);
  return (
    <label className="admin-field">
      <span>标签（逗号分隔）</span>
      <input
        className="admin-input"
        value={text}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          const next = text.split(',').map((part) => part.trim()).filter(Boolean);
          onChange(next);
          setText(next.join(', '));
        }}
        onChange={(event) => setText(event.target.value)}
      />
    </label>
  );
}

export function EntryList<T>({
  title,
  hint,
  items,
  onChange,
  createItem,
  labelOf,
  nested = false,
  children,
}: {
  title: string;
  hint?: string;
  items: T[];
  onChange: (items: T[]) => void;
  createItem: () => T;
  labelOf: (item: T) => string;
  nested?: boolean;
  children: (item: T, update: (next: T) => void) => React.ReactNode;
}) {
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = items.slice();
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    onChange(next);
  };
  const remove = (index: number) => {
    const label = labelOf(items[index]) || '这条';
    if (!window.confirm(`从列表里去掉「${label}」？还没有保存，刷新可以放弃这次修改。`)) return;
    onChange(items.filter((_, itemIndex) => itemIndex !== index));
  };
  const Heading = nested ? 'h3' : 'h2';
  return (
    <section className={nested ? 'admin-section-block admin-section-nested' : 'admin-section-block'}>
      <div className="admin-section-head">
        <Heading>{title}</Heading>
        <button type="button" className="admin-btn" onClick={() => onChange([...items, createItem()])}>
          <Plus size={14} />
          添加
        </button>
      </div>
      {hint && <p className="admin-field-hint">{hint}</p>}
      {items.length === 0 && <p className="admin-muted">暂无条目</p>}
      {items.map((item, index) => (
        <article key={index} className="admin-entry">
          <div className="admin-entry-bar">
            <span className="admin-entry-label">{labelOf(item).trim() || '未命名'}</span>
            <div className="admin-row-actions">
              <button type="button" className="admin-btn admin-btn-icon" disabled={index === 0} onClick={() => move(index, -1)} title="上移">
                <ChevronUp size={15} />
              </button>
              <button type="button" className="admin-btn admin-btn-icon" disabled={index === items.length - 1} onClick={() => move(index, 1)} title="下移">
                <ChevronDown size={15} />
              </button>
              <button type="button" className="admin-btn admin-btn-icon admin-btn-danger" onClick={() => remove(index)} title="删除">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
          <div className="admin-entry-body">
            {children(item, (next) => {
              const copy = items.slice();
              copy[index] = next;
              onChange(copy);
            })}
          </div>
        </article>
      ))}
    </section>
  );
}

export function EditorToolbar({
  title,
  saving,
  onSave,
  onReload,
}: {
  title: string;
  saving: boolean;
  onSave: () => void;
  onReload: () => void;
}) {
  return (
    <div className="admin-toolbar">
      <div className="admin-toolbar-left">
        <h1 className="admin-title">{title}</h1>
      </div>
      <div className="admin-toolbar-right">
        <button type="button" className="admin-btn" onClick={onReload} disabled={saving}>
          重新加载
        </button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={onSave} disabled={saving}>
          {saving ? <Loader2 size={15} className="admin-spin" /> : <Save size={15} />}
          保存
        </button>
      </div>
    </div>
  );
}

export function ContentFrame<T>({
  token,
  repoPath,
  children,
}: {
  token: string;
  repoPath: string;
  children: (args: {
    initial: T;
    epoch: number;
    saving: boolean;
    error: string | null;
    notice: string | null;
    reload: () => void;
    save: (next: T, message: string, extras?: RepoFile[]) => Promise<void>;
  }) => React.ReactNode;
}) {
  const doc = useRepoDocument<T>(token, repoPath);
  if (doc.loading) {
    return (
      <div className="admin-card">
        <div className="admin-loading">
          <Loader2 size={18} className="admin-spin" />
          正在从 GitHub 加载...
        </div>
      </div>
    );
  }
  if (!doc.data) {
    return (
      <div className="admin-error admin-error-banner">
        {doc.error || '加载失败'}
        <button type="button" className="admin-btn" onClick={() => void doc.reload()}>
          重试
        </button>
      </div>
    );
  }
  return (
    <div>
      {doc.error && <div className="admin-error admin-error-banner">{doc.error}</div>}
      {doc.notice && <div className="admin-notice">{doc.notice}</div>}
      <div key={doc.epoch}>
        {children({
          initial: doc.data,
          epoch: doc.epoch,
          saving: doc.saving,
          error: doc.error,
          notice: doc.notice,
          reload: () => void doc.reload(),
          save: async (next, message, extras) => {
            await doc.save(next, message, extras);
          },
        })}
      </div>
    </div>
  );
}

