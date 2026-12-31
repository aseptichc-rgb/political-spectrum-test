// Link previews never interpolate answers, scores or request headers.
export function renderIndex(html, env = process.env) {
  const raw = env.PUBLIC_ORIGIN || (env.VERCEL_URL ? 'https://' + env.VERCEL_URL : '');
  if (!raw) return html;
  const site = new URL(raw);
  if (
    !['http:', 'https:'].includes(site.protocol) ||
    site.username ||
    site.password ||
    site.pathname !== '/' ||
    site.search ||
    site.hash
  )
    throw new Error('PUBLIC_ORIGIN must be a web origin');
  return html.replaceAll('content="/assets/challenge.png"', `content="${site.origin}/assets/challenge.png"`);
}
