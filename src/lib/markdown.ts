import MarkdownIt from 'markdown-it';
import type StateInline from 'markdown-it/lib/rules_inline/state_inline.mjs';
import type StateBlock from 'markdown-it/lib/rules_block/state_block.mjs';
import type StateCore from 'markdown-it/lib/rules_core/state_core.mjs';
import type Token from 'markdown-it/lib/token.mjs';
import footnote from 'markdown-it-footnote';
import taskLists from 'markdown-it-task-lists';
import hljs from 'highlight.js';
import katex from 'katex';
import DOMPurify from 'dompurify';
import { parseFrontmatter } from './frontmatter';
import { toAssetUrl } from './desktopApi';

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export interface DocumentStats {
  words: number;
  characters: number;
  lines: number;
  readingTimeMinutes: number;
}

export interface RenderResult {
  html: string;
  toc: TocItem[];
  frontmatter: Record<string, unknown> | null;
  stats: DocumentStats;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveRelativePath(baseFilePath: string, relativeSrc: string): string {
  const cleanRel = decodeURIComponent(relativeSrc).split('?')[0].split('#')[0];
  const isWindows = /^[a-zA-Z]:[\\/]/.test(baseFilePath);
  const baseNorm = baseFilePath.replace(/\\/g, '/');
  const lastSlash = baseNorm.lastIndexOf('/');
  const baseDir = lastSlash >= 0 ? baseNorm.slice(0, lastSlash) : '';
  const combined = `${baseDir}/${cleanRel.replace(/\\/g, '/')}`;

  const parts = combined.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (resolved.length > (isWindows ? 1 : 0)) resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return isWindows ? resolved.join('\\') : `/${resolved.join('/')}`;
}

/**
 * Custom KaTeX plugin for markdown-it supporting:
 * - Inline: $...$ (Pandoc/GitHub rules so "$100 and $200" is not treated as math)
 * - Block: $$...$$ (single-line or multi-line)
 */
function katexPlugin(md: MarkdownIt) {
  function isValidDelim(state: StateInline, pos: number) {
    const max = state.posMax;
    const prevChar = pos > 0 ? state.src.charCodeAt(pos - 1) : -1;
    const nextChar = pos + 1 <= max ? state.src.charCodeAt(pos + 1) : -1;

    let canOpen = true;
    let canClose = true;

    // Closing delimiter cannot follow space/tab, and cannot precede a digit ($100)
    if (
      prevChar === 0x20 ||
      prevChar === 0x09 ||
      (nextChar >= 0x30 && nextChar <= 0x39)
    ) {
      canClose = false;
    }
    // Opening delimiter cannot precede space/tab
    if (nextChar === 0x20 || nextChar === 0x09) {
      canOpen = false;
    }

    return { canOpen, canClose };
  }

  function mathInline(state: StateInline, silent: boolean): boolean {
    if (state.src[state.pos] !== '$') return false;
    // Do not match $$ inline here if it's empty or starts a block
    if (state.src[state.pos + 1] === '$') return false;

    const openDelim = isValidDelim(state, state.pos);
    if (!openDelim.canOpen) {
      if (!silent) state.pending += '$';
      state.pos += 1;
      return true;
    }

    const start = state.pos + 1;
    let match = start;
    while ((match = state.src.indexOf('$', match)) !== -1) {
      let pos = match - 1;
      while (state.src[pos] === '\\') pos -= 1;
      if ((match - pos) % 2 === 1) break;
      match += 1;
    }

    if (match === -1) {
      if (!silent) state.pending += '$';
      state.pos = start;
      return true;
    }

    if (match - start === 0) {
      if (!silent) state.pending += '$$';
      state.pos = start + 1;
      return true;
    }

    const closeDelim = isValidDelim(state, match);
    if (!closeDelim.canClose) {
      if (!silent) state.pending += '$';
      state.pos = start;
      return true;
    }

    if (!silent) {
      const token = state.push('math_inline', 'math', 0);
      token.markup = '$';
      token.content = state.src.slice(start, match);
    }

    state.pos = match + 1;
    return true;
  }

  function mathBlock(
    state: StateBlock,
    startLine: number,
    endLine: number,
    silent: boolean
  ): boolean {
    let pos = state.bMarks[startLine] + state.tShift[startLine];
    let max = state.eMarks[startLine];

    if (pos + 2 > max) return false;
    if (state.src.slice(pos, pos + 2) !== '$$') return false;

    pos += 2;
    let firstLine = state.src.slice(pos, max);

    if (silent) return true;

    let found = false;
    if (firstLine.trim().endsWith('$$')) {
      firstLine = firstLine.trim().slice(0, -2);
      found = true;
    }

    let nextLine = startLine;
    let lastLine = '';

    while (!found) {
      nextLine += 1;
      if (nextLine >= endLine) break;

      pos = state.bMarks[nextLine] + state.tShift[nextLine];
      max = state.eMarks[nextLine];

      if (pos < max && state.tShift[nextLine] < state.blkIndent) {
        break;
      }

      if (state.src.slice(pos, max).trim().endsWith('$$')) {
        const lastPos = state.src.slice(0, max).lastIndexOf('$$');
        lastLine = state.src.slice(pos, lastPos);
        found = true;
      }
    }

    state.line = nextLine + 1;
    const token = state.push('math_block', 'math', 0);
    token.block = true;
    token.content =
      (firstLine && firstLine.trim() ? firstLine + '\n' : '') +
      state.getLines(startLine + 1, nextLine, state.tShift[startLine], true) +
      (lastLine && lastLine.trim() ? lastLine : '');
    token.map = [startLine, state.line];
    token.markup = '$$';
    return true;
  }

  md.inline.ruler.after('escape', 'math_inline', mathInline);
  md.block.ruler.after('blockquote', 'math_block', mathBlock, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  });

