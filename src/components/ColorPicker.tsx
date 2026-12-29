import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Pipette, Plus, SlidersHorizontal, X, Image as ImageIcon, Film, Waves, Droplet, Contrast, Grid3X3 } from 'lucide-react';
import { ColorStyle, Fill } from '../types/figma';
import { hexToRgba } from '../utils/geometry';
import { DEFAULT_STYLE_GROUP, getStyleDisplayName, groupColorStyles, listStyleGroups } from '../utils/styles';
import { FigFolderIcon } from './FigmaIcons';
import { ModernSelect } from './ModernSelect';

interface ColorPickerPopoverProps {
  fill: Fill;
  colorStyles?: ColorStyle[];
  pageColors?: string[];
  rightOffset?: number;
  onChange: (patch: Partial<Fill>) => void;
  onCreateStyle?: (name: string, color: string, opacity: number, group?: string) => void;
  onEditStyle?: (style: ColorStyle) => void;
  onClose: () => void;
}

// Color math helpers (HSV <-> RGB <-> Hex <-> HSL)
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').padEnd(6, '0').slice(0, 6);
  const full = hex.replace('#', '').length === 3 ? clean.slice(0, 3).split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

const DEFAULT_PALETTE = [
  '#0d99ff', '#000000', '#ffffff', '#0b4f6c', '#ff0000', '#2d2d2d', '#111111', '#00e5d1', '#cccccc',
  '#ff4d00', '#0a74b8', '#f5f5f5', '#6b5300', '#444444', '#e0e0e0', '#d9d9d9', '#555555', '#008cff',
];

