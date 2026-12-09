import React, { useState } from 'react';
import type { AcademicActivity, AcademicAuthor, AcademicContent, AcademicPaper, AcademicProject } from '../../data/academic';
import type { Text } from '../../data/text';
import { shortLabel } from '../../data/text';
import { jsonRepoFile, useRegisterDraft } from './draftContext';
import { BilingualInput, ContentFrame, EditorToolbar, EntryList, TextInput } from './widgets';

function blankPaper(): AcademicPaper {
  return {
    title: '',
    authors: [{ name: '', affiliation: '' }],
    url: '',
    urlLabel: '',
    published: '',
    updated: '',
    category: '',
    status: { zh: '', en: '' },
    summary: { zh: '', en: '' },
  };
}

function blankProject(): AcademicProject {
  return {
    title: { zh: '', en: '' },
    period: '',
    role: { zh: '', en: '' },
    status: { zh: '', en: '' },
    summary: { zh: '', en: '' },
  };
}

function blankActivity(): AcademicActivity {
  return { year: '', name: { zh: '', en: '' } };
}

function tidyPaper(paper: AcademicPaper): AcademicPaper {
  const next: AcademicPaper = {
    ...paper,
    authors: paper.authors
      .filter((author) => author.name.trim() || author.affiliation.trim())
      .map((author) => {
        if (author.equalContribution) return author;
        const rest = { ...author };
        delete rest.equalContribution;
        return rest;
      }),
  };
  if (!next.version?.trim()) delete next.version;
  return next;
}

const AcademicForm: React.FC<{
  initial: AcademicContent;
  onReload: () => void;
}> = ({ initial, onReload }) => {
  const [papers, setPapers] = useState(initial.papers);
  const [projects, setProjects] = useState(initial.researchProjects);
  const [activities, setActivities] = useState(initial.academicActivities);
  const [localError, setLocalError] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const current: AcademicContent = { papers, researchProjects: projects, academicActivities: activities };
  const dirty = JSON.stringify(current) !== baseline;

  useRegisterDraft({
    id: 'academic',
    dirty,
    collect: async () => {
      if (papers.some((paper) => !paper.title.trim())) {
        setLocalError('每篇论文都需要标题');
        throw new Error('每篇论文都需要标题');
      }
      setLocalError(null);
      const next: AcademicContent = {
        papers: papers.map(tidyPaper),
        researchProjects: projects,
        academicActivities: activities,
      };
      return {
        files: [jsonRepoFile('public/content/academic.json', next)],
        label: '学术',
        message: 'content: 更新学术页',
      };
    },
    markSaved: () => {
      const next: AcademicContent = {
        papers: papers.map(tidyPaper),
        researchProjects: projects,
        academicActivities: activities,
      };
      setPapers(next.papers);
      setBaseline(JSON.stringify(next));
    },
  });

  return (
    <div>
      <EditorToolbar
        title="学术"
        onDiscard={() => {
          if (dirty && !window.confirm('放弃学术页里还没保存的修改？')) return;
          onReload();
        }}
      />
      {localError && <div className="admin-error admin-error-banner">{localError}</div>}
      <EntryList
        title="论文"
        items={papers}
        onChange={setPapers}
        createItem={blankPaper}
        labelOf={(paper) => paper.title}
      >
        {(paper, update) => (
          <>
            <TextInput label="标题" value={paper.title} onChange={(title) => update({ ...paper, title })} />
            <div className="admin-form-row">
              <TextInput label="链接" value={paper.url} onChange={(url) => update({ ...paper, url })} />
              <TextInput label="链接文字" value={paper.urlLabel} onChange={(urlLabel) => update({ ...paper, urlLabel })} />
            </div>
            <div className="admin-form-row">
              <TextInput label="发表日期" value={paper.published} onChange={(published) => update({ ...paper, published })} placeholder="2026-09-15" />
              <TextInput label="更新日期" value={paper.updated} onChange={(updated) => update({ ...paper, updated })} placeholder="2026-11-06" />
            </div>
            <div className="admin-form-row">
              <TextInput label="版本" value={paper.version ?? ''} onChange={(version) => update({ ...paper, version })} placeholder="v2" />
              <TextInput label="分类" value={paper.category} onChange={(category) => update({ ...paper, category })} placeholder="cs.CR" />
            </div>
            <BilingualInput label="状态" value={paper.status} onChange={(status: Text) => update({ ...paper, status })} multiline />
            <BilingualInput label="摘要" value={paper.summary} onChange={(summary: Text) => update({ ...paper, summary })} multiline />
            <EntryList
              nested
              title="作者"
              items={paper.authors}
              onChange={(authors) => update({ ...paper, authors })}
              createItem={(): AcademicAuthor => ({ name: '', affiliation: '' })}
              labelOf={(author) => author.name}
            >
              {(author, updateAuthor) => (
                <>
                  <div className="admin-form-row">
                    <TextInput label="姓名" value={author.name} onChange={(name) => updateAuthor({ ...author, name })} />
                    <TextInput label="单位" value={author.affiliation} onChange={(affiliation) => updateAuthor({ ...author, affiliation })} />
                  </div>
                  <label className="admin-check-line">
                    <input
                      type="checkbox"
                      className="admin-check"
                      checked={Boolean(author.equalContribution)}
                      onChange={(event) => updateAuthor({ ...author, equalContribution: event.target.checked })}
                    />
                    共同一作
                  </label>
                </>
              )}
            </EntryList>
          </>
        )}
      </EntryList>

      <EntryList
        title="研究项目"
        items={projects}
        onChange={setProjects}
        createItem={blankProject}
        labelOf={(project) => shortLabel(project.title)}
      >
        {(project, update) => (
          <>
            <BilingualInput label="标题" value={project.title} onChange={(title) => update({ ...project, title })} />
            <div className="admin-form-row">
              <TextInput label="时间" value={project.period} onChange={(period) => update({ ...project, period })} />
              <BilingualInput label="角色" value={project.role} onChange={(role) => update({ ...project, role })} />
            </div>
            <BilingualInput label="状态" value={project.status} onChange={(status) => update({ ...project, status })} multiline />
            <BilingualInput label="简介" value={project.summary} onChange={(summary) => update({ ...project, summary })} multiline />
          </>
        )}
      </EntryList>

      <EntryList
        title="学术活动"
        items={activities}
        onChange={setActivities}
        createItem={blankActivity}
        labelOf={(activity) => shortLabel(activity.name)}
      >
        {(activity, update) => (
          <>
            <TextInput label="年份" value={activity.year} onChange={(year) => update({ ...activity, year })} />
            <BilingualInput label="名称" value={activity.name} onChange={(name) => update({ ...activity, name })} />
          </>
        )}
      </EntryList>
    </div>
  );
};

const AcademicEditor: React.FC<{ token: string }> = ({ token }) => (
  <ContentFrame<AcademicContent> token={token} repoPath="public/content/academic.json">
    {({ initial, reload }) => <AcademicForm initial={initial} onReload={reload} />}
  </ContentFrame>
);

export default AcademicEditor;
