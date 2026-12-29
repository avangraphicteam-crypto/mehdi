import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS = [
  {
    title: 'Essential',
    items: [
      ['Quick actions / Search', '⌘ K'],
      ['Show / Hide UI', '⌘ \\'],
      ['Copy / Paste', '⌘ C / V'],
      ['Duplicate', '⌘ D'],
      ['Undo / Redo', '⌘ Z / ⌘ ⇧ Z'],
      ['Delete selection', '⌫'],
    ],
  },
  {
    title: 'Tools',
    items: [
      ['Move', 'V'],
      ['Scale', 'K'],
      ['Frame', 'F'],
      ['Section', '⇧ S'],
      ['Rectangle', 'R'],
      ['Ellipse', 'O'],
      ['Line / Arrow', 'L / ⇧ L'],
      ['Pen / Pencil', 'P / ⇧ P'],
      ['Connector', 'X'],
      ['Text', 'T'],
      ['Hand', 'H'],
      ['Comment', 'C'],
    ],
  },
  {
    title: 'View & Zoom',
    items: [
      ['Zoom to 100%', '⇧ 0'],
      ['Zoom to fit', '⇧ 1'],
      ['Zoom to selection', '⇧ 2'],
      ['Rulers', '⇧ R'],
      ['Outline mode', '⌘ Y'],
    ],
  },
  {
    title: 'Object & Components',
    items: [
      ['Add auto layout', '⇧ A'],
      ['Remove auto layout', '⌥ ⇧ A'],
      ['Group selection', '⌘ G'],
      ['Ungroup selection', '⌘ ⇧ G'],
      ['Frame selection', '⌘ ⌥ G'],
      ['Duplicate by dragging', 'Alt + Drag'],
      ['Create component', '⌘ ⌥ K'],
      ['Use as mask', '⌘ ⌥ M'],
      ['Union / Subtract', '⌥ ⇧ U / S'],
      ['Intersect / Exclude', '⌥ ⇧ I / E'],
      ['Flatten selection', '⌥ ⇧ F'],
      ['Bring forward / back', '⌘ ] / ['],
      ['Bring to front / back', '⌘ ⇧ ] / ['],
      ['Measure distances', 'Hold Alt'],
      ['Select all', '⌘ A'],
      ['Nudge 1px / 10px', 'Arrows / ⇧ Arrows'],
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="fig-popover w-full max-w-[680px] overflow-hidden rounded-[13px] border border-white/10 bg-[#2c2c2c] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <h2 className="text-[14px] font-semibold">Keyboard Shortcuts</h2>
          <button onClick={onClose} className="rounded p-1 text-[#a3a3a3] hover:bg-[#3c3c3c] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid max-h-[70vh] grid-cols-1 gap-6 overflow-y-auto fig-scroll p-5 sm:grid-cols-2">
          {GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="mb-2 text-[11px] font-semibold text-[#8c8c8c]">{g.title}</h3>
              <div className="divide-y divide-white/[0.06] rounded-[8px] border border-white/[0.07] bg-[#242424]">
                {g.items.map(([label, key]) => (
                  <div key={label} className="flex items-center justify-between px-3 py-1.5 text-[11px]">
                    <span className="text-[#d4d4d4]">{label}</span>
                    <kbd className="rounded bg-[#383838] px-1.5 py-0.5 font-mono text-[10px] text-white">{key}</kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
