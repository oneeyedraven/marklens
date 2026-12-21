import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  RefreshCw,
} from 'lucide-react';
import type { FileTreeNode, FolderData } from '../lib/desktopApi';

interface SidebarProps {
  folder: FolderData | null;
  activeFilePath: string | null;
  recentFiles: string[];
  onOpenFile: (filePath: string) => void;
  onOpenFolderDialog: () => void;
  onRefreshFolder: () => void;
  onClearRecents: () => void;
}

const TreeItem: React.FC<{
  node: FileTreeNode;
  depth: number;
  activeFilePath: string | null;
  onOpenFile: (filePath: string) => void;
}> = ({ node, depth, activeFilePath, onOpenFile }) => {
  const [expanded, setExpanded] = useState(depth < 1);

  if (node.type === 'directory') {
    return (
      <div>
        <button
          type="button"
          className="tree-item tree-dir"
          style={{ paddingLeft: `${10 + depth * 14}px` }}
          onClick={() => setExpanded((v) => !v)}
          title={node.path}
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {expanded ? <FolderOpen size={14} className="tree-icon-folder" /> : <Folder size={14} className="tree-icon-folder" />}
          <span className="tree-label">{node.name}</span>
        </button>
        {expanded && node.children && (
          <div>
            {node.children.map((child) => (
              <TreeItem
                key={child.path}
                node={child}
                depth={depth + 1}
                activeFilePath={activeFilePath}
                onOpenFile={onOpenFile}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const isActive =
    activeFilePath &&
    activeFilePath.toLowerCase() === node.path.toLowerCase();

  return (
    <button
      type="button"
      className={`tree-item tree-file ${isActive ? 'active' : ''}`}
      style={{ paddingLeft: `${24 + depth * 14}px` }}
      onClick={() => onOpenFile(node.path)}
      title={node.path}
    >
      <FileText size={14} className="tree-icon-file" />
      <span className="tree-label">{node.name}</span>
    </button>
  );
};

function getFileName(filePath: string): string {
  const parts = filePath.replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || filePath;
}

export const Sidebar: React.FC<SidebarProps> = ({
  folder,
  activeFilePath,
  recentFiles,
  onOpenFile,
  onOpenFolderDialog,
  onRefreshFolder,
  onClearRecents,
}) => {
  return (
    <aside className="sidebar no-print">
      <div className="sidebar-section">
        <div className="sidebar-header">
          <span className="sidebar-title">
            {folder ? folder.name : 'Workspace'}
          </span>
          <div className="sidebar-actions">
            {folder && (
              <button
                type="button"
                className="icon-btn-sm"
                onClick={onRefreshFolder}
                title="Refresh folder"
              >
                <RefreshCw size={13} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn-sm"
              onClick={onOpenFolderDialog}
              title="Open folder (Ctrl+Shift+O)"
            >
              <FolderPlus size={14} />
            </button>
          </div>
        </div>

        <div className="sidebar-scroll">
          {folder ? (
            folder.tree.length > 0 ? (
              folder.tree.map((node) => (
                <TreeItem
                  key={node.path}
                  node={node}
                  depth={0}
                  activeFilePath={activeFilePath}
                  onOpenFile={onOpenFile}
                />
              ))
            ) : (
              <div className="sidebar-empty">No Markdown files found in this folder.</div>
            )
          ) : (
            <div className="sidebar-empty">
              <p>No folder open</p>
              <button type="button" className="btn-secondary-sm" onClick={onOpenFolderDialog}>
                Open Folder
              </button>
            </div>
          )}
        </div>
      </div>

      {recentFiles.length > 0 && (
        <div className="sidebar-section sidebar-recents">
          <div className="sidebar-header">
            <span className="sidebar-title">
              <Clock size={12} /> Recent Files
            </span>
            <button
              type="button"
              className="text-btn-xs"
              onClick={onClearRecents}
              title="Clear recent files"
            >
              Clear
            </button>
          </div>
          <div className="sidebar-recents-list">
            {recentFiles.map((fp) => {
              const isActive =
                activeFilePath && activeFilePath.toLowerCase() === fp.toLowerCase();
              return (
                <button
                  key={fp}
                  type="button"
                  className={`tree-item tree-file ${isActive ? 'active' : ''}`}
                  onClick={() => onOpenFile(fp)}
                  title={fp}
                >
                  <FileText size={13} className="tree-icon-file" />
                  <span className="tree-label">{getFileName(fp)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
