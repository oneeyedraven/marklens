import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Columns2,
  Download,
  FilePlus,
  FileText,
  FolderOpen,
  Keyboard,
  List,
  Moon,
  PanelLeft,
  Printer,
  Save,
  Search,
  Sparkles,
  Sun,
  Type,
  X,
} from 'lucide-react';
import { renderMarkdown } from './lib/markdown';
import { buildStandaloneHtml } from './lib/exportHtml';
import { SHOWCASE_MARKDOWN } from './lib/sampleDocument';
import { MarkdownPreview } from './components/MarkdownPreview';
import { Sidebar } from './components/Sidebar';
import { TocPanel } from './components/TocPanel';
import { FindBar } from './components/FindBar';
import { ShortcutsModal } from './components/ShortcutsModal';
import type { FileData, FolderData } from './types/electron';

type ThemeMode = 'system' | 'light' | 'dark' | 'sepia';
type ViewMode = 'reader' | 'split' | 'editor';
type ReadingWidth = 'compact' | 'standard' | 'wide';
type FontFamily = 'sans' | 'serif' | 'mono';

interface TabDoc {
  id: string;
  title: string;
  filePath: string | null;
  content: string;
  savedContent: string;
  isDirty: boolean;
  externalUpdate?: string | null;
}

const RECENT_FILES_KEY = 'marklens.recentFiles';
const SETTINGS_KEY = 'marklens.settings';

function getBaseName(filePath: string): string {
  const parts = filePath.replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || filePath;
}

function createId(): string {
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {};
}

function loadRecentFiles(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_FILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 12);
    }
  } catch {
    // ignore
  }
  return [];
}

