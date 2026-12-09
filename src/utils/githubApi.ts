import { load as yamlLoad } from 'js-yaml';

export {
  getToken,
  storeToken,
  clearToken,
  startOAuthLogin,
  captureOAuthResult,
  consumeOAuthError,
  OAUTH_WORKER_URL,
} from './oauth';

// 仓库配置：文章管理通过 GitHub Contents API 直接读写本仓库
const OWNER = 'Holidayrabbit';
const REPO = 'MyBlog';
const BRANCH = 'main';
const API_ROOT = 'https://api.github.com';
const ARTICLES_DIR = 'public/articles';
const IMAGES_DIR = 'public/images';

// 图片在站点中的访问前缀（vite base 为 /MyBlog/）
const IMAGE_BASE = `${import.meta.env.BASE_URL}images`.replace(/\/$/, '');

const DEV_PREVIEW_TOKEN = 'dev-preview';

function isDevPreview(token: string): boolean {
  return import.meta.env.DEV && token === DEV_PREVIEW_TOKEN;
}

// ============ 基础请求 ============

export class GitHubError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'GitHubError';
  }
}

interface GhRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

interface GhRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  accept?: string; // 覆盖 Accept 头（如 raw 媒体类型直接取文件原文）
}

async function ghRequest(path: string, token: string, options: GhRequestOptions = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      method: options.method || 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: options.accept || 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    throw new GitHubError(0, '网络请求失败，请检查网络连接');
  }

  if (!response.ok) {
    let message = `GitHub API 错误 (HTTP ${response.status})`;
    try {
      const data = await response.json();
      if (data?.message) message = data.message;
    } catch {
      // 保留默认错误信息
    }
    if (response.status === 401) {
      message = 'Token 无效或已过期，请重新登录';
    } else if (response.status === 403 && message.includes('rate limit')) {
      message = '已超出 GitHub API 速率限制，请稍后再试';
    }
    throw new GitHubError(response.status, message);
  }

  return response;
}

async function ghFetch<T>(path: string, token: string, options: GhRequestOptions = {}): Promise<T> {
  const response = await ghRequest(path, token, options);
  return (await response.json()) as T;
}

/** 以 raw 媒体类型获取文件原文（Contents API 的目录列表不返回内容字段） */
async function ghFetchRaw(path: string, token: string): Promise<string> {
  const response = await ghRequest(path, token, { accept: 'application/vnd.github.raw' });
  return response.text();
}

// ============ Frontmatter 解析与序列化 ============

export interface Frontmatter {
  title: string;
  date: string;
  tags: string[];
  excerpt: string;
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * 解析 markdown 文件的 frontmatter 和正文
 * frontmatter 使用 js-yaml 解析，兼容旧文章的各种写法
 */
export function parseArticleFile(raw: string): { frontmatter: Partial<Frontmatter>; content: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    return { frontmatter: {}, content: raw };
  }
  let data: Record<string, unknown> = {};
  try {
    data = (yamlLoad(match[1]) as Record<string, unknown>) || {};
  } catch (err) {
    console.warn('frontmatter 解析失败，将按无 frontmatter 处理:', toErrorMessage(err));
  }
  const tags = Array.isArray(data.tags)
    ? data.tags.map(String)
    : data.tags
      ? [String(data.tags)]
      : [];
  return {
    frontmatter: {
      title: data.title != null ? String(data.title) : '',
      date: data.date != null ? String(data.date) : '',
      tags,
      excerpt: data.excerpt != null ? String(data.excerpt) : '',
    },
    content: raw.slice(match[0].length).replace(/^\s*\n/, ''),
  };
}

/**
 * 将 frontmatter 和正文序列化为完整的 markdown 文件
 * 字符串统一用双引号（JSON 风格），与现有文章格式保持一致
 */
