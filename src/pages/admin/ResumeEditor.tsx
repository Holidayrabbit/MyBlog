import React, { useState } from 'react';
import type { Award, ProfileContent, ProfileLink, ProfileSectionKey, ResumeEntry } from '../../data/profile';
import type { LocalText, Text } from '../../data/text';
import { isBlankText, optionalText, shortLabel } from '../../data/text';
import { publicAsset } from '../../hooks/useSiteContent';
import { fileToBase64 } from '../../utils/githubApi';
import { jsonRepoFile, useRegisterDraft } from './draftContext';
import {
  BilingualInput,
  ContentFrame,
  EditorToolbar,
  EntryList,
  TextInput,
} from './widgets';

const SECTION_FIELDS: { key: ProfileSectionKey; label: string }[] = [
  { key: 'about', label: '关于我' },
  { key: 'interests', label: '研究兴趣' },
  { key: 'education', label: '教育经历' },
  { key: 'awards', label: '荣誉奖项' },
  { key: 'research', label: '研究经历' },
  { key: 'projects', label: '项目经历' },
  { key: 'internships', label: '工作经历' },
  { key: 'skills', label: '技能' },
];

interface PendingUpload {
  path: string;
  file: File;
}

function blankEntry(): ResumeEntry {
  return { period: '', title: { zh: '', en: '' }, bullets: [] };
}

function blankAward(): Award {
  return { year: '', name: { zh: '', en: '' } };
}

function blankLink(): ProfileLink {
  return { label: '', url: 'https://' };
}

function tidyEntry(entry: ResumeEntry): ResumeEntry {
  const next: ResumeEntry = { period: entry.period, title: entry.title };
  if (!isBlankText(entry.subtitle)) next.subtitle = entry.subtitle;
  const bullets = (entry.bullets ?? []).filter((bullet) => !isBlankText(bullet));
  if (bullets.length > 0) next.bullets = bullets;
  return next;
}

function tidyAward(award: Award): Award {
  const next: Award = { name: award.name };
  if (award.year?.trim()) next.year = award.year;
  if (award.url?.trim()) next.url = award.url;
  return next;
}

function asLocal(value: Text): LocalText {
  return typeof value === 'string' ? { zh: value, en: value } : value;
}

function ResumeEntryFields({ entry, onChange }: { entry: ResumeEntry; onChange: (next: ResumeEntry) => void }) {
  return (
    <>
      <BilingualInput label="时间" value={entry.period} onChange={(period) => onChange({ ...entry, period })} />
      <BilingualInput label="标题" value={entry.title} onChange={(title) => onChange({ ...entry, title })} />
      <BilingualInput
        label="副标题"
        value={entry.subtitle ?? ''}
        onChange={(subtitle) => onChange({ ...entry, subtitle: optionalText(subtitle) })}
      />
      <EntryList
        nested
        title="要点"
        hint="支持 [文字](链接) 和 **加粗**"
        items={entry.bullets ?? []}
        onChange={(bullets) => onChange({ ...entry, bullets })}
        createItem={() => ({ zh: '', en: '' })}
        labelOf={(bullet) => shortLabel(bullet)}
      >
        {(bullet, updateBullet) => <BilingualInput label="要点" value={bullet} onChange={updateBullet} multiline />}
      </EntryList>
    </>
  );
}

function FileField({
  label,
  path,
  accept,
  preview,
  onFile,
}: {
  label: string;
  path: string;
  accept: string;
  preview?: string;
  onFile: (file: File) => void;
}) {
  return (
    <div className="admin-field">
      <span>{label}</span>
      <div className="admin-file-row">
        {preview && <img className="admin-avatar-preview" src={preview} alt="" />}
        <span className="admin-muted">{path}</span>
        <label className="admin-btn">
          上传
          <input
            type="file"
            accept={accept}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onFile(file);
            }}
          />
        </label>
      </div>
    </div>
  );
}

