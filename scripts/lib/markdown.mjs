/**
 * 去掉 frontmatter 和文首重复的 h1，得到页面实际渲染的正文。
 * 与 src/utils/articles.ts 里的 processMarkdownContent 保持一致：
 * 预渲染注入、article-content.json 和开发环境回退必须产出同一份字符串。
 */
export function processMarkdownContent(content) {
  let processedContent = content;

  if (processedContent.startsWith('---')) {
    const frontmatterEnd = processedContent.indexOf('---', 3);
    if (frontmatterEnd !== -1) {
      processedContent = processedContent.substring(frontmatterEnd + 3).replace(/^\s*\n/, '');
    }
  }

  processedContent = processedContent.replace(/^#\s+.+$/m, '');
  processedContent = processedContent.replace(/^\s*\n+/, '');
  return processedContent;
}