export function buildArticleFile(frontmatter: Frontmatter, content: string): string {
  const tags = JSON.stringify(frontmatter.tags);
  const fm = [
    '---',
    `title: ${JSON.stringify(frontmatter.title)}`,
    `date: ${JSON.stringify(frontmatter.date)}`,
    `tags: ${tags}`,
    `excerpt: ${JSON.stringify(frontmatter.excerpt)}`,
    '---',
    '',
    '',
  ].join('\n');
  return `${fm}${content.replace(/^\s*\n/, '')}`;
}

// ============ GitHub API ============

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
}

interface RepoInfo {
  permissions?: { admin?: boolean; push?: boolean; pull?: boolean };
}

export interface ContentInfo {
  name: string;
  path: string;
  sha: string;
  size: number;
  type: 'file' | 'dir';
}

/**
 * 校验 Token 并登录：
 * 1. 必须对本仓库有写权限（push）
 * 2. 必须是仓库所有者本人的账号，否则拒绝（防止任何有协作者权限的 Token 登录）
 */
export async function loginWithToken(token: string): Promise<GitHubUser> {
  const repo = await ghFetch<RepoInfo>(`/repos/${OWNER}/${REPO}`, token);
  if (!repo.permissions?.push) {
    throw new GitHubError(403, '该 Token 没有本仓库的写权限，请检查 Token 的仓库和权限设置');
  }
  let user: GitHubUser;
  try {
    user = await ghFetch<GitHubUser>('/user', token);
  } catch {
    throw new GitHubError(
      403,
      '无法验证 Token 所属的 GitHub 账号。请确认 Token 有效且可读取账号信息后重试',
    );
  }
  if (user.login.toLowerCase() !== OWNER.toLowerCase()) {
    throw new GitHubError(
      403,
      `登录被拒绝：仅允许仓库所有者 ${OWNER} 使用后台，当前 Token 属于账号 ${user.login}`,
    );
  }
  return user;
}

export interface AdminArticle {
  filename: string;
  sha: string;
  size: number;
  frontmatter: Partial<Frontmatter>;
  content: string;
}

/**
 * 拉取文章目录及各文件内容，按日期倒序。
 * 注意：Contents API 的目录列表不返回文件内容，需按 raw 媒体类型逐个获取。
 */
