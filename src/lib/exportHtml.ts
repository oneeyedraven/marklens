export function buildStandaloneHtml(title: string, bodyHtml: string, theme: 'light' | 'dark' | 'sepia'): string {
  const palette =
    theme === 'dark'
      ? { bg: '#0f141a', fg: '#e6edf3', muted: '#8b949e', border: '#30363d', codeBg: '#161b22', accent: '#58a6ff' }
      : theme === 'sepia'
      ? { bg: '#f8f2e4', fg: '#3b2f24', muted: '#7a6855', border: '#dfd3bd', codeBg: '#efe7d6', accent: '#9a4d1c' }
      : { bg: '#ffffff', fg: '#1f2328', muted: '#656d76', border: '#d0d7de', codeBg: '#f6f8fa', accent: '#0969da' };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
  <style>
    body {
      margin: 0;
      padding: 40px 24px;
      background: ${palette.bg};
      color: ${palette.fg};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.7;
    }
    main {
      max-width: 820px;
      margin: 0 auto;
    }
    h1, h2, h3, h4 { margin-top: 1.6em; margin-bottom: 0.6em; line-height: 1.3; }
    h1, h2 { padding-bottom: 0.3em; border-bottom: 1px solid ${palette.border}; }
    a { color: ${palette.accent}; text-decoration: none; }
    a:hover { text-decoration: underline; }
    code { background: ${palette.codeBg}; padding: 0.15em 0.4em; border-radius: 4px; font-family: Consolas, Menlo, monospace; font-size: 0.9em; }
    pre { background: ${palette.codeBg}; padding: 14px 16px; border-radius: 8px; overflow-x: auto; border: 1px solid ${palette.border}; }
    pre code { background: transparent; padding: 0; }
    .code-block-header { display: flex; justify-content: space-between; font-size: 12px; color: ${palette.muted}; margin-bottom: 4px; }
    .code-copy-btn { display: none; }
    blockquote { margin: 1em 0; padding: 0.5em 1em; border-left: 4px solid ${palette.border}; color: ${palette.muted}; }
    table { border-collapse: collapse; width: 100%; margin: 1.2em 0; }
    th, td { border: 1px solid ${palette.border}; padding: 8px 12px; text-align: left; }
    th { background: ${palette.codeBg}; }
    img { max-width: 100%; border-radius: 6px; }
    .md-alert { padding: 12px 16px; border-left: 4px solid ${palette.accent}; background: ${palette.codeBg}; border-radius: 6px; margin: 1em 0; }
    .md-alert-title { font-weight: 600; margin-bottom: 6px; }
  </style>
</head>
<body>
  <main>
    ${bodyHtml}
  </main>
</body>
</html>`;
}
