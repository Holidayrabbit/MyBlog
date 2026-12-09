// 仓库配置之外的登录状态。这个模块必须保持轻量：
// 每个访客的入口都会调用 captureOAuthResult，不能把 js-yaml 和管理 API 带进主包。

const TOKEN_KEY = 'myblog_admin_token';

export const OAUTH_WORKER_URL: string = 'https://myblog-oauth.holidayyuetwo.workers.dev';

const OAUTH_STATE_KEY = 'myblog_oauth_state';
const OAUTH_ERROR_KEY = 'myblog_oauth_error';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function storeToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

function randomState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * 跳转到 Worker 开始 GitHub 授权（点击「使用 GitHub 登录」时调用）
 */
export function startOAuthLogin(): void {
  if (!OAUTH_WORKER_URL) return;
  const state = randomState();
  sessionStorage.setItem(OAUTH_STATE_KEY, state);
  window.location.href = `${OAUTH_WORKER_URL}/auth?state=${encodeURIComponent(state)}`;
}

function readOAuthParams(): URLSearchParams {
  const search = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  // 旧版 hash 路由（#/articles/...）不是 OAuth 回跳，不要当成查询串解析。
  const hashParams = hashRaw.startsWith('/') || hashRaw.startsWith('%2F')
    ? new URLSearchParams()
    : new URLSearchParams(hashRaw);

  const merged = new URLSearchParams();
  // fragment 优先：新 Worker 把 token 放在 hash 里，查询参数只为尚未重新部署的 Worker 保留。
  for (const key of ['access_token', 'oauth_state', 'oauth_error']) {
    const value = hashParams.get(key) || search.get(key);
    if (value) merged.set(key, value);
  }
  return merged;
}

/**
 * 处理 Worker 带回的登录结果，必须在 React 渲染前调用。
 *
 * 新 Worker 跳回 `/#access_token=...&oauth_state=...`（fragment 不会发给服务器、
 * 也不会出现在 Referer 里）。已部署的旧 Worker 仍可能使用 `?access_token=...`，
 * 这里两种都读。校验 state 防止 CSRF，通过后存入 localStorage，并立刻清掉地址栏。
 */
export function captureOAuthResult(): void {
  const params = readOAuthParams();
  const token = params.get('access_token');
  const state = params.get('oauth_state');
  const error = params.get('oauth_error');
  if (!token && !error) return;

  const adminPath = `${import.meta.env.BASE_URL}admin`.replace(/\/{2,}/g, '/');
  history.replaceState(null, '', adminPath);

  if (error) {
    sessionStorage.setItem(OAUTH_ERROR_KEY, error);
    return;
  }
  const expected = sessionStorage.getItem(OAUTH_STATE_KEY);
  sessionStorage.removeItem(OAUTH_STATE_KEY);
  if (!token || !state || state !== expected) {
    sessionStorage.setItem(OAUTH_ERROR_KEY, '登录状态校验失败，请重新登录');
    return;
  }
  storeToken(token);
}

/**
 * 读取并清除 OAuth 过程中的错误信息（Admin 挂载时调用一次）
 */
export function consumeOAuthError(): string | null {
  const message = sessionStorage.getItem(OAUTH_ERROR_KEY);
  if (message) sessionStorage.removeItem(OAUTH_ERROR_KEY);
  return message;
}
