function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInline(text: string): string {
  let out = text
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>')
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
    '<a href="$2" target="_blank" rel="nofollow noreferrer">$1</a>',
  )
  return out
}

export function renderLiteMarkdown(markdown: string): string {
  const safe = escapeHtml(markdown).replaceAll('\r\n', '\n')
  const blocks = safe
    .split(/\n{2,}/)
    .map((b: string) => b.trim())
    .filter(Boolean)

  return blocks
    .map((block: string) => {
      const html = renderInline(block).replaceAll('\n', '<br />')
      return `<p>${html}</p>`
    })
    .join('\n')
}
