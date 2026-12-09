import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLatestArticles } from '../hooks/useArticles';
import { usePageMeta } from '../hooks/usePageMeta';
import { fetchArticleContent } from '../utils/articles';
import { prefetchRoute } from '../routePreload';
import { publicAsset, useSiteContent } from '../hooks/useSiteContent';
import type { Language, LogoTone } from '../data/navigation';

function NavLogo({ logo, tone }: { logo: string; tone?: LogoTone }) {
  if (!logo) return null;
  return (
    <img
      className={tone === 'mono' ? 'nav-card-logo nav-card-logo-mono' : 'nav-card-logo'}
      src={publicAsset(logo)}
      alt=""
      width={22}
      height={22}
    />
  );
}

const Home: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang: Language = i18n.language.startsWith('zh') ? 'zh' : 'en';
  const { articles, loading, error } = useLatestArticles(2);
  const { data: navigation, error: navError } = useSiteContent('navigation');

  usePageMeta(undefined, t('subtitle'));

  return (
    <div className="container">
      <section className="hero">
        <h1 className="hero-title">{t('welcome')}</h1>
        <p className="hero-subtitle">{t('subtitle')}</p>
      </section>

      <section className="latest-articles">
        <h2 className="section-title">{t('latestArticles')}</h2>
        {loading ? (
          <div className="loading">正在加载最新文章...</div>
        ) : error ? (
          <div className="error">加载文章失败: {error}</div>
        ) : articles.length > 0 ? (
          <div className="article-rows">
            {articles.map((article) => (
              <article key={article.id} className="article-row">
                <time className="article-date" dateTime={article.dateSort}>{article.date}</time>
                <div className="article-row-body">
                  <h3 className="article-title">
                    <Link
                      to={`/articles/${article.id}`}
                      onMouseEnter={() => {
                        prefetchRoute('article');
                        void fetchArticleContent(article.filename);
                      }}
                      onFocus={() => {
                        prefetchRoute('article');
                        void fetchArticleContent(article.filename);
                      }}
                    >
                      {article.title}
                    </Link>
                  </h3>
                  <p className="article-excerpt">{article.excerpt}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="no-articles">暂无文章</div>
        )}
      </section>

      <section className="site-navigation">
        <h2 className="section-title">{t('siteNavigation')}</h2>
        {navError ? (
          <div className="error">{`加载导航失败: ${navError}`}</div>
        ) : (
          <div className="nav-columns">
            {navigation?.groups.map((group) => (
              <div key={group.key} className="nav-group">
                <h3 className="nav-group-title">{group.name[lang]}</h3>
                <ul className="nav-list">
                  {group.links.map((link) => (
                    <li key={link.url}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nav-row"
                      >
                        <span className="nav-row-name">
                          <NavLogo logo={link.logo} tone={link.logoTone} />
                          {link.name}
                        </span>
                        <span className="nav-row-desc">{link.desc[lang]}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Home;
