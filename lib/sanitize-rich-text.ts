const ALLOWED_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'br', 'p', 'span', 'a', 'ul', 'ol', 'li', 'mark', 'code',
]);

export function sanitizeRichText(input: string | null | undefined): string {
  if (!input) return '';
  let clean = String(input);
  // Remove script/style/iframe/object/embed tags and their contents
  clean = clean.replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '');
  // Strip event handlers and javascript: urls
  clean = clean.replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  clean = clean.replace(/javascript\s*:/gi, '');
  // Strip disallowed tags while preserving text
  clean = clean.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (match, tagName: string, attrs: string) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (match.startsWith('</')) return `</${tag}>`;
    if (tag === 'a') {
      const hrefMatch = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const href = hrefMatch?.[1] || hrefMatch?.[2] || '';
      const safeHref = /^(https?:|mailto:|\/|#)/i.test(href.trim()) ? href.trim() : '#';
      return `<a href="${safeHref}" rel="noopener noreferrer">`;
    }
    return `<${tag}>`;
  });
  return clean;
}

export function isRichTextEmpty(input: string | null | undefined): boolean {
  if (!input) return true;
  const text = String(input)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return text.length === 0;
}
