import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  ExternalLink,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  getLatestDeploy,
  listAdminArticles,
  planArticleDeletions,
} from '../../utils/githubApi';
import type { AdminArticle, DeployRun, GitHubUser } from '../../utils/githubApi';
import { GitHubError } from '../../utils/githubApi';
import { useRegisterDraft } from './draftContext';

interface AdminDashboardProps {
  token: string;
  user: GitHubUser;
  onEdit: (article: AdminArticle) => void;
  onNew: () => void;
  onLogout: () => void;
  /** 外层已经放了账号和部署状态时，列表本身不再重复 */
  embedded?: boolean;
}

function DeployChip({ run }: { run: DeployRun | null }) {
  if (!run) return null;

  let label = '部署';
  let className = 'admin-deploy-chip';
  if (run.status === 'queued') {
    label = '排队中';
  } else if (run.status === 'in_progress') {
    label = '构建中...';
    className += ' admin-deploy-building';
  } else if (run.status === 'completed' && run.conclusion === 'success') {
    label = '已发布';
    className += ' admin-deploy-ok';
  } else if (run.status === 'completed' && run.conclusion) {
    label = '部署失败';
    className += ' admin-deploy-fail';
  }

  return (
    <a
      href={run.html_url}
      target="_blank"
      rel="noreferrer"
      className={className}
      title="查看 GitHub Actions 部署详情"
    >
      <span className="admin-deploy-dot" />
      {label}
    </a>
  );
}