export const App: React.FC = () => {
  const savedSettings = useMemo(() => loadSettings(), []);

  const [tabs, setTabs] = useState<TabDoc[]>([
    {
      id: 'welcome-showcase',
      title: 'Welcome.md',
      filePath: null,
      content: SHOWCASE_MARKDOWN,
      savedContent: SHOWCASE_MARKDOWN,
      isDirty: false,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('welcome-showcase');

  const [viewMode, setViewMode] = useState<ViewMode>('reader');
  const [themeMode, setThemeMode] = useState<ThemeMode>(savedSettings.themeMode || 'system');
  const [systemDark, setSystemDark] = useState<boolean>(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  );
  const [readingWidth, setReadingWidth] = useState<ReadingWidth>(
    savedSettings.readingWidth || 'standard'
  );
  const [fontFamily, setFontFamily] = useState<FontFamily>(savedSettings.fontFamily || 'sans');
  const [zoom, setZoom] = useState<number>(savedSettings.zoom || 100);

  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [showToc, setShowToc] = useState<boolean>(true);
  const [showTypographyMenu, setShowTypographyMenu] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);

  const [folder, setFolder] = useState<FolderData | null>(null);
  const [recentFiles, setRecentFiles] = useState<string[]>(() => loadRecentFiles());
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');

  // In-document Find
  const [showFind, setShowFind] = useState<boolean>(false);
  const [findQuery, setFindQuery] = useState<string>('');
  const [findMatchCount, setFindMatchCount] = useState<number>(0);
  const [findActiveIndex, setFindActiveIndex] = useState<number>(0);

  // Drag-and-drop overlay & toast
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const isSyncingScrollRef = useRef(false);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0] || null,
    [tabs, activeTabId]
  );

  const effectiveTheme: 'light' | 'dark' | 'sepia' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  const showToastMessage = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Listen to OS color scheme changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Apply theme attribute to documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
  }, [effectiveTheme]);

  // Persist user settings
  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({ themeMode, readingWidth, fontFamily, zoom })
      );
    } catch {
      // ignore
    }
  }, [themeMode, readingWidth, fontFamily, zoom]);

  // Update window title
  useEffect(() => {
    if (!activeTab) {
      document.title = 'MarkLens';
      return;
    }
    document.title = `${activeTab.isDirty ? '● ' : ''}${activeTab.title} — MarkLens`;
  }, [activeTab]);

  // Record recent file
  const addRecentFile = useCallback((filePath: string) => {
    setRecentFiles((prev) => {
      const next = [filePath, ...prev.filter((p) => p.toLowerCase() !== filePath.toLowerCase())].slice(0, 12);
      try {
        localStorage.setItem(RECENT_FILES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Open a FileData object into tabs (reusing existing tab if already open)
  const openFileData = useCallback(
    (file: FileData) => {
      addRecentFile(file.filePath);
      window.marklens?.watchFile(file.filePath);

      setTabs((prev) => {
        const existing = prev.find(
          (t) => t.filePath && t.filePath.toLowerCase() === file.filePath.toLowerCase()
        );
        if (existing) {
          setActiveTabId(existing.id);
          return prev;
        }

        const newTab: TabDoc = {
          id: createId(),
          title: getBaseName(file.filePath),
          filePath: file.filePath,
          content: file.content,
          savedContent: file.content,
          isDirty: false,
        };

        // Replace untouched initial Welcome showcase tab if it's the only tab
        if (prev.length === 1 && prev[0].id === 'welcome-showcase' && !prev[0].isDirty) {
          setActiveTabId(newTab.id);
          return [newTab];
        }

        setActiveTabId(newTab.id);
        return [...prev, newTab];
      });
    },
    [addRecentFile]
  );

  const openFileByPath = useCallback(
    async (filePath: string) => {
      if (!window.marklens) return;
      try {
        const data = await window.marklens.readFile(filePath);
        openFileData(data);
      } catch {
        showToastMessage(`Could not open file: ${getBaseName(filePath)}`);
      }
    },
    [openFileData, showToastMessage]
  );

  const handleOpenFileDialog = useCallback(async () => {
    if (!window.marklens) return;
    const files = await window.marklens.openFileDialog();
    for (const f of files) {
      openFileData(f);
    }
  }, [openFileData]);

  const handleOpenFolderDialog = useCallback(async () => {
    if (!window.marklens) return;
    const result = await window.marklens.openFolderDialog();
    if (result) {
      setFolder(result);
      setShowSidebar(true);
    }
  }, []);

  const handleRefreshFolder = useCallback(async () => {
    if (!window.marklens || !folder) return;
    const refreshed = await window.marklens.getFolderTree(folder.rootPath);
    setFolder(refreshed);
    showToastMessage('Workspace refreshed');
  }, [folder, showToastMessage]);

  const handleNewFile = useCallback(() => {
    const newTab: TabDoc = {
      id: createId(),
      title: 'Untitled.md',
      filePath: null,
      content: '# Untitled Document\n\nStart writing Markdown here...\n',
      savedContent: '',
      isDirty: true,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setViewMode('split');
  }, []);

  const handleOpenShowcase = useCallback(() => {
    const existing = tabs.find((t) => t.id === 'welcome-showcase');
    if (existing) {
      setActiveTabId(existing.id);
      return;
    }
    const tab: TabDoc = {
      id: 'welcome-showcase',
      title: 'Welcome.md',
      filePath: null,
      content: SHOWCASE_MARKDOWN,
      savedContent: SHOWCASE_MARKDOWN,
      isDirty: false,
    };
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
  }, [tabs]);

  const handleSave = useCallback(async () => {
    if (!activeTab || !window.marklens) return;
    if (activeTab.filePath) {
      await window.marklens.saveFile(activeTab.filePath, activeTab.content);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id
            ? { ...t, savedContent: t.content, isDirty: false, externalUpdate: null }
            : t
        )
      );
      showToastMessage(`Saved ${activeTab.title}`);
    } else {
      const res = await window.marklens.saveFileAs(activeTab.title, activeTab.content);
      if (res.success && res.filePath) {
        const newPath = res.filePath;
        addRecentFile(newPath);
        window.marklens.watchFile(newPath);
        setTabs((prev) =>
          prev.map((t) =>
            t.id === activeTab.id
              ? {
                  ...t,
                  filePath: newPath,
                  title: getBaseName(newPath),
                  savedContent: t.content,
                  isDirty: false,
                  externalUpdate: null,
                }
              : t
          )
        );
        showToastMessage(`Saved as ${getBaseName(newPath)}`);
      }
    }
  }, [activeTab, addRecentFile, showToastMessage]);

  const handleSaveAs = useCallback(async () => {
    if (!activeTab || !window.marklens) return;
    const res = await window.marklens.saveFileAs(activeTab.title, activeTab.content);
    if (res.success && res.filePath) {
      const newPath = res.filePath;
      addRecentFile(newPath);
      window.marklens.watchFile(newPath);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id
            ? {
                ...t,
                filePath: newPath,
                title: getBaseName(newPath),
                savedContent: t.content,
                isDirty: false,
                externalUpdate: null,
              }
            : t
        )
      );
      showToastMessage(`Saved as ${getBaseName(newPath)}`);
    }
  }, [activeTab, addRecentFile, showToastMessage]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      const target = tabs.find((t) => t.id === tabId);
      if (target?.isDirty) {
        const confirmed = window.confirm(
          `"${target.title}" has unsaved changes. Close without saving?`
        );
        if (!confirmed) return;
      }
      if (target?.filePath) {
        window.marklens?.unwatchFile(target.filePath);
      }

      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabId);
        const next = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTabId) {
          const fallback = next[Math.max(0, idx - 1)] || next[0];
          setActiveTabId(fallback ? fallback.id : '');
        }
        return next;
      });
    },
    [tabs, activeTabId]
  );

  const rendered = useMemo(() => {
    if (!activeTab) return null;
    return renderMarkdown(activeTab.content, activeTab.filePath);
  }, [activeTab?.content, activeTab?.filePath]);

  const handleExportPdf = useCallback(async () => {
    setShowExportMenu(false);
    if (!activeTab || !window.marklens) return;
    const res = await window.marklens.exportPdf(activeTab.title);
    if (res.success && res.filePath) {
      showToastMessage(`Exported PDF: ${getBaseName(res.filePath)}`);
    }
  }, [activeTab, showToastMessage]);

  const handleExportHtml = useCallback(async () => {
    setShowExportMenu(false);
    if (!activeTab || !rendered || !window.marklens) return;
    const fullHtml = buildStandaloneHtml(activeTab.title, rendered.html, effectiveTheme);
    const res = await window.marklens.exportHtml(activeTab.title, fullHtml);
    if (res.success && res.filePath) {
      showToastMessage(`Exported HTML: ${getBaseName(res.filePath)}`);
    }
  }, [activeTab, rendered, effectiveTheme, showToastMessage]);

  const handlePrint = useCallback(() => {
    setShowExportMenu(false);
    if (window.marklens) {
      window.marklens.printDocument();
    } else {
      window.print();
    }
  }, []);

  const handleOpenRelativeLink = useCallback(
    async (href: string) => {
      if (!activeTab?.filePath || !window.marklens) {
        showToastMessage(`Cannot resolve relative link: ${href}`);
        return;
      }
      const data = await window.marklens.resolveAndReadRelativeFile(activeTab.filePath, href);
      if (data) {
        openFileData(data);
      } else {
        showToastMessage(`Linked file not found: ${href}`);
      }
    },
    [activeTab?.filePath, openFileData, showToastMessage]
  );

  // Subscribe to Electron main process events
  useEffect(() => {
    if (!window.marklens) return;

    const unsubOpen = window.marklens.onOpenExternalFile((file) => {
      openFileData(file);
    });

    const unsubDisk = window.marklens.onFileChangedOnDisk((file) => {
      setTabs((prev) =>
        prev.map((t) => {
          if (!t.filePath || t.filePath.toLowerCase() !== file.filePath.toLowerCase()) {
            return t;
          }
          if (t.content === file.content) return t;
          if (!t.isDirty) {
            return { ...t, content: file.content, savedContent: file.content, externalUpdate: null };
          }
          return { ...t, externalUpdate: file.content };
        })
      );
    });

    window.marklens.signalReady();

    return () => {
      unsubOpen();
      unsubDisk();
    };
  }, [openFileData]);

  // Menu actions & keyboard shortcuts
  useEffect(() => {
    const handleAction = (action: string, payload?: string) => {
      switch (action) {
        case 'new-file':
          handleNewFile();
          break;
        case 'open-file':
          handleOpenFileDialog();
          break;
        case 'open-folder':
          handleOpenFolderDialog();
          break;
        case 'save-file':
          handleSave();
          break;
        case 'save-file-as':
          handleSaveAs();
          break;
        case 'export-pdf':
          handleExportPdf();
          break;
        case 'export-html':
          handleExportHtml();
          break;
        case 'print':
          handlePrint();
          break;
        case 'close-tab':
          if (activeTab) handleCloseTab(activeTab.id);
          break;
        case 'find':
          setShowFind(true);
          break;
        case 'toggle-sidebar':
          setShowSidebar((v) => !v);
          break;
        case 'toggle-toc':
          setShowToc((v) => !v);
          break;
        case 'toggle-editor':
          setViewMode((v) => (v === 'reader' ? 'split' : 'reader'));
          break;
        case 'set-theme':
          if (payload === 'system' || payload === 'light' || payload === 'dark' || payload === 'sepia') {
            setThemeMode(payload);
          }
          break;
        case 'zoom-in':
          setZoom((z) => Math.min(175, z + 10));
          break;
        case 'zoom-out':
          setZoom((z) => Math.max(70, z - 10));
          break;
        case 'zoom-reset':
          setZoom(100);
          break;
        case 'open-showcase':
          handleOpenShowcase();
          break;
        case 'show-shortcuts':
          setShowShortcuts(true);
          break;
      }
    };

    const unsubMenu = window.marklens?.onMenuAction(handleAction);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setShowFind(true);
      } else if (e.key === 'Escape') {
        setShowFind(false);
        setShowTypographyMenu(false);
        setShowExportMenu(false);
        setShowShortcuts(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      unsubMenu?.();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    activeTab,
    handleCloseTab,
    handleExportHtml,
    handleExportPdf,
    handleNewFile,
    handleOpenFileDialog,
    handleOpenFolderDialog,
    handleOpenShowcase,
    handlePrint,
    handleSave,
    handleSaveAs,
  ]);

  // Drag and drop .md files onto window
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      const filePath = window.marklens?.getPathForFile(file);
      if (filePath) {
        await openFileByPath(filePath);
      } else {
        const text = await file.text();
        const newTab: TabDoc = {
          id: createId(),
          title: file.name,
          filePath: null,
          content: text,
          savedContent: text,
          isDirty: false,
        };
        setTabs((prev) => [...prev, newTab]);
        setActiveTabId(newTab.id);
      }
    }
  };

  // Sync scroll between editor and preview in split mode
  const handleEditorScroll = () => {
    if (viewMode !== 'split' || isSyncingScrollRef.current) return;
    const editor = editorRef.current;
    const preview = previewScrollRef.current;
    if (!editor || !preview) return;
    const maxEditor = editor.scrollHeight - editor.clientHeight;
    if (maxEditor <= 0) return;
    const ratio = editor.scrollTop / maxEditor;
    isSyncingScrollRef.current = true;
    preview.scrollTop = ratio * (preview.scrollHeight - preview.clientHeight);
    requestAnimationFrame(() => {
      isSyncingScrollRef.current = false;
    });
  };

  const handleTocSelect = (id: string) => {
    const container = previewScrollRef.current;
    if (!container) return;
    const el = container.querySelector(`[id="${CSS.escape(id)}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveHeadingId(id);
  };

  const handleContentChange = (value: string) => {
    if (!activeTab) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? { ...t, content: value, isDirty: value !== t.savedContent }
          : t
      )
    );
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'sepia'];
    const idx = order.indexOf(effectiveTheme);
    setThemeMode(order[(idx + 1) % order.length]);
  };

  const handleMatchCountChange = useCallback((count: number) => {
    setFindMatchCount(count);
    setFindActiveIndex((prev) => (count === 0 ? 0 : Math.min(prev, count - 1)));
  }, []);

  return (
    <div
      className="app-shell"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => {
        if (showTypographyMenu) setShowTypographyMenu(false);
        if (showExportMenu) setShowExportMenu(false);
      }}
    >
      {/* Top Toolbar */}
      <header className="toolbar no-print">
        <div className="toolbar-group">
          <button
            type="button"
            className={`icon-btn ${showSidebar ? 'active' : ''}`}
            onClick={() => setShowSidebar((v) => !v)}
            title="Toggle Workspace Sidebar (Ctrl+B)"
          >
            <PanelLeft size={16} />
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onClick={handleOpenFileDialog}
            title="Open Markdown File (Ctrl+O)"
          >
            <FileText size={15} />
            <span>Open</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleOpenFolderDialog}
            title="Open Workspace Folder (Ctrl+Shift+O)"
          >
            <FolderOpen size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleNewFile}
            title="New Document (Ctrl+N)"
          >
            <FilePlus size={16} />
          </button>
          {activeTab && (activeTab.isDirty || viewMode !== 'reader') && (
            <button
              type="button"
              className={`toolbar-btn ${activeTab.isDirty ? 'btn-primary-soft' : ''}`}
              onClick={handleSave}
              title="Save (Ctrl+S)"
            >
              <Save size={15} />
              <span>Save</span>
            </button>
          )}
        </div>

        {/* Center View Mode Switcher */}
        <div className="segmented-control" role="group" aria-label="View Mode">
          <button
            type="button"
            className={`seg-btn ${viewMode === 'reader' ? 'active' : ''}`}
            onClick={() => setViewMode('reader')}
            title="Reader Mode"
          >
            <BookOpen size={14} />
            <span>Reader</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'split' ? 'active' : ''}`}
            onClick={() => setViewMode('split')}
            title="Split Editor + Preview (Ctrl+E)"
          >
            <Columns2 size={14} />
            <span>Split</span>
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'editor' ? 'active' : ''}`}
            onClick={() => setViewMode('editor')}
            title="Source Editor"
          >
            <Code2 size={14} />
            <span>Source</span>
          </button>
        </div>

        {/* Right Controls */}
        <div className="toolbar-group">
          <button
            type="button"
            className={`icon-btn ${showFind ? 'active' : ''}`}
            onClick={() => setShowFind((v) => !v)}
            title="Find in Document (Ctrl+F)"
          >
            <Search size={16} />
          </button>

          {/* Typography Popover */}
          <div className="popover-anchor" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`icon-btn ${showTypographyMenu ? 'active' : ''}`}
              onClick={() => {
                setShowTypographyMenu((v) => !v);
                setShowExportMenu(false);
              }}
              title="Typography & Layout"
            >
              <Type size={16} />
            </button>
            {showTypographyMenu && (
              <div className="popover-menu">
                <div className="popover-section">
                  <label>Theme</label>
                  <div className="pill-row">
                    {(['system', 'light', 'dark', 'sepia'] as ThemeMode[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`pill-btn ${themeMode === t ? 'active' : ''}`}
                        onClick={() => setThemeMode(t)}
                      >
                        {t[0].toUpperCase() + t.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="popover-section">
                  <label>Reading Width</label>
                  <div className="pill-row">
                    {(['compact', 'standard', 'wide'] as ReadingWidth[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={`pill-btn ${readingWidth === w ? 'active' : ''}`}
                        onClick={() => setReadingWidth(w)}
                      >
                        {w[0].toUpperCase() + w.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="popover-section">
                  <label>Font Family</label>
                  <div className="pill-row">
                    {(['sans', 'serif', 'mono'] as FontFamily[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`pill-btn ${fontFamily === f ? 'active' : ''}`}
                        onClick={() => setFontFamily(f)}
                      >
                        {f[0].toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="popover-section">
                  <label>Text Size ({zoom}%)</label>
                  <div className="pill-row">
                    <button type="button" className="pill-btn" onClick={() => setZoom((z) => Math.max(70, z - 10))}>
                      A-
                    </button>
                    <button type="button" className="pill-btn" onClick={() => setZoom(100)}>
                      100%
                    </button>
                    <button type="button" className="pill-btn" onClick={() => setZoom((z) => Math.min(175, z + 10))}>
                      A+
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={cycleTheme}
            title={`Theme: ${effectiveTheme} (click to cycle)`}
          >
            {effectiveTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {/* Export Popover */}
          <div className="popover-anchor" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`icon-btn ${showExportMenu ? 'active' : ''}`}
              onClick={() => {
                setShowExportMenu((v) => !v);
                setShowTypographyMenu(false);
              }}
              title="Export & Print"
            >
              <Download size={16} />
            </button>
            {showExportMenu && (
              <div className="popover-menu popover-menu-sm">
                <button type="button" className="menu-item" onClick={handleExportPdf}>
                  <Download size={14} /> Export as PDF...
                </button>
                <button type="button" className="menu-item" onClick={handleExportHtml}>
                  <Code2 size={14} /> Export as HTML...
                </button>
                <button type="button" className="menu-item" onClick={handlePrint}>
                  <Printer size={14} /> Print...
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowShortcuts(true)}
            title="Keyboard Shortcuts"
          >
            <Keyboard size={16} />
          </button>

          <button
            type="button"
            className={`icon-btn ${showToc ? 'active' : ''}`}
            onClick={() => setShowToc((v) => !v)}
            title="Toggle Outline / Table of Contents (Ctrl+Shift+B)"
          >
            <List size={16} />
          </button>
        </div>
      </header>

      {/* Tab Bar */}
      {tabs.length > 0 && (
        <div className="tab-bar no-print" role="tablist">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              role="tab"
              aria-selected={tab.id === activeTabId}
              className={`tab-item ${tab.id === activeTabId ? 'active' : ''}`}
              onClick={() => setActiveTabId(tab.id)}
              title={tab.filePath || tab.title}
            >
              <FileText size={13} className="tab-icon" />
              <span className="tab-title">
                {tab.isDirty && <span className="dirty-dot" title="Unsaved changes">●</span>}
                {tab.title}
              </span>
              <button
                type="button"
                className="tab-close"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseTab(tab.id);
                }}
                title="Close tab"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* External File Change Banner */}
      {activeTab?.externalUpdate != null && (
        <div className="info-banner no-print">
          <span>
            <strong>{activeTab.title}</strong> was modified on disk while you have unsaved edits.
          </span>
          <div className="info-banner-actions">
            <button
              type="button"
              className="btn-secondary-sm"
              onClick={() => {
                const updated = activeTab.externalUpdate!;
                setTabs((prev) =>
                  prev.map((t) =>
                    t.id === activeTab.id
                      ? {
                          ...t,
                          content: updated,
                          savedContent: updated,
                          isDirty: false,
                          externalUpdate: null,
                        }
                      : t
                  )
                );
              }}
            >
              Reload from Disk
            </button>
            <button
              type="button"
              className="text-btn-xs"
              onClick={() =>
                setTabs((prev) =>
                  prev.map((t) => (t.id === activeTab.id ? { ...t, externalUpdate: null } : t))
                )
              }
            >
              Keep My Changes
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="workspace-body">
        {showSidebar && (
          <Sidebar
            folder={folder}
            activeFilePath={activeTab?.filePath || null}
            recentFiles={recentFiles}
            onOpenFile={openFileByPath}
            onOpenFolderDialog={handleOpenFolderDialog}
            onRefreshFolder={handleRefreshFolder}
            onClearRecents={() => {
              setRecentFiles([]);
              localStorage.removeItem(RECENT_FILES_KEY);
            }}
          />
        )}

        <main className="main-pane">
          {showFind && activeTab && (
            <FindBar
              query={findQuery}
              matchCount={findMatchCount}
              activeIndex={findActiveIndex}
              onQueryChange={(q) => {
                setFindQuery(q);
                setFindActiveIndex(0);
              }}
              onNext={() =>
                setFindActiveIndex((i) => (findMatchCount > 0 ? (i + 1) % findMatchCount : 0))
              }
              onPrev={() =>
                setFindActiveIndex((i) =>
                  findMatchCount > 0 ? (i - 1 + findMatchCount) % findMatchCount : 0
                )
              }
              onClose={() => {
                setShowFind(false);
                setFindQuery('');
              }}
            />
          )}

          {!activeTab ? (
            <div className="empty-state">
              <Sparkles size={40} className="empty-icon" />
              <h2>MarkLens</h2>
              <p>Drop any Markdown file here, or choose an option below to get started.</p>
              <div className="empty-actions">
                <button type="button" className="btn-primary" onClick={handleOpenFileDialog}>
                  <FileText size={16} /> Open Markdown File
                </button>
                <button type="button" className="btn-secondary" onClick={handleOpenFolderDialog}>
                  <FolderOpen size={16} /> Open Folder
                </button>
                <button type="button" className="btn-secondary" onClick={handleOpenShowcase}>
                  <BookOpen size={16} /> Open Showcase
                </button>
              </div>
            </div>
          ) : (
            <div className={`document-area mode-${viewMode}`}>
              {(viewMode === 'split' || viewMode === 'editor') && (
                <div className="editor-pane no-print">
                  <textarea
                    ref={editorRef}
                    className="markdown-editor"
                    value={activeTab.content}
                    onChange={(e) => handleContentChange(e.target.value)}
                    onScroll={handleEditorScroll}
                    spellCheck={false}
                    placeholder="Write Markdown here..."
                  />
                </div>
              )}

              {(viewMode === 'reader' || viewMode === 'split') && rendered && (
                <MarkdownPreview
                  html={rendered.html}
                  frontmatter={rendered.frontmatter}
                  effectiveTheme={effectiveTheme}
                  readingWidth={readingWidth}
                  fontFamily={fontFamily}
                  zoom={zoom}
                  searchQuery={findQuery}
                  activeMatchIndex={findActiveIndex}
                  onMatchCountChange={handleMatchCountChange}
                  onOpenRelativeLink={handleOpenRelativeLink}
                  onActiveHeadingChange={setActiveHeadingId}
                  scrollContainerRef={previewScrollRef}
                />
              )}
            </div>
          )}
        </main>

        {showToc && rendered && activeTab && viewMode !== 'editor' && (
          <TocPanel
            items={rendered.toc}
            activeId={activeHeadingId}
            onSelect={handleTocSelect}
          />
        )}
      </div>

      {/* Status Bar */}
      <footer className="status-bar no-print">
        <div className="status-left">
          <span className="status-path" title={activeTab?.filePath || 'Unsaved document'}>
            {activeTab ? activeTab.filePath || 'Unsaved buffer' : 'Ready'}
          </span>
        </div>
        {rendered && (
          <div className="status-right">
            <span>{rendered.stats.words.toLocaleString()} words</span>
            <span>{rendered.stats.lines.toLocaleString()} lines</span>
            <span>~{rendered.stats.readingTimeMinutes} min read</span>
            <span>{zoom}%</span>
          </div>
        )}
      </footer>

      {/* Drag Overlay */}
      {isDraggingOver && (
        <div className="drop-overlay no-print">
          <div className="drop-card">
            <FileText size={36} />
            <span>Drop Markdown file(s) to open in MarkLens</span>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && <div className="toast no-print">{toast}</div>}

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
    </div>
  );
};
