import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { getLatestDeploy } from '../../utils/githubApi';
import type { DeployRun, GitHubUser } from '../../utils/githubApi';

export type AdminModule = 'articles' | 'academic' | 'projects' | 'resume' | 'navigation';

const MODULES: { id: AdminModule; label: string }[] = [
  { id: 'articles', label: '文章' },
  { id: 'academic', label: '学术' },
  { id: 'projects', label: '项目' },
  { id: 'resume', label: '简历' },
  { id: 'navigation', label: '首页导航' },
];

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
    <a href={run.html_url} target="_blank" rel="noreferrer" className={className} title="查看 GitHub Actions 部署详情">
      <span className="admin-deploy-dot" />
      {label}
    </a>
  );
}

const AdminChrome: React.FC<{
  module: AdminModule;
  onModule: (module: AdminModule) => void;
  token: string;
  user: GitHubUser;
  onLogout?: () => void;
}> = ({ module, onModule, token, user, onLogout }) => {
  const [deploy, setDeploy] = useState<DeployRun | null>(null);
  const [deploying, setDeploying] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV && token === 'dev-preview') return;
    let cancelled = false;
    const poll = async () => {
      const run = await getLatestDeploy(token);
      if (!cancelled) {
        setDeploy(run);
        setDeploying(run?.status === 'queued' || run?.status === 'in_progress');
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 25000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token, deploying]);

  return (
    <div className="admin-chrome">
      <div className="admin-modules" role="tablist" aria-label="内容模块">
        {MODULES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={module === item.id}
            className={module === item.id ? 'admin-module active' : 'admin-module'}
            onClick={() => onModule(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="admin-chrome-account">
        <DeployChip run={deploy} />
        <div className="admin-user">
          {user.avatar_url && <img src={user.avatar_url} alt="" className="admin-avatar" />}
          <span>{user.name || user.login}</span>
        </div>
        {onLogout && (
          <button type="button" className="admin-btn admin-btn-icon" onClick={onLogout} title="退出登录">
            <LogOut size={15} />
          </button>
        )}
      </div>
    </div>
  );
};

export default AdminChrome;