  md.renderer.rules.math_inline = (tokens, idx) => {
    try {
      return katex.renderToString(tokens[idx].content, {
        displayMode: false,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return `<code class="math-error">${escapeHtml(tokens[idx].content)}</code>`;
    }
  };

  md.renderer.rules.math_block = (tokens, idx) => {
    try {
      const rendered = katex.renderToString(tokens[idx].content.trim(), {
        displayMode: true,
        throwOnError: false,
        strict: false,
      });
      return `<div class="katex-block-wrapper">${rendered}</div>\n`;
    } catch {
      return `<pre class="math-error"><code>${escapeHtml(tokens[idx].content)}</code></pre>\n`;
    }
  };
}

/**
 * GitHub-style Alerts plugin:
 * > [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION]
 */
const ALERT_META: Record<string, { label: string; className: string }> = {
  NOTE: { label: 'Note', className: 'md-alert-note' },
  TIP: { label: 'Tip', className: 'md-alert-tip' },
  IMPORTANT: { label: 'Important', className: 'md-alert-important' },
  WARNING: { label: 'Warning', className: 'md-alert-warning' },
  CAUTION: { label: 'Caution', className: 'md-alert-caution' },
};

function githubAlertsPlugin(md: MarkdownIt) {
  md.core.ruler.after('block', 'github_alerts', (state: StateCore) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'blockquote_open') continue;

      // Find matching blockquote_close
      let depth = 0;
      let closeIdx = -1;
      for (let j = i; j < tokens.length; j++) {
        if (tokens[j].type === 'blockquote_open') depth++;
        else if (tokens[j].type === 'blockquote_close') {
          depth--;
          if (depth === 0) {
            closeIdx = j;
            break;
          }
        }
      }
      if (closeIdx === -1) continue;

      // Check first inline token inside the first paragraph
      if (
        tokens[i + 1]?.type === 'paragraph_open' &&
        tokens[i + 2]?.type === 'inline'
      ) {
        const inlineToken = tokens[i + 2];
        const match = inlineToken.content.match(
          /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\r?\n|$)/i
        );
        if (match) {
          const typeKey = match[1].toUpperCase();
          const meta = ALERT_META[typeKey];
          if (!meta) continue;

          // Strip the [!TYPE] marker from the inline content
          inlineToken.content = inlineToken.content.slice(match[0].length);

          // Convert blockquote_open / close to alert div
          tokens[i].type = 'alert_open';
          tokens[i].tag = 'div';
          tokens[i].attrSet('class', `md-alert ${meta.className}`);
          tokens[i].meta = { alertType: typeKey, label: meta.label };

          tokens[closeIdx].type = 'alert_close';
          tokens[closeIdx].tag = 'div';
        }
      }
    }
  });

  md.renderer.rules.alert_open = (tokens: Token[], idx: number) => {
    const cls = tokens[idx].attrGet('class') || 'md-alert';
    const label = tokens[idx].meta?.label || 'Note';
    return `<div class="${cls}"><div class="md-alert-title">${escapeHtml(label)}</div><div class="md-alert-body">\n`;
  };

  md.renderer.rules.alert_close = () => {
    return `</div></div>\n`;
  };
}

