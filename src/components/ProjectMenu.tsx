import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight } from 'lucide-react';

export interface ProjectMenuProps {
  anchorRect: DOMRect;
  colorProfile: 'srgb' | 'display-p3';
  onShowVersionHistory: () => void;
  onOpenLibraryAssets: () => void;
  onPublishLibrary: () => void;
  onOpenPlugins: () => void;
  onExport: () => void;
  onCreateBranch: () => void;
  onChangeColorProfile: (profile: 'srgb' | 'display-p3') => void;
  onDuplicateToDrafts: () => void;
  onRename: () => void;
  onMoveFile: () => void;
  onRestoreDefaultThumbnail: () => void;
  onClose: () => void;
}

export const ProjectMenu: React.FC<ProjectMenuProps> = ({
  anchorRect,
  colorProfile,
  onShowVersionHistory,
  onOpenLibraryAssets,
  onPublishLibrary,
  onOpenPlugins,
  onExport,
  onCreateBranch,
  onChangeColorProfile,
  onDuplicateToDrafts,
  onRename,
  onMoveFile,
  onRestoreDefaultThumbnail,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [subMenu, setSubMenu] = useState<'library' | 'profile' | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: anchorRect.left,
    top: anchorRect.bottom + 6,
  });
  const [subPos, setSubPos] = useState<{ left: number; top: number }>({
    left: anchorRect.left + 232,
    top: anchorRect.bottom + 40,
  });

  useLayoutEffect(() => {
    const update = () => {
      const el = menuRef.current;
      const w = el?.offsetWidth || 236;
      const h = el?.offsetHeight || 340;
      const left = Math.max(8, Math.min(anchorRect.left, window.innerWidth - w - 8));
      const top = Math.max(8, Math.min(anchorRect.bottom + 6, window.innerHeight - h - 8));
      setPos({ left, top });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [anchorRect]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (menuRef.current?.contains(target)) return;
      if (target.closest?.('[data-project-submenu="true"]')) return;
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

  const openSubMenu = (key: 'library' | 'profile', btn: HTMLElement) => {
    const rect = btn.getBoundingClientRect();
    const subW = 216;
    const subH = key === 'library' ? 120 : 88;
    const preferRight = rect.right + 4 + subW <= window.innerWidth - 8;
    const left = preferRight ? rect.right + 4 : Math.max(8, rect.left - subW - 4);
    const top = Math.max(8, Math.min(rect.top - 4, window.innerHeight - subH - 8));
    setSubPos({ left, top });
    setSubMenu(key);
  };

  const itemCls =
    'flex w-full items-center justify-between rounded-[6px] px-3 py-[6px] text-left text-[12px] font-medium text-[#f0f0f0] transition-colors hover:bg-[#0d99ff] hover:text-white';

  return createPortal(
    <>
      <div
        ref={menuRef}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ position: 'fixed', left: pos.left, top: pos.top, maxHeight: 'calc(100vh - 16px)', zIndex: 270 }}
        className="fig-pop-in fig-popover w-[236px] overflow-y-auto fig-scroll rounded-[12px] border border-white/[0.12] bg-[#222222] p-1.5 text-white shadow-[0_18px_46px_rgba(0,0,0,0.68)]"
      >
        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onShowVersionHistory();
            onClose();
          }}
          className={itemCls}
        >
          <span>Show version history</span>
        </button>

        <button
          type="button"
          onMouseEnter={(e) => openSubMenu('library', e.currentTarget)}
          onClick={(e) => openSubMenu('library', e.currentTarget)}
          className={`${itemCls} ${subMenu === 'library' ? 'bg-white/[0.1]' : ''}`}
        >
          <span>Library</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-75" />
        </button>

        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onExport();
            onClose();
          }}
          className={itemCls}
        >
          <span>Export...</span>
          <span className="font-mono text-[10.5px] opacity-70">Ctrl+Shift+E</span>
        </button>

        <div className="my-1.5 border-t border-white/[0.1]" />

        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onCreateBranch();
            onClose();
          }}
          className={itemCls}
        >
          <span>Create branch...</span>
        </button>

        <div className="my-1.5 border-t border-white/[0.1]" />

        <button
          type="button"
          onMouseEnter={(e) => openSubMenu('profile', e.currentTarget)}
          onClick={(e) => openSubMenu('profile', e.currentTarget)}
          className={`${itemCls} ${subMenu === 'profile' ? 'bg-white/[0.1]' : ''}`}
        >
          <span>File color profile</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-75" />
        </button>

        <div className="my-1.5 border-t border-white/[0.1]" />

        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onDuplicateToDrafts();
            onClose();
          }}
          className={itemCls}
        >
          <span>Duplicate to your drafts</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onRename();
            onClose();
          }}
          className={itemCls}
        >
          <span>Rename</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onMoveFile();
            onClose();
          }}
          className={itemCls}
        >
          <span>Move file...</span>
        </button>

        <div className="my-1.5 border-t border-white/[0.1]" />

        <button
          type="button"
          onMouseEnter={() => setSubMenu(null)}
          onClick={() => {
            onRestoreDefaultThumbnail();
            onClose();
          }}
          className={itemCls}
        >
          <span>Restore default thumbnail</span>
        </button>
      </div>

      {subMenu === 'library' && (
        <div
          data-project-submenu="true"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ position: 'fixed', left: subPos.left, top: subPos.top, zIndex: 275 }}
          className="fig-pop-in w-[216px] rounded-[10px] border border-white/[0.12] bg-[#222222] p-1.5 text-white shadow-[0_16px_40px_rgba(0,0,0,0.68)]"
        >
          <button
            type="button"
            onClick={() => {
              onOpenLibraryAssets();
              onClose();
            }}
            className={itemCls}
          >
            <span>Open library & assets</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onPublishLibrary();
              onClose();
            }}
            className={itemCls}
          >
            <span>Publish library…</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenPlugins();
              onClose();
            }}
            className={itemCls}
          >
            <span>Manage plugins…</span>
          </button>
        </div>
      )}

      {subMenu === 'profile' && (
        <div
          data-project-submenu="true"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ position: 'fixed', left: subPos.left, top: subPos.top, zIndex: 275 }}
          className="fig-pop-in w-[216px] rounded-[10px] border border-white/[0.12] bg-[#222222] p-1.5 text-white shadow-[0_16px_40px_rgba(0,0,0,0.68)]"
        >
          <button
            type="button"
            onClick={() => {
              onChangeColorProfile('srgb');
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <Check className={`h-3.5 w-3.5 ${colorProfile === 'srgb' ? 'opacity-100' : 'opacity-0'}`} />
              sRGB (Default)
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeColorProfile('display-p3');
              onClose();
            }}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <Check className={`h-3.5 w-3.5 ${colorProfile === 'display-p3' ? 'opacity-100' : 'opacity-0'}`} />
              Display P3
            </span>
          </button>
        </div>
      )}
    </>,
    document.body
  );
};
