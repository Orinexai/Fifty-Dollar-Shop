import React from 'react';

/**
 * Safely renders WooCommerce HTML descriptions into clean React paragraphs and list items
 * without ever invoking dangerouslySetInnerHTML.
 */
export function RichText({ html, className = '' }: { html?: string | null; className?: string }) {
  if (!html) return null;

  const decoded = html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'");

  const blocks = decoded
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) return null;

  return (
    <div className={`space-y-3 text-sm leading-relaxed text-zinc-600 ${className}`}>
      {blocks.map((block, idx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const isList = lines.length > 0 && lines.every((l) => l.startsWith('• '));
        if (isList) {
          return (
            <ul key={idx} className="space-y-1.5 pl-4 list-disc">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{line.replace(/^•\s*/, '')}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx}>
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {line}
                {lIdx < lines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
