import React, { useState } from 'react';
import type { ProjectItem, ProjectsContent } from '../../data/projects';
import { jsonRepoFile, useRegisterDraft } from './draftContext';
import { ContentFrame, EditorToolbar, EntryList, TagsInput, TextInput } from './widgets';

function blankProject(): ProjectItem {
  return {
    id: `p-${Date.now().toString(36)}`,
    name: '',
    description: '',
    url: '',
    github: '',
    tags: [],
  };
}

const ProjectsForm: React.FC<{
  initial: ProjectsContent;
  onReload: () => void;
}> = ({ initial, onReload }) => {
  const [projects, setProjects] = useState(initial.projects);
  const [localError, setLocalError] = useState<string | null>(null);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial.projects));
  const dirty = JSON.stringify(projects) !== baseline;

  useRegisterDraft({
    id: 'projects',
    dirty,
    collect: async () => {
      if (projects.some((project) => !project.name.trim())) {
        setLocalError('每个项目都需要名称');
        throw new Error('每个项目都需要名称');
      }
      setLocalError(null);
      return {
        files: [jsonRepoFile('public/content/projects.json', { projects })],
        label: '项目',
        message: 'content: 更新项目页',
      };
    },
    markSaved: () => setBaseline(JSON.stringify(projects)),
  });

  return (
    <div>
      <EditorToolbar
        title="项目"
        onDiscard={() => {
          if (dirty && !window.confirm('放弃项目页里还没保存的修改？')) return;
          onReload();
        }}
      />
      {localError && <div className="admin-error admin-error-banner">{localError}</div>}
      <p className="admin-field-hint">简介目前是一段文字，页面不按语言切换。GitHub 填 # 表示不链到仓库。</p>
      <EntryList
        title="项目列表"
        items={projects}
        onChange={setProjects}
        createItem={blankProject}
        labelOf={(project) => project.name}
      >
        {(project, update) => (
          <>
            <TextInput label="名称" value={project.name} onChange={(name) => update({ ...project, name })} />
            <TextInput label="简介" value={project.description} onChange={(description) => update({ ...project, description })} multiline />
            <div className="admin-form-row">
              <TextInput label="项目链接" value={project.url} onChange={(url) => update({ ...project, url })} />
              <TextInput label="GitHub" value={project.github} onChange={(github) => update({ ...project, github })} />
            </div>
            <TagsInput tags={project.tags} onChange={(tags) => update({ ...project, tags })} />
          </>
        )}
      </EntryList>
    </div>
  );
};

const ProjectsEditor: React.FC<{ token: string }> = ({ token }) => (
  <ContentFrame<ProjectsContent> token={token} repoPath="public/content/projects.json">
    {({ initial, reload }) => <ProjectsForm initial={initial} onReload={reload} />}
  </ContentFrame>
);

export default ProjectsEditor;
