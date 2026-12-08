import { useState, Fragment } from 'react';
import type { ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownContentProps {
  content: string;
}

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Match inline code, bold, italic, or markdown links
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const tokenKey = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      nodes.push(
        <code
          key={tokenKey}
          className="rounded-md bg-[#111936] px-1.5 py-0.5 font-mono text-[0.875em] text-[#7DD3FC] border border-white/[0.08]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      nodes.push(
        <strong key={tokenKey} className="font-semibold text-white">
          {renderInline(token.slice(2, -2), `${tokenKey}-b`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length >= 2) {
      nodes.push(
        <em key={tokenKey} className="italic text-[#DBEAFE]">
          {renderInline(token.slice(1, -1), `${tokenKey}-i`)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={tokenKey}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#38BDF8] underline decoration-[#38BDF8]/40 underline-offset-4 hover:text-[#7DD3FC] hover:decoration-[#7DD3FC] transition-colors"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/[0.1] bg-[#040610]">
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0A1024] px-3.5 py-2">
        <span className="font-mono text-xs text-[#94A3B8]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white transition-colors"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-[#E2E8F0]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  // Split content into fenced code blocks and prose sections
  const segments: Array<{ type: 'text' | 'code'; content: string; language?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: content.slice(lastIndex, match.index),
      });
    }
    segments.push({
      type: 'code',
      language: match[1] || '',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push({
      type: 'text',
      content: content.slice(lastIndex),
    });
  }

  const renderTextBlock = (text: string, blockKey: string) => {
    const lines = text.split('\n');
    const elements: ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Headings
      const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = headingMatch[2];
        if (level === 1) {
          elements.push(
            <h2 key={`${blockKey}-h-${i}`} className="mt-4 mb-2 font-display text-lg font-semibold text-white first:mt-0">
              {renderInline(headingText, `${blockKey}-h-${i}`)}
            </h2>,
          );
        } else if (level === 2) {
          elements.push(
            <h3 key={`${blockKey}-h-${i}`} className="mt-3.5 mb-1.5 font-display text-base font-semibold text-white first:mt-0">
              {renderInline(headingText, `${blockKey}-h-${i}`)}
            </h3>,
          );
        } else {
          elements.push(
            <h4 key={`${blockKey}-h-${i}`} className="mt-3 mb-1 font-display text-[15px] font-semibold text-[#E2E8F0] first:mt-0">
              {renderInline(headingText, `${blockKey}-h-${i}`)}
            </h4>,
          );
        }
        i++;
        continue;
      }

      // Unordered lists
      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = [];
        const startIdx = i;
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i++;
        }
        elements.push(
          <ul key={`${blockKey}-ul-${startIdx}`} className="my-2.5 space-y-1.5 pl-5 list-disc marker:text-[#8B5CF6]">
            {items.map((item, idx) => (
              <li key={`${blockKey}-uli-${startIdx}-${idx}`} className="leading-relaxed text-[#E2E8F0]">
                {renderInline(item, `${blockKey}-uli-${startIdx}-${idx}`)}
              </li>
            ))}
          </ul>,
        );
        continue;
      }

      // Ordered lists
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        const startIdx = i;
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
          i++;
        }
        elements.push(
          <ol key={`${blockKey}-ol-${startIdx}`} className="my-2.5 space-y-1.5 pl-5 list-decimal marker:text-[#38BDF8] marker:font-medium">
            {items.map((item, idx) => (
              <li key={`${blockKey}-oli-${startIdx}-${idx}`} className="leading-relaxed text-[#E2E8F0]">
                {renderInline(item, `${blockKey}-oli-${startIdx}-${idx}`)}
              </li>
            ))}
          </ol>,
        );
        continue;
      }

      // Blockquote (clean all-around hairline border, no thick left bar)
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        const startIdx = i;
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        elements.push(
          <blockquote
            key={`${blockKey}-q-${startIdx}`}
            className="my-3 rounded-xl border border-white/[0.1] bg-[#0B1229]/70 px-4 py-2.5 text-[#CBD5E1]"
          >
            {quoteLines.map((qLine, idx) => (
              <p key={`${blockKey}-qp-${startIdx}-${idx}`} className="leading-relaxed">
                {renderInline(qLine, `${blockKey}-qp-${startIdx}-${idx}`)}
              </p>
            ))}
          </blockquote>,
        );
        continue;
      }

      // Paragraph lines until blank line or structural token
      const paraLines: string[] = [];
      const startIdx = i;
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^(#{1,3}\s+|[-*•]\s+|\d+\.\s+|>\s?)/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }
      elements.push(
        <p key={`${blockKey}-p-${startIdx}`} className="my-2 leading-[1.65] text-[#E8EEFF] first:mt-0 last:mb-0">
          {paraLines.map((pLine, idx) => (
            <Fragment key={`${blockKey}-pl-${startIdx}-${idx}`}>
              {idx > 0 && <br />}
              {renderInline(pLine, `${blockKey}-pl-${startIdx}-${idx}`)}
            </Fragment>
          ))}
        </p>,
      );
    }

    return elements;
  };

  return (
    <div className="space-y-1 text-[15px] sm:text-[15.5px] break-words">
      {segments.map((seg, index) =>
        seg.type === 'code' ? (
          <CodeBlock key={`seg-${index}`} language={seg.language || ''} code={seg.content} />
        ) : (
          <Fragment key={`seg-${index}`}>{renderTextBlock(seg.content, `seg-${index}`)}</Fragment>
        ),
      )}
    </div>
  );
}
