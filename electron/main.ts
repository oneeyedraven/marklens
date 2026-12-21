import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  net,
  protocol,
  shell,
} from 'electron';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import chokidar, { FSWatcher } from 'chokidar';

const MARKDOWN_EXTENSIONS = new Set(['.md', '.markdown', '.mdown', '.mkd', '.mkdn', '.mdtxt', '.txt']);
const ALLOWED_ASSET_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.webp',
  '.bmp',
  '.ico',
  '.avif',
]);
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  'dist',
  'dist-electron',
  'build',
  'release',
  '.next',
  '.nuxt',
  '__pycache__',
  '.venv',
  'venv',
]);

interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
}

let mainWindow: BrowserWindow | null = null;
let isRendererReady = false;
const pendingFilesToOpen: string[] = [];
const watchers = new Map<string, FSWatcher>();
const recentlySaved = new Map<string, number>();

// Must be called before app is ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'md-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

function isMarkdownFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return MARKDOWN_EXTENSIONS.has(ext);
}

function extractFilePathsFromArgv(argv: string[]): string[] {
  const results: string[] = [];
  for (const arg of argv) {
    if (!arg || arg.startsWith('-') || arg.startsWith('--')) continue;
    if (arg.endsWith('.exe') || arg.endsWith('electron') || arg === '.') continue;
    try {
      const resolved = path.resolve(arg);
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile() && isMarkdownFile(resolved)) {
        results.push(resolved);
      }
    } catch {
      // Ignore invalid paths
    }
  }
  return results;
}

function sendFileToRenderer(filePath: string) {
  if (!mainWindow || !isRendererReady) {
    pendingFilesToOpen.push(filePath);
    return;
  }
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    mainWindow.webContents.send('file:open-external', { filePath, content });
  } catch (err) {
    console.error('Failed to read external file:', filePath, err);
  }
}

function flushPendingFiles() {
  while (pendingFilesToOpen.length > 0) {
    const filePath = pendingFilesToOpen.shift();
    if (filePath) {
      sendFileToRenderer(filePath);
    }
  }
}

function buildFolderTree(dirPath: string, depth = 0): FileTreeNode[] {
  if (depth > 8) return [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }

  const dirs: FileTreeNode[] = [];
  const files: FileTreeNode[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.github') continue;
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const children = buildFolderTree(fullPath, depth + 1);
      if (children.length > 0) {
        dirs.push({
          name: entry.name,
          path: fullPath,
          type: 'directory',
          children,
        });
      }
    } else if (entry.isFile() && isMarkdownFile(fullPath)) {
      files.push({
        name: entry.name,
        path: fullPath,
        type: 'file',
      });
    }
  }

  dirs.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

  return [...dirs, ...files];
}

function watchFile(filePath: string) {
  const normalized = path.resolve(filePath);
  if (watchers.has(normalized)) return;

  try {
    const watcher = chokidar.watch(normalized, {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 200,
        pollInterval: 50,
      },
    });

    watcher.on('change', () => {
      const lastSave = recentlySaved.get(normalized);
      if (lastSave && Date.now() - lastSave < 1500) {
        return;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        try {
          const content = fs.readFileSync(normalized, 'utf-8');
          mainWindow.webContents.send('file:changed-on-disk', {
            filePath: normalized,
            content,
          });
        } catch {
          // File may have been temporarily locked or removed
        }
      }
    });

    watchers.set(normalized, watcher);
  } catch (err) {
    console.error('Failed to watch file:', normalized, err);
  }
}

function unwatchFile(filePath: string) {
  const normalized = path.resolve(filePath);
  const watcher = watchers.get(normalized);
  if (watcher) {
    watcher.close();
    watchers.delete(normalized);
  }
}