interface PendingArticleDeletion {
  filename: string;
  title: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ token, user, onEdit, onNew, onLogout, embedded = false }) => {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deploy, setDeploy] = useState<DeployRun | null>(null);
  const [deploying, setDeploying] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<Map<string, PendingArticleDeletion>>(new Map());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAdminArticles(token);
      setArticles(list);
      // 列表刷新后丢掉已不存在的选中项和待删除项（文件已经不在仓库里）
      const names = new Set(list.map(article => article.filename));
      setSelected(prev => new Set([...prev].filter(filename => names.has(filename))));
      setPendingDelete(prev => {
        const next = new Map([...prev].filter(([filename]) => names.has(filename)));
        return next.size === prev.size ? prev : next;
      });
    } catch (err) {
      setError(err instanceof GitHubError ? err.message : '加载文章列表失败');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // 轮询部署状态：刚保存完文章时能直观看到"构建中 → 已发布"
  useEffect(() => {
    if (embedded) return;
    let cancelled = false;
    const poll = async () => {
      const run = await getLatestDeploy(token);
      if (!cancelled) {
        setDeploy(run);
        setDeploying(run?.status === 'queued' || run?.status === 'in_progress');
      }
    };
    poll();
    const timer = setInterval(poll, 25000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token, deploying, embedded]);

  const markPending = (targets: AdminArticle[]) => {
    setPendingDelete(prev => {
      const next = new Map(prev);
      for (const article of targets) {
        next.set(article.filename, {
          filename: article.filename,
          title: article.frontmatter.title || article.filename,
        });
      }
      return next;
    });
    setSelected(new Set());
  };

  const handleDelete = (article: AdminArticle) => {
    if (pendingDelete.has(article.filename)) return;
    const title = article.frontmatter.title || article.filename;
    if (!window.confirm(`确定把《${title}》标为待删除吗？\n\n文章和它的图片目录会在点击顶部「保存全部」时一起删除。在此之前可以撤销，现在不会提交。`)) {
      return;
    }
    markPending([article]);
  };

  const handleBatchDelete = () => {
    const targets = articles.filter(
      article => selected.has(article.filename) && !pendingDelete.has(article.filename),
    );
    if (targets.length === 0) return;
    const names = targets.map(article => article.frontmatter.title || article.filename);
    const preview =
      names.length <= 8 ? names.join('、') : `${names.slice(0, 8).join('、')} 等 ${names.length} 篇`;
    if (!window.confirm(`确定把选中的 ${targets.length} 篇文章标为待删除吗？\n\n${preview}\n\n这些文章和它们的图片目录会在点击顶部「保存全部」时一起删除。在此之前可以撤销，现在不会提交。`)) {
      return;
    }
    markPending(targets);
  };

  const undoDelete = (filename: string) => {
    setPendingDelete(prev => {
      if (!prev.has(filename)) return prev;
      const next = new Map(prev);
      next.delete(filename);
      return next;
    });
  };

  useRegisterDraft({
    id: 'articles',
    dirty: pendingDelete.size > 0,
    collect: async () => {
      const items = [...pendingDelete.values()];
      if (items.length === 0) {
        return { files: [], deletions: [], label: '文章', message: 'chore: 删除文章' };
      }
      const planned = await planArticleDeletions(token, items);
      const label = items.length === 1 ? `文章《${items[0].title}》` : '文章';
      return { files: [], deletions: planned.deletions, label, message: planned.message };
    },
    markSaved: () => {
      setPendingDelete(new Map());
      void load();
    },
  });

  const toggleSelected = (filename: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(filename)) {
        next.delete(filename);
      } else {
        next.add(filename);
      }
      return next;
    });
  };

  const allSelected = articles.length > 0 && selected.size === articles.length;
  const deletableCount = articles.filter(
    article => selected.has(article.filename) && !pendingDelete.has(article.filename),
  ).length;

  const handlePreview = (article: AdminArticle) => {
    const id = article.filename.replace(/\.md$/, '');
    window.open(`${import.meta.env.BASE_URL}#/articles/${id}`, '_blank');
  };

  return (
    <div className="admin-dashboard">
      <div className="admin-toolbar">
        <div className="admin-toolbar-left">
          <h1 className="admin-title">文章管理</h1>
          <span className="admin-count">{articles.length} 篇</span>
          {pendingDelete.size > 0 && (
            <>
              <span className="admin-pending-count">{pendingDelete.size} 篇待删除</span>
              <button type="button" className="admin-btn" onClick={() => setPendingDelete(new Map())}>
                <Undo2 size={15} />
                撤销全部
              </button>
            </>
          )}
        </div>
        <div className="admin-toolbar-right">
          {!embedded && <DeployChip run={deploy} />}
          <button className="admin-btn" onClick={load} disabled={loading} title="刷新列表">
            <RefreshCw size={15} className={loading ? 'admin-spin' : ''} />
            刷新
          </button>
          <button className="admin-btn admin-btn-primary" onClick={onNew}>
            <Plus size={15} />
            新建文章
          </button>
          {!embedded && (
            <div className="admin-user">
              {user.avatar_url && <img src={user.avatar_url} alt={user.login} className="admin-avatar" />}
              <span>{user.name || user.login}</span>
            </div>
          )}
          {!embedded && (
            <button className="admin-btn admin-btn-icon" onClick={onLogout} title="退出登录">
              <LogOut size={15} />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="admin-error admin-error-banner">
          {error}
          <button className="admin-btn" onClick={load}>
            重试
          </button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="admin-batch-bar">
          <span className="admin-batch-count">已选 {selected.size} 篇</span>
          <div className="admin-batch-actions">
            <button className="admin-btn" onClick={() => setSelected(new Set())}>
              取消选择
            </button>
            <button className="admin-btn admin-btn-danger" onClick={handleBatchDelete} disabled={deletableCount === 0}>
              <Trash2 size={15} />
              删除所选
            </button>
          </div>
        </div>
      )}

      {pendingDelete.size > 0 && (
        <p className="admin-field-hint">
          待删除的文章还在仓库里。点顶部「保存全部」后才会连同图片目录一起删掉，在此之前可以撤销。
        </p>
      )}

      <div className="admin-card">
        {loading ? (
          <div className="admin-loading">
            <Loader2 size={20} className="admin-spin" />
            正在加载文章...
          </div>
        ) : articles.length === 0 ? (
          <div className="admin-empty">
            <FileText size={32} />
            <p>还没有文章，点击右上角"新建文章"开始写作</p>
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th className="admin-col-check">
                  <input
                    type="checkbox"
                    className="admin-check"
                    checked={allSelected}
                    ref={el => {
                      if (el) el.indeterminate = selected.size > 0 && !allSelected;
                    }}
                    onChange={() =>
                      setSelected(allSelected ? new Set() : new Set(articles.map(article => article.filename)))
                    }
                    aria-label="全选文章"
                  />
                </th>
                <th>标题</th>
                <th className="admin-col-date">日期</th>
                <th className="admin-col-tags">标签</th>
                <th className="admin-col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              {articles.map(article => {
                const pending = pendingDelete.has(article.filename);
                const title = article.frontmatter.title || article.filename;
                return (
                <tr key={article.filename} className={pending ? 'admin-row-pending' : undefined}>
                  <td className="admin-col-check">
                    <input
                      type="checkbox"
                      className="admin-check"
                      checked={selected.has(article.filename)}
                      onChange={() => toggleSelected(article.filename)}
                      aria-label={`选择 ${title}`}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-article-link"
                      onClick={() => {
                        if (!pending) onEdit(article);
                      }}
                      title={pending ? '这篇文章待删除，撤销后才能编辑' : article.filename}
                      aria-disabled={pending}
                    >
                      <span className="admin-article-heading">
                        <span className="admin-article-title">{title}</span>
                        {pending && <span className="admin-pending-tag">待删除</span>}
                      </span>
                      <span className="admin-article-file">{article.filename}</span>
                    </button>
                  </td>
                  <td className="admin-col-date admin-muted">{article.frontmatter.date || '—'}</td>
                  <td className="admin-col-tags">
                    <div className="admin-tag-list">
                      {(article.frontmatter.tags || []).slice(0, 4).map(tag => (
                        <span key={tag} className="admin-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="admin-col-actions">
                    <div className="admin-row-actions">
                      <button
                        className="admin-btn admin-btn-icon"
                        onClick={() => onEdit(article)}
                        title={pending ? '待删除，撤销后才能编辑' : '编辑'}
                        disabled={pending}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="admin-btn admin-btn-icon"
                        onClick={() => handlePreview(article)}
                        title="在站点中查看"
                      >
                        <ExternalLink size={15} />
                      </button>
                      {pending ? (
                        <button
                          type="button"
                          className="admin-btn"
                          onClick={() => undoDelete(article.filename)}
                          title="撤销删除"
                        >
                          <Undo2 size={15} />
                          撤销
                        </button>
                      ) : (
                        <button
                          className="admin-btn admin-btn-icon admin-btn-danger"
                          onClick={() => handleDelete(article)}
                          title="标为待删除"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {deploying && (
        <p className="admin-deploy-hint">有部署正在进行，完成后网站会自动更新（通常 1-2 分钟）。</p>
      )}
    </div>
  );
};

export default AdminDashboard;
