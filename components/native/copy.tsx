import type { ReactNode } from "react";

export function renderInlineCopy(value: string): ReactNode {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://") || href.startsWith("http://")) {
      return (
        <a key={index} href={href} data-prose-link="" rel="nofollow noopener noreferrer" target="_blank">
          {label}
        </a>
      );
    }
    return (
      <a key={index} href={href} data-prose-link="">
        {label}
      </a>
    );
  });
}

export function extractSingleMarkdownLink(value: string): { label: string; href: string } | null {
  const match = /^\s*\[([^\]]+)\]\(([^)\s]+)\)\s*$/.exec(String(value ?? ""));
  if (!match) return null;
  return { label: match[1], href: match[2] };
}
