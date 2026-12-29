import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { LineCapMarker } from '../types/figma';

interface CapOptionMeta {
  value: LineCapMarker;
  label: string;
  group: 'cap' | 'arrow';
}

export const LINE_CAP_OPTIONS: CapOptionMeta[] = [
  { value: 'none', label: 'None', group: 'cap' },
  { value: 'round', label: 'Round', group: 'cap' },
  { value: 'square', label: 'Square', group: 'cap' },
  { value: 'line-arrow', label: 'Line arrow', group: 'arrow' },
  { value: 'triangle-arrow', label: 'Triangle arrow', group: 'arrow' },
  { value: 'reversed-triangle', label: 'Reversed triangle', group: 'arrow' },
  { value: 'circle-arrow', label: 'Circle arrow', group: 'arrow' },
  { value: 'diamond-arrow', label: 'Diamond arrow', group: 'arrow' },
];

export const CapPreviewIcon: React.FC<{ cap: LineCapMarker; wide?: boolean; mirrored?: boolean }> = ({
  cap,
  wide = false,
  mirrored = false,
}) => {
  const cls = mirrored ? 'scale-x-[-1]' : '';
  if (cap === 'none') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox={wide ? '0 0 30 14' : '0 0 18 14'} fill="none" className={`shrink-0 ${cls}`}>
        <path d={wide ? 'M1 3H28V11H1' : 'M1 3H15V11H1'} stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
        <line x1="1" y1="7" x2={wide ? '27' : '14'} y2="7" stroke="currentColor" strokeWidth="1" strokeDasharray="1.8 1.8" opacity="0.65" />
      </svg>
    );
  }
  if (cap === 'round') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox={wide ? '0 0 30 14' : '0 0 18 14'} fill="none" className={`shrink-0 ${cls}`}>
        <path d={wide ? 'M1 3H24C26.209 3 28 4.791 28 7C28 9.209 26.209 11 24 11H1' : 'M1 3H12C14.209 3 16 4.791 16 7C16 9.209 14.209 11 12 11H1'} stroke="currentColor" strokeWidth="1.25" />
        <line x1="1" y1="7" x2={wide ? '24' : '12'} y2="7" stroke="currentColor" strokeWidth="1" strokeDasharray="1.8 1.8" opacity="0.65" />
      </svg>
    );
  }
  if (cap === 'square') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox={wide ? '0 0 30 14' : '0 0 18 14'} fill="none" className={`shrink-0 ${cls}`}>
        <path d={wide ? 'M1 3H28V11H1' : 'M1 3H16V11H1'} stroke="currentColor" strokeWidth="1.25" />
        <line x1="1" y1="7" x2={wide ? '23' : '12'} y2="7" stroke="currentColor" strokeWidth="1" strokeDasharray="1.8 1.8" opacity="0.65" />
        <line x1={wide ? '23' : '12'} y1="4.5" x2={wide ? '23' : '12'} y2="9.5" stroke="currentColor" strokeWidth="0.9" opacity="0.45" />
      </svg>
    );
  }
  if (cap === 'line-arrow') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox="0 0 18 14" fill="none" className={`shrink-0 ${cls}`}>
        <line x1="2" y1="7" x2="14.5" y2="7" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M10.5 3L15 7L10.5 11" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (cap === 'triangle-arrow') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox="0 0 18 14" fill="none" className={`shrink-0 ${cls}`}>
        <line x1="2" y1="7" x2="10" y2="7" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M10 3.2L15.5 7L10 10.8V3.2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (cap === 'reversed-triangle') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox="0 0 18 14" fill="none" className={`shrink-0 ${cls}`}>
        <line x1="2" y1="7" x2="9.5" y2="7" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        <path d="M15 3.2L9.5 7L15 10.8V3.2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (cap === 'circle-arrow') {
    return (
      <svg width={wide ? 30 : 18} height="14" viewBox="0 0 18 14" fill="none" className={`shrink-0 ${cls}`}>
        <line x1="2" y1="7" x2="9.5" y2="7" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="12.5" cy="7" r="3" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  // diamond-arrow
  return (
    <svg width={wide ? 30 : 18} height="14" viewBox="0 0 18 14" fill="none" className={`shrink-0 ${cls}`}>
      <line x1="2" y1="7" x2="9.2" y2="7" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <path d="M12.6 3.5L16 7L12.6 10.5L9.2 7L12.6 3.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
};

/**
 * Returns crisp, modern SVG marker element for a LineCapMarker.
 * Used across CanvasNodeView (lines, arrows, vectors) and App.tsx (connectors).
 */
export function renderModernSvgMarker(
  id: string,
  cap: LineCapMarker,
  color: string,
  isStart: boolean
): React.ReactNode {
  if (cap === 'none' || cap === 'round' || cap === 'square') return null;

  const orient = isStart ? 'auto-start-reverse' : 'auto';
  if (cap === 'line-arrow') {
    return (
      <marker
        key={id}
        id={id}
        viewBox="0 0 12 12"
        refX="9.4"
        refY="6"
        markerWidth="6.5"
        markerHeight="6.5"
        markerUnits="strokeWidth"
        orient={orient}
      >
        <path
          d="M 3.2 2.2 L 9.4 6 L 3.2 9.8"
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </marker>
    );
  }
  if (cap === 'triangle-arrow') {
    return (
      <marker
        key={id}
        id={id}
        viewBox="0 0 12 12"
        refX="9.5"
        refY="6"
        markerWidth="6"
        markerHeight="6"
        markerUnits="strokeWidth"
        orient={orient}
      >
        <path d="M 1.8 2.2 L 10.2 6 L 1.8 9.8 L 3.1 6 Z" fill={color} stroke="none" />
      </marker>
    );
  }
  if (cap === 'reversed-triangle') {
    return (
      <marker
        key={id}
        id={id}
        viewBox="0 0 12 12"
        refX="2.5"
        refY="6"
        markerWidth="6"
        markerHeight="6"
        markerUnits="strokeWidth"
        orient={orient}
      >
        <path d="M 10.2 2.2 L 1.8 6 L 10.2 9.8 Z" fill={color} stroke="none" />
      </marker>
    );
  }
  if (cap === 'circle-arrow') {
    return (
      <marker
        key={id}
        id={id}
        viewBox="0 0 12 12"
        refX="6"
        refY="6"
        markerWidth="5.2"
        markerHeight="5.2"
        markerUnits="strokeWidth"
        orient={orient}
      >
        <circle cx="6" cy="6" r="3.4" fill="#1e1e1e" stroke={color} strokeWidth="1.5" />
      </marker>
    );
  }
  // diamond-arrow
  return (
    <marker
      key={id}
      id={id}
      viewBox="0 0 12 12"
      refX="6"
      refY="6"
      markerWidth="5.8"
      markerHeight="5.8"
      markerUnits="strokeWidth"
      orient={orient}
    >
      <path d="M 6 1.8 L 10.2 6 L 6 10.2 L 1.8 6 Z" fill={color} stroke="none" />
    </marker>
  );
}

/**
 * Computes how many SVG px to pull back the line start/end so filled/hollow shapes don't poke through.
 */
export function getLineCapInset(cap: LineCapMarker, strokeWeight: number): number {
  const w = Math.max(1, strokeWeight);
  switch (cap) {
    case 'triangle-arrow': return w * 1.1;
    case 'reversed-triangle': return w * 0.4;
    case 'circle-arrow': return w * 1.25;
    case 'diamond-arrow': return w * 1.35;
    case 'line-arrow': return w * 0.35;
    default: return 0;
  }
}

interface LineCapPickerProps {
  label: string;
  value: LineCapMarker;
  side: 'start' | 'end';
  onChange: (value: LineCapMarker) => void;
}

export const LineCapPicker: React.FC<LineCapPickerProps> = ({ label, value, side, onChange }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxH: number }>({ top: 0, left: 0, maxH: 340 });

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const btn = btnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuW = 192;
      const estH = menuRef.current?.offsetHeight || 292;
      const spaceBelow = window.innerHeight - rect.bottom - 10;
      const spaceAbove = rect.top - 10;
      let top: number;
      if (spaceBelow >= estH || spaceBelow >= spaceAbove) {
        top = Math.min(rect.bottom + 6, Math.max(8, window.innerHeight - estH - 8));
      } else {
        top = Math.max(8, rect.top - estH - 6);
      }
      let left = side === 'end' ? rect.right - menuW : rect.left;
      left = Math.max(8, Math.min(left, window.innerWidth - menuW - 8));
      setPos({ top, left, maxH: Math.max(140, window.innerHeight - 16) });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, side]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const capOptions = LINE_CAP_OPTIONS.filter((o) => o.group === 'cap');
  const arrowOptions = LINE_CAP_OPTIONS.filter((o) => o.group === 'arrow');

  return (
    <div ref={wrapRef} className="relative space-y-1.5">
      <div className="text-[10.5px] text-[#9e9e9e]">{label}</div>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-[28px] w-full items-center justify-between rounded-[6px] border px-2 text-white transition-colors ${
          open ? 'border-[#0d99ff] bg-[#3d3d3d]' : 'border-white/[0.08] bg-[#383838] hover:border-white/[0.16]'
        }`}
      >
        <CapPreviewIcon cap={value} wide mirrored={side === 'start'} />
        <ChevronDown className="h-3 w-3 shrink-0 text-[#a3a3a3]" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            style={{ position: 'fixed', top: pos.top, left: pos.left, maxHeight: pos.maxH, zIndex: 280 }}
            className="fig-pop-in w-[192px] overflow-y-auto fig-scroll rounded-[11px] border border-white/[0.12] bg-[#1e1e1e] p-1.5 shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
          >
            <div className="space-y-0.5">
              {capOptions.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[11.5px] font-medium transition-colors ${
                      active ? 'bg-[#0d99ff] text-white' : 'text-[#e5e5e5] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="flex w-3.5 shrink-0 items-center justify-center">
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <CapPreviewIcon cap={opt.value} mirrored={side === 'start'} />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="my-1.5 border-t border-white/[0.09]" />
            <div className="space-y-0.5">
              {arrowOptions.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[11.5px] font-medium transition-colors ${
                      active ? 'bg-[#0d99ff] text-white' : 'text-[#e5e5e5] hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="flex w-3.5 shrink-0 items-center justify-center">
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <CapPreviewIcon cap={opt.value} mirrored={side === 'start'} />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