async function listLocalAdminArticles(): Promise<AdminArticle[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}articles.json`);
  if (!response.ok) throw new GitHubError(response.status, '无法读取本地文章列表');
  const index = (await response.json()) as Array<{ filename: string }>;
  const articles = await Promise.all(
    index
      .filter((item) => typeof item.filename === 'string' && item.filename.endsWith('.md'))
      .map(async (item) => {
        const fileResponse = await fetch(
          `${import.meta.env.BASE_URL}articles/${encodeURIComponent(item.filename)}`,
        );
        if (!fileResponse.ok) throw new GitHubError(fileResponse.status, `无法读取 ${item.filename}`);
        const raw = await fileResponse.text();
        const { frontmatter } = parseArticleFile(raw);
        return {
          filename: item.filename,
          sha: 'local',
          size: raw.length,
          frontmatter,
          content: raw,
        };
      }),
  );
  return articles.sort((a, b) => (b.frontmatter.date || '').localeCompare(a.frontmatter.date || ''));
}

export async function listAdminArticles(token: string): Promise<AdminArticle[]> {
  if (isDevPreview(token)) return listLocalAdminArticles();
  const files = await ghFetch<ContentInfo[]>(
    `/repos/${OWNER}/${REPO}/contents/${ARTICLES_DIR}?ref=${BRANCH}`,
    token,
  );
  const mdFiles = files.filter(file => file.type === 'file' && file.name.endsWith('.md'));
  const articles = await Promise.all(
    mdFiles.map(async file => {
      const raw = await ghFetchRaw(
        `/repos/${OWNER}/${REPO}/contents/${ARTICLES_DIR}/${encodeURIComponent(file.name)}?ref=${BRANCH}`,
        token,
      );
      const { frontmatter } = parseArticleFile(raw);
      return { filename: file.name, sha: file.sha, size: file.size, frontmatter, content: raw };
    }),
  );
  return articles.sort((a, b) => (b.frontmatter.date || '').localeCompare(a.frontmatter.date || ''));
}

/**
 * 随保存一起提交的图片：path 为仓库内路径，url 为站点上的最终访问地址
 */
export interface ImageAttachment {
  path: string;
  url: string;
  file: File;
}

/**
 * 计算图片在仓库中的路径与站点 URL（文件名中的非法字符替换为下划线）
 */
export function imageAttachmentFor(articleId: string, file: File): ImageAttachment {
  const safeName = file.name.replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
  return {
    path: `${IMAGES_DIR}/${articleId}/${safeName}`,
    url: `${IMAGE_BASE}/${articleId}/${safeName}`,
    file,
  };
}

export async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

export interface SaveArticleParams {
  filename: string;
  frontmatter: Frontmatter;
  content: string;
  isNew: boolean;
  images?: ImageAttachment[]; // 随本次保存一起提交的图片
}

/**
 * 保存文章（可附带图片）为**同一个 commit**。
 *
 * Contents API 每次只能提交一个文件，因此这里走 Git Data API：
 * 建 blob → 基于当前 main 的 tree 建 tree → 建 commit → 推进 main 引用。
 * 好处：文章与 N 张图片一次提交只触发一次部署；且天然无 sha 冲突。
 */
export async function saveArticleCommit(
  token: string,
  params: SaveArticleParams,
): Promise<{ sha: string; html_url: string }> {
  if (isDevPreview(token)) {
    throw new GitHubError(0, '这是本地预览，不会写入 GitHub。登录后保存才会提交到仓库。');
  }
  const imageCount = params.images?.length ?? 0;
  const suffix = imageCount > 0 ? `（含 ${imageCount} 张图片）` : '';
  const message = params.isNew
    ? `feat: 添加文章《${params.frontmatter.title}》${suffix}`
    : `docs: 更新文章《${params.frontmatter.title}》${suffix}`;

  const getHead = () =>
    ghFetch<{ object: { sha: string } }>(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`, token);

  let head = await getHead();
  for (let attempt = 0; attempt < 3; attempt++) {
    const headCommit = await ghFetch<{ tree: { sha: string } }>(
      `/repos/${OWNER}/${REPO}/git/commits/${head.object.sha}`,
      token,
    );

    const entries: Array<{ path: string; mode: string; type: string; sha: string }> = [];

    const mdBlob = await ghFetch<{ sha: string }>(`/repos/${OWNER}/${REPO}/git/blobs`, token, {
      method: 'POST',
      body: { content: buildArticleFile(params.frontmatter, params.content), encoding: 'utf-8' },
    });
    entries.push({
      path: `${ARTICLES_DIR}/${params.filename}`,
      mode: '100644',
      type: 'blob',
      sha: mdBlob.sha,
    });

    for (const image of params.images ?? []) {
      const imgBlob = await ghFetch<{ sha: string }>(`/repos/${OWNER}/${REPO}/git/blobs`, token, {
        method: 'POST',
        body: { content: await fileToBase64(image.file), encoding: 'base64' },
      });
      entries.push({ path: image.path, mode: '100644', type: 'blob', sha: imgBlob.sha });
    }

    const tree = await ghFetch<{ sha: string }>(`/repos/${OWNER}/${REPO}/git/trees`, token, {
      method: 'POST',
      body: { base_tree: headCommit.tree.sha, tree: entries },
    });
    const commit = await ghFetch<{ sha: string; html_url: string }>(
      `/repos/${OWNER}/${REPO}/git/commits`,
      token,
      { method: 'POST', body: { message, tree: tree.sha, parents: [head.object.sha] } },
    );

    try {
      await ghFetch(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, token, {
        method: 'PATCH',
        body: { sha: commit.sha, force: false },
      });
      return commit;
    } catch (err) {
      // main 引用在保存期间被并发推进（罕见）：基于最新 head 重建后重试
      const retryable = err instanceof GitHubError && (err.status === 409 || err.status === 422);
      if (!retryable || attempt === 2) throw err;
      head = await getHead();
    }
  }
  throw new Error('保存失败：重试次数已用完');
}

