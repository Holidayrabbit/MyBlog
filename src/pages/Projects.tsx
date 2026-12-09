import React from 'react';
import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSiteContent } from '../hooks/useSiteContent';

const Projects: React.FC = () => {
  const { t } = useTranslation();
  const { data, error } = useSiteContent('projects');

  usePageMeta(t('projects'));

  if (!data) {
    return (
      <div className="container">
        <div className="loading">{error ? `加载项目失败: ${error}` : ''}</div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="project-rows">
        {data.projects.map((project) => (
          <article key={project.id} className="project-row">
            <div className="project-main">
              <h3 className="project-name">{project.name}</h3>
              <div className="project-links">
                {project.url !== '#' && (
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="project-link"
                  >
                    {`${t('viewProject')} ↗`}
                  </a>
                )}
                {project.github !== '#' && (
                  <a
                    href={project.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="project-link"
                  >
                    {`${t('viewCode')} ↗`}
                  </a>
                )}
              </div>
            </div>
            <div className="project-body">
              <p className="project-description">{project.description}</p>
              {project.tags.length > 0 && (
                <p className="dot-tags">{project.tags.join(' · ')}</p>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default Projects;
