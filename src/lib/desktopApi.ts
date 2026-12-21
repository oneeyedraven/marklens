import { convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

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

export interface SaveResult {
  success: boolean;
  filePath?: string;
}

interface MenuPayload {
  action: string;
  payload?: string;
}

export function isDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && isTauri();
}

export function toAssetUrl(absolutePath: string): string {
  if (isDesktopRuntime()) {
    return convertFileSrc(absolutePath);
  }
  return `asset://localhost/${encodeURIComponent(absolutePath)}`;
}

export const desktopApi = {
  openFileDialog: async (): Promise<FileData[]> => {
    if (!isDesktopRuntime()) return [];
    return invoke<FileData[]>('open_file_dialog');
  },

  openFolderDialog: async (): Promise<FolderData | null> => {
    if (!isDesktopRuntime()) return null;
    return invoke<FolderData | null>('open_folder_dialog');
  },

  getFolderTree: async (folderPath: string): Promise<FolderData> => {
    return invoke<FolderData>('get_folder_tree', { folderPath });
  },

  readFile: async (filePath: string): Promise<FileData> => {
    return invoke<FileData>('read_file', { filePath });
  },

  resolveAndReadRelativeFile: async (
    baseFilePath: string,
    relativePath: string
  ): Promise<FileData | null> => {
    if (!isDesktopRuntime()) return null;
    return invoke<FileData | null>('resolve_and_read_relative', {
      baseFilePath,
      relativePath,
    });
  },

  saveFile: async (filePath: string, content: string): Promise<SaveResult> => {
    return invoke<SaveResult>('save_file', { filePath, content });
  },

  saveFileAs: async (defaultName: string, content: string): Promise<SaveResult> => {
    if (!isDesktopRuntime()) return { success: false };
    return invoke<SaveResult>('save_file_as', { defaultName, content });
  },

  exportHtml: async (defaultName: string, html: string): Promise<SaveResult> => {
    if (!isDesktopRuntime()) return { success: false };
    return invoke<SaveResult>('export_html', { defaultName, html });
  },

  watchFile: async (filePath: string): Promise<void> => {
    if (!isDesktopRuntime()) return;
    await invoke('watch_file', { filePath });
  },

  unwatchFile: async (filePath: string): Promise<void> => {
    if (!isDesktopRuntime()) return;
    await invoke('unwatch_file', { filePath });
  },

  openExternal: async (url: string): Promise<void> => {
    if (isDesktopRuntime()) {
      await invoke('open_external', { url });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  },

  printDocument: (): void => {
    window.print();
  },

  signalReady: async (): Promise<void> => {
    if (!isDesktopRuntime()) return;
    await invoke('signal_ready');
  },

  onOpenExternalFile: (callback: (file: FileData) => void): (() => void) => {
    if (!isDesktopRuntime()) return () => {};
    let unlisten: (() => void) | undefined;
    listen<FileData>('file:open-external', (e) => callback(e.payload)).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  },

  onFileChangedOnDisk: (callback: (file: FileData) => void): (() => void) => {
    if (!isDesktopRuntime()) return () => {};
    let unlisten: (() => void) | undefined;
    listen<FileData>('file:changed-on-disk', (e) => callback(e.payload)).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  },

  onMenuAction: (callback: (action: string, payload?: string) => void): (() => void) => {
    if (!isDesktopRuntime()) return () => {};
    let unlisten: (() => void) | undefined;
    listen<MenuPayload>('menu:action', (e) =>
      callback(e.payload.action, e.payload.payload)
    ).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  },
};
