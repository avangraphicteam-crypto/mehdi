import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  History,
  Home,
  Link2,
  Lock,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  Unlink,
  Unlock,
  Upload,
} from 'lucide-react';
import { CanvasNode, ColorStyle, CommunityPlugin, DesignVariable, FigmaDocument, SyncStatus } from '../types/figma';
import { getChildrenSorted } from '../utils/geometry';
import { getStyleDisplayName, groupColorStyles, listStyleGroups } from '../utils/styles';
import {
  FigAutoLayoutIcon,
  FigComponentIcon,
  FigComponentSetIcon,
  FigConnectorIcon,
  FigEllipseIcon,
  FigFolderIcon,
  FigFrameIcon,
  FigGroupIcon,
  FigLineIcon,
  FigMonoLogo,
  FigPenIcon,
  FigPluginsIcon,
  FigRectIcon,
  FigSectionIcon,
  FigTextIcon,
  FigUnionIcon,
  FigVariableIcon,
} from './FigmaIcons';
import { ModernSelect } from './ModernSelect';
import { ProjectMenu } from './ProjectMenu';
import { CreateBranchModal, ExportModal, MoveFileModal } from './ProjectModals';
import { PWAInstallButton } from './PWAInstallButton';
import { StyleEditorPopover } from './StyleEditorPopover';

interface LeftPanelProps {
  doc: FigmaDocument;
  activePageId: string;
  selectedIds: string[];
  width: number;
  syncStatus: SyncStatus;
  theme: 'dark' | 'light';
  showRulers: boolean;
  showPixelGrid: boolean;
  snapToObjects: boolean;
  outlineMode: boolean;
  installedPlugins: CommunityPlugin[];
  onResize: (width: number) => void;
  onClosePanel: () => void;
  onBackHome: () => void;
  onRenameDoc: (name: string) => void;
  onUpdateDocMeta: (patch: Partial<Pick<FigmaDocument, 'folder' | 'colorProfile' | 'thumbnailDataUrl'>>) => void;
  onDuplicateDoc: () => void;
  onCreateBranch: (branchName: string) => void;
  onPublishLibrary: () => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onRenamePage: (pageId: string, name: string) => void;
  onDuplicatePage: (pageId: string) => void;
  onReorderPage: (draggedPageId: string, targetPageId: string, position: 'before' | 'after') => void;
  onDeletePage: (pageId: string) => void;
  onCopyPageLink: (pageId: string) => void;
  onSelectNode: (id: string, multi: boolean) => void;
  onDeselectAll?: () => void;
  onUpdateNode: (id: string, patch: Partial<CanvasNode>) => void;
  onReorderNode: (draggedId: string, targetId: string) => void;
  onInsertComponent: (componentId: string) => void;
  onAddColorStyle: () => void;
  onUpdateColorStyle: (style: ColorStyle) => void;
  onReorderColorStyle: (draggedIds: string[], targetId: string, position: 'before' | 'after') => void;
  onDeleteColorStyle: (id: string) => void;
  onAddVariable: (v: DesignVariable) => void;
  onDeleteVariable: (id: string) => void;
  onApplyVariableToSelected: (v: DesignVariable) => void;
  onToggleTheme: () => void;
  onToggleRulers: () => void;
  onTogglePixelGrid: () => void;
  onToggleSnap: () => void;
  onToggleOutline: () => void;
  onOpenCommandPalette: () => void;
  onOpenVersions: () => void;
  onOpenPlugins: () => void;
  onRunPlugin: (plugin: CommunityPlugin) => void;
  onOpenShortcuts: () => void;
  onExportJson: () => void;
  onImportFile: () => void;
  onExportPage: (format?: 'png' | 'jpg' | 'svg' | 'webp', scale?: 1 | 2 | 3) => void;
}

