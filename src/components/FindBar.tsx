import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';

interface FindBarProps {
  query: string;
  matchCount: number;
  activeIndex: number;
  onQueryChange: (q: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

export const FindBar: React.FC<FindBarProps> = ({
  query,
  matchCount,
  activeIndex,
  onQueryChange,
  onNext,
  onPrev,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) onPrev();
      else onNext();
    }
  };

  return (
    <div className="find-bar no-print" role="search">
      <Search size={14} className="find-icon" />
      <input
        ref={inputRef}
        type="text"
        className="find-input"
        placeholder="Find in document..."
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <span className="find-counter">
        {query.trim()
          ? matchCount > 0
            ? `${activeIndex + 1} / ${matchCount}`
            : '0 / 0'
          : ''}
      </span>
      <button
        type="button"
        className="icon-btn-sm"
        onClick={onPrev}
        disabled={matchCount === 0}
        title="Previous match (Shift+Enter)"
      >
        <ChevronUp size={15} />
      </button>
      <button
        type="button"
        className="icon-btn-sm"
        onClick={onNext}
        disabled={matchCount === 0}
        title="Next match (Enter)"
      >
        <ChevronDown size={15} />
      </button>
      <button type="button" className="icon-btn-sm" onClick={onClose} title="Close (Esc)">
        <X size={15} />
      </button>
    </div>
  );
};
