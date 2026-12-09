import React, { useState } from 'react';
import type { LogoTone, NavLinkGroup, NavLinkItem, NavigationContent } from '../../data/navigation';
import { publicAsset } from '../../hooks/useSiteContent';
import { fileToBase64 } from '../../utils/githubApi';
import { BRAND_LOGOS } from './brandLogos';
import { jsonRepoFile, useRegisterDraft } from './draftContext';
import { BilingualInput, ContentFrame, EditorToolbar, EntryList, TextInput } from './widgets';

interface PendingUpload {
  path: string;
  file: File;
}

function blankLink(): NavLinkItem {
  return {
    name: '',
    url: 'https://',
    logo: BRAND_LOGOS[0].file,
    logoTone: BRAND_LOGOS[0].tone,
    desc: { zh: '', en: '' },
  };
}

function blankGroup(): NavLinkGroup {
  return {
    key: `group-${Date.now().toString(36)}`,
    name: { zh: '', en: '' },
    links: [],
  };
}

function LogoField({
  link,
  preview,
  onChange,
  onFile,
}: {
  link: NavLinkItem;
  preview?: string;
  onChange: (next: NavLinkItem) => void;
  onFile: (file: File) => void;
}) {
  const src = preview || (link.logo ? publicAsset(link.logo) : '');
  const toneClass = link.logoTone === 'mono' ? 'nav-card-logo nav-card-logo-mono' : 'nav-card-logo';
  return (
    <div className="admin-field">
      <span>图标</span>
      <div className="admin-logo-current">
        {src && <img className={toneClass} src={src} alt="" width={22} height={22} />}
        <span className="admin-muted">{link.logo || '未选择'}</span>
      </div>
      <div className="admin-logo-grid">
        {BRAND_LOGOS.map((logo) => (
          <button
            key={logo.id}
            type="button"
            className={link.logo === logo.file ? 'admin-logo-option active' : 'admin-logo-option'}
            title={logo.name}
            onClick={() => onChange({ ...link, logo: logo.file, logoTone: logo.tone })}
          >
            <img
              className={logo.tone === 'mono' ? 'nav-card-logo nav-card-logo-mono' : 'nav-card-logo'}
              src={publicAsset(logo.file)}
              alt={logo.name}
            />
          </button>
        ))}
      </div>
      <div className="admin-logo-actions">
        <label className="admin-btn">
          上传图标
          <input
            type="file"
            accept="image/svg+xml,image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onFile(file);
            }}
          />
        </label>
        <label className="admin-check-line">
          <input
            type="checkbox"
            className="admin-check"
            checked={link.logoTone === 'mono'}
            onChange={(event) => onChange({ ...link, logoTone: (event.target.checked ? 'mono' : 'brand') as LogoTone })}
          />
          深色主题下反色（适合纯黑图标）
        </label>
      </div>
    </div>
  );
}

const NavigationForm: React.FC<{
  initial: NavigationContent;
  onReload: () => void;
}> = ({ initial, onReload }) => {
  const [groups, setGroups] = useState(initial.groups);
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial.groups));
  const dirty = JSON.stringify(groups) !== baseline || uploads.length > 0;

  const attachFile = (link: NavLinkItem, update: (next: NavLinkItem) => void, file: File) => {
    const safe = file.name.replace(/[^\w.-]/g, '_') || 'logo';
    const repoPath = `public/brand-logos/uploads/${Date.now().toString(36)}-${safe}`;
    const publicPath = repoPath.replace(/^public\//, '');
    setUploads((current) => [...current, { path: repoPath, file }]);
    setPreviews((current) => ({ ...current, [publicPath]: URL.createObjectURL(file) }));
    update({ ...link, logo: publicPath });
  };

  useRegisterDraft({
    id: 'navigation',
    dirty,
    collect: async () => {
      for (const group of groups) {
        if (!group.key.trim()) {
          setLocalError('每个分组都需要标识');
          throw new Error('每个分组都需要标识');
        }
        if (!group.name.zh.trim() && !group.name.en.trim()) {
          setLocalError('每个分组都需要标题');
          throw new Error('每个分组都需要标题');
        }
        for (const link of group.links) {
          if (!link.name.trim() || !link.url.trim()) {
            setLocalError('每个站点都需要名称和链接');
            throw new Error('每个站点都需要名称和链接');
          }
          if (!link.logo.trim()) {
            const message = `「${link.name || '未命名站点'}」需要一个图标`;
            setLocalError(message);
            throw new Error(message);
          }
        }
      }
      setLocalError(null);
      const extras = await Promise.all(
        uploads.map(async (item) => ({
          path: item.path,
          content: await fileToBase64(item.file),
          encoding: 'base64' as const,
        })),
      );
      return {
        files: [jsonRepoFile('public/content/navigation.json', { groups }), ...extras],
        label: '首页导航',
        message: 'content: 更新首页导航',
      };
    },
    markSaved: () => {
      setBaseline(JSON.stringify(groups));
      setUploads([]);
    },
  });

  return (
    <div>
      <EditorToolbar
        title="首页导航"
        onDiscard={() => {
          if (dirty && !window.confirm('放弃首页导航里还没保存的修改？')) return;
          onReload();
        }}
      />
      {localError && <div className="admin-error admin-error-banner">{localError}</div>}
      <p className="admin-field-hint">图标从仓库里的品牌标里选，或上传一张。点顶部「保存全部」时，图标和这里的修改会跟其他模块放进同一个 commit。纯黑图标请勾选反色，深色主题里才会看得见。</p>
      <EntryList
        title="分组"
        items={groups}
        onChange={setGroups}
        createItem={blankGroup}
        labelOf={(group) => group.name.zh || group.name.en}
      >
        {(group, update) => (
          <>
            <div className="admin-form-row">
              <TextInput label="标识" value={group.key} onChange={(key) => update({ ...group, key })} />
              <BilingualInput label="分组标题" value={group.name} onChange={(name) => update({ ...group, name: typeof name === 'string' ? { zh: name, en: name } : name })} />
            </div>
            <EntryList
              nested
              title="站点"
              items={group.links}
              onChange={(links) => update({ ...group, links })}
              createItem={blankLink}
              labelOf={(link) => link.name}
            >
              {(link, updateLink) => (
                <>
                  <div className="admin-form-row">
                    <TextInput label="名称" value={link.name} onChange={(name) => updateLink({ ...link, name })} />
                    <TextInput label="链接" value={link.url} onChange={(url) => updateLink({ ...link, url })} />
                  </div>
                  <BilingualInput label="简介" value={link.desc} onChange={(desc) => updateLink({ ...link, desc: typeof desc === 'string' ? { zh: desc, en: desc } : desc })} />
                  <LogoField
                    link={link}
                    preview={previews[link.logo]}
                    onChange={updateLink}
                    onFile={(file) => attachFile(link, updateLink, file)}
                  />
                </>
              )}
            </EntryList>
          </>
        )}
      </EntryList>
    </div>
  );
};

const NavigationEditor: React.FC<{ token: string }> = ({ token }) => (
  <ContentFrame<NavigationContent> token={token} repoPath="public/content/navigation.json">
    {({ initial, reload }) => <NavigationForm initial={initial} onReload={reload} />}
  </ContentFrame>
);

export default NavigationEditor;
