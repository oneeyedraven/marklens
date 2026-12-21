<div align="center">

# MarkLens — Lightweight Open-Source Markdown Viewer

**A fast, lightweight (~8 MB), free, open-source `.md` file viewer and editor for Windows, macOS, and Linux.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Built with Tauri v2](https://img.shields.io/badge/Built%20with-Tauri%20v2-24C8DB?logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![Platform: Windows | macOS | Linux](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555)]()
[![GitHub Release](https://img.shields.io/github/v/release/your-username/marklens?label=Download)](https://github.com/your-username/marklens/releases)

[Features](#-features) • [Why MarkLens?](#-why-marklens) • [Download & Install](#-download--install) • [Keyboard Shortcuts](#-keyboard-shortcuts) • [FAQ](#-frequently-asked-questions) • [Development](#-development)

</div>

---

**MarkLens** is a modern, offline **desktop Markdown viewer (`.md` reader)** built with **Tauri v2 (Rust)**, React, and TypeScript. Unlike heavy Electron-based Markdown apps that consume 300–400 MB of disk space, MarkLens uses your operating system's native WebView to deliver an **~8 MB installer**, instant startup, and accurate rendering of GitHub Flavored Markdown, LaTeX math, Mermaid diagrams, and syntax-highlighted code blocks.

Whether you need a default **Windows `.md` file viewer**, a distraction-free **macOS/Linux Markdown reader**, or a clean tool to preview technical documentation, READMEs, and notes offline, MarkLens is built for speed and readability.

---

## ✨ Features

- **Ultra-Lightweight Native Desktop App (~8 MB)**: Built on Tauri v2 (Rust) + OS native WebView — no bundled 200+ MB Chromium browser.
- **Native `.md` File Association**: Double-click any `.md`, `.markdown`, `.mdown`, or `.mkd` file in File Explorer or Finder to open it directly in MarkLens.
- **Complete GitHub Flavored Markdown (GFM)**: Accurately renders tables, strikethrough, autolinks, task lists, footnotes, and GitHub-style callout alerts (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`).
- **Syntax Highlighting with One-Click Copy**: Powered by `highlight.js` with language labels and copy-to-clipboard buttons.
- **LaTeX Mathematics (KaTeX)**: Crisp inline (`$...$`) and display (`$$...$$`) math rendering without accidentally converting currency symbols (`$100`).
- **Mermaid Diagrams**: Renders ` ```mermaid ` flowcharts, sequence diagrams, Gantt charts, class diagrams, and ER diagrams automatically synced with your active theme.
- **YAML Frontmatter Viewer**: Parses Markdown frontmatter metadata (`title`, `author`, `tags`, `date`, etc.) into a clean collapsible header card.
- **Local Images & Relative Links**: Resolves relative image paths (`./images/diagram.png`) and relative `.md` links against the open file's folder—ideal for browsing local documentation repos.
- **Reader-First + Split-Pane Editor**: Opens in a clean reading view by default; press `Ctrl+E` to toggle a live side-by-side Markdown editor with synchronized scrolling.
- **Multi-Tab, Folder Explorer & Live Auto-Reload**: Open multiple Markdown files in tabs, browse entire project folders, drag-and-drop files, and automatically reload when a file is updated in VS Code or Git.
- **Interactive Outline (Table of Contents)**: Auto-generated heading tree with active section tracking and smooth scroll navigation.
- **Themes, Typography & Search**: System, Light, Dark, and Sepia themes; Compact/Standard/Wide reading widths; Sans/Serif/Mono fonts; zoom controls; and in-document find (`Ctrl+F`).
- **Export & Print**: Export rendered Markdown to standalone **HTML**, or **Print / Save as PDF** with clean print stylesheets.
- **Private, Offline & Secure**: 100% offline with zero telemetry, scoped Tauri v2 security capabilities, and `DOMPurify` XSS sanitization.

---

## 🚀 Why MarkLens?

| Feature | MarkLens (Tauri v2) | Typical Electron MD Viewers | Browser Extensions |
| :--- | :---: | :---: | :---: |
| **Installer Size** | **~5–10 MB** | 80–150 MB (~300–400 MB installed) | Requires browser |
| **Native `.md` Double-Click** | ✅ Yes | ✅ Yes | ❌ Limited |
| **Offline & Zero Telemetry** | ✅ Yes | Varies | Varies |
| **GFM + Alerts + Frontmatter** | ✅ Yes | Partial | Partial |
| **KaTeX Math & Mermaid Diagrams** | ✅ Built-in | Varies | Often plugin-only |
| **Live Auto-Reload on Disk Edit** | ✅ Yes | Varies | ❌ No |
| **Free & Open Source (MIT)** | ✅ Yes | Often paid / proprietary | Varies |

---

## 📦 Download & Install

Download the latest installer for your platform from the **[GitHub Releases](https://github.com/your-username/marklens/releases)** page:

- **Windows (x64)**: `MarkLens_1.0.0_x64-setup.exe` (NSIS installer) or `.msi`
- **macOS (Apple Silicon / Intel)**: `MarkLens_1.0.0.dmg`
- **Linux**: `MarkLens_1.0.0.AppImage` or `.deb`

Once installed, `.md`, `.markdown`, `.mdown`, and `.mkd` files can be opened directly by double-clicking or via right-click → **Open with MarkLens**.

---

## ⌨️ Keyboard Shortcuts

| Shortcut (Windows / Linux) | Shortcut (macOS) | Action |
| :--- | :--- | :--- |
| `Ctrl + O` | `Cmd + O` | Open Markdown file(s) |
| `Ctrl + Shift + O` | `Cmd + Shift + O` | Open Workspace Folder |
| `Ctrl + N` | `Cmd + N` | New Document |
| `Ctrl + S` / `Ctrl + Shift + S` | `Cmd + S` / `Cmd + Shift + S` | Save / Save As |
| `Ctrl + E` | `Cmd + E` | Toggle Split Editor / Reader Mode |
| `Ctrl + F` | `Cmd + F` | Find in Document |
| `Ctrl + B` | `Cmd + B` | Toggle Workspace Sidebar |
| `Ctrl + Shift + B` | `Cmd + Shift + B` | Toggle Table of Contents (Outline) |
| `Ctrl + W` | `Cmd + W` | Close Active Tab |
| `Ctrl + P` | `Cmd + P` | Print / Save as PDF |
| `Ctrl + =` / `-` / `0` | `Cmd + =` / `-` / `0` | Zoom In / Out / Reset |

---

## ❓ Frequently Asked Questions

### How do I set MarkLens as my default Markdown (`.md`) viewer on Windows?
Install MarkLens using the Windows installer (`.exe` or `.msi`). Right-click any `.md` file → **Open with** → **Choose another app** → select **MarkLens** → click **Always**.

### Does MarkLens work completely offline?
Yes. MarkLens renders Markdown, syntax highlighting, KaTeX math, Mermaid diagrams, and local images 100% locally with no internet connection and no cloud accounts.

### Can MarkLens edit Markdown files as well as view them?
Yes. MarkLens is reader-first so documents open cleanly without clutter, and you can press `Ctrl+E` (or click **Split** / **Source** in the toolbar) at any time to edit and save with live synchronized preview.

### Why is MarkLens so much smaller than Electron Markdown viewers?
MarkLens is built with **Tauri v2 (Rust)**, which uses your operating system's built-in WebView (Microsoft Edge WebView2 on Windows, WebKit on macOS/Linux) instead of bundling a separate copy of Chromium.

---

## 🛠️ Development

### Prerequisites

- **Node.js 20+** and **npm 10+**
- **Rust toolchain** (`rustup` + `cargo`)
- Platform build dependencies:
  - **Windows**: Visual Studio C++ Build Tools (*Desktop development with C++*) & WebView2 (pre-installed on Windows 10/11)
  - **macOS**: Xcode Command Line Tools (`xcode-select --install`)
  - **Linux (Debian/Ubuntu)**: `sudo apt install libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`

### Run Locally

```bash
git clone https://github.com/your-username/marklens.git
cd marklens
npm install
npm run tauri:dev
```

### Type Check & Unit Tests

```bash
npm run typecheck
npm test
```

### Build Native Installers

```bash
npm run tauri:build
```

Installers are generated in `src-tauri/target/release/bundle/`.

---

## 🤝 Contributing

Contributions, bug reports, and feature requests are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and our [Code of Conduct](./CODE_OF_CONDUCT.md) before opening a pull request.

## 👨‍💻 Author

**Rahul Shukla** — [rahul@shuklarahul.co.in](mailto:rahul@shuklarahul.co.in)

## 📄 License

Licensed under the **[MIT License](./LICENSE)** © 2026 Rahul Shukla.
