# Contributing to MarkLens

Thank you for your interest in contributing to **MarkLens**!

## Getting Started

1. Install Node.js 20+, Rust (`rustup`), and the [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.
2. Fork the repository and clone it locally.
3. Install frontend dependencies:
   ```bash
   npm install
   ```
4. Start the development app:
   ```bash
   npm run tauri:dev
   ```

## Submitting Changes

1. Create a feature or bugfix branch from `main`.
2. Ensure TypeScript checks, unit tests, and Rust checks pass:
   ```bash
   npm run typecheck
   npm test
   cargo check --manifest-path src-tauri/Cargo.toml
   ```
3. Keep pull requests focused and include a clear description of the change.
4. For UI changes, include before/after screenshots where helpful.

## Reporting Issues

Please open a GitHub issue with:
- Your OS and MarkLens version
- Steps to reproduce the issue
- A minimal `.md` snippet if the bug involves Markdown rendering
