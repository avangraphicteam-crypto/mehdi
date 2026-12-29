import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface ModernSelectOption<T extends string | number = string> {
  value: T;
  label: string;
  sublabel?: string;
  swatch?: string;
  icon?: React.ReactNode;
}

interface ModernSelectProps<T extends string | number = string> {
  value: T;
  options: ModernSelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  className?: string;
  menuMinWidth?: number;
  title?: string;
  compact?: boolean;
  align?: 'left' | 'right';
}

export function ModernSelect<T extends string | number = string>({
  value,
  options,
  onChange,
  placeholder = 'Select…',
  className = '',
  menuMinWidth = 148,
  title,
  compact = false,
  align = 'left',
}: ModernSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; flip: boolean }>({
    top: 0,
    left: 0,
    width: 140,
    flip: false,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estH = Math.min(280, options.length * 30 + 12);
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const flip = spaceBelow < estH && spaceAbove > spaceBelow;
    const width = Math.max(rect.width, menuMinWidth);
    let left = align === 'right' ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    const maxH = Math.max(120, Math.min(280, flip ? spaceAbove - 6 : spaceBelow - 6));
    const rawTop = flip ? Math.max(8, rect.top - 6) : Math.min(window.innerHeight - 8 - Math.min(estH, maxH), rect.bottom + 6);
    setCoords({
      top: rawTop,
      left,
      width,
      flip,
    });
  };

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
      const idx = options.findIndex((o) => o.value === value);
      setActiveIndex(idx >= 0 ? idx : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onScroll = () => updatePosition();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(options.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && activeIndex >= 0 && options[activeIndex]) {
        e.preventDefault();
        onChange(options[activeIndex].value);
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeIndex, options]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={title}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`group flex w-full items-center justify-between gap-1.5 rounded-[6px] border border-white/[0.08] bg-[#383838] text-left text-[11px] font-medium text-white transition-all hover:border-white/[0.16] hover:bg-[#404040] focus:border-[#0d99ff] focus:outline-none ${
          compact ? 'h-[26px] px-2' : 'h-[28px] px-2.5'
        } ${open ? 'border-[#0d99ff] bg-[#3f3f3f]' : ''} ${className}`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {selected?.swatch && (
            <span
              className="h-3 w-3 shrink-0 rounded-[3px] border border-white/20"
              style={{ backgroundColor: selected.swatch }}
            />
          )}
          {selected?.icon}
          <span className={`truncate ${selected ? 'text-white' : 'text-[#9e9e9e]'}`}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-[#9e9e9e] transition-transform duration-150 ${
            open ? 'rotate-180 text-white' : 'group-hover:text-white'
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.flip ? 'translateY(-100%)' : undefined,
              zIndex: 260,
            }}
            className="fig-pop-in max-h-[280px] overflow-y-auto fig-scroll rounded-[10px] border border-white/[0.12] bg-[#242424]/95 p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.65)] backdrop-blur-md"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${String(opt.value)}_${idx}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left text-[11px] transition-colors ${
                    isSelected
                      ? 'bg-[#0d99ff] font-medium text-white'
                      : isActive
                        ? 'bg-white/[0.08] text-white'
                        : 'text-[#e5e5e5]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {opt.swatch && (
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-[3px] border border-white/20"
                        style={{ backgroundColor: opt.swatch }}
                      />
                    )}
                    {opt.icon}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {opt.sublabel && (
                      <span className={`font-mono text-[9.5px] ${isSelected ? 'text-white/80' : 'text-[#8c8c8c]'}`}>
                        {opt.sublabel}
                      </span>
                    )}
                    {isSelected && <Check className="h-3 w-3 shrink-0 text-white" />}
                  </span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