function getLayerIcon(node: CanvasNode) {
  if (node.type === 'component-set') {
    return <FigComponentSetIcon size={13} className="text-[#9747ff]" />;
  }
  if (node.type === 'component' || node.type === 'instance') {
    return <FigComponentIcon size={13} className="text-[#9747ff]" />;
  }
  if (node.type === 'boolean') {
    return <FigUnionIcon size={12} className="text-[#b3b3b3]" />;
  }
  if (node.autoLayout?.enabled) {
    return <FigAutoLayoutIcon size={13} dir={node.autoLayout.direction} />;
  }
  switch (node.type) {
    case 'frame': return <FigFrameIcon size={13} />;
    case 'section': return <FigSectionIcon size={13} />;
    case 'group': return <FigGroupIcon size={13} />;
    case 'ellipse': return <FigEllipseIcon size={13} />;
    case 'line':
    case 'arrow': return <FigLineIcon size={13} />;
    case 'connector': return <FigConnectorIcon size={13} className="text-[#0d99ff]" />;
    case 'text': return <FigTextIcon size={13} />;
    case 'vector': return <FigPenIcon size={13} />;
    default: return <FigRectIcon size={13} />;
  }
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  doc,
  activePageId,
  selectedIds,
  width,
  syncStatus,
  theme,
  showRulers,
  showPixelGrid,
  snapToObjects,
  outlineMode,
  installedPlugins,
  onResize,
  onClosePanel,
  onBackHome,
  onRenameDoc,
  onUpdateDocMeta,
  onDuplicateDoc,
  onCreateBranch,
  onPublishLibrary,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDuplicatePage,
  onReorderPage,
  onDeletePage,
  onCopyPageLink,
  onSelectNode,
  onDeselectAll,
  onUpdateNode,
  onReorderNode,
  onInsertComponent,
  onAddColorStyle,
  onUpdateColorStyle,
  onReorderColorStyle,
  onDeleteColorStyle,
  onAddVariable,
  onDeleteVariable,
  onApplyVariableToSelected,
  onToggleTheme,
  onToggleRulers,
  onTogglePixelGrid,
  onToggleSnap,
  onToggleOutline,
  onOpenCommandPalette,
  onOpenVersions,
  onOpenPlugins,
  onRunPlugin,
  onOpenShortcuts,
  onExportJson,
  onImportFile,
  onExportPage,
}) => {
  const [railTab, setRailTab] = useState<'file' | 'assets' | 'tools' | 'variables'>('file');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showPageSearch, setShowPageSearch] = useState(false);
  const [pageQuery, setPageQuery] = useState('');
  const [showLayerSearch, setShowLayerSearch] = useState(false);
  const [layerQuery, setLayerQuery] = useState('');
  const [editingDocName, setEditingDocName] = useState(false);
  const [docNameDraft, setDocNameDraft] = useState(doc.name);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [newVarName, setNewVarName] = useState('');
  const [newVarColor, setNewVarColor] = useState('#0d99ff');
  const [editingStyle, setEditingStyle] = useState<ColorStyle | null>(null);
  const [collapsedStyleGroups, setCollapsedStyleGroups] = useState<Record<string, boolean>>({});
  const [selectedStyleIds, setSelectedStyleIds] = useState<string[]>([]);
  const [lastSelectedStyleId, setLastSelectedStyleId] = useState<string | null>(null);
  const [projectMenuRect, setProjectMenuRect] = useState<DOMRect | null>(null);
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [pageMenu, setPageMenu] = useState<{ pageId: string; rect: DOMRect } | null>(null);
  const [dragPageId, setDragPageId] = useState<string | null>(null);
  const [pageDropTarget, setPageDropTarget] = useState<{ id: string; position: 'before' | 'after' } | null>(null);
  const [dragStyleIds, setDragStyleIds] = useState<string[]>([]);
  const [styleDropTarget, setStyleDropTarget] = useState<
    { kind: 'style'; id: string; position: 'before' | 'after' } | { kind: 'group'; group: string } | null
  >(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pageMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDocNameDraft(doc.name), [doc.name]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false);
      if (pageMenuRef.current && !pageMenuRef.current.contains(target)) setPageMenu(null);
      if (selectedStyleIds.length > 0) {
        if (
          target.closest?.('[data-style-row="true"]') ||
          target.closest?.('[data-style-bulk="true"]') ||
          target.closest?.('[class*="fig-pop-in"]')
        ) {
          return;
        }
        setSelectedStyleIds([]);
        setLastSelectedStyleId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPageMenu(null);
        setSelectedStyleIds([]);
        setLastSelectedStyleId(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedStyleIds.length]);

  const groupedStyles = useMemo(() => groupColorStyles(doc.colorStyles), [doc.colorStyles]);
  const existingGroups = useMemo(() => listStyleGroups(doc.colorStyles), [doc.colorStyles]);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(248, Math.min(480, startW + (ev.clientX - startX)));
      onResize(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const components = Object.values(doc.nodes).filter((n) => n.type === 'component');
  const topNodes = getChildrenSorted(null, activePageId, doc.nodes).reverse();
  const lq = layerQuery.trim().toLowerCase();
  const pq = pageQuery.trim().toLowerCase();
  const variables = doc.variables || [];

  const renderLayerRow = (node: CanvasNode, depth: number): React.ReactNode => {
    const children = getChildrenSorted(node.id, activePageId, doc.nodes).reverse();
    const hasChildren = children.length > 0;
    const isSelected = selectedIds.includes(node.id);
    const isComp = node.type === 'component' || node.type === 'instance';
    const matches = !lq || node.name.toLowerCase().includes(lq) || (node.text && node.text.toLowerCase().includes(lq));

    return (
      <React.Fragment key={node.id}>
        {matches && (
          <div
            draggable
            onDragStart={() => setDraggedId(node.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (draggedId && draggedId !== node.id) onReorderNode(draggedId, node.id);
              setDraggedId(null);
            }}
            onClick={(e) => onSelectNode(node.id, e.shiftKey || e.metaKey || e.ctrlKey)}
            onDoubleClick={() => setEditingNodeId(node.id)}
            style={{ paddingLeft: 10 + depth * 15 }}
            className={`group flex h-[30px] cursor-default items-center gap-2 pr-3 text-[11.5px] transition-colors ${
              isSelected
                ? 'bg-[#394b72] text-white font-medium'
                : 'text-[#d4d4d4] hover:bg-white/[0.06] hover:text-white'
            } ${!node.visible ? 'opacity-45' : ''}`}
          >
            {hasChildren ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateNode(node.id, { isExpanded: node.isExpanded === false ? true : false });
                }}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-white/10 text-[#9e9e9e]"
              >
                {node.isExpanded === false ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <span className={isComp ? 'text-[#b587ff]' : 'text-[#a3a3a3]'}>{getLayerIcon(node)}</span>

            {editingNodeId === node.id ? (
              <input
                autoFocus
                defaultValue={node.name}
                onClick={(e) => e.stopPropagation()}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v) onUpdateNode(node.id, { name: v });
                  setEditingNodeId(null);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  if (e.key === 'Escape') setEditingNodeId(null);
                }}
                className="min-w-0 flex-1 rounded bg-[#383838] px-1.5 py-0.5 text-[11px] text-white outline-none ring-1 ring-[#0d99ff]"
              />
            ) : (
              <span className={`min-w-0 flex-1 truncate ${isComp ? 'text-[#b587ff]' : ''}`}>{node.name}</span>
            )}

            <div className="hidden items-center gap-1 group-hover:flex">
              <button
                title={node.locked ? 'Unlock' : 'Lock'}
                onClick={(e) => { e.stopPropagation(); onUpdateNode(node.id, { locked: !node.locked }); }}
                className="rounded p-0.5 text-[#a3a3a3] hover:text-white"
              >
                {node.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              </button>
              <button
                title={node.visible ? 'Hide' : 'Show'}
                onClick={(e) => { e.stopPropagation(); onUpdateNode(node.id, { visible: !node.visible }); }}
                className="rounded p-0.5 text-[#a3a3a3] hover:text-white"
              >
                {node.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
            </div>
          </div>
        )}
        {hasChildren && node.isExpanded !== false && children.map((c) => renderLayerRow(c, depth + 1))}
      </React.Fragment>
    );
  };

  const menuItem = (label: string, shortcut: string | undefined, icon: React.ReactNode, onClick: () => void) => (
    <button
      onClick={() => { onClick(); setMenuOpen(false); }}
      className="flex w-full items-center justify-between rounded-[6px] px-3 py-1.5 text-left text-[12px] text-[#e5e5e5] hover:bg-[#0d99ff] hover:text-white transition-colors"
    >
      <span className="flex items-center gap-2.5">{icon}{label}</span>
      {shortcut && <span className="font-mono text-[10px] opacity-60">{shortcut}</span>}
    </button>
  );

  const railBtn = (id: typeof railTab, label: string, icon: React.ReactNode) => {
    const active = railTab === id;
    return (
      <button
        onClick={() => setRailTab(id)}
        className="flex w-full flex-col items-center gap-1 py-2.5 transition-colors"
      >
        <div
          className={`flex h-[32px] w-[32px] items-center justify-center rounded-[8px] transition-colors ${
            active ? 'bg-[#0d99ff]/20 text-[#0d99ff]' : 'text-[#b3b3b3] hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          {icon}
        </div>
        <span className={`text-[9.5px] font-medium ${active ? 'text-[#0d99ff]' : 'text-[#9e9e9e]'}`}>
          {label}
        </span>
      </button>
    );
  };

  return (
    <>
      <aside
        style={{ width }}
        className="fixed left-0 top-0 bottom-0 z-30 flex border-r border-white/[0.08] bg-[#2c2c2c] text-white"
      >
        {/* Right-edge Resize Handle */}
        <div
          onPointerDown={startResize}
          title="Drag to resize panel"
          className="group absolute right-0 top-0 bottom-0 z-40 w-[5px] translate-x-1/2 cursor-col-resize"
        >
          <div className="mx-auto h-full w-[2px] bg-transparent transition-colors group-hover:bg-[#0d99ff]" />
        </div>

        <div className="flex h-full w-full flex-col">
          {/* Top bar */}
          <div className="flex h-[50px] shrink-0 items-center justify-between border-b border-white/[0.08] px-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div ref={menuRef} className="relative">
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  title="Main menu"
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-white hover:bg-white/[0.08]"
                >
                  <FigMonoLogo size={16} />
                </button>
                {menuOpen && (
                  <div className="fig-pop-in fig-popover fixed left-3 top-[52px] z-[180] w-[252px] overflow-hidden rounded-[12px] border border-white/[0.12] bg-[#242424]/95 p-1.5 backdrop-blur-md">
                    {menuItem('Back to files', '', <Home className="h-3.5 w-3.5" />, onBackHome)}
                    {menuItem('Quick actions…', '⌘K', <Search className="h-3.5 w-3.5" />, onOpenCommandPalette)}
                    {menuItem('Plugins & Community…', '', <FigPluginsIcon size={14} />, onOpenPlugins)}
                    <div className="my-1.5 border-t border-white/[0.08]" />
                    {menuItem('Import .fig.json / image', '', <Upload className="h-3.5 w-3.5" />, onImportFile)}
                    {menuItem('Save local copy (.fig.json)', '', <Download className="h-3.5 w-3.5" />, onExportJson)}
                    {menuItem('Export current page (PNG)', '', <Download className="h-3.5 w-3.5" />, onExportPage)}
                    {menuItem('Version history', '', <History className="h-3.5 w-3.5" />, onOpenVersions)}
                    <div className="my-1.5 border-t border-white/[0.08]" />
                    {menuItem(showRulers ? 'Hide rulers' : 'Show rulers', '⇧R', <SlidersHorizontal className="h-3.5 w-3.5" />, onToggleRulers)}
                    {menuItem(showPixelGrid ? 'Hide pixel grid' : 'Show pixel grid', '', <FigRectIcon size={14} />, onTogglePixelGrid)}
                    {menuItem(snapToObjects ? 'Disable snapping' : 'Enable snapping', '', <FigFrameIcon size={14} />, onToggleSnap)}
                    {menuItem(outlineMode ? 'Exit outline mode' : 'Outline mode', '⌘Y', <FigRectIcon size={14} />, onToggleOutline)}
                    <div className="my-1.5 border-t border-white/[0.08]" />
                    {menuItem('Keyboard shortcuts', '?', <SlidersHorizontal className="h-3.5 w-3.5" />, onOpenShortcuts)}
                    {menuItem(theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme', '', theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />, onToggleTheme)}
                    <PWAInstallButton variant="menu" onAction={() => setMenuOpen(false)} />
                  </div>
                )}
              </div>

              {editingDocName ? (
                <input
                  autoFocus
                  value={docNameDraft}
                  onChange={(e) => setDocNameDraft(e.target.value)}
                  onBlur={() => {
                    if (docNameDraft.trim()) onRenameDoc(docNameDraft.trim());
                    setEditingDocName(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') { setDocNameDraft(doc.name); setEditingDocName(false); }
                  }}
                  className="w-36 rounded bg-[#383838] px-1.5 py-0.5 text-[12px] font-semibold text-white outline-none ring-1 ring-[#0d99ff]"
                />
              ) : (
                <button
                  onClick={(e) => setProjectMenuRect(e.currentTarget.getBoundingClientRect())}
                  onDoubleClick={() => {
                    setProjectMenuRect(null);
                    setEditingDocName(true);
                  }}
                  className={`flex items-center gap-1 rounded-[6px] px-1.5 py-1 truncate text-[12.5px] font-semibold text-white transition-colors hover:bg-white/[0.08] ${
                    projectMenuRect ? 'bg-[#394b72]' : ''
                  }`}
                  title={syncStatus === 'offline' ? 'Offline · Local' : 'Project menu'}
                >
                  <span className="truncate">{doc.name}</span>
                  <ChevronDown className="h-3 w-3 shrink-0 text-[#9e9e9e]" />
                </button>
              )}
            </div>

            <button
              onClick={onClosePanel}
              title="Minimize UI (⌘\)"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Body: 54px Icon Rail + Content Pane */}
          <div className="flex min-h-0 flex-1">
            <div className="flex w-[54px] shrink-0 flex-col items-center border-r border-white/[0.08] pt-1.5">
              {railBtn('file', 'File', <FileText className="h-4 w-4 stroke-[1.4]" />)}
              {railBtn('assets', 'Assets', <FigComponentIcon size={16} />)}
              {railBtn('tools', 'Tools', <FigPluginsIcon size={16} />)}
              {railBtn('variables', 'Variables', <FigVariableIcon size={16} />)}
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              {railTab === 'file' && (
                <>
                  {/* Pages Section */}
                  <div className="border-b border-white/[0.08] py-3">
                    <div className="flex items-center justify-between px-4 pb-2">
                      <span className="text-[11.5px] font-semibold text-white">Pages</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setShowPageSearch((v) => !v)}
                          title="Search pages"
                          className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
                        >
                          <Search className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={onAddPage}
                          title="Add page"
                          className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {showPageSearch && (
                      <div className="px-3.5 pb-2">
                        <input
                          autoFocus
                          value={pageQuery}
                          onChange={(e) => setPageQuery(e.target.value)}
                          placeholder="Filter pages…"
                          className="h-[28px] w-full rounded-[6px] border border-white/[0.08] bg-[#383838] px-2.5 text-[11px] text-white outline-none focus:border-[#0d99ff]"
                        />
                      </div>
                    )}
                    <div className="max-h-[210px] overflow-y-auto fig-scroll px-2 space-y-0.5">
                      {doc.pages
                        .filter((p) => !pq || p.name.toLowerCase().includes(pq))
                        .map((p) => {
                          const isDragging = dragPageId === p.id;
                          const dropPos = pageDropTarget?.id === p.id ? pageDropTarget.position : null;
                          return (
                            <div
                              key={p.id}
                              draggable={editingPageId !== p.id}
                              onDragStart={(e) => {
                                setDragPageId(p.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', p.id);
                              }}
                              onDragOver={(e) => {
                                if (!dragPageId || dragPageId === p.id) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                const rect = e.currentTarget.getBoundingClientRect();
                                const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                                if (pageDropTarget?.id !== p.id || pageDropTarget?.position !== position) {
                                  setPageDropTarget({ id: p.id, position });
                                }
                              }}
                              onDragLeave={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                  setPageDropTarget((cur) => (cur?.id === p.id ? null : cur));
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                if (dragPageId && dragPageId !== p.id && dropPos) {
                                  onReorderPage(dragPageId, p.id, dropPos);
                                }
                                setDragPageId(null);
                                setPageDropTarget(null);
                              }}
                              onDragEnd={() => {
                                setDragPageId(null);
                                setPageDropTarget(null);
                              }}
                              onClick={() => onSelectPage(p.id)}
                              onDoubleClick={() => setEditingPageId(p.id)}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setPageMenu({
                                  pageId: p.id,
                                  rect: { left: e.clientX, top: e.clientY, right: e.clientX, bottom: e.clientY, width: 0, height: 0, x: e.clientX, y: e.clientY, toJSON: () => {} } as DOMRect,
                                });
                              }}
                              className={`group relative flex h-[30px] cursor-default select-none items-center justify-between rounded-[6px] px-2.5 text-[11.5px] transition-colors ${
                                p.id === activePageId
                                  ? 'bg-[#383838] font-medium text-white'
                                  : 'text-[#d4d4d4] hover:bg-white/[0.05]'
                              } ${isDragging ? 'opacity-40' : ''}`}
                            >
                              {dropPos === 'before' && (
                                <div className="pointer-events-none absolute -top-[2px] left-1 right-1 z-10 flex items-center">
                                  <span className="h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-[#0d99ff] bg-[#2c2c2c]" />
                                  <span className="h-[2px] flex-1 bg-[#0d99ff]" />
                                </div>
                              )}
                              {dropPos === 'after' && (
                                <div className="pointer-events-none absolute -bottom-[2px] left-1 right-1 z-10 flex items-center">
                                  <span className="h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-[#0d99ff] bg-[#2c2c2c]" />
                                  <span className="h-[2px] flex-1 bg-[#0d99ff]" />
                                </div>
                              )}
                              {editingPageId === p.id ? (
                                <input
                                  autoFocus
                                  defaultValue={p.name}
                                  onClick={(e) => e.stopPropagation()}
                                  onBlur={(e) => {
                                    if (e.target.value.trim()) onRenamePage(p.id, e.target.value.trim());
                                    setEditingPageId(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                                    if (e.key === 'Escape') setEditingPageId(null);
                                  }}
                                  className="w-full rounded bg-[#242424] px-1.5 py-0.5 text-[11px] text-white outline-none ring-1 ring-[#0d99ff]"
                                />
                              ) : (
                                <span className="truncate">{p.name}</span>
                              )}
                              {editingPageId !== p.id && (
                                <button
                                  type="button"
                                  title="Page options"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPageMenu({ pageId: p.id, rect: e.currentTarget.getBoundingClientRect() });
                                  }}
                                  className={`rounded p-0.5 text-[#9e9e9e] hover:bg-white/[0.1] hover:text-white ${
                                    pageMenu?.pageId === p.id ? 'block text-white' : 'hidden group-hover:block'
                                  }`}
                                >
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {/* Layers Section */}
                  <div className="flex min-h-0 flex-1 flex-col pt-3">
                    <div className="flex items-center justify-between px-4 pb-2">
                      <span className="text-[11.5px] font-semibold text-white">Layers</span>
                      <button
                        onClick={() => setShowLayerSearch((v) => !v)}
                        title="Filter layers"
                        className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {showLayerSearch && (
                      <div className="px-3.5 pb-2">
                        <input
                          autoFocus
                          value={layerQuery}
                          onChange={(e) => setLayerQuery(e.target.value)}
                          placeholder="Search layers…"
                          className="h-[28px] w-full rounded-[6px] border border-white/[0.08] bg-[#383838] px-2.5 text-[11px] text-white outline-none focus:border-[#0d99ff]"
                        />
                      </div>
                    )}
                    <div
                      className="flex-1 overflow-y-auto fig-scroll pb-8"
                      onClick={(e) => {
                        if (e.target === e.currentTarget) onDeselectAll?.();
                      }}
                    >
                      {topNodes.length === 0 ? (
                        <p className="px-4 py-10 text-center text-[11px] text-[#7f7f7f]">
                          Empty page. Press <kbd className="font-mono">F</kbd> or <kbd className="font-mono">R</kbd>.
                        </p>
                      ) : (
                        topNodes.map((n) => renderLayerRow(n, 0))
                      )}
                    </div>
                  </div>
                </>
              )}

              {railTab === 'assets' && (
                <div
                  className="flex-1 overflow-y-auto fig-scroll p-4 space-y-5"
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (
                      !target.closest?.('[data-style-row="true"]') &&
                      !target.closest?.('[data-style-bulk="true"]')
                    ) {
                      setSelectedStyleIds([]);
                      setLastSelectedStyleId(null);
                    }
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11.5px] font-semibold">
                      <span>Components</span>
                      <span className="text-[#8c8c8c] tabular-nums">{components.length}</span>
                    </div>
                    {components.length === 0 ? (
                      <p className="text-[11px] leading-relaxed text-[#8c8c8c]">Select a frame and press ⌘⌥K to create a reusable component.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {components.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => onInsertComponent(c.id)}
                            className="flex flex-col items-start rounded-[8px] border border-white/[0.08] bg-[#383838] p-2.5 hover:border-[#9747ff]"
                          >
                            <div className="mb-2 flex h-12 w-full items-center justify-center rounded bg-[#242424]">
                              <FigComponentIcon size={16} className="text-[#9747ff]" />
                            </div>
                            <span className="w-full truncate text-[10.5px] font-medium text-white">{c.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold">Color Styles</span>
                      <button
                        onClick={onAddColorStyle}
                        title="Create color style"
                        className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Multi-select bulk actions bar (Shift = range, Ctrl = toggle) */}
                    {selectedStyleIds.length >= 2 && (
                      <div data-style-bulk="true" className="fig-pop-in space-y-2 rounded-[8px] border border-[#0d99ff]/40 bg-[#0d99ff]/10 p-2.5">
                        <div className="flex items-center justify-between text-[10.5px]">
                          <span className="font-semibold text-[#5bbbff]">{selectedStyleIds.length} styles selected</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStyleIds([]);
                              setLastSelectedStyleId(null);
                            }}
                            className="text-[#a3a3a3] hover:text-white"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="min-w-0 flex-1">
                            <ModernSelect
                              value=""
                              compact
                              placeholder="Move to folder…"
                              options={existingGroups.map((g) => ({ value: g, label: g }))}
                              onChange={(grp) => {
                                if (!grp) return;
                                selectedStyleIds.forEach((sid) => {
                                  const st = doc.colorStyles.find((s) => s.id === sid);
                                  if (st) onUpdateColorStyle({ ...st, group: grp });
                                });
                              }}
                            />
                          </div>
                          <button
                            type="button"
                            title="Unlink from layers and remove selected styles"
                            onClick={() => {
                              selectedStyleIds.forEach((sid) => onDeleteColorStyle(sid));
                              setSelectedStyleIds([]);
                              setLastSelectedStyleId(null);
                            }}
                            className="flex h-[26px] shrink-0 items-center gap-1 rounded-[6px] bg-red-500/15 px-2 text-[10px] font-medium text-red-400 hover:bg-red-500/25"
                          >
                            <Unlink className="h-3 w-3" />
                            Remove
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      {(() => {
                        const visibleStyleIds = groupedStyles.flatMap(({ group, items }) =>
                          collapsedStyleGroups[group] ? [] : items.map((s) => s.id)
                        );
                        const handleStyleClick = (e: React.MouseEvent, id: string) => {
                          e.stopPropagation();
                          if (e.shiftKey && lastSelectedStyleId) {
                            const a = visibleStyleIds.indexOf(lastSelectedStyleId);
                            const b = visibleStyleIds.indexOf(id);
                            if (a >= 0 && b >= 0) {
                              const range = visibleStyleIds.slice(Math.min(a, b), Math.max(a, b) + 1);
                              setSelectedStyleIds(range);
                              return;
                            }
                          }
                          if (e.ctrlKey || e.metaKey) {
                            setSelectedStyleIds((prev) =>
                              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                            );
                            setLastSelectedStyleId(id);
                            return;
                          }
                          setSelectedStyleIds([id]);
                          setLastSelectedStyleId(id);
                        };
                        return groupedStyles.map(({ group, items }) => {
                          const collapsed = !!collapsedStyleGroups[group];
                          const isGroupTarget = styleDropTarget?.kind === 'group' && styleDropTarget.group === group;
                          return (
                            <div key={group} className="space-y-1">
                              <button
                                type="button"
                                onClick={() => setCollapsedStyleGroups((c) => ({ ...c, [group]: !c[group] }))}
                                onDragOver={(e) => {
                                  if (dragStyleIds.length === 0) return;
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = 'move';
                                  if (!isGroupTarget) setStyleDropTarget({ kind: 'group', group });
                                }}
                                onDragLeave={(e) => {
                                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                    setStyleDropTarget((cur) => (cur?.kind === 'group' && cur.group === group ? null : cur));
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  if (dragStyleIds.length > 0) {
                                    dragStyleIds.forEach((sid) => {
                                      const st = doc.colorStyles.find((s) => s.id === sid);
                                      if (st) onUpdateColorStyle({ ...st, group });
                                    });
                                  }
                                  setDragStyleIds([]);
                                  setStyleDropTarget(null);
                                }}
                                className={`flex w-full items-center gap-1.5 rounded-[5px] px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
                                  isGroupTarget
                                    ? 'bg-[#0d99ff]/20 text-[#5bbbff] ring-1 ring-[#0d99ff]'
                                    : 'text-[#9e9e9e] hover:bg-white/[0.05] hover:text-white'
                                }`}
                              >
                                {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                <FigFolderIcon size={12} />
                                <span className="flex-1 truncate text-left">{group}</span>
                                <span className="font-normal tabular-nums">{isGroupTarget ? 'Drop' : items.length}</span>
                              </button>
                              {!collapsed &&
                                items.map((st) => {
                                  const isSel = selectedStyleIds.includes(st.id);
                                  const isDragging = dragStyleIds.includes(st.id);
                                  const dropPos =
                                    styleDropTarget?.kind === 'style' && styleDropTarget.id === st.id
                                      ? styleDropTarget.position
                                      : null;
                                  return (
                                    <div
                                      key={st.id}
                                      data-style-row="true"
                                      draggable
                                      onDragStart={(e) => {
                                        const ids = selectedStyleIds.includes(st.id) ? selectedStyleIds : [st.id];
                                        setDragStyleIds(ids);
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/plain', st.id);
                                      }}
                                      onDragOver={(e) => {
                                        if (dragStyleIds.length === 0 || dragStyleIds.includes(st.id)) return;
                                        e.preventDefault();
                                        e.dataTransfer.dropEffect = 'move';
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                                        if (
                                          styleDropTarget?.kind !== 'style' ||
                                          styleDropTarget.id !== st.id ||
                                          styleDropTarget.position !== position
                                        ) {
                                          setStyleDropTarget({ kind: 'style', id: st.id, position });
                                        }
                                      }}
                                      onDragLeave={(e) => {
                                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                          setStyleDropTarget((cur) =>
                                            cur?.kind === 'style' && cur.id === st.id ? null : cur
                                          );
                                        }
                                      }}
                                      onDrop={(e) => {
                                        e.preventDefault();
                                        if (dragStyleIds.length > 0 && dropPos && !dragStyleIds.includes(st.id)) {
                                          onReorderColorStyle(dragStyleIds, st.id, dropPos);
                                        }
                                        setDragStyleIds([]);
                                        setStyleDropTarget(null);
                                      }}
                                      onDragEnd={() => {
                                        setDragStyleIds([]);
                                        setStyleDropTarget(null);
                                      }}
                                      onClick={(e) => handleStyleClick(e, st.id)}
                                      className={`group relative flex cursor-pointer select-none items-center justify-between rounded-[6px] px-2 py-1.5 transition-colors ${
                                        isSel
                                          ? 'bg-[#0d99ff]/20 ring-1 ring-[#0d99ff]/60'
                                          : 'hover:bg-white/[0.06]'
                                      } ${isDragging ? 'opacity-40' : ''}`}
                                    >
                                      {dropPos === 'before' && (
                                        <div className="pointer-events-none absolute -top-[2px] left-1 right-1 z-10 flex items-center">
                                          <span className="h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-[#0d99ff] bg-[#2c2c2c]" />
                                          <span className="h-[2px] flex-1 bg-[#0d99ff]" />
                                        </div>
                                      )}
                                      {dropPos === 'after' && (
                                        <div className="pointer-events-none absolute -bottom-[2px] left-1 right-1 z-10 flex items-center">
                                          <span className="h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px] border-[#0d99ff] bg-[#2c2c2c]" />
                                          <span className="h-[2px] flex-1 bg-[#0d99ff]" />
                                        </div>
                                      )}
                                      <span className="flex min-w-0 items-center gap-2 text-[11px]">
                                        <span className="h-4 w-4 shrink-0 rounded-full border border-white/15" style={{ backgroundColor: st.color, opacity: st.opacity }} />
                                        <span className="truncate">{getStyleDisplayName(st)}</span>
                                      </span>
                                      <div className="hidden items-center gap-1 group-hover:flex">
                                        <button
                                          title="Edit style"
                                          onClick={(e) => { e.stopPropagation(); setEditingStyle(st); }}
                                          className="rounded p-0.5 text-[#a3a3a3] hover:text-white"
                                        >
                                          <SlidersHorizontal className="h-3 w-3" />
                                        </button>
                                        <button
                                          title="Unlink & remove style"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteColorStyle(st.id);
                                            setSelectedStyleIds((p) => p.filter((x) => x !== st.id));
                                            if (lastSelectedStyleId === st.id) setLastSelectedStyleId(null);
                                          }}
                                          className="rounded p-0.5 text-[#8c8c8c] hover:text-red-400"
                                        >
                                          <Unlink className="h-3 w-3" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {railTab === 'tools' && (
                <div className="flex-1 overflow-y-auto fig-scroll p-4 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold">Installed Plugins</span>
                    <button
                      onClick={onOpenPlugins}
                      className="rounded-[6px] bg-[#0d99ff] px-2.5 py-1 text-[10.5px] font-medium text-white hover:bg-[#007be5]"
                    >
                      Browse
                    </button>
                  </div>
                  {installedPlugins.length === 0 ? (
                    <p className="text-[11px] leading-relaxed text-[#8c8c8c]">No plugins installed yet. Click Browse to load plugins from figma.com.</p>
                  ) : (
                    <div className="space-y-2">
                      {installedPlugins.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => onRunPlugin(p)}
                          className="flex w-full items-center gap-2.5 rounded-[8px] bg-[#383838] p-2.5 text-left hover:bg-[#444] transition-colors"
                        >
                          <FigPluginsIcon size={15} className="text-[#0d99ff]" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-medium">{p.name}</div>
                            <div className="truncate text-[10px] text-[#9e9e9e]">{p.publisher}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    onClick={onOpenPlugins}
                    className="mt-2 w-full rounded-[7px] border border-white/[0.12] py-2 text-[11px] font-medium text-[#d4d4d4] hover:bg-white/[0.06]"
                  >
                    Open Figma Community Plugins…
                  </button>
                </div>
              )}

              {railTab === 'variables' && (
                <div className="flex-1 overflow-y-auto fig-scroll p-4 space-y-3.5">
                  <span className="block text-[11.5px] font-semibold">Local Variables</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={newVarColor}
                      onChange={(e) => setNewVarColor(e.target.value)}
                      className="h-[28px] w-[28px] shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                    <input
                      value={newVarName}
                      onChange={(e) => setNewVarName(e.target.value)}
                      placeholder="token/name"
                      className="h-[28px] min-w-0 flex-1 rounded-[6px] border border-white/[0.08] bg-[#383838] px-2.5 text-[11px] text-white outline-none focus:border-[#0d99ff]"
                    />
                    <button
                      onClick={() => {
                        if (!newVarName.trim()) return;
                        onAddVariable({
                          id: `var_${Date.now()}`,
                          name: newVarName.trim(),
                          collection: 'Theme',
                          type: 'color',
                          lightValue: newVarColor,
                          darkValue: newVarColor,
                        });
                        setNewVarName('');
                      }}
                      className="flex h-[28px] w-[28px] items-center justify-center rounded-[6px] bg-[#0d99ff] text-white hover:bg-[#007be5]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {variables.length === 0 ? (
                      <p className="text-[11px] leading-relaxed text-[#8c8c8c]">Create reusable color tokens and click any token to apply it to the selected layer.</p>
                    ) : (
                      variables.map((v) => (
                        <div key={v.id} className="group flex items-center justify-between rounded-[6px] px-2 py-1.5 hover:bg-white/[0.06]">
                          <button
                            onClick={() => onApplyVariableToSelected(v)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <span className="h-4 w-4 shrink-0 rounded border border-white/20" style={{ backgroundColor: v.lightValue }} />
                            <span className="truncate text-[11px]">{v.name}</span>
                          </button>
                          <button onClick={() => onDeleteVariable(v.id)} className="hidden text-[#8c8c8c] hover:text-red-400 group-hover:block">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {projectMenuRect && (
        <ProjectMenu
          anchorRect={projectMenuRect}
          colorProfile={doc.colorProfile || 'srgb'}
          onShowVersionHistory={onOpenVersions}
          onOpenLibraryAssets={() => setRailTab('assets')}
          onPublishLibrary={onPublishLibrary}
          onOpenPlugins={onOpenPlugins}
          onExport={() => setExportModalOpen(true)}
          onCreateBranch={() => setBranchModalOpen(true)}
          onChangeColorProfile={(profile) => onUpdateDocMeta({ colorProfile: profile })}
          onDuplicateToDrafts={onDuplicateDoc}
          onRename={() => setEditingDocName(true)}
          onMoveFile={() => setMoveModalOpen(true)}
          onRestoreDefaultThumbnail={() => onUpdateDocMeta({ thumbnailDataUrl: null })}
          onClose={() => setProjectMenuRect(null)}
        />
      )}

      {pageMenu && (() => {
        const idx = doc.pages.findIndex((p) => p.id === pageMenu.pageId);
        const pg = doc.pages[idx];
        if (!pg) return null;
        const menuW = 200;
        const menuH = 264;
        const left = Math.max(8, Math.min(pageMenu.rect.left, window.innerWidth - menuW - 8));
        const top = Math.max(8, Math.min(pageMenu.rect.bottom + 4, window.innerHeight - menuH - 8));
        const itemCls =
          'flex w-full items-center gap-2 rounded-[6px] px-2.5 py-[6px] text-left text-[11.5px] text-[#e5e5e5] transition-colors hover:bg-[#0d99ff] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#e5e5e5]';
        return createPortal(
          <div
            ref={pageMenuRef}
            onMouseDown={(e) => e.stopPropagation()}
            style={{ position: 'fixed', left, top, zIndex: 270 }}
            className="fig-pop-in w-[200px] rounded-[11px] border border-white/[0.12] bg-[#222222] p-1.5 text-white shadow-[0_18px_46px_rgba(0,0,0,0.68)]"
          >
            <button
              type="button"
              onClick={() => {
                setEditingPageId(pg.id);
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <Pencil className="h-3.5 w-3.5 opacity-80" />
              Rename page
            </button>
            <button
              type="button"
              onClick={() => {
                onDuplicatePage(pg.id);
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <Copy className="h-3.5 w-3.5 opacity-80" />
              Duplicate page
            </button>
            <button
              type="button"
              onClick={() => {
                onCopyPageLink(pg.id);
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <Link2 className="h-3.5 w-3.5 opacity-80" />
              Copy link to page
            </button>
            <div className="my-1.5 border-t border-white/[0.08]" />
            <button
              type="button"
              disabled={idx <= 0}
              onClick={() => {
                if (idx > 0) onReorderPage(pg.id, doc.pages[idx - 1].id, 'before');
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <ArrowUp className="h-3.5 w-3.5 opacity-80" />
              Move up
            </button>
            <button
              type="button"
              disabled={idx < 0 || idx >= doc.pages.length - 1}
              onClick={() => {
                if (idx < doc.pages.length - 1) onReorderPage(pg.id, doc.pages[idx + 1].id, 'after');
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <ArrowDown className="h-3.5 w-3.5 opacity-80" />
              Move down
            </button>
            <button
              type="button"
              disabled={idx <= 0}
              onClick={() => {
                if (idx > 0) onReorderPage(pg.id, doc.pages[0].id, 'before');
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <ArrowUp className="h-3.5 w-3.5 opacity-80" />
              Move to top
            </button>
            <div className="my-1.5 border-t border-white/[0.08]" />
            <button
              type="button"
              onClick={() => {
                onSelectPage(pg.id);
                onExportPage('png', 2);
                setPageMenu(null);
              }}
              className={itemCls}
            >
              <Download className="h-3.5 w-3.5 opacity-80" />
              Export page (PNG)
            </button>
            <button
              type="button"
              disabled={doc.pages.length <= 1}
              onClick={() => {
                if (doc.pages.length > 1) onDeletePage(pg.id);
                setPageMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-[6px] text-left text-[11.5px] text-red-400 transition-colors hover:bg-red-500/20 hover:text-red-300 disabled:opacity-35 disabled:hover:bg-transparent"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete page
            </button>
          </div>,
          document.body
        );
      })()}

      <CreateBranchModal
        open={branchModalOpen}
        docName={doc.name}
        onConfirm={onCreateBranch}
        onClose={() => setBranchModalOpen(false)}
      />

      <MoveFileModal
        open={moveModalOpen}
        docName={doc.name}
        currentFolder={doc.folder}
        onConfirm={(folder) => onUpdateDocMeta({ folder })}
        onClose={() => setMoveModalOpen(false)}
      />

      <ExportModal
        open={exportModalOpen}
        targetName={doc.name}
        onExportImage={(format, scale) => onExportPage(format, scale)}
        onExportJson={onExportJson}
        onClose={() => setExportModalOpen(false)}
      />

      {editingStyle && (
        <StyleEditorPopover
          style={editingStyle}
          existingGroups={existingGroups}
          leftOffset={width + 14}
          side="left"
          onSave={(updated) => {
            onUpdateColorStyle(updated);
            setEditingStyle(updated);
          }}
          onDelete={(id) => {
            onDeleteColorStyle(id);
            setEditingStyle(null);
            setSelectedStyleIds((p) => p.filter((x) => x !== id));
          }}
          onClose={() => setEditingStyle(null)}
        />
      )}
    </>
  );
};
