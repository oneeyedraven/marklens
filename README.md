# MarkLens

An open-source, ultra-lightweight (~8 MB), installable cross-platform desktop **Markdown viewer and lightweight editor** built with **Tauri v2 (Rust)**, React, TypeScript, and Vite.

Designed for engineers, technical writers, and readers who want `.md` files to render cleanly, accurately, and instantly—offline, with native OS file association and minimal disk/memory footprint.

## Features

- **Tiny Footprint**: Uses your OS native WebView (WebView2 on Windows, WebKit on macOS/Linux) via Tauri v2 instead of bundling a 200+ MB Chromium browser.
- **Accurate Markdown Rendering**: Full CommonMark & GitHub Flavored Markdown (GFM) including tables, strikethrough, autolinks, task lists, footnotes, and GitHub-style alerts (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`).
- **Syntax Highlighting**: Powered by `highlight.js` with language badges and one-click code copy.
- **Mathematics (KaTeX)**: Inline (`$...$`) and display (`$$...$$`) LaTeX math rendering without misinterpreting currency symbols.
- **Diagrams (Mermaid)**: Renders ` ```mermaid ` code blocks into crisp SVG diagrams synced with your active theme.
- **YAML Frontmatter**: Parses document frontmatter into a clean collapsible metadata card.
- **Local Assets & Relative Links**: Relative images (`./images/diagram.png`) and relative `.md` links resolve seamlessly against the open file's directory.
- **Reader-First + Split Editor**: Distraction-free Reader mode by default, with one-click Split View (`Ctrl+E`) and synchronized scrolling.
- **Multi-Tab & Workspace Sidebar**: Open multiple documents, browse Markdown folders, drag-and-drop files, and auto-reload when files change on disk.
- **Live Outline (TOC)**: Auto-generated Table of Contents with active section tracking.
- **Themes & Typography**: System, Light, Dark, and Sepia themes; Compact/Standard/Wide reading widths; Sans/Serif/Mono font options; zoom controls.
- **Search & Export**: In-document find (`Ctrl+F`) with match highlighting, plus **Export to HTML** and clean **Print / Save as PDF** styling.
- **Secure by Design**: Rust backend with scoped Tauri v2 capabilities and DOMPurify HTML sanitization.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+O` / `Cmd+O` | Open Markdown file(s) |
| `Ctrl+Shift+O` | Open Workspace Folder |
| `Ctrl+N` | New Document |
| `Ctrl+S` / `Ctrl+Shift+S` | Save / Save As |
| `Ctrl+E` | Toggle Split Editor / Reader Mode |
| `Ctrl+F` | Find in Document |
| `Ctrl+B` | Toggle Workspace Sidebar |
| `Ctrl+Shift+B` | Toggle Table of Contents |
| `Ctrl+W` | Close Active Tab |
| `Ctrl+P` | Print / Save as PDF |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Zoom In / Out / Reset |

## Development

### Prerequisites

- Node.js 20+ & npm 10+
- Rust toolchain (`rustup` + `cargo`)
- Platform build tools:
  - **Windows**: Visual Studio C++ Build Tools (Desktop development with C++) & WebView2 (pre-installed on Windows 10/11)
  - **macOS**: Xcode Command Line Tools
  - **Linux**: `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`

### Run Locally

```bash
npm install
npm run tauri:dev
```

### Run Tests & Type Check

```bash
npm run typecheck
npm test
```

## Building Installers

Build native installers for your platform (~4–10 MB):

```bash
npm run tauri:build
```

Installers are generated in `src-tauri/target/release/bundle/` (`.exe` NSIS & `.msi` on Windows, `.dmg` on macOS, `.AppImage` & `.deb` on Linux) with automatic `.md`, `.markdown`, `.mdown`, and `.mkd` file associations.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and our [Code of Conduct](./CODE_OF_CONDUCT.md) before submitting a pull request.

## Author

**Rahul Shukla** — [rahul@shuklarahul.co.in](mailto:rahul@shuklarahul.co.in)

## License

[MIT](./LICENSE) © 2026 Rahul Shukla