export interface DeleteArticleItem {
  filename: string;
  title?: string;
}

function deletionCommitMessage(items: DeleteArticleItem[], imageCount: number): string {
  if (items.length === 1) {
    const titleText = items[0].title || items[0].filename;
    return imageCount > 0
      ? `chore: 删除文章《${titleText}》及 ${imageCount} 张图片`
      : `chore: 删除文章《${titleText}》`;
  }
  return imageCount > 0
    ? `chore: 批量删除 ${items.length} 篇文章及 ${imageCount} 张图片`
    : `chore: 批量删除 ${items.length} 篇文章`;
}

/** 文章 markdown，以及它的图片目录（以 / 结尾，提交时再展开成文件）。 */
function articleDeletionMarkers(filename: string): string[] {
  const articleId = filename.replace(/\.md$/, '');
  return [`${ARTICLES_DIR}/${filename}`, `${IMAGES_DIR}/${articleId}/`];
}

/**
 * 算出待删除路径和 commit 说明，不推进分支。
 * 真正删除放进 commitRepoFiles，和其它模块的修改合成一个 commit。
 * 本地预览只返回 markdown 和图片目录标记，不访问 GitHub。
 */
export async function planArticleDeletions(
  token: string,
  items: DeleteArticleItem[],
): Promise<{ deletions: string[]; message: string }> {
  if (items.length === 0) return { deletions: [], message: 'chore: 删除文章' };
  if (isDevPreview(token)) {
    return {
      deletions: items.flatMap((item) => articleDeletionMarkers(item.filename)),
      message: deletionCommitMessage(items, 0),
    };
  }

  const deletions: string[] = [];
  let imageCount = 0;
  for (const item of items) {
    deletions.push(`${ARTICLES_DIR}/${item.filename}`);
    const articleId = item.filename.replace(/\.md$/, '');
    try {
      const imageFiles = await ghFetch<ContentInfo[]>(
        `/repos/${OWNER}/${REPO}/contents/${IMAGES_DIR}/${encodeURIComponent(articleId)}?ref=${BRANCH}`,
        token,
      );
      const paths = imageFiles.filter((file) => file.type === 'file').map((file) => file.path);
      imageCount += paths.length;
      deletions.push(...paths);
    } catch (err) {
      if (!(err instanceof GitHubError && err.status === 404)) throw err;
    }
  }
  return { deletions, message: deletionCommitMessage(items, imageCount) };
}

