import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import i18n from './i18n'
import { captureOAuthResult } from './utils/oauth'
import { preloadRoute, routeNameFromLocation } from './routePreload'

// GitHub OAuth 回调必须在 React 渲染前执行（读取 fragment/query 并清掉地址栏）
captureOAuthResult()

const rootEl = document.getElementById('root')!
// 预渲染页面的 #root 里已经有 .layout；开发服务器和 404 外壳是空的
const prerendered = Boolean(rootEl.querySelector('.layout'))

// 不能在模块顶层 await 页面分包：页面会再 import 主包里的预取函数，
// 顶层 await 会和这个回边互相卡住，页面一直空白。
void boot()

async function boot() {
  if (!prerendered) {
    const savedLang = localStorage.getItem('language')
    if (savedLang && savedLang !== i18n.language) {
      await i18n.changeLanguage(savedLang)
    }
  }
  // 先把当前路由的代码块加载完再渲染，这样首屏不会落到「加载中」
  await preloadRoute(routeNameFromLocation())
  const app = (
    <StrictMode>
      <App />
    </StrictMode>
  )
  if (prerendered) {
    hydrateRoot(rootEl, app)
  } else {
    createRoot(rootEl).render(app)
  }
}
