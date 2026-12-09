import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * 预渲染 HTML 固定是中文。首屏渲染也必须是中文，hydration 才能对上；
 * 用户保存的语言放在 effect 里再切换，避免把正文换成 loading。
 * 非预渲染入口（开发服务器、404 外壳）会在 main.tsx 里提前切好语言。
 */
const PreferencesBootstrap: React.FC = () => {
  const { i18n } = useTranslation();

  useEffect(() => {
    const saved = localStorage.getItem('language');
    if (saved && saved !== i18n.language) {
      void i18n.changeLanguage(saved);
    }
  }, [i18n]);

  return null;
};

export default PreferencesBootstrap;
