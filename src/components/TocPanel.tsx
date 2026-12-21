import React from 'react';
import { List } from 'lucide-react';
import type { TocItem } from '../lib/markdown';

interface TocPanelProps {
  items: TocItem[];
  activeId: string;
  onSelect: (id: string) => void;
}

export const TocPanel: React.FC<TocPanelProps> = ({ items, activeId, onSelect }) => {
  const minLevel = items.length > 0 ? Math.min(...items.map((i) => i.level)) : 1;

  return (
    <aside className="toc-panel no-print">
      <div className="sidebar-header">
        <span className="sidebar-title">
          <List size={13} /> Outline
        </span>
        <span className="toc-count">{items.length}</span>
      </div>
      <nav className="toc-list" aria-label="Table of Contents">
        {items.length === 0 ? (
          <div className="sidebar-empty">No headings in this document.</div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`toc-item ${activeId === item.id ? 'active' : ''}`}
              style={{ paddingLeft: `${12 + (item.level - minLevel) * 12}px` }}
              onClick={() => onSelect(item.id)}
              title={item.text}
            >
              {item.text}
            </button>
          ))
        )}
      </nav>
    </aside>
  );
};
