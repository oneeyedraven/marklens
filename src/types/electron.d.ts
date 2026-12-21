export interface FileData {
  filePath: string;
  content: string;
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileTreeNode[];
}

export interface FolderData {
  rootPath: string;
  name: string;
  tree: FileTreeNode[];
}

export interface MarkLensAPI {
  openFileDialog: () => Promise<FileData[]>;
  openFolderDialog: () => Promise<FolderData | null>;
  readFile: (filePath: string) => Promise<FileData>;
  resolveAndReadRelativeFile: (baseFilePath: string, relativePath: string) => Promise<FileData | null>;
  saveFile: (filePath: string, content: string) => Promise<{ success: boolean; filePath: string }>;
  saveFileAs: (defaultName: string, content: string) => Promise<{ success: boolean; filePath?: string }>;
  getFolderTree: (folderPath: string) => Promise<FolderData>;
  watchFile: (filePath: string) => Promise<void>;
  unwatchFile: (filePath: string) => Promise<void>;
  exportPdf: (defaultName: string) => Promise<{ success: boolean; filePath?: string }>;
  exportHtml: (defaultName: string, html: string) => Promise<{ success: boolean; filePath?: string }>;
  printDocument: () => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  showItemInFolder: (filePath: string) => Promise<void>;
  getPathForFile: (file: File) => string;
  getAppVersion: () => Promise<string>;
  signalReady: () => Promise<void>;
  onOpenExternalFile: (callback: (file: FileData) => void) => () => void;
  onFileChangedOnDisk: (callback: (file: FileData) => void) => () => void;
  onMenuAction: (callback: (action: string, payload?: string) => void) => () => void;
}

declare global {
  interface Window {
    marklens?: MarkLensAPI;
  }
}