export function computeStats(rawMarkdown: string): DocumentStats {
  const trimmed = rawMarkdown.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const characters = rawMarkdown.length;
  const lines = rawMarkdown ? rawMarkdown.split(/\r?\n/).length : 0;
  const readingTimeMinutes = Math.max(1, Math.ceil(words / 220));
  return { words, characters, lines, readingTimeMinutes };
}

export function renderMarkdown(rawMarkdown: string, filePath?: string | null): RenderResult {
  const { data: frontmatter, body } = parseFrontmatter(rawMarkdown);
  const stats = computeStats(body);
  const toc: TocItem[] = [];
  const slugCounts = new Map<string, number>();

  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    breaks: false,
  });

  md.use(footnote);
  md.use(taskLists, { enabled: false, label: true, labelAfter: true });
  md.use(katexPlugin);
  md.use(githubAlertsPlugin);

  // Heading IDs and TOC collection
  md.renderer.rules.heading_open = (tokens, idx, options, _env, self) => {
    const token = tokens[idx];
    const level = Number(token.tag.slice(1));
    const inlineToken = tokens[idx + 1];
    const rawText = inlineToken ? inlineToken.content : '';
    const cleanText = rawText.replace(/`([^`]+)`/g, '$1').replace(/[*_~]/g, '').trim();

    let baseSlug = slugify(cleanText);
    const count = slugCounts.get(baseSlug) || 0;
    slugCounts.set(baseSlug, count + 1);
    const id = count === 0 ? baseSlug : `${baseSlug}-${count}`;

    token.attrSet('id', id);
    toc.push({ id, text: cleanText || 'Section', level });

    return self.renderToken(tokens, idx, options);
  };

  // Custom fenced code block renderer (Mermaid + Highlight.js + Copy header)
  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const info = token.info ? token.info.trim() : '';
    const lang = info.split(/\s+/)[0].toLowerCase();
    const code = token.content;

    if (lang === 'mermaid') {
      const encoded = encodeURIComponent(code);
      return `<div class="mermaid-container" data-mermaid="${encoded}"><pre class="mermaid-source">${escapeHtml(code)}</pre></div>\n`;
    }

    let highlighted: string;
    let displayLang = lang || 'text';
    if (lang && hljs.getLanguage(lang)) {
      try {
        highlighted = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
      } catch {
        highlighted = escapeHtml(code);
      }
    } else {
      highlighted = escapeHtml(code);
    }

    const encodedCode = encodeURIComponent(code);
    return (
      `<div class="code-block-wrapper">` +
      `<div class="code-block-header">` +
      `<span class="code-block-lang">${escapeHtml(displayLang)}</span>` +
      `<button type="button" class="code-copy-btn" data-copy-code="${encodedCode}">Copy</button>` +
      `</div>` +
      `<pre class="hljs"><code>${highlighted}</code></pre>` +
      `</div>\n`
    );
  };

  // Resolve relative image paths via Tauri asset protocol when viewing a local file
  const defaultImageRender =
    md.renderer.rules.image ||
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const src = token.attrGet('src');
    if (
      src &&
      filePath &&
      !/^(https?:|data:|blob:|asset:|mailto:)/i.test(src)
    ) {
      const resolvedPath = resolveRelativePath(filePath, src);
      token.attrSet('src', toAssetUrl(resolvedPath));
    }
    token.attrSet('loading', 'lazy');
    return defaultImageRender(tokens, idx, options, env, self);
  };

  // Wrap tables in a horizontally scrollable container
  md.renderer.rules.table_open = () => '<div class="table-wrapper"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';

  const rawHtml = md.render(body);

  const sanitizedHtml = DOMPurify.sanitize(rawHtml, {
    ADD_TAGS: ['math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mroot', 'mtext', 'mspace', 'mtable', 'mtr', 'mtd', 'annotation', 'input'],
    ADD_ATTR: [
      'class',
      'id',
      'data-mermaid',
      'data-copy-code',
      'type',
      'checked',
      'disabled',
      'target',
      'rel',
      'loading',
      'aria-hidden',
      'xmlns',
      'encoding',
      'mathvariant',
      'stretchy',
      'fence',
      'separator',
      'lspace',
      'rspace',
      'columnalign',
      'rowalign',
    ],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|data|blob|asset):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });

  return {
    html: sanitizedHtml,
    toc,
    frontmatter,
    stats,
  };
}
