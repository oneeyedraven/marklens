import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { ChevronDown, ChevronRight, FileCode2 } from 'lucide-react';

interface MarkdownPreviewProps {
  html: string;
  frontmatter: Record<string, unknown> | null;
  effectiveTheme: 'light' | 'dark' | 'sepia';
  readingWidth: 'compact' | 'standard' | 'wide';
  fontFamily: 'sans' | 'serif' | 'mono';
  zoom: number;
  searchQuery: string;
  activeMatchIndex: number;
  onMatchCountChange: (count: number) => void;
  onOpenRelativeLink: (href: string) => void;
  onActiveHeadingChange?: (id: string) => void;
  scrollContainerRef: React.RefObject<HTMLDivElement>;
  onScroll?: () => void;
}

let mermaidRenderCounter = 0;

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
  html,
  frontmatter,
  effectiveTheme,
  readingWidth,
  fontFamily,
  zoom,
  searchQuery,
  activeMatchIndex,
  onMatchCountChange,
  onOpenRelativeLink,
  onActiveHeadingChange,
  scrollContainerRef,
  onScroll,
}) => {
  const articleRef = useRef<HTMLDivElement>(null);
  const [fmExpanded, setFmExpanded] = useState(true);

  // Render Mermaid diagrams after HTML updates or theme changes
  useEffect(() => {
    const container = articleRef.current;
    if (!container) return;

    mermaid.initialize({
      startOnLoad: false,
      theme: effectiveTheme === 'dark' ? 'dark' : 'default',
      securityLevel: 'strict',
      fontFamily: 'inherit',
    });

    const nodes = Array.from(container.querySelectorAll<HTMLElement>('.mermaid-container[data-mermaid]'));
    if (nodes.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const el of nodes) {
        if (cancelled) return;
        const encoded = el.getAttribute('data-mermaid');
        if (!encoded) continue;
        const code = decodeURIComponent(encoded);
        const id = `mermaid-svg-${++mermaidRenderCounter}`;
        try {
          const { svg } = await mermaid.render(id, code);
          if (!cancelled) {
            el.innerHTML = svg;
            el.classList.add('mermaid-rendered');
          }
        } catch (err) {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : 'Invalid Mermaid syntax';
            el.innerHTML = `<div class="mermaid-error"><strong>Diagram Error:</strong> ${msg}</div><pre class="mermaid-source">${code.replace(/</g, '&lt;')}</pre>`;
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [html, effectiveTheme]);

  // Apply in-document search highlighting
  useEffect(() => {
    const container = articleRef.current;
    if (!container) return;

    // Clear previous marks
    const existingMarks = container.querySelectorAll('mark.search-hit');
    existingMarks.forEach((mark) => {
      const parent = mark.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
        parent.normalize();
      }
    });

    const q = searchQuery.trim();
    if (!q) {
      onMatchCountChange(0);
      return;
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('script, style, .katex, .mermaid-rendered, button')) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.textContent && regex.test(node.textContent)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP;
      },
    });

    const textNodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      textNodes.push(current as Text);
      current = walker.nextNode();
    }

    let matchCount = 0;
    for (const textNode of textNodes) {
      const text = textNode.textContent || '';
      regex.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
          frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        }
        const mark = document.createElement('mark');
        mark.className = 'search-hit';
        mark.dataset.matchIndex = String(matchCount++);
        mark.textContent = match[0];
        frag.appendChild(mark);
        lastIndex = regex.lastIndex;
      }

      if (lastIndex < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex)));
      }
      textNode.parentNode?.replaceChild(frag, textNode);
    }

    onMatchCountChange(matchCount);
  }, [html, searchQuery, onMatchCountChange]);

  // Scroll active search match into view
  useEffect(() => {
    const container = articleRef.current;
    if (!container) return;
    const marks = container.querySelectorAll<HTMLElement>('mark.search-hit');
    marks.forEach((m, idx) => {
      if (idx === activeMatchIndex) {
        m.classList.add('search-hit-active');
        m.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        m.classList.remove('search-hit-active');
      }
    });
  }, [activeMatchIndex, searchQuery, html]);

  // Track active heading for TOC highlight
  const handleScroll = () => {
    onScroll?.();
    if (!onActiveHeadingChange || !scrollContainerRef.current || !articleRef.current) return;
    const headings = Array.from(
      articleRef.current.querySelectorAll<HTMLElement>('h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]')
    );
    if (headings.length === 0) return;

    const containerTop = scrollContainerRef.current.getBoundingClientRect().top;
    let activeId = headings[0].id;
    for (const h of headings) {
      const top = h.getBoundingClientRect().top - containerTop;
      if (top <= 100) {
        activeId = h.id;
      } else {
        break;
      }
    }
    onActiveHeadingChange(activeId);
  };

  // Delegate clicks inside rendered markdown (copy buttons, links, anchors)
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    // Copy code button
    const copyBtn = target.closest<HTMLButtonElement>('.code-copy-btn');
    if (copyBtn) {
      const encoded = copyBtn.getAttribute('data-copy-code');
      if (encoded) {
        navigator.clipboard?.writeText(decodeURIComponent(encoded));
        copyBtn.textContent = 'Copied!';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
          copyBtn.classList.remove('copied');
        }, 1600);
      }
      return;
    }

    // Link clicks
    const anchor = target.closest<HTMLAnchorElement>('a[href]');
    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      e.preventDefault();

      if (href.startsWith('#')) {
        const targetId = decodeURIComponent(href.slice(1));
        const el = articleRef.current?.querySelector(`[id="${CSS.escape(targetId)}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      if (/^(https?:|mailto:)/i.test(href)) {
        if (window.marklens) {
          window.marklens.openExternal(href);
        } else {
          window.open(href, '_blank', 'noopener,noreferrer');
        }
        return;
      }

      // Relative file link (e.g. ./README.md or ../docs/guide.md)
      onOpenRelativeLink(href);
    }
  };

  const widthClass =
    readingWidth === 'compact'
      ? 'width-compact'
      : readingWidth === 'wide'
      ? 'width-wide'
      : 'width-standard';

  const fontClass =
    fontFamily === 'serif' ? 'font-serif' : fontFamily === 'mono' ? 'font-mono' : 'font-sans';

  return (
    <div
      ref={scrollContainerRef}
      className="preview-scroll-container"
      onScroll={handleScroll}
    >
      <div
        className={`preview-content ${widthClass} ${fontClass}`}
        style={{ fontSize: `${zoom}%` }}
      >
        {frontmatter && Object.keys(frontmatter).length > 0 && (
          <div className="frontmatter-card no-print-collapse">
            <button
              type="button"
              className="frontmatter-toggle"
              onClick={() => setFmExpanded((v) => !v)}
            >
              {fmExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <FileCode2 size={14} />
              <span>Document Metadata</span>
            </button>
            {fmExpanded && (
              <dl className="frontmatter-grid">
                {Object.entries(frontmatter).map(([key, val]) => (
                  <React.Fragment key={key}>
                    <dt>{key}</dt>
                    <dd>
                      {Array.isArray(val) ? (
                        <div className="frontmatter-tags">
                          {val.map((item, idx) => (
                            <span key={idx} className="frontmatter-tag">
                              {String(item)}
                            </span>
                          ))}
                        </div>
                      ) : typeof val === 'object' && val !== null ? (
                        JSON.stringify(val)
                      ) : (
                        String(val)
                      )}
                    </dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
          </div>
        )}

        <article
          ref={articleRef}
          className="markdown-body"
          onClick={handleClick}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
};
