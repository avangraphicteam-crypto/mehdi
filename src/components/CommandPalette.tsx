import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

export interface CommandItem {
  id: string;
  label: string;
  shortcut?: string;
  group: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: CommandItem[];
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, commands, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
    }
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = commands.filter(
    (c) => !q || c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-[190] flex items-start justify-center bg-black/40 pt-[14vh] p-4"
      onClick={onClose}
    >
      <div
        className="fig-popover w-full max-w-[460px] overflow-hidden rounded-[12px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--fig-border)] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-[var(--fig-text-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                filtered[activeIdx].action();
                onClose();
              }
            }}
            placeholder="Search actions, tools, frames, export…"
            className="w-full bg-transparent text-[13px] text-[var(--fig-text)] placeholder:text-[var(--fig-text-muted)] outline-none"
          />
        </div>
        <div className="max-h-[320px] overflow-y-auto fig-scroll p-1.5">
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-[12px] text-[var(--fig-text-muted)]">No matching actions</div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => {
                  cmd.action();
                  onClose();
                }}
                className={`flex w-full items-center justify-between rounded-[6px] px-3 py-2 text-left text-[12px] transition-colors ${
                  idx === activeIdx
                    ? 'bg-[var(--fig-accent)] text-white'
                    : 'text-[var(--fig-text)] hover:bg-[var(--fig-hover)]'
                }`}
              >
                <span>{cmd.label}</span>
                <span className="flex items-center gap-2 text-[10px] opacity-65">
                  <span>{cmd.group}</span>
                  {cmd.shortcut && <kbd className="font-mono">{cmd.shortcut}</kbd>}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
