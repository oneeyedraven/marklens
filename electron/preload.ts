import { contextBridge, ipcRenderer, webUtils } from 'electron';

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

const api = {
  // Dialogs & File I/O
  openFileDialog: (): Promise<FileData[]> => ipcRenderer.invoke('dialog:openFile'),
  openFolderDialog: (): Promise<FolderData | null> => ipcRenderer.invoke('dialog:openFolder'),
  readFile: (filePath: string): Promise<FileData> => ipcRenderer.invoke('fs:readFile', filePath),
  resolveAndReadRelativeFile: (baseFilePath: string, relativePath: string): Promise<FileData | null> =>
    ipcRenderer.invoke('fs:resolveAndReadRelative', baseFilePath, relativePath),
  saveFile: (filePath: string, content: string): Promise<{ success: boolean; filePath: string }> =>
    ipcRenderer.invoke('fs:saveFile', filePath, content),
  saveFileAs: (defaultName: string, content: string): Promise<{ success: boolean; filePath?: string }> =>
    ipcRenderer.invoke('fs:saveFileAs', defaultName, content),
  getFolderTree: (folderPath: string): Promise<FolderData> =>
    ipcRenderer.invoke('fs:getFolderTree', folderPath),
  watchFile: (filePath: string): Promise<void> => ipcRenderer.invoke('fs:watchFile', filePath),
  unwatchFile: (filePath: string): Promise<void> => ipcRenderer.invoke('fs:unwatchFile', filePath),

  // Export & Printing
  exportPdf: (defaultName: string): Promise<{ success: boolean; filePath?: string }> =>
    ipcRenderer.invoke('export:pdf', defaultName),
  exportHtml: (defaultName: string, html: string): Promise<{ success: boolean; filePath?: string }> =>
    ipcRenderer.invoke('export:html', defaultName, html),
  printDocument: (): Promise<void> => ipcRenderer.invoke('app:print'),

  // Shell & Utilities
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url),
  showItemInFolder: (filePath: string): Promise<void> =>
    ipcRenderer.invoke('shell:showItemInFolder', filePath),
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('app:getVersion'),
  signalReady: (): Promise<void> => ipcRenderer.invoke('app:ready'),

  // Events from Main -> Renderer
  onOpenExternalFile: (callback: (file: FileData) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, file: FileData) => callback(file);
    ipcRenderer.on('file:open-external', handler);
    return () => ipcRenderer.removeListener('file:open-external', handler);
  },
  onFileChangedOnDisk: (callback: (file: FileData) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, file: FileData) => callback(file);
    ipcRenderer.on('file:changed-on-disk', handler);
    return () => ipcRenderer.removeListener('file:changed-on-disk', handler);
  },
  onMenuAction: (callback: (action: string, payload?: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, action: string, payload?: string) =>
      callback(action, payload);
    ipcRenderer.on('menu:action', handler);
    return () => ipcRenderer.removeListener('menu:action', handler);
  },
};

contextBridge.exposeInMainWorld('marklens', api);