function createMenu() {
  const isMac = process.platform === 'darwin';
  const sendAction = (action: string, payload?: string) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('menu:action', action, payload);
    }
  };

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Document', accelerator: 'CmdOrCtrl+N', click: () => sendAction('new-file') },
        { label: 'Open File...', accelerator: 'CmdOrCtrl+O', click: () => sendAction('open-file') },
        {
          label: 'Open Folder...',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => sendAction('open-folder'),
        },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => sendAction('save-file') },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => sendAction('save-file-as'),
        },
        { type: 'separator' },
        { label: 'Export as PDF...', click: () => sendAction('export-pdf') },
        { label: 'Export as HTML...', click: () => sendAction('export-html') },
        { label: 'Print...', accelerator: 'CmdOrCtrl+P', click: () => sendAction('print') },
        { type: 'separator' },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => sendAction('close-tab') },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find in Document', accelerator: 'CmdOrCtrl+F', click: () => sendAction('find') },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle Sidebar',
          accelerator: 'CmdOrCtrl+B',
          click: () => sendAction('toggle-sidebar'),
        },
        {
          label: 'Toggle Table of Contents',
          accelerator: 'CmdOrCtrl+Shift+B',
          click: () => sendAction('toggle-toc'),
        },
        {
          label: 'Toggle Split Editor',
          accelerator: 'CmdOrCtrl+E',
          click: () => sendAction('toggle-editor'),
        },
        { type: 'separator' },
        {
          label: 'Theme',
          submenu: [
            { label: 'System', click: () => sendAction('set-theme', 'system') },
            { label: 'Light', click: () => sendAction('set-theme', 'light') },
            { label: 'Dark', click: () => sendAction('set-theme', 'dark') },
            { label: 'Sepia', click: () => sendAction('set-theme', 'sepia') },
          ],
        },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+=', click: () => sendAction('zoom-in') },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => sendAction('zoom-out') },
        { label: 'Reset Zoom', accelerator: 'CmdOrCtrl+0', click: () => sendAction('zoom-reset') },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(process.env.VITE_DEV_SERVER_URL || !app.isPackaged
          ? [{ type: 'separator' as const }, { role: 'toggleDevTools' as const }]
          : []),
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Open Showcase Document', click: () => sendAction('open-showcase') },
        { label: 'Keyboard Shortcuts', click: () => sendAction('show-shortcuts') },
        { type: 'separator' },
        {
          label: 'About MarkLens',
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: 'About MarkLens',
              message: `MarkLens v${app.getVersion()}`,
              detail:
                'An open-source, professional Markdown viewer and lightweight editor.\n\nDeveloper: Rahul Shukla\nEmail: rahul@shuklarahul.co.in\nLicense: MIT',
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createWindow() {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '..', 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 760,
    minHeight: 520,
    title: 'MarkLens',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  // Prevent navigation away from the app (e.g., dragging a file onto window)
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('http://localhost:5173') || url.startsWith('file://')) return;
    event.preventDefault();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else if (!app.isPackaged && fs.existsSync(path.join(__dirname, '..', 'dist', 'index.html'))) {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    isRendererReady = false;
  });
}

// Single-instance lock so double-clicking .md files reuses the running app
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const files = extractFilePathsFromArgv(commandLine);
    for (const file of files) {
      sendFileToRenderer(file);
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // macOS file association open-file event
  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (isMarkdownFile(filePath)) {
      sendFileToRenderer(filePath);
    }
  });

  // Queue any CLI-passed files from initial launch
  const initialFiles = extractFilePathsFromArgv(process.argv.slice(app.isPackaged ? 1 : 2));
  pendingFilesToOpen.push(...initialFiles);

  app.whenReady().then(() => {
    // Custom protocol to securely serve local images referenced in Markdown files
    protocol.handle('md-asset', (request) => {
      try {
        const url = new URL(request.url);
        const baseDir = url.searchParams.get('base');
        const relPath = url.searchParams.get('rel');
        if (!baseDir || !relPath) {
          return new Response('Missing asset parameters', { status: 400 });
        }
        const decodedRel = decodeURIComponent(relPath).split('?')[0].split('#')[0];
        const resolved = path.resolve(baseDir, decodedRel);
        const ext = path.extname(resolved).toLowerCase();
        if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) {
          return new Response('Unsupported asset type', { status: 403 });
        }
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          return new Response('Asset not found', { status: 404 });
        }
        return net.fetch(pathToFileURL(resolved).toString());
      } catch {
        return new Response('Invalid asset request', { status: 400 });
      }
    });

    createMenu();
    createWindow();
    registerIpcHandlers();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    for (const watcher of watchers.values()) {
      watcher.close();
    }
    watchers.clear();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

