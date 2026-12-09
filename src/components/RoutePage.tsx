import { useEffect, useState } from 'react';
import { preloadRoute, getLoadedRoute, type RouteName } from '../routePreload';

/**
 * 首屏路由在 main.tsx 里已经 preload 完成，这里同步取出组件，
 * 避免 Suspense 回退把预渲染内容换成「加载中」。
 * 站内跳转到还没加载的路由时才显示回退。
 */
const RoutePage: React.FC<{ name: RouteName }> = ({ name }) => {
  const [, setTick] = useState(0);
  const Comp = getLoadedRoute(name);

  useEffect(() => {
    if (getLoadedRoute(name)) return;
    let cancel = false;
    preloadRoute(name).then(() => {
      if (!cancel) setTick((n) => n + 1);
    });
    return () => {
      cancel = true;
    };
  }, [name]);

  if (!Comp) {
    return (
      <div className="container">
        <div className="loading">加载中...</div>
      </div>
    );
  }

  return <Comp />;
};

export default RoutePage;