export const FillPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  fill,
  colorStyles = [],
  pageColors = [],
  rightOffset = 298,
  onChange,
  onCreateStyle,
  onEditStyle,
  onClose,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);

  const [topTab, setTopTab] = useState<'custom' | 'libraries'>('custom');
  const [format, setFormat] = useState<'hex' | 'rgb' | 'hsl' | 'css'>('hex');
  const [paletteSource, setPaletteSource] = useState<'page' | 'styles'>('page');
  const [creatingStyle, setCreatingStyle] = useState(false);
  const [styleName, setStyleName] = useState('');
  const [styleGroup, setStyleGroup] = useState(DEFAULT_STYLE_GROUP);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [safeTop, setSafeTop] = useState(96);

  useLayoutEffect(() => {
    const update = () => {
      const h = ref.current?.offsetHeight || 520;
      setSafeTop(Math.max(12, Math.min(96, window.innerHeight - h - 12)));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [topTab, creatingStyle, paletteSource, fill.type]);

  const [rgb, setRgb] = useState<[number, number, number]>(() => hexToRgb(fill.color || '#d9d9d9'));
  const [hsv, setHsv] = useState<[number, number, number]>(() => rgbToHsv(...hexToRgb(fill.color || '#d9d9d9')));

  useEffect(() => {
    const nextRgb = hexToRgb(fill.color || '#d9d9d9');
    setRgb(nextRgb);
    // preserve hue when grayscale
    const nextHsv = rgbToHsv(...nextRgb);
    setHsv((prev) => [nextHsv[1] === 0 ? prev[0] : nextHsv[0], nextHsv[1], nextHsv[2]]);
  }, [fill.color]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      // Don't close when clicking inside a ModernSelect portal menu
      if ((target as HTMLElement)?.closest?.('[class*="fig-pop-in"]')) return;
      onClose();
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [onClose]);

  const applyHsv = useCallback(
    (h: number, s: number, v: number) => {
      setHsv([h, s, v]);
      const nextRgb = hsvToRgb(h, s, v);
      setRgb(nextRgb);
      onChange({ color: rgbToHex(...nextRgb) });
    },
    [onChange]
  );

  const handleSvPointer = (e: React.PointerEvent) => {
    e.preventDefault();
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const update = (cx: number, cy: number) => {
      const s = Math.max(0, Math.min(1, (cx - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, 1 - (cy - rect.top) / rect.height));
      applyHsv(hsv[0], s, v);
    };
    update(e.clientX, e.clientY);
    const onMove = (ev: PointerEvent) => update(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleEyeDropper = async () => {
    const EyeDropperCtor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!EyeDropperCtor) return;
    try {
      const res = await new EyeDropperCtor().open();
      if (res.sRGBHex) onChange({ color: res.sRGBHex });
    } catch {
      // cancelled
    }
  };

  const hueColor = rgbToHex(...hsvToRgb(hsv[0], 1, 1));
  const [hslH, hslS, hslL] = rgbToHsl(...rgb);
  const formattedValue =
    format === 'hex'
      ? (fill.color || '#D9D9D9').replace('#', '').toUpperCase()
      : format === 'rgb'
        ? `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`
        : format === 'hsl'
          ? `${hslH}, ${hslS}%, ${hslL}%`
          : hexToRgba(fill.color || '#d9d9d9', fill.opacity);

  const stop0 = fill.gradientStops?.[0] || { offset: 0, color: fill.color || '#0d99ff', opacity: 1 };
  const stop1 = fill.gradientStops?.[1] || { offset: 1, color: '#9747ff', opacity: 1 };

  const displaySwatches = pageColors.length > 0 ? Array.from(new Set([...pageColors, ...DEFAULT_PALETTE])).slice(0, 20) : DEFAULT_PALETTE;

  const existingGroups = listStyleGroups(colorStyles);
  const groupedStyles = groupColorStyles(colorStyles);

  return (
    <div
      ref={ref}
      onMouseDown={(e) => e.stopPropagation()}
      style={{ right: Math.max(12, Math.min(rightOffset, window.innerWidth - 270)), top: safeTop, maxHeight: 'calc(100vh - 24px)' }}
      className="fig-pop-in fig-popover fixed z-[240] w-[256px] overflow-y-auto fig-scroll rounded-[13px] border border-white/[0.12] bg-[#2c2c2c] text-white"
    >
      {/* Top header: Custom | Libraries + + × */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-3 py-2">
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setTopTab('custom')}
            className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
              topTab === 'custom' ? 'bg-[#3c3c3c] text-white' : 'text-[#a3a3a3] hover:text-white'
            }`}
          >
            Custom
          </button>
          <button
            onClick={() => setTopTab('libraries')}
            className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
              topTab === 'libraries' ? 'bg-[#3c3c3c] text-white' : 'text-[#a3a3a3] hover:text-white'
            }`}
          >
            Libraries
          </button>
        </div>
        <div className="flex items-center gap-1">
          {onCreateStyle && (
            <button
              title="Create color style"
              onClick={() => setCreatingStyle((v) => !v)}
              className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#b3b3b3] hover:bg-[#3c3c3c] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#b3b3b3] hover:bg-[#3c3c3c] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Create Style form */}
      {creatingStyle && onCreateStyle && (
        <div className="space-y-2 border-b border-white/[0.08] bg-[#242424] px-3 py-2.5">
          <input
            autoFocus
            value={styleName}
            onChange={(e) => setStyleName(e.target.value)}
            placeholder="Style name (e.g. Primary)"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && styleName.trim()) {
                onCreateStyle(styleName.trim(), fill.color, fill.opacity, styleGroup);
                setStyleName('');
                setCreatingStyle(false);
              }
            }}
            className="h-[26px] w-full rounded-[6px] bg-[#383838] px-2 text-[11px] text-white outline-none ring-1 ring-[#0d99ff]"
          />
          <div className="flex items-center gap-1.5">
            <input
              value={styleGroup}
              onChange={(e) => setStyleGroup(e.target.value)}
              placeholder="Category (e.g. Brand)"
              list="fig-style-groups-dl"
              className="h-[26px] min-w-0 flex-1 rounded-[6px] border border-white/[0.08] bg-[#383838] px-2 text-[10.5px] text-[#e5e5e5] outline-none focus:border-[#0d99ff]"
            />
            <datalist id="fig-style-groups-dl">
              {existingGroups.map((g) => <option key={g} value={g} />)}
            </datalist>
            <button
              onClick={() => {
                if (styleName.trim()) {
                  onCreateStyle(styleName.trim(), fill.color, fill.opacity, styleGroup.trim() || DEFAULT_STYLE_GROUP);
                  setStyleName('');
                  setCreatingStyle(false);
                }
              }}
              className="h-[26px] rounded-[6px] bg-[#0d99ff] px-2.5 text-[10.5px] font-semibold text-white hover:bg-[#007be5]"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {topTab === 'libraries' ? (
        <div className="max-h-[340px] overflow-y-auto fig-scroll p-2.5 space-y-2">
          {colorStyles.length === 0 ? (
            <p className="p-4 text-center text-[11px] text-[#8c8c8c]">
              No styles yet. Click + above to create one.
            </p>
          ) : (
            groupedStyles.map(({ group, items }) => {
              const isCollapsed = !!collapsedGroups[group];
              return (
                <div key={group} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setCollapsedGroups((c) => ({ ...c, [group]: !c[group] }))}
                    className="flex w-full items-center gap-1.5 rounded-[5px] px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#9e9e9e] hover:bg-white/[0.05] hover:text-white"
                  >
                    {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    <FigFolderIcon size={12} />
                    <span className="flex-1 text-left truncate">{group}</span>
                    <span className="text-[9.5px] font-normal tabular-nums">{items.length}</span>
                  </button>
                  {!isCollapsed &&
                    items.map((st) => (
                      <div
                        key={st.id}
                        className="group flex items-center gap-1 rounded-[6px] px-1.5 py-1 hover:bg-[#383838]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onChange({ type: 'solid', color: st.color, opacity: st.opacity, styleId: st.id });
                            onClose();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className="h-5 w-5 shrink-0 rounded-full border border-white/15"
                            style={{ backgroundColor: st.color, opacity: st.opacity }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-medium text-white">{getStyleDisplayName(st)}</div>
                            <div className="font-mono text-[9px] text-[#8c8c8c] uppercase">{st.color}</div>
                          </div>
                        </button>
                        {onEditStyle && (
                          <button
                            type="button"
                            title="Edit style"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditStyle(st);
                            }}
                            className="hidden h-6 w-6 items-center justify-center rounded text-[#9e9e9e] hover:bg-white/10 hover:text-white group-hover:flex"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <>
          {/* Fill type icon strip (matching exact Figma UI3 row!) */}
          <div className="flex items-center justify-between border-b border-white/[0.08] px-2.5 py-2">
            <div className="flex items-center gap-0.5">
              <button
                title="Solid"
                onClick={() => onChange({ type: 'solid' })}
                className={`flex h-6 w-6 items-center justify-center rounded-[5px] ${fill.type === 'solid' ? 'bg-[#3d3d3d] text-white' : 'text-[#9e9e9e] hover:text-white'}`}
              >
                <span className="h-3 w-3 rounded-[2px] border border-current bg-current/30" />
              </button>
              <button
                title="Gradient"
                onClick={() =>
                  onChange({
                    type: fill.type === 'linear-gradient' ? 'radial-gradient' : 'linear-gradient',
                    gradientAngle: fill.gradientAngle ?? 135,
                    gradientStops: fill.gradientStops?.length
                      ? fill.gradientStops
                      : [
                          { offset: 0, color: fill.color || '#0d99ff', opacity: 1 },
                          { offset: 1, color: '#9747ff', opacity: 1 },
                        ],
                  })
                }
                className={`flex h-6 w-6 items-center justify-center rounded-[5px] ${fill.type.includes('gradient') ? 'bg-[#3d3d3d] text-white' : 'text-[#9e9e9e] hover:text-white'}`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
              </button>
              <button title="Pattern" onClick={() => onChange({ type: 'solid' })} className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#9e9e9e] hover:text-white">
                <span className="grid h-3 w-3 grid-cols-2 gap-[1px]">
                  <span className="bg-current" /><span className="bg-current/30" />
                  <span className="bg-current/30" /><span className="bg-current" />
                </span>
              </button>
              <button title="Image" onClick={() => onChange({ type: 'image' })} className={`flex h-6 w-6 items-center justify-center rounded-[5px] ${fill.type === 'image' ? 'bg-[#3d3d3d] text-white' : 'text-[#9e9e9e] hover:text-white'}`}>
                <ImageIcon className="h-3.5 w-3.5" />
              </button>
              <button title="Video (placeholder)" className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#6e6e6e] cursor-not-allowed">
                <Film className="h-3.5 w-3.5" />
              </button>
              <button title="Noise" className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#9e9e9e] hover:text-white">
                <Waves className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-0.5">
              <button title="Blend mode" className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#9e9e9e] hover:text-white">
                <Droplet className="h-3.5 w-3.5" />
              </button>
              <button title="Color contrast" className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#9e9e9e] hover:text-white">
                <Contrast className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 space-y-2.5">
            {fill.type.includes('gradient') && (
              <div className="space-y-2">
                <div
                  className="h-6 w-full rounded-[5px] border border-white/15"
                  style={{
                    background:
                      fill.type === 'linear-gradient'
                        ? `linear-gradient(${fill.gradientAngle ?? 135}deg, ${hexToRgba(stop0.color, stop0.opacity)}, ${hexToRgba(stop1.color, stop1.opacity)})`
                        : `radial-gradient(circle, ${hexToRgba(stop0.color, stop0.opacity)}, ${hexToRgba(stop1.color, stop1.opacity)})`,
                  }}
                />
                <div className="flex items-center gap-2 text-[10px]">
                  <input
                    type="color"
                    value={stop0.color}
                    onChange={(e) => onChange({ color: e.target.value, gradientStops: [{ ...stop0, color: e.target.value }, stop1] })}
                    className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={fill.gradientAngle ?? 135}
                    onChange={(e) => onChange({ gradientAngle: Number(e.target.value) })}
                    className="flex-1 accent-[#0d99ff]"
                  />
                  <input
                    type="color"
                    value={stop1.color}
                    onChange={(e) => onChange({ gradientStops: [stop0, { ...stop1, color: e.target.value }] })}
                    className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </div>
              </div>
            )}

            {/* 2D Saturation / Value square */}
            <div
              ref={svRef}
              onPointerDown={handleSvPointer}
              className="relative h-[188px] w-full cursor-crosshair overflow-hidden rounded-[6px]"
              style={{
                background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})`,
              }}
            >
              <div
                className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-white shadow-md"
                style={{
                  left: `${hsv[1] * 100}%`,
                  top: `${(1 - hsv[2]) * 100}%`,
                  backgroundColor: fill.color,
                }}
              />
            </div>

            {/* Eyedropper + Hue & Alpha sliders */}
            <div className="flex items-center gap-2.5">
              <button
                onClick={handleEyeDropper}
                title="Eyedropper"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-[#d4d4d4] hover:bg-[#383838]"
              >
                <Pipette className="h-4 w-4" />
              </button>
              <div className="flex-1 space-y-2">
                {/* Rainbow Hue track */}
                <div
                  className="relative h-[11px] w-full cursor-pointer rounded-full"
                  style={{ background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }}
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const setFromX = (cx: number) => {
                      const ratio = Math.max(0, Math.min(1, (cx - rect.left) / rect.width));
                      applyHsv(Math.round(ratio * 359), hsv[1], hsv[2]);
                    };
                    setFromX(e.clientX);
                    const mv = (ev: PointerEvent) => setFromX(ev.clientX);
                    const up = () => {
                      window.removeEventListener('pointermove', mv);
                      window.removeEventListener('pointerup', up);
                    };
                    window.addEventListener('pointermove', mv);
                    window.addEventListener('pointerup', up);
                  }}
                >
                  <div
                    className="pointer-events-none absolute top-1/2 h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow"
                    style={{ left: `${(hsv[0] / 360) * 100}%`, backgroundColor: hueColor }}
                  />
                </div>

                {/* Alpha checkerboard track */}
                <div
                  className="fig-checker relative h-[11px] w-full cursor-pointer overflow-hidden rounded-full"
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const setFromX = (cx: number) => {
                      const ratio = Math.max(0, Math.min(1, (cx - rect.left) / rect.width));
                      onChange({ opacity: Number(ratio.toFixed(2)) });
                    };
                    setFromX(e.clientX);
                    const mv = (ev: PointerEvent) => setFromX(ev.clientX);
                    const up = () => {
                      window.removeEventListener('pointermove', mv);
                      window.removeEventListener('pointerup', up);
                    };
                    window.addEventListener('pointermove', mv);
                    window.addEventListener('pointerup', up);
                  }}
                >
                  <div
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(to right, transparent, ${fill.color})` }}
                  />
                  <div
                    className="pointer-events-none absolute top-1/2 h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow"
                    style={{ left: `${fill.opacity * 100}%`, backgroundColor: hexToRgba(fill.color, fill.opacity) }}
                  />
                </div>
              </div>
            </div>

            {/* Format dropdown + Value + Opacity % */}
            <div className="flex items-center gap-1.5">
              <div className="w-[64px] shrink-0">
                <ModernSelect
                  value={format}
                  compact
                  menuMinWidth={92}
                  options={[
                    { value: 'hex', label: 'Hex' },
                    { value: 'rgb', label: 'RGB' },
                    { value: 'hsl', label: 'HSL' },
                    { value: 'css', label: 'CSS' },
                  ]}
                  onChange={(v) => setFormat(v as typeof format)}
                />
              </div>
              <input
                type="text"
                value={formattedValue}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^0-9a-fA-F#]/g, '');
                  if (format === 'hex' && /^#?[0-9a-fA-F]{6}$/.test(v)) {
                    onChange({ color: v.startsWith('#') ? v : `#${v}`, styleId: undefined });
                  }
                }}
                className="h-[26px] min-w-0 flex-1 rounded-[6px] border border-white/[0.08] bg-[#383838] px-2 font-mono text-[11px] text-white outline-none focus:border-[#0d99ff]"
              />
              <div className="flex h-[26px] w-[52px] shrink-0 items-center rounded-[6px] border border-white/[0.08] bg-[#383838] px-1.5">
                <input
                  type="text"
                  value={Math.round(fill.opacity * 100)}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) onChange({ opacity: Math.max(0, Math.min(100, n)) / 100 });
                  }}
                  className="w-full bg-transparent text-right font-mono text-[11px] text-white outline-none tabular-nums"
                />
                <span className="ml-0.5 text-[10px] text-[#8c8c8c]">%</span>
              </div>
            </div>
          </div>

          {/* Bottom Swatches: On this page / Document styles */}
          <div className="border-t border-white/[0.08] p-3 pt-2.5">
            <div className="mb-2.5">
              <ModernSelect
                value={paletteSource}
                compact
                menuMinWidth={228}
                options={[
                  { value: 'page', label: 'On this page' },
                  { value: 'styles', label: 'Document styles' },
                ]}
                onChange={(v) => setPaletteSource(v as 'page' | 'styles')}
              />
            </div>

            <div className="grid grid-cols-9 gap-1.5">
              {paletteSource === 'styles'
                ? colorStyles.map((st) => (
                    <button
                      key={st.id}
                      title={`${st.name} (${st.color})`}
                      onClick={() => onChange({ type: 'solid', color: st.color, opacity: st.opacity, styleId: st.id })}
                      className="h-[18px] w-[18px] rounded-[4px] border border-white/15 hover:scale-110 transition-transform"
                      style={{ backgroundColor: st.color }}
                    />
                  ))
                : displaySwatches.map((c, i) => (
                    <button
                      key={`${c}_${i}`}
                      title={c}
                      onClick={() => onChange({ type: 'solid', color: c })}
                      className="h-[18px] w-[18px] rounded-[4px] border border-white/15 hover:scale-110 transition-transform"
                      style={{ backgroundColor: c }}
                    />
                  ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const ColorChip: React.FC<{ color: string; opacity?: number; onClick?: () => void; round?: boolean }> = ({
  color,
  opacity = 1,
  onClick,
  round = false,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`fig-checker relative h-[18px] w-[18px] shrink-0 overflow-hidden border border-white/20 ${round ? 'rounded-full' : 'rounded-[4px]'}`}
  >
    <span className="absolute inset-0" style={{ backgroundColor: hexToRgba(color || '#d9d9d9', opacity) }} />
  </button>
);

export const SimpleColorInput: React.FC<{
  color: string;
  opacity: number;
  onChange: (color: string, opacity: number) => void;
}> = ({ color, opacity, onChange }) => {
  const [hex, setHex] = useState(color.replace('#', '').toUpperCase());
  useEffect(() => setHex(color.replace('#', '').toUpperCase()), [color]);
  return (
    <div className="flex h-[26px] flex-1 items-center gap-1.5 rounded-[5px] bg-[var(--fig-input)] px-1.5 border border-transparent hover:border-[var(--fig-border-strong)] focus-within:border-[var(--fig-accent)]">
      <label className="fig-checker relative h-4 w-4 shrink-0 cursor-pointer overflow-hidden rounded-[3px] border border-white/20">
        <span className="absolute inset-0" style={{ backgroundColor: hexToRgba(color, opacity) }} />
        <input
          type="color"
          value={color}
          onChange={(e) => onChange(e.target.value, opacity)}
          className="sr-only"
        />
      </label>
      <input
        type="text"
        value={hex}
        onChange={(e) => {
          const clean = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
          setHex(clean.toUpperCase());
          if (clean.length === 6) onChange(`#${clean}`, opacity);
        }}
        className="w-full min-w-0 bg-transparent font-mono text-[11px] text-[var(--fig-text)] outline-none"
      />
      <span className="text-[10px] text-[var(--fig-text-muted)] tabular-nums shrink-0">
        {Math.round(opacity * 100)}%
      </span>
    </div>
  );
};
