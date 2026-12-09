import React, { useState } from 'react';
import type { ProjectItem, ProjectsContent } from '../../data/projects';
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
  saving: boolean;
  onReload: () => void;
  onSave: (next: ProjectsContent) => Promise<void>;
}> = ({ initial, saving, onReload, onSave }) => {
  const [projects, setProjects] = useState(initial.projects);
  const [localError, setLocalError] = useState<string | null>(null);

  const save = () => {
    if (projects.some((project) => !project.name.trim())) {
      setLocalError('每个项目都需要名称');
      return;
    }
    setLocalError(null);
    void onSave({ projects });
  };

  return (
    <div>
      <EditorToolbar title="项目" saving={saving} onSave={save} onReload={onReload} />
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
    {({ initial, saving, reload, save }) => (
      <ProjectsForm
        initial={initial}
        saving={saving}
        onReload={reload}
        onSave={(next) => save(next, 'content: 更新项目页')}
      />
    )}
  </ContentFrame>
);

export default ProjectsEditor;
