import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { parseMarkdown, type InlineToken } from '../../utils/markdown';

function renderInline(tokens: InlineToken[], keyPrefix: string): ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text':
        return <Fragment key={key}>{token.value}</Fragment>;
      case 'code':
        return (
          <code
            key={key}
            className="rounded bg-zinc-950/90 px-1.5 py-0.5 font-mono text-[12px] text-cyan-300 border border-zinc-800"
          >
            {token.value}
          </code>
        );
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-zinc-50">
            {renderInline(token.children, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic text-zinc-200">
            {renderInline(token.children, key)}
          </em>
        );
      case 'strike':
        return (
          <del key={key} className="line-through text-zinc-400">
            {renderInline(token.children, key)}
          </del>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-cyan-500/70 underline-offset-2 text-cyan-300 hover:text-cyan-200"
          >
            {token.label}
          </a>
        );
    }
  });
}

function CodeBlock({ lang, content }: { lang: string; content: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-800/80 bg-zinc-900/70 px-3 py-1.5 text-[11px] text-zinc-400">
        <span className="font-mono uppercase tracking-wide">{lang || 'text'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="rounded px-2 py-0.5 text-[11px] text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-zinc-200">
        <code>{content}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content }: { content: string }) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, idx) => {
        const key = `b-${idx}`;
        switch (block.type) {
          case 'code':
            return <CodeBlock key={key} lang={block.lang} content={block.content} />;
          case 'heading': {
            const cls =
              block.level === 1
                ? 'text-base font-semibold text-zinc-50'
                : block.level === 2
                  ? 'text-[15px] font-semibold text-zinc-50'
                  : 'text-sm font-semibold text-zinc-100';
            if (block.level === 1) {
              return (
                <h3 key={key} className={cls}>
                  {renderInline(block.children, key)}
                </h3>
              );
            }
            if (block.level === 2) {
              return (
                <h4 key={key} className={cls}>
                  {renderInline(block.children, key)}
                </h4>
              );
            }
            return (
              <h5 key={key} className={cls}>
                {renderInline(block.children, key)}
              </h5>
            );
          }
          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="border-l-2 border-cyan-500/60 pl-3 text-zinc-300 italic"
              >
                {block.lines.map((line, lIdx) => (
                  <p key={`${key}-q-${lIdx}`}>{renderInline(line, `${key}-q-${lIdx}`)}</p>
                ))}
              </blockquote>
            );
          case 'ul':
            return (
              <ul key={key} className="list-disc space-y-1 pl-5">
                {block.items.map((item, iIdx) => (
                  <li key={`${key}-li-${iIdx}`}>{renderInline(item, `${key}-li-${iIdx}`)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key} className="list-decimal space-y-1 pl-5">
                {block.items.map((item, iIdx) => (
                  <li key={`${key}-ol-${iIdx}`}>{renderInline(item, `${key}-ol-${iIdx}`)}</li>
                ))}
              </ol>
            );
          case 'paragraph':
            return (
              <p key={key} className="leading-relaxed">
                {block.lines.map((line, lIdx) => (
                  <Fragment key={`${key}-p-${lIdx}`}>
                    {lIdx > 0 && <br />}
                    {renderInline(line, `${key}-p-${lIdx}`)}
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}
