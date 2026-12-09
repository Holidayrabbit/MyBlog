import React from 'react';
import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSiteContent } from '../hooks/useSiteContent';
import type { AcademicAuthor } from '../data/academic';
import type { Language } from '../data/profile';
import { textOf } from '../data/text';

function AuthorList({ authors, equalLabel }: { authors: AcademicAuthor[]; equalLabel: string }) {
  return (
    <p className="academic-authors">
      {authors.map((author, index) => (
        <span key={author.name}>
          {`${index > 0 ? ', ' : ''}${author.name}`}
          {author.equalContribution && (
            <sup className="academic-star" title={equalLabel}>*</sup>
          )}
        </span>
      ))}
    </p>
  );
}

const Academic: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { data, error } = useSiteContent('academic');
  const lang: Language = i18n.language.startsWith('zh') ? 'zh' : 'en';

  usePageMeta(t('academic'));

  if (!data) {
    return (
      <div className="container">
        <div className="loading">{error ? `加载学术页失败: ${error}` : ''}</div>
      </div>
    );
  }

  const { papers, researchProjects, academicActivities } = data;

  return (
    <div className="container">
      <div className="academic-layout">
        <section className="academic-section">
          <h2 className="section-title">{t('publishedPapers')}</h2>
          <div className="academic-list">
            {papers.map((paper) => (
              <article key={paper.url} className="academic-entry">
                <h3>
                  <a href={paper.url} target="_blank" rel="noopener noreferrer">{paper.title}</a>
                </h3>
                <div className="academic-byline">
                  <AuthorList authors={paper.authors} equalLabel={t('equalContribution')} />
                  <p className="academic-note">{`* ${t('equalContribution')}`}</p>
                </div>
                <p className="academic-meta">
                  <a href={paper.url} target="_blank" rel="noopener noreferrer">{paper.urlLabel}</a>
                  <span>{` · ${paper.category}`}</span>
                  <span>{` · ${paper.published}`}</span>
                  {paper.version ? (
                    <span>{` · ${paper.version} ${paper.updated}`}</span>
                  ) : (
                    paper.updated && <span>{` · ${paper.updated}`}</span>
                  )}
                </p>
                <p className="academic-status">{textOf(paper.status, lang)}</p>
                <p className="academic-summary">{textOf(paper.summary, lang)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="academic-section">
          <h2 className="section-title">{t('researchProjects')}</h2>
          <div className="academic-list">
            {researchProjects.map((project) => (
              <article key={textOf(project.title, 'en')} className="academic-entry">
                <h3>{textOf(project.title, lang)}</h3>
                <p className="academic-meta">
                  <span>{project.period}</span>
                  <span>{` · ${textOf(project.role, lang)}`}</span>
                </p>
                <p className="academic-status">{textOf(project.status, lang)}</p>
                <p className="academic-summary">{textOf(project.summary, lang)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="academic-section">
          <h2 className="section-title">{t('academicActivities')}</h2>
          <ul className="academic-activity-list">
            {academicActivities.map((activity) => (
              <li key={`${activity.year}-${textOf(activity.name, 'en')}`}>
                <span className="award-year">{activity.year}</span>
                {textOf(activity.name, lang)}
              </li>
            ))}
          </ul>
        </section>

        <section className="contact-section">
          <h2 className="section-title">{t('contact')}</h2>
          <div className="contact-info">
            <p>{t('academicContact')}</p>
            <div className="contact-links">
              <a href="mailto:zhaoqie888@icloud.com" className="contact-link">
                📧 Email: zhaoqie888@icloud.com
              </a>
              <a href="https://www.linkedin.com/in/fulin-zhao-261479308/" target="_blank" rel="noopener noreferrer" className="contact-link">
                💼 LinkedIn
              </a>
              <a href="https://github.com/Holidayrabbit" target="_blank" rel="noopener noreferrer" className="contact-link">
                🐱 GitHub
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Academic;
