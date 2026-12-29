import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FolderPlus, Trash2, Unlink, X } from 'lucide-react';
import { ColorStyle } from '../types/figma';
import { hexToRgba } from '../utils/geometry';
import { DEFAULT_STYLE_GROUP, getStyleGroup } from '../utils/styles';
import { ModernSelect } from './ModernSelect';

interface StyleEditorPopoverProps {
  style: ColorStyle;
  existingGroups: string[];
  rightOffset?: number;
  leftOffset?: number;
  side?: 'left' | 'right';
  onSave: (updated: ColorStyle) => void;
  onDelete: (styleId: string) => void;
  onClose: () => void;
}

export const StyleEditorPopover: React.FC<StyleEditorPopoverProps> = ({
  style,
  existingGroups,
  rightOffset = 298,
  leftOffset = 314,
  side = 'right',
  onSave,
  onDelete,
  onClose,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(style.name);
  const [group, setGroup] = useState(getStyleGroup(style));
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [description, setDescription] = useState(style.description || '');
  const [color, setColor] = useState(style.color);
  const [opacity, setOpacity] = useState(Math.round(style.opacity * 100));
  const [safeTop, setSafeTop] = useState(112);

  useLayoutEffect(() => {
    const update = () => {
      const h = ref.current?.offsetHeight || 420;
      setSafeTop(Math.max(12, Math.min(112, window.innerHeight - h - 12)));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [creatingGroup]);

  useEffect(() => {
    setName(style.name);
    setGroup(getStyleGroup(style));
    setDescription(style.description || '');
    setColor(style.color);
    setOpacity(Math.round(style.opacity * 100));
  }, [style]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      // Don't close when interacting with a ModernSelect portal menu
      if (ref.current?.contains(target)) return;
      if ((target as HTMLElement)?.closest?.('[class*="fig-pop-in"]')) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const allGroups = Array.from(new Set([...existingGroups, group, DEFAULT_STYLE_GROUP]));

  const commit = (override?: Partial<ColorStyle>) => {
    const nextGroup = (override?.group ?? group).trim() || DEFAULT_STYLE_GROUP;
    const nextColor = override?.color ?? color;
    const nextOpacity = override?.opacity ?? Math.max(0, Math.min(100, opacity)) / 100;
    const nextName = (override?.name ?? name).trim() || style.name;
    onSave({
      ...style,
      name: nextName,
      group: nextGroup,
      description: (override?.description ?? description).trim(),
      color: nextColor,
      opacity: nextOpacity,
    });
  };

  return createPortal(
    <div
      ref={ref}
      onMouseDown={(e) => e.stopPropagation()}
      style={
        side === 'right'
          ? { position: 'fixed', right: Math.max(12, Math.min(rightOffset, window.innerWidth - 276)), top: safeTop, maxHeight: 'calc(100vh - 24px)', zIndex: 260 }
          : { position: 'fixed', left: Math.max(12, Math.min(leftOffset, window.innerWidth - 276)), top: safeTop, maxHeight: 'calc(100vh - 24px)', zIndex: 260 }
      }
      className="fig-pop-in w-[264px] overflow-y-auto fig-scroll rounded-[12px] border border-white/[0.12] bg-[#2c2c2c] text-white shadow-[0_20px_48px_rgba(0,0,0,0.65)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
        <span className="text-[12px] font-semibold text-white">Edit style</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Unlink & remove style"
            onClick={() => {
              onDelete(style.id);
              onClose();
            }}
            className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#9e9e9e] hover:bg-red-500/20 hover:text-red-400 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#9e9e9e] hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Form */}
      <div className="space-y-3.5 p-4">
        <div className="space-y-1.5">
          <label className="text-[10.5px] font-medium text-[#a3a3a3]">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => commit()}
            placeholder="e.g. Primary 500"
            className="h-[30px] w-full rounded-[6px] border border-white/[0.08] bg-[#383838] px-2.5 text-[11.5px] text-white outline-none focus:border-[#0d99ff]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10.5px] font-medium text-[#a3a3a3]">Category / Folder</label>
            <button
              type="button"
              onClick={() => setCreatingGroup((v) => !v)}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-[#0d99ff] hover:bg-[#0d99ff]/15"
            >
              <FolderPlus className="h-3 w-3" />
              New
            </button>
          </div>
          {creatingGroup ? (
            <div className="flex items-center gap-1.5">
              <input
                autoFocus
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Folder name (e.g. Brand)"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newGroupName.trim()) {
                    const g = newGroupName.trim();
                    setGroup(g);
                    setCreatingGroup(false);
                    setNewGroupName('');
                    commit({ group: g });
                  }
                }}
                className="h-[28px] flex-1 rounded-[6px] border border-[#0d99ff] bg-[#383838] px-2 text-[11px] text-white outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newGroupName.trim()) return;
                  const g = newGroupName.trim();
                  setGroup(g);
                  setCreatingGroup(false);
                  setNewGroupName('');
                  commit({ group: g });
                }}
                className="h-[28px] rounded-[6px] bg-[#0d99ff] px-2.5 text-[11px] font-medium text-white hover:bg-[#007be5]"
              >
                Add
              </button>
            </div>
          ) : (
            <ModernSelect
              value={group}
              options={allGroups.map((g) => ({ value: g, label: g }))}
              onChange={(val) => {
                setGroup(val);
                commit({ group: val });
              }}
              menuMinWidth={228}
            />
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-[10.5px] font-medium text-[#a3a3a3]">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => commit()}
            placeholder="How to use this style…"
            className="w-full resize-none rounded-[6px] border border-white/[0.08] bg-[#383838] px-2.5 py-2 text-[11px] text-white outline-none focus:border-[#0d99ff]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10.5px] font-medium text-[#a3a3a3]">Properties</label>
          <div className="flex h-[32px] items-center overflow-hidden rounded-[7px] border border-white/[0.08] bg-[#383838]">
            <label className="flex flex-1 cursor-pointer items-center gap-2 px-2">
              <span className="fig-checker relative h-[18px] w-[18px] shrink-0 overflow-hidden rounded-[3px] border border-white/20">
                <span className="absolute inset-0" style={{ backgroundColor: hexToRgba(color, opacity / 100) }} />
              </span>
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  commit({ color: e.target.value });
                }}
                className="sr-only"
              />
              <span className="font-mono text-[11.5px] font-medium uppercase text-white">
                {color.replace('#', '')}
              </span>
            </label>
            <div className="h-full w-px bg-white/[0.08]" />
            <div className="flex w-[60px] items-center justify-between px-2">
              <input
                type="text"
                value={opacity}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  if (!Number.isNaN(n)) {
                    const clamped = Math.max(0, Math.min(100, n));
                    setOpacity(clamped);
                    commit({ opacity: clamped / 100 });
                  }
                }}
                className="w-full bg-transparent text-right font-mono text-[11px] text-white outline-none tabular-nums"
              />
              <span className="ml-0.5 text-[10px] text-[#9e9e9e]">%</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onDelete(style.id);
              onClose();
            }}
            title="Unlink from all layers and remove from Styles"
            className="flex h-[30px] flex-1 items-center justify-center gap-1.5 rounded-[7px] border border-red-500/30 bg-red-500/10 text-[11px] font-medium text-red-300 hover:bg-red-500/20 transition-colors"
          >
            <Unlink className="h-3 w-3" />
            Unlink & remove
          </button>
          <button
            type="button"
            onClick={() => {
              commit();
              onClose();
            }}
            className="flex h-[30px] w-[74px] items-center justify-center rounded-[7px] bg-[#0d99ff] text-[11.5px] font-semibold text-white hover:bg-[#007be5] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
