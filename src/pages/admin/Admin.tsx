import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  GitHubError,
  clearToken,
  consumeOAuthError,
  getToken,
  loginWithToken,
} from '../../utils/githubApi';
import type { AdminArticle, GitHubUser } from '../../utils/githubApi';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';
import AdminChrome from './AdminChrome';
import type { AdminModule } from './AdminChrome';
import ArticleEditor from './ArticleEditor';
import AcademicEditor from './AcademicEditor';
import ProjectsEditor from './ProjectsEditor';
import ResumeEditor from './ResumeEditor';
import NavigationEditor from './NavigationEditor';
import SaveRegistryProvider from './SaveRegistryProvider';
import { MODULE_LABELS, useUnifiedSave } from './draftContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import './admin.css';

interface AdminSession {
  token: string;
  user: GitHubUser;
}

/**
 * 内容管理后台（仅作者使用）
 * 通过 GitHub API 直接读写仓库，保存即 commit，推送后由 GitHub Actions 自动部署
 */
const Admin: React.FC = () => {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingStored, setCheckingStored] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  // null = 列表页；'new' = 新建；AdminArticle = 编辑已有文章
  const [editing, setEditing] = useState<AdminArticle | 'new' | null>(null);

  const [module, setModule] = useState<AdminModule>('articles');
  const previewing = import.meta.env.DEV && new URLSearchParams(window.location.search).has('preview');

  usePageMeta('内容管理');

  useEffect(() => {
    // OAuth 授权失败时 Worker 会带回错误信息（StrictMode 下初始化器会执行两次，
    // consumeOAuthError 有副作用，所以放在 effect 里消费）
    const oauthError = consumeOAuthError();
    if (oauthError) setAuthError(oauthError);
  }, []);

  useEffect(() => {
    const saved = getToken();
    if (!saved) {
      setCheckingStored(false);
      return;
    }
    // 本地已有 token（上次登录过），重新校验身份：不是本人或权限失效则清除并提示
    loginWithToken(saved)
      .then(user => setSession({ token: saved, user }))
      .catch(err => {
        clearToken();
        setAuthError(
          err instanceof GitHubError ? err.message : '登录状态已失效，请重新登录',
        );
      })
      .finally(() => setCheckingStored(false));
  }, []);

  const handleLogout = () => {
    clearToken();
    setSession(null);
    setEditing(null);
  };

  const previewSession: AdminSession | null = previewing
    ? { token: 'dev-preview', user: { login: 'Holidayrabbit', name: '本地预览', avatar_url: '' } }
    : null;
  const active = session ?? previewSession;

  if (checkingStored && !previewing) {
    return (
      <div className="admin">
        <div className="admin-loading">
          <Loader2 size={20} className="admin-spin" />
          正在检查登录状态...
        </div>
      </div>
    );
  }

  if (!active) {
    return (
      <div className="admin">
        <AdminLogin initialError={authError} />
      </div>
    );
  }

  return (
    <SaveRegistryProvider>
      <AdminWorkspace
        token={active.token}
        user={active.user}
        module={module}
        onModule={setModule}
        editing={editing}
        onEdit={setEditing}
        onLogout={session ? handleLogout : undefined}
        previewing={previewing && !session}
      />
    </SaveRegistryProvider>
  );
};

const AdminWorkspace: React.FC<{
  token: string;
  user: GitHubUser;
  module: AdminModule;
  onModule: (module: AdminModule) => void;
  editing: AdminArticle | 'new' | null;
  onEdit: (editing: AdminArticle | 'new' | null) => void;
  onLogout?: () => void;
  previewing: boolean;
}> = ({ token, user, module, onModule, editing, onEdit, onLogout, previewing }) => {
  const save = useUnifiedSave(token, onModule);

  const logout = () => {
    if (!onLogout) return;
    if (save.dirtyIds.length > 0) {
      const names = save.dirtyIds.map((id) => MODULE_LABELS[id]);
      if (!window.confirm(`还有未保存的修改（${names.join('、')}），退出后会丢失。确定退出？`)) return;
    }
    onLogout();
  };

  return (
    <div className="admin">
      {previewing && (
        <div className="admin-notice">本地预览读取 public/content 里的文件，保存不会提交到 GitHub。</div>
      )}
      <AdminChrome
        module={module}
        onModule={onModule}
        token={token}
        user={user}
        onLogout={onLogout ? logout : undefined}
        dirtyIds={save.dirtyIds}
        saving={save.saving}
        onSave={() => void save.saveAll()}
      />
      {save.error && <div className="admin-error admin-error-banner">{save.error}</div>}
      {save.notice && <div className="admin-notice admin-save-plan">{save.notice}</div>}

      <div hidden={module !== 'articles' || editing !== null}>
        <AdminDashboard
          embedded
          token={token}
          user={user}
          onEdit={onEdit}
          onNew={() => onEdit('new')}
          onLogout={logout}
        />
      </div>
      {editing !== null && (
        <div hidden={module !== 'articles'}>
          <ArticleEditor
            key={editing === 'new' ? '__new__' : editing.filename}
            article={editing === 'new' ? null : editing}
            onDone={() => onEdit(null)}
            onCancel={() => onEdit(null)}
          />
        </div>
      )}
      <div data-module="academic" hidden={module !== 'academic'}>
        <AcademicEditor token={token} />
      </div>
      <div data-module="projects" hidden={module !== 'projects'}>
        <ProjectsEditor token={token} />
      </div>
      <div data-module="resume" hidden={module !== 'resume'}>
        <ResumeEditor token={token} />
      </div>
      <div data-module="navigation" hidden={module !== 'navigation'}>
        <NavigationEditor token={token} />
      </div>
    </div>
  );
};

export default Admin;