function tidyProfile(profile: ProfileContent): ProfileContent {
  return {
    ...profile,
    links: profile.links.filter((link) => link.label.trim() || link.url.trim()),
    about: profile.about.filter((item) => !isBlankText(item)),
    interests: profile.interests.filter((item) => !isBlankText(item)),
    education: profile.education.map(tidyEntry),
    awards: profile.awards.map(tidyAward),
    research: profile.research.map(tidyEntry),
    projects: profile.projects.map(tidyEntry),
    internships: profile.internships.map(tidyEntry),
    skills: profile.skills.filter((item) => !isBlankText(item)),
  };
}

const ResumeForm: React.FC<{
  initial: ProfileContent;
  onReload: () => void;
}> = ({ initial, onReload }) => {
  const [profile, setProfile] = useState(initial);
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(profile) !== baseline || uploads.length > 0;

  const patch = (partial: Partial<ProfileContent>) => setProfile((current) => ({ ...current, ...partial }));

  const queueFile = (file: File, folder: string, assign: (publicPath: string) => void) => {
    const safe = file.name.replace(/[^\w.-]/g, '_') || 'file';
    const repoPath = `public/${folder}/${Date.now().toString(36)}-${safe}`;
    const publicPath = repoPath.replace(/^public\//, '');
    setUploads((current) => [...current, { path: repoPath, file }]);
    setPreviews((current) => ({ ...current, [publicPath]: URL.createObjectURL(file) }));
    assign(publicPath);
  };

  useRegisterDraft({
    id: 'resume',
    dirty,
    collect: async () => {
      if (!profile.name.zh.trim() && !profile.name.en.trim()) {
        setLocalError('需要填写姓名');
        throw new Error('需要填写姓名');
      }
      setLocalError(null);
      const next = tidyProfile(profile);
      const extras = await Promise.all(
        uploads.map(async (item) => ({
          path: item.path,
          content: await fileToBase64(item.file),
          encoding: 'base64' as const,
        })),
      );
      return {
        files: [jsonRepoFile('public/content/profile.json', next), ...extras],
        label: '简历',
        message: 'content: 更新简历',
      };
    },
    markSaved: () => {
      const next = tidyProfile(profile);
      setProfile(next);
      setBaseline(JSON.stringify(next));
      setUploads([]);
    },
  });

  const experience = (
    key: 'education' | 'research' | 'projects' | 'internships',
    title: string,
  ) => (
    <EntryList
      title={title}
      items={profile[key]}
      onChange={(items) => patch({ [key]: items })}
      createItem={blankEntry}
      labelOf={(entry) => shortLabel(entry.title)}
    >
      {(entry, update) => <ResumeEntryFields entry={entry} onChange={update} />}
    </EntryList>
  );

  return (
    <div>
      <EditorToolbar
        title="简历"
        onDiscard={() => {
          if (dirty && !window.confirm('放弃简历里还没保存的修改？')) return;
          onReload();
        }}
      />
      {localError && <div className="admin-error admin-error-banner">{localError}</div>}
      <p className="admin-field-hint">中英文字段左右并排。两边内容相同的字段会继续存成一条文字。头像、PDF 和这里的修改会跟顶部「保存全部」放进同一个 commit。</p>

      <section className="admin-section-block">
        <div className="admin-section-head">
          <h2>基本信息</h2>
        </div>
        <div className="admin-entry">
          <div className="admin-entry-body">
            <BilingualInput label="姓名" value={profile.name} onChange={(name) => patch({ name: asLocal(name) })} />
            <BilingualInput label="身份" value={profile.role} onChange={(role) => patch({ role: asLocal(role) })} />
            <div className="admin-form-row">
              <TextInput label="邮箱" value={profile.email} onChange={(email) => patch({ email })} />
              <BilingualInput label="所在地" value={profile.location} onChange={(location) => patch({ location: asLocal(location) })} />
            </div>
            <FileField
              label="头像"
              path={profile.avatar}
              accept="image/png,image/jpeg,image/webp,image/gif"
              preview={previews[profile.avatar] || publicAsset(profile.avatar)}
              onFile={(file) => queueFile(file, 'profile', (avatar) => patch({ avatar }))}
            />
            <div className="admin-form-row">
              <TextInput label="头像路径" value={profile.avatar} onChange={(avatar) => patch({ avatar })} />
              <TextInput label="简历 PDF 路径" value={profile.resumePdf} onChange={(resumePdf) => patch({ resumePdf })} />
            </div>
            <FileField
              label="简历 PDF"
              path={profile.resumePdf}
              accept="application/pdf"
              onFile={(file) => queueFile(file, 'pdfs', (resumePdf) => patch({ resumePdf }))}
            />
          </div>
        </div>
      </section>

      <EntryList
        title="外链"
        items={profile.links}
        onChange={(links) => patch({ links })}
        createItem={blankLink}
        labelOf={(link) => link.label}
      >
        {(link, update) => (
          <div className="admin-form-row">
            <TextInput label="名称" value={link.label} onChange={(label) => update({ ...link, label })} />
            <TextInput label="链接" value={link.url} onChange={(url) => update({ ...link, url })} />
          </div>
        )}
      </EntryList>

      <EntryList
        title="关于我"
        items={profile.about}
        onChange={(about) => patch({ about })}
        createItem={() => ({ zh: '', en: '' })}
        labelOf={(item) => shortLabel(item)}
      >
        {(item, update) => <BilingualInput label="段落" value={item} onChange={update} multiline />}
      </EntryList>

      <EntryList
        title="研究兴趣"
        items={profile.interests}
        onChange={(interests) => patch({ interests })}
        createItem={() => ({ zh: '', en: '' })}
        labelOf={(item) => shortLabel(item)}
      >
        {(item, update) => <BilingualInput label="兴趣" value={item} onChange={update} />}
      </EntryList>

      {experience('education', '教育经历')}

      <EntryList
        title="荣誉奖项"
        items={profile.awards}
        onChange={(awards) => patch({ awards })}
        createItem={blankAward}
        labelOf={(award) => shortLabel(award.name)}
      >
        {(award, update) => (
          <>
            <div className="admin-form-row">
              <TextInput label="年份" value={award.year ?? ''} onChange={(year) => update({ ...award, year })} />
              <TextInput label="链接（可选）" value={award.url ?? ''} onChange={(url) => update({ ...award, url })} />
            </div>
            <BilingualInput label="名称" value={award.name} onChange={(name) => update({ ...award, name })} />
          </>
        )}
      </EntryList>

      {experience('research', '研究经历')}
      {experience('projects', '项目经历')}
      {experience('internships', '工作经历')}

      <EntryList
        title="技能"
        hint="一行一条。用 **分类：** 标出分类名"
        items={profile.skills}
        onChange={(skills) => patch({ skills })}
        createItem={() => ({ zh: '', en: '' })}
        labelOf={(item) => shortLabel(item)}
      >
        {(item, update) => <BilingualInput label="技能" value={item} onChange={update} />}
      </EntryList>

      <section className="admin-section-block">
        <div className="admin-section-head">
          <h2>区块标题</h2>
        </div>
        <div className="admin-entry">
          <div className="admin-entry-body">
            {SECTION_FIELDS.map((section) => (
              <BilingualInput
                key={section.key}
                label={section.label}
                value={profile.sectionTitles[section.key]}
                onChange={(value) =>
                  patch({
                    sectionTitles: { ...profile.sectionTitles, [section.key]: asLocal(value) },
                  })
                }
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

const ResumeEditor: React.FC<{ token: string }> = ({ token }) => (
  <ContentFrame<ProfileContent> token={token} repoPath="public/content/profile.json">
    {({ initial, reload }) => <ResumeForm initial={initial} onReload={reload} />}
  </ContentFrame>
);

export default ResumeEditor;
