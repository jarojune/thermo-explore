import katex from 'katex';
import { useMemo } from 'react';

export interface TexProps {
  tex: string;
  display?: boolean;
  className?: string;
}

/** KaTeX, rendered to a string (works in SSR). `\htmlData` is allowed for symbol annotation. */
export function renderTex(tex: string, display = false): string {
  return katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    strict: 'ignore',
    trust: (ctx) => ctx.command === '\\htmlData',
    output: 'htmlAndMathml',
  });
}

export function Tex({ tex, display = false, className }: TexProps) {
  const html = useMemo(() => renderTex(tex, display), [tex, display]);
  return (
    <span
      className={['tex', className].filter(Boolean).join(' ')}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
