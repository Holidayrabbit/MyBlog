import React from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Github } from 'lucide-react';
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
      <div className="projects-grid">
        {data.projects.map((project) => (
          <div key={project.id} className="project-card">
            <div className="project-header">
              <h3 className="project-name">{project.name}</h3>
              <div className="project-links">
                {project.url !== '#' && (
                  <a 
                    href={project.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="project-link"
                    title={t('viewProject')}
                  >
                    <ExternalLink size={18} />
                  </a>
                )}
                <a 
                  href={project.github} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="project-link"
                  title={t('viewCode')}
                >
                  <Github size={18} />
                </a>
              </div>
            </div>
            
            <p className="project-description">{project.description}</p>
            
            <div className="project-tags">
              {project.tags.map((tag) => (
                <span key={tag} className="project-tag">{tag}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Projects;
