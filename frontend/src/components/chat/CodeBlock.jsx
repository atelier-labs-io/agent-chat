import { useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

const LANGUAGE_LABELS = {
  js: 'JavaScript',
  jsx: 'JSX',
  ts: 'TypeScript',
  tsx: 'TSX',
  py: 'Python',
  python: 'Python',
  sh: 'Shell',
  bash: 'Bash',
  zsh: 'Zsh',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  md: 'Markdown',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  go: 'Go',
  rust: 'Rust',
  rs: 'Rust',
  java: 'Java',
  rb: 'Ruby',
  php: 'PHP',
};

export function CodeBlock({ language, children }) {
  const [copied, setCopied] = useState(false);
  const { resolvedTheme } = useTheme();
  const code = String(children).replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (_) { /* ignore */ }
  };

  const label = LANGUAGE_LABELS[language] || language || 'code';
  const style = resolvedTheme === 'dark' ? oneDark : oneLight;

  return (
    <div className="gc-code-block">
      <div className="gc-code-header">
        <span className="gc-code-lang">{label}</span>
        <button onClick={handleCopy} className="gc-code-copy" aria-label="Copiar">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copiado' : 'Copiar'}</span>
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={style}
        customStyle={{
          margin: 0,
          padding: '14px 16px',
          background: 'transparent',
          fontSize: 13,
          lineHeight: 1.55,
          fontFamily: 'var(--font-mono)',
        }}
        codeTagProps={{ style: { fontFamily: 'var(--font-mono)' } }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

export default CodeBlock;