function registerIpcHandlers() {
  ipcMain.handle('app:ready', () => {
    isRendererReady = true;
    flushPendingFiles();
  });

  ipcMain.handle('app:getVersion', () => app.getVersion());

  ipcMain.handle('dialog:openFile', async () => {
    if (!mainWindow) return [];
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Markdown File',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Markdown Files', extensions: ['md', 'markdown', 'mdown', 'mkd', 'mkdn', 'txt'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return [];
    return result.filePaths.map((filePath) => ({
      filePath,
      content: fs.readFileSync(filePath, 'utf-8'),
    }));
  });

  ipcMain.handle('dialog:openFolder', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Markdown Workspace Folder',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const rootPath = result.filePaths[0];
    return {
      rootPath,
      name: path.basename(rootPath),
      tree: buildFolderTree(rootPath),
    };
  });

  ipcMain.handle('fs:getFolderTree', async (_event, folderPath: string) => {
    return {
      rootPath: folderPath,
      name: path.basename(folderPath),
      tree: buildFolderTree(folderPath),
    };
  });

  ipcMain.handle('fs:readFile', async (_event, filePath: string) => {
    const resolved = path.resolve(filePath);
    const content = fs.readFileSync(resolved, 'utf-8');
    return { filePath: resolved, content };
  });

  ipcMain.handle(
    'fs:resolveAndReadRelative',
    async (_event, baseFilePath: string, relativePath: string) => {
      try {
        const cleanRel = decodeURIComponent(relativePath).split('#')[0].split('?')[0];
        if (!cleanRel) return null;
        const baseDir = path.dirname(baseFilePath);
        const resolved = path.resolve(baseDir, cleanRel);
        if (fs.existsSync(resolved) && fs.statSync(resolved).isFile() && isMarkdownFile(resolved)) {
          return {
            filePath: resolved,
            content: fs.readFileSync(resolved, 'utf-8'),
          };
        }
        return null;
      } catch {
        return null;
      }
    }
  );

  ipcMain.handle('fs:saveFile', async (_event, filePath: string, content: string) => {
    const resolved = path.resolve(filePath);
    recentlySaved.set(resolved, Date.now());
    fs.writeFileSync(resolved, content, 'utf-8');
    return { success: true, filePath: resolved };
  });

  ipcMain.handle('fs:saveFileAs', async (_event, defaultName: string, content: string) => {
    if (!mainWindow) return { success: false };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Markdown File',
      defaultPath: defaultName || 'untitled.md',
      filters: [
        { name: 'Markdown Files', extensions: ['md', 'markdown'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (result.canceled || !result.filePath) return { success: false };
    const resolved = path.resolve(result.filePath);
    recentlySaved.set(resolved, Date.now());
    fs.writeFileSync(resolved, content, 'utf-8');
    return { success: true, filePath: resolved };
  });

  ipcMain.handle('fs:watchFile', (_event, filePath: string) => {
    watchFile(filePath);
  });

  ipcMain.handle('fs:unwatchFile', (_event, filePath: string) => {
    unwatchFile(filePath);
  });

  ipcMain.handle('export:pdf', async (_event, defaultName: string) => {
    if (!mainWindow) return { success: false };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export as PDF',
      defaultPath: (defaultName || 'document').replace(/\.[^.]+$/, '') + '.pdf',
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) return { success: false };
    const pdfBuffer = await mainWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        top: 0.6,
        bottom: 0.6,
        left: 0.6,
        right: 0.6,
      },
    });
    fs.writeFileSync(result.filePath, pdfBuffer);
    return { success: true, filePath: result.filePath };
  });

  ipcMain.handle('export:html', async (_event, defaultName: string, html: string) => {
    if (!mainWindow) return { success: false };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export as HTML',
      defaultPath: (defaultName || 'document').replace(/\.[^.]+$/, '') + '.html',
      filters: [{ name: 'HTML Document', extensions: ['html'] }],
    });
    if (result.canceled || !result.filePath) return { success: false };
    fs.writeFileSync(result.filePath, html, 'utf-8');
    return { success: true, filePath: result.filePath };
  });

  ipcMain.handle('app:print', () => {
    if (mainWindow) {
      mainWindow.webContents.print({ printBackground: true });
    }
  });

  ipcMain.handle('shell:openExternal', async (_event, url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
        await shell.openExternal(url);
      }
    } catch {
      // Ignore malformed URLs
    }
  });

  ipcMain.handle('shell:showItemInFolder', (_event, filePath: string) => {
    shell.showItemInFolder(path.resolve(filePath));
  });
}
