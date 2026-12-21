import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../markdown';
import { parseFrontmatter } from '../frontmatter';

describe('parseFrontmatter', () => {
  it('parses valid YAML frontmatter and strips it from body', () => {
    const raw = `---\ntitle: Hello\ntags: [a, b]\n---\n# Heading`;
    const result = parseFrontmatter(raw);
    expect(result.data).toEqual({ title: 'Hello', tags: ['a', 'b'] });
    expect(result.body.trim()).toBe('# Heading');
  });

  it('returns null data when no frontmatter exists', () => {
    const raw = '# Just Markdown';
    const result = parseFrontmatter(raw);
    expect(result.data).toBeNull();
    expect(result.body).toBe(raw);
  });
});

describe('renderMarkdown', () => {
  it('renders headings with deterministic unique IDs and builds TOC', () => {
    const md = '# Intro\n## Setup\n## Setup\n### Details';
    const { html, toc } = renderMarkdown(md);
    expect(toc).toEqual([
      { id: 'intro', text: 'Intro', level: 1 },
      { id: 'setup', text: 'Setup', level: 2 },
      { id: 'setup-1', text: 'Setup', level: 2 },
      { id: 'details', text: 'Details', level: 3 },
    ]);
    expect(html).toContain('id="setup-1"');
  });

  it('renders GFM tables and task lists', () => {
    const md = `| Col A | Col B |\n|---|---|\n| 1 | 2 |\n\n- [x] Done\n- [ ] Todo`;
    const { html } = renderMarkdown(md);
    expect(html).toContain('<table>');
    expect(html).toContain('type="checkbox"');
  });

  it('renders GitHub-style alerts', () => {
    const md = `> [!WARNING]\n> Watch out!`;
    const { html } = renderMarkdown(md);
    expect(html).toContain('md-alert-warning');
    expect(html).toContain('Watch out!');
  });

  it('renders KaTeX inline and display math without breaking currency', () => {
    const md = `Price is $100 and $200. Formula: $E = mc^2$.\n\n$$\nx^2 + y^2 = z^2\n$$`;
    const { html } = renderMarkdown(md);
    expect(html).toContain('$100 and $200');
    expect(html).toContain('katex');
    expect(html).toContain('katex-block-wrapper');
  });

  it('wraps Mermaid blocks with data-mermaid attribute', () => {
    const md = '```mermaid\ngraph TD;\nA-->B;\n```';
    const { html } = renderMarkdown(md);
    expect(html).toContain('mermaid-container');
    expect(html).toContain('data-mermaid=');
  });

  it('sanitizes dangerous script tags to prevent XSS', () => {
    const md = '# Safe\n<script>alert("xss")</script><img src=x onerror="alert(1)" />';
    const { html } = renderMarkdown(md);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('onerror');
  });

  it('rewrites relative image paths to md-asset protocol when filePath is given', () => {
    const md = '![Diagram](./assets/arch.png)';
    const { html } = renderMarkdown(md, 'C:\\docs\\guide.md');
    expect(html).toContain('md-asset://file?base=');
  });
});