function encodeRepoPath(path: string): string {
  return path.split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

/**
 * 把删除标记展开成文件路径。以 / 结尾的是目录：列出其中的文件，目录不存在则跳过。
 * Git Trees API 不能直接删目录，只能把每个文件的 sha 置为 null。
 */
async function resolveDeletionPaths(token: string, deletions: string[]): Promise<string[]> {
  const resolved: string[] = [];
  for (const entry of deletions) {
    if (!entry.endsWith('/')) {
      resolved.push(entry);
      continue;
    }
    const dir = entry.replace(/\/+$/, '');
    try {
      const listed = await ghFetch<ContentInfo[]>(
        `/repos/${OWNER}/${REPO}/contents/${encodeRepoPath(dir)}?ref=${BRANCH}`,
        token,
      );
      resolved.push(...listed.filter((file) => file.type === 'file').map((file) => file.path));
    } catch (err) {
      if (!(err instanceof GitHubError && err.status === 404)) throw err;
    }
  }
  return [...new Set(resolved)];
}

export interface DeployRun {
  id: number;
  status: 'queued' | 'in_progress' | 'completed' | null;
  conclusion: 'success' | 'failure' | 'cancelled' | null;
  html_url: string;
  created_at: string;
}

/**
 * 获取最近一次部署（Deploy to GitHub Pages）的状态
 */
export async function getLatestDeploy(token: string): Promise<DeployRun | null> {
  try {
    const data = await ghFetch<{ workflow_runs: DeployRun[] }>(
      `/repos/${OWNER}/${REPO}/actions/runs?per_page=1`,
      token,
    );
    return data.workflow_runs[0] || null;
  } catch {
    return null;
  }
}

// ============ 模块内容（public/content/*.json）============

export interface RepoFile {
  path: string;
  content: string;
  encoding: 'utf-8' | 'base64';
}

/**
 * 读取仓库里的文本文件（main 分支）。
 * 开发服务器带 ?preview=1 时不访问 GitHub，直接读本地 public 文件。
 */
export async function readRepoFile(token: string, path: string): Promise<string> {
  if (isDevPreview(token)) {
    const rel = path.replace(/^public\//, '');
    const response = await fetch(`${import.meta.env.BASE_URL}${rel}`);
    if (!response.ok) throw new GitHubError(response.status, `无法读取 ${path}`);
    return response.text();
  }
  return ghFetchRaw(`/repos/${OWNER}/${REPO}/contents/${path}?ref=${BRANCH}`, token);
}

/**
 * 把写入和删除放进同一个 commit 并推进 main。
 * deletions 里以 / 结尾的路径是目录，会展开成其中的文件。
 * 同一路径又写又删时保留写入（例如删掉旧文章后又新建同名文件）。
 * sha 为 null 表示删除；mode 和 type 仍要带上，否则 GitHub 会以 422 拒绝。
 */
export async function commitRepoFiles(
  token: string,
  message: string,
  files: RepoFile[],
  deletions: string[] = [],
): Promise<{ sha: string; html_url: string }> {
  if (files.length === 0 && deletions.length === 0) throw new Error('没有要提交的变更');
  if (isDevPreview(token)) {
    throw new GitHubError(0, '这是本地预览，不会写入 GitHub。登录后保存才会提交到仓库。');
  }

  const writePaths = new Set(files.map((file) => file.path));
  const deletePaths = (await resolveDeletionPaths(token, deletions)).filter((path) => !writePaths.has(path));
  if (files.length === 0 && deletePaths.length === 0) throw new Error('没有要提交的变更');

  const getHead = () =>
    ghFetch<{ object: { sha: string } }>(`/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`, token);

  let head = await getHead();
  for (let attempt = 0; attempt < 3; attempt++) {
    const headCommit = await ghFetch<{ tree: { sha: string } }>(
      `/repos/${OWNER}/${REPO}/git/commits/${head.object.sha}`,
      token,
    );

    const entries: Array<{ path: string; mode: string; type: string; sha: string | null }> = [];
    for (const file of files) {
      const blob = await ghFetch<{ sha: string }>(`/repos/${OWNER}/${REPO}/git/blobs`, token, {
        method: 'POST',
        body: { content: file.content, encoding: file.encoding },
      });
      entries.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    for (const path of deletePaths) {
      entries.push({ path, mode: '100644', type: 'blob', sha: null });
    }

    const tree = await ghFetch<{ sha: string }>(`/repos/${OWNER}/${REPO}/git/trees`, token, {
      method: 'POST',
      body: { base_tree: headCommit.tree.sha, tree: entries },
    });
    const commit = await ghFetch<{ sha: string; html_url: string }>(
      `/repos/${OWNER}/${REPO}/git/commits`,
      token,
      { method: 'POST', body: { message, tree: tree.sha, parents: [head.object.sha] } },
    );

    try {
      await ghFetch(`/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, token, {
        method: 'PATCH',
        body: { sha: commit.sha, force: false },
      });
      return commit;
    } catch (err) {
      const retryable = err instanceof GitHubError && (err.status === 409 || err.status === 422);
      if (!retryable || attempt === 2) throw err;
      head = await getHead();
    }
  }
  throw new Error('保存失败：重试次数已用完');
}
