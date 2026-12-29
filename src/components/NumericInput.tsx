import React, { useEffect, useRef, useState } from 'react';

interface NumericInputProps {
  label?: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  className?: string;
  title?: string;
  precision?: number;
  mixed?: boolean;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix = '',
  className = '',
  title,
  precision = 0,
  mixed = false,
}) => {
  const [draft, setDraft] = useState(mixed ? '' : String(Number(value.toFixed(precision))));
  const [focused, setFocused] = useState(false);
  const scrubRef = useRef<{ startX: number; startVal: number } | null>(null);

  useEffect(() => {
    if (!focused) {
      setDraft(mixed ? '' : String(Number(value.toFixed(precision))));
    }
  }, [value, focused, precision, mixed]);

  const clamp = (v: number) => {
    let r = v;
    if (min !== undefined) r = Math.max(min, r);
    if (max !== undefined) r = Math.min(max, r);
    return Number(r.toFixed(precision));
  };

  const commit = (raw: string) => {
    if (mixed && raw.trim() === '') return;
    const cleaned = raw.replace(/[^0-9.\-]/g, '');
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed)) {
      onChange(clamp(parsed));
    } else {
      setDraft(mixed ? '' : String(Number(value.toFixed(precision))));
    }
  };

  const startScrub = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    scrubRef.current = { startX: e.clientX, startVal: value };

    const onMove = (ev: PointerEvent) => {
      if (!scrubRef.current) return;
      const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      const delta = (ev.clientX - scrubRef.current.startX) * step * mult * 0.5;
      onChange(clamp(scrubRef.current.startVal + delta));
    };
    const onUp = () => {
      scrubRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      title={title}
      className={`group flex h-[28px] items-center rounded-[6px] bg-[var(--fig-input)] px-2 border border-transparent hover:border-[var(--fig-border-strong)] focus-within:border-[var(--fig-accent)] transition-colors ${className}`}
    >
      {label && (
        <span
          onPointerDown={startScrub}
          className="mr-1.5 flex shrink-0 cursor-ew-resize items-center text-[10px] font-medium text-[var(--fig-text-muted)] group-hover:text-[var(--fig-text-secondary)] select-none"
        >
          {label}
        </span>
      )}
      <input
        type="text"
        value={focused ? draft : mixed ? 'Mixed' : `${Number(value.toFixed(precision))}${suffix}`}
        placeholder={mixed ? 'Mixed' : undefined}
        onFocus={(e) => {
          setFocused(true);
          setDraft(mixed ? '' : String(Number(value.toFixed(precision))));
          if (!mixed) e.target.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setFocused(false);
          commit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit(draft);
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            setDraft(mixed ? '' : String(Number(value.toFixed(precision))));
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(clamp(value + step * (e.shiftKey ? 10 : 1)));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(clamp(value - step * (e.shiftKey ? 10 : 1)));
          }
        }}
        className={`w-full min-w-0 bg-transparent text-[11px] font-medium outline-none tabular-nums ${
          !focused && mixed ? 'text-[#e5e5e5]' : 'text-[var(--fig-text)]'
        }`}
      />
    </div>
  );
};
