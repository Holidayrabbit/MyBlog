import React, { useState } from 'react';
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import markdown from 'react-syntax-highlighter/dist/esm/languages/prism/markdown';
import toml from 'react-syntax-highlighter/dist/esm/languages/prism/toml';
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import docker from 'react-syntax-highlighter/dist/esm/languages/prism/docker';
import { Check, Copy } from 'lucide-react';
import './CodeBlock.css';

// 只注册文章里实际出现的语言。颜色走 CSS 变量，浅色/深色 DOM 结构相同，hydration 不会打架。
SyntaxHighlighter.registerLanguage('bash', bash);
SyntaxHighlighter.registerLanguage('sh', bash);
SyntaxHighlighter.registerLanguage('shell', bash);
SyntaxHighlighter.registerLanguage('typescript', typescript);
SyntaxHighlighter.registerLanguage('ts', typescript);
SyntaxHighlighter.registerLanguage('python', python);
SyntaxHighlighter.registerLanguage('py', python);
SyntaxHighlighter.registerLanguage('yaml', yaml);
SyntaxHighlighter.registerLanguage('yml', yaml);
SyntaxHighlighter.registerLanguage('markdown', markdown);
SyntaxHighlighter.registerLanguage('md', markdown);
SyntaxHighlighter.registerLanguage('toml', toml);
SyntaxHighlighter.registerLanguage('jsx', jsx);
SyntaxHighlighter.registerLanguage('json', json);
SyntaxHighlighter.registerLanguage('docker', docker);
SyntaxHighlighter.registerLanguage('dockerfile', docker);

const REGISTERED = new Set([
  'bash', 'sh', 'shell',
  'typescript', 'ts',
  'python', 'py',
  'yaml', 'yml',
  'markdown', 'md',
  'toml',
  'jsx',
  'json',
  'docker', 'dockerfile',
]);

const syntaxStyle: Record<string, React.CSSProperties> = {
  'pre[class*="language-"]': {
    color: 'var(--syn-fg)',
    background: 'transparent',
  },
  'code[class*="language-"]': {
    color: 'var(--syn-fg)',
    background: 'transparent',
  },
  comment: { color: 'var(--syn-comment)', fontStyle: 'italic' },
  prolog: { color: 'var(--syn-comment)' },
  doctype: { color: 'var(--syn-comment)' },
  cdata: { color: 'var(--syn-comment)' },
  punctuation: { color: 'var(--syn-punctuation)' },
  property: { color: 'var(--syn-property)' },
  tag: { color: 'var(--syn-keyword)' },
  boolean: { color: 'var(--syn-number)' },
  number: { color: 'var(--syn-number)' },
  constant: { color: 'var(--syn-number)' },
  symbol: { color: 'var(--syn-number)' },
  deleted: { color: 'var(--syn-keyword)' },
  selector: { color: 'var(--syn-string)' },
  'attr-name': { color: 'var(--syn-property)' },
  string: { color: 'var(--syn-string)' },
  char: { color: 'var(--syn-string)' },
  builtin: { color: 'var(--syn-builtin)' },
  inserted: { color: 'var(--syn-string)' },
  operator: { color: 'var(--syn-operator)' },
  entity: { color: 'var(--syn-operator)' },
  url: { color: 'var(--syn-operator)' },
  atrule: { color: 'var(--syn-keyword)' },
  'attr-value': { color: 'var(--syn-string)' },
  keyword: { color: 'var(--syn-keyword)' },
  function: { color: 'var(--syn-function)' },
  'class-name': { color: 'var(--syn-class)' },
  regex: { color: 'var(--syn-string)' },
  important: { color: 'var(--syn-keyword)', fontWeight: 'bold' },
  variable: { color: 'var(--syn-function)' },
};

interface CodeBlockProps {
  children?: React.ReactNode;
  className?: string;
  inline?: boolean;
}

function parseLanguageAndHighlight(className?: string): {
  language: string;
  highlightLines: number[];
} {
  if (!className) {
    return { language: 'text', highlightLines: [] };
  }

  const match = className.match(/language-(\w+)(?:\{([\d,-]+)\})?/);
  if (!match) {
    return { language: 'text', highlightLines: [] };
  }

  const language = (match[1] || 'text').toLowerCase();
  const highlightSpec = match[2];
  if (!highlightSpec) {
    return { language, highlightLines: [] };
  }

  const highlightLines: number[] = [];
  highlightSpec.split(',').forEach((part) => {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      if (Number.isFinite(start) && Number.isFinite(end)) {
        for (let i = start; i <= end; i++) highlightLines.push(i);
      }
    } else {
      const value = Number(part);
      if (Number.isFinite(value)) highlightLines.push(value);
    }
  });

  return { language, highlightLines };
}

function getLanguageDisplayName(language: string): string {
  const languageMap: Record<string, string> = {
    js: 'JavaScript',
    jsx: 'JavaScript (JSX)',
    ts: 'TypeScript',
    typescript: 'TypeScript',
    tsx: 'TypeScript (TSX)',
    py: 'Python',
    python: 'Python',
    json: 'JSON',
    yaml: 'YAML',
    yml: 'YAML',
    md: 'Markdown',
    markdown: 'Markdown',
    toml: 'TOML',
    sh: 'Shell',
    bash: 'Bash',
    shell: 'Shell',
    dockerfile: 'Dockerfile',
    docker: 'Dockerfile',
    text: 'Text',
  };
  return languageMap[language.toLowerCase()] || language.toUpperCase();
}

/** 丢掉库强制加上的 inline style，避免 shorthand 在 hydration 时被浏览器展开后对不上。 */
function HighlightCode(props: React.ComponentProps<'code'>) {
  const next = { ...props, className: props.className ? `hl-code ${props.className}` : 'hl-code' };
  delete next.style;
  return <code {...next} />;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ children, className, inline }) => {
  const [copied, setCopied] = useState(false);

  if (inline) {
    return <code className="md-code">{children}</code>;
  }

  const { language, highlightLines } = parseLanguageAndHighlight(className);
  const code = String(children).replace(/\n$/, '');
  const lineCount = code.split('\n').length;
  const showLineNumbers = lineCount > 10;
  const highlighted = REGISTERED.has(language);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  return (
    <div className="code-block-container">
      <div className="code-block-header">
        <span className="code-block-language">{getLanguageDisplayName(language)}</span>
        <button
          className="code-block-copy-btn"
          onClick={handleCopy}
          aria-label="Copy code"
          title={copied ? 'Copied!' : 'Copy code'}
          type="button"
        >
          {copied ? (
            <>
              <Check size={16} />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy size={16} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div className={showLineNumbers ? 'code-block-body with-lines' : 'code-block-body'}>
        {showLineNumbers && (
          <div className="code-gutter" aria-hidden="true">
            {Array.from({ length: lineCount }, (_, index) => (
              <span key={index}>{index + 1}</span>
            ))}
          </div>
        )}
      {highlighted ? (
        <SyntaxHighlighter
          language={language}
          style={syntaxStyle}
          useInlineStyles={false}
          showLineNumbers={false}
          showInlineLineNumbers={false}
          wrapLines={true}
          lineProps={(lineNumber) => (
            highlightLines.includes(lineNumber) ? { className: 'code-line-highlight' } : {}
          )}
          CodeTag={HighlightCode}
        >
          {code}
        </SyntaxHighlighter>
      ) : (
        <pre className="md-pre code-block-plain"><code>{code}</code></pre>
      )}
      </div>
    </div>
  );
};

export default CodeBlock;
