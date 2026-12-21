import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Ctrl + O', desc: 'Open Markdown file(s)' },
  { keys: 'Ctrl + Shift + O', desc: 'Open workspace folder' },
  { keys: 'Ctrl + N', desc: 'New untitled document' },
  { keys: 'Ctrl + S', desc: 'Save current document' },
  { keys: 'Ctrl + Shift + S', desc: 'Save As...' },
  { keys: 'Ctrl + E', desc: 'Toggle Split Editor / Reader mode' },
  { keys: 'Ctrl + F', desc: 'Find in document' },
  { keys: 'Ctrl + B', desc: 'Toggle Workspace Sidebar' },
  { keys: 'Ctrl + Shift + B', desc: 'Toggle Table of Contents' },
  { keys: 'Ctrl + W', desc: 'Close current tab' },
  { keys: 'Ctrl + P', desc: 'Print document' },
  { keys: 'Ctrl + = / - / 0', desc: 'Zoom in / out / reset' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Keyboard size={18} />
            <span>Keyboard Shortcuts</span>
          </div>
          <button type="button" className="icon-btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="shortcuts-list">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="shortcut-row">
              <span>{s.desc}</span>
              <kbd>{s.keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
