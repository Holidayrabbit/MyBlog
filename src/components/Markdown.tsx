import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import CodeBlock from './CodeBlock';
import { allocateHeadingId } from '../utils/toc';

interface MarkdownProps {
  content: string;
}

/**
 * 站点统一的 Markdown 渲染组件（文章详情页、管理后台预览共用）
 */
function nodeToText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return nodeToText(props.children);
  }
  return '';
}

const Markdown: React.FC<MarkdownProps> = ({ content }) => {
  // 每次渲染重新计数，保证和 extractToc 的 id 顺序一致
  const headingIds = new Map<string, number>();

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[[rehypeKatex, { output: 'mathml' }]]}
      components={{
        // 围栏代码会包一层 <pre>，而代码块组件根节点是 <div>（里面还有 button）。
        // div/button 不能放进 pre，浏览器解析预渲染 HTML 时会改树，hydration 对不上。
        pre: ({ children }) => <>{children}</>,
        h1: ({ children }) => <h1 className="md-h1">{children}</h1>,
        h2: ({ children }) => {
          const id = allocateHeadingId(nodeToText(children), headingIds);
          return <h2 id={id} className="md-h2">{children}</h2>;
        },
        h3: ({ children }) => {
          const id = allocateHeadingId(nodeToText(children), headingIds);
          return <h3 id={id} className="md-h3">{children}</h3>;
        },
        // 用 div 而不是 p：段落里的块级公式会把 <p> 拆开，预渲染 HTML 和 React 树对不上。
        p: ({ children }) => <div className="md-p">{children}</div>,
        code: ({ children, className, ...props }) => {
          const inline = !className;
          return (
            <CodeBlock className={className} inline={inline} {...props}>
              {children}
            </CodeBlock>
          );
        },
        ul: ({ children }) => <ul className="md-ul">{children}</ul>,
        ol: ({ children }) => <ol className="md-ol">{children}</ol>,
        li: ({ children }) => <li className="md-li">{children}</li>,
        blockquote: ({ children }) => <blockquote className="md-blockquote">{children}</blockquote>,
        img: ({ src, alt }) => <img src={src} alt={alt} className="md-img" loading="lazy" />,
        table: ({ children }) => <table className="md-table">{children}</table>,
        thead: ({ children }) => <thead className="md-thead">{children}</thead>,
        tbody: ({ children }) => <tbody className="md-tbody">{children}</tbody>,
        tr: ({ children }) => <tr className="md-tr">{children}</tr>,
        th: ({ children }) => <th className="md-th">{children}</th>,
        td: ({ children }) => <td className="md-td">{children}</td>,
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

export default Markdown;
