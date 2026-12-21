export const SHOWCASE_MARKDOWN = `---
title: Welcome to MarkLens
author: MarkLens Contributors
license: MIT
tags: [markdown, viewer, open-source, documentation]
---

# Welcome to MarkLens

**MarkLens** is a fast, open-source, installable Markdown viewer and lightweight editor built for technical writers, engineers, and readers.

> [!TIP]
> Press **Ctrl+E** (or click **Split View** in the toolbar) to edit this document live with synchronized preview, or drag and drop any \`.md\` file onto the window!

---

## Core Rendering Capabilities

### 1. GitHub Flavored Markdown (GFM)

| Feature | Status | Shortcut / Notes |
| :--- | :---: | :--- |
| Tables & Alignment | ✅ Supported | Horizontal scroll for wide tables |
| Task Lists | ✅ Supported | Interactive-ready styling |
| Footnotes | ✅ Supported | Clickable jump links[^1] |
| YAML Frontmatter | ✅ Supported | Parsed into the metadata card above |
| Local Relative Images | ✅ Supported | Automatically resolved from file directory |
| Auto-Reload on Disk Change | ✅ Supported | Live updates when edited in VS Code or Git |

### 2. Task Lists

- [x] Full CommonMark & GitHub Flavored Markdown rendering
- [x] Syntax-highlighted code blocks with one-click copy
- [x] LaTeX math rendering via KaTeX
- [x] Interactive Mermaid diagrams
- [x] Export to PDF, HTML, or Print

### 3. GitHub-Style Alerts

> [!NOTE]
> Useful information that users should know, even when skimming content.

> [!IMPORTANT]
> Key information users need to know to achieve their goal.

> [!WARNING]
> Urgent info that needs immediate user attention to avoid problems.

> [!CAUTION]
> Advises about risks or negative outcomes of certain actions.

---

## Syntax Highlighting

\`\`\`typescript
interface MarkdownDocument {
  id: string;
  title: string;
  content: string;
  filePath?: string;
}

export function formatReadingTime(words: number): string {
  const minutes = Math.max(1, Math.ceil(words / 220));
  return \`\${minutes} min read\`;
}
\`\`\`

---

## Mathematics (KaTeX)

Inline math such as $E = mc^2$ and $\\nabla \\cdot \\mathbf{E} = \\frac{\\rho}{\\varepsilon_0}$ renders seamlessly alongside regular currency like \\$100 and \\$250.

Display equations are centered and crisp:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

---

## Diagrams (Mermaid)

\`\`\`mermaid
flowchart LR
    A[Open .md File] --> B[Parse Frontmatter]
    B --> C[Markdown-it + GFM]
    C --> D[KaTeX & Highlight.js]
    D --> E[DOMPurify Sanitizer]
    E --> F[Mermaid SVG & Clean Reader UI]
\`\`\`

---

## Keyboard Shortcuts

- **Ctrl+O** — Open Markdown file(s)
- **Ctrl+Shift+O** — Open a workspace folder
- **Ctrl+E** — Toggle Split Editor / Reader mode
- **Ctrl+F** — Find inside document
- **Ctrl+B** — Toggle Workspace Sidebar
- **Ctrl+Shift+B** — Toggle Table of Contents
- **Ctrl+S** — Save changes
- **Ctrl+P** — Print document

[^1]: Footnotes are automatically linked and collected at the bottom of the document.
`;
