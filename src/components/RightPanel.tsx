import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  Droplet,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Grid,
  Headphones,
  LayoutGrid,
  Minus,
  MoreHorizontal,
  Play,
  Plus,
  Radio,
  RotateCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Type,
  Unlink,
  UserCheck,
  WrapText,
  X,
} from 'lucide-react';
import {
  BlendMode,
  BooleanOp,
  CanvasNode,
  CollaboratorPresence,
  ColorStyle,
  ComponentProperty,
  ComponentPropertyType,
  Effect,
  ExportSetting,
  FigmaDocument,
  FigmaPage,
  Fill,
  LayoutGrid as LayoutGridType,
  LineCapMarker,
  PrototypeInteraction,
  Stroke,
  ToolType,
} from '../types/figma';
import { generateCssCode, generateTailwindCode, hexToRgba } from '../utils/geometry';
import { buildExportSvg, exportNodes } from '../utils/export';
import { uid } from '../utils/seeds';
import { DEFAULT_STYLE_GROUP, getStyleDisplayName, groupColorStyles, listStyleGroups } from '../utils/styles';
import { FillPickerPopover, SimpleColorInput } from './ColorPicker';
import { LineCapPicker } from './LineCapPicker';
import {
  FigAutoLayoutIcon,
  FigBooleanPropIcon,
  FigComponentIcon,
  FigComponentSetIcon,
  FigCornerRadiusIcon,
  FigDevStatusIcon,
  FigExcludeIcon,
  FigFlattenIcon,
  FigFolderIcon,
  FigGapIcon,
  FigIndividualStrokesIcon,
  FigIntersectIcon,
  FigMaskIcon,
  FigMultipleComponentsIcon,
  FigNestedExposeIcon,
  FigOpacityIcon,
  FigPaddingHIcon,
  FigPaddingVIcon,
  FigRotationIcon,
  FigSlotPropIcon,
  FigStrokeWeightIcon,
  FigStylesGridIcon,
  FigSubtractIcon,
  FigUnionIcon,
  FigVariantIcon,
} from './FigmaIcons';
import { ModernSelect } from './ModernSelect';
import { NumericInput } from './NumericInput';
import { StyleEditorPopover } from './StyleEditorPopover';

interface RightPanelProps {
  doc: FigmaDocument;
  activePage: FigmaPage;
  selectedNodes: CanvasNode[];
  zoom: number;
  width: number;
  collaborators: CollaboratorPresence[];
  userName: string;
  userEmail?: string;
  userColor: string;
  devMode: boolean;
  activeTool?: ToolType;
  spotlightActive?: boolean;
  followingClientId?: string | null;
  inspectorTab?: 'design' | 'prototype';
  onChangeInspectorTab?: (tab: 'design' | 'prototype') => void;
  onResize: (width: number) => void;
  onUpdateNodes: (updates: { id: string; patch: Partial<CanvasNode> }[]) => void;
  onUpdatePage: (patch: Partial<FigmaPage>) => void;
  onAlign: (mode: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') => void;
  onCreateComponent: () => void;
  onCreateMultipleComponents?: () => void;
  onCreateComponentSet?: () => void;
  onAddVariant?: () => void;
  onDetachInstance: () => void;
  onBooleanOp?: (op: BooleanOp) => void;
  onFlattenSelected?: () => void;
  onToggleMask?: () => void;
  onToggleReadyForDev?: () => void;
  onInsertFramePreset?: (name: string, w: number, h: number) => void;
  onToggleSpotlight?: () => void;
  onFollowCollaborator?: (clientId: string | null) => void;
  onChangeProfile?: (name: string, color: string, email?: string) => void;
  onSetZoom: (z: number) => void;
  onZoomToFit: () => void;
  onZoomToSelection: () => void;
  onOpenShare: () => void;
  onOpenPresent: () => void;
  onOpenShortcuts: () => void;
  onCreateColorStyle: (name: string, color: string, opacity: number, group?: string) => void;
  onUpdateColorStyle: (style: ColorStyle) => void;
  onReorderColorStyle: (draggedIds: string[], targetId: string, position: 'before' | 'after') => void;
  onDeleteColorStyle: (id: string) => void;
  onSelectImageForFill: (nodeId: string, fillId: string) => void;
}

const FRAME_PRESET_CATEGORIES: { category: string; items: { name: string; w: number; h: number }[] }[] = [
  {
    category: 'Phone',
    items: [
      { name: 'iPhone 16 Pro', w: 402, h: 874 },
      { name: 'iPhone 16 Pro Max', w: 440, h: 956 },
      { name: 'iPhone 16', w: 393, h: 852 },
      { name: 'iPhone 16 Plus', w: 430, h: 932 },
      { name: 'iPhone SE', w: 375, h: 667 },
      { name: 'Android Compact', w: 412, h: 917 },
      { name: 'Android Medium', w: 700, h: 840 },
    ],
  },
  {
    category: 'Tablet',
    items: [
      { name: 'iPad mini 8.3', w: 744, h: 1133 },
      { name: 'iPad Pro 11"', w: 834, h: 1194 },
      { name: 'iPad Pro 12.9"', w: 1024, h: 1366 },
      { name: 'Surface Pro 8', w: 1440, h: 960 },
      { name: 'Android Expanded', w: 1280, h: 800 },
    ],
  },
  {
    category: 'Desktop',
    items: [
      { name: 'Desktop', w: 1440, h: 1024 },
      { name: 'MacBook Air', w: 1280, h: 832 },
      { name: 'MacBook Pro 14"', w: 1512, h: 982 },
      { name: 'MacBook Pro 16"', w: 1728, h: 1117 },
      { name: 'Wireframes', w: 1440, h: 1024 },
      { name: 'TV', w: 1280, h: 720 },
    ],
  },
  {
    category: 'Presentation',
    items: [
      { name: 'Slide 16:9', w: 1920, h: 1080 },
      { name: 'Slide 4:3', w: 1024, h: 768 },
    ],
  },
  {
    category: 'Watch',
    items: [
      { name: 'Apple Watch Series 10 46mm', w: 208, h: 248 },
      { name: 'Apple Watch Series 10 42mm', w: 187, h: 223 },
      { name: 'Apple Watch Ultra 2', w: 205, h: 251 },
    ],
  },
  {
    category: 'Paper',
    items: [
      { name: 'A4', w: 595, h: 842 },
      { name: 'A5', w: 420, h: 595 },
      { name: 'A6', w: 297, h: 420 },
      { name: 'Letter', w: 612, h: 792 },
      { name: 'Tabloid', w: 792, h: 1224 },
    ],
  },
  {
    category: 'Social media',
    items: [
      { name: 'Instagram post', w: 1080, h: 1350 },
      { name: 'Instagram story', w: 1080, h: 1920 },
      { name: 'Instagram square', w: 1080, h: 1080 },
      { name: 'Facebook post', w: 1200, h: 630 },
      { name: 'X / Twitter post', w: 1200, h: 675 },
      { name: 'LinkedIn cover', w: 1584, h: 396 },
      { name: 'YouTube thumbnail', w: 1280, h: 720 },
    ],
  },
  {
    category: 'Community',
    items: [
      { name: 'Plugin icon', w: 128, h: 128 },
      { name: 'Profile banner', w: 1680, h: 240 },
      { name: 'File cover', w: 1920, h: 960 },
    ],
  },
];

const FONT_FAMILIES = [
  'DM Sans',
  'Plus Jakarta Sans',
  'Vazirmatn',
  'Playfair Display',
  'JetBrains Mono',
  'Georgia',
  'system-ui',
];

const BLEND_MODES: BlendMode[] = [
  'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
  'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference',
  'exclusion', 'hue', 'saturation', 'color', 'luminosity',
];

export const RightPanel: React.FC<RightPanelProps> = ({
  doc,
  activePage,
  selectedNodes,
  zoom,
  width,
  collaborators,
  userName,
  userEmail,
  userColor,
  devMode,
  activeTool,
  spotlightActive,
  followingClientId,
  inspectorTab,
  onChangeInspectorTab,
  onResize,
  onUpdateNodes,
  onUpdatePage,
  onAlign,
  onCreateComponent,
  onCreateMultipleComponents,
  onCreateComponentSet,
  onAddVariant,
  onDetachInstance,
  onBooleanOp,
  onFlattenSelected,
  onToggleMask,
  onToggleReadyForDev,
  onInsertFramePreset,
  onToggleSpotlight,
  onFollowCollaborator,
  onChangeProfile,
  onSetZoom,
  onZoomToFit,
  onZoomToSelection,
  onOpenShare,
  onOpenPresent,
  onOpenShortcuts,
  onCreateColorStyle,
  onUpdateColorStyle,
  onReorderColorStyle,
  onDeleteColorStyle,
  onSelectImageForFill,
}) => {
  const [localTab, setLocalTab] = useState<'design' | 'prototype'>('design');
  const activeTab = inspectorTab ?? localTab;
  const setActiveTab = (t: 'design' | 'prototype') => {
    setLocalTab(t);
    onChangeInspectorTab?.(t);
  };
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [expandedCollabId, setExpandedCollabId] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [compMenuOpen, setCompMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [propMenuOpen, setPropMenuOpen] = useState(false);
  const [collapsedPresetCats, setCollapsedPresetCats] = useState<Record<string, boolean>>({
    Watch: true,
    Paper: true,
    Community: true,
  });
  const [activeFillPicker, setActiveFillPicker] = useState<string | null>(null);
  const [activeStrokePicker, setActiveStrokePicker] = useState<string | null>(null);
  const [activeStrokeSettings, setActiveStrokeSettings] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [codeTab, setCodeTab] = useState<'css' | 'tailwind' | 'svg'>('css');
  const [stylePickerTarget, setStylePickerTarget] = useState<'fill' | 'stroke' | null>(null);
  const [stylePickerItemId, setStylePickerItemId] = useState<string | null>(null);
  const [styleSearchQuery, setStyleSearchQuery] = useState('');
  const [editingStyle, setEditingStyle] = useState<ColorStyle | null>(null);

  useEffect(() => {
    if (!stylePickerTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStylePickerTarget(null);
        setStylePickerItemId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stylePickerTarget]);
  const [collapsedStyleGroups, setCollapsedStyleGroups] = useState<Record<string, boolean>>({});
  const [selectedStyleIds, setSelectedStyleIds] = useState<string[]>([]);
  const [lastSelectedStyleId, setLastSelectedStyleId] = useState<string | null>(null);
  const [dragStyleIds, setDragStyleIds] = useState<string[]>([]);
  const [styleDropTarget, setStyleDropTarget] = useState<
    { kind: 'style'; id: string; position: 'before' | 'after' } | { kind: 'group'; group: string } | null
  >(null);
  const [newStyleName, setNewStyleName] = useState('');
  const [newStyleGroup, setNewStyleGroup] = useState(DEFAULT_STYLE_GROUP);
  const [showNewStyleForm, setShowNewStyleForm] = useState(false);
  const [paintClipboard, setPaintClipboard] = useState<
    { kind: 'fill'; data: Fill } | { kind: 'stroke'; data: Stroke } | null
  >(null);
  const [copiedFlash, setCopiedFlash] = useState<string | null>(null);

  const flashCopied = (key: string) => {
    setCopiedFlash(key);
    window.setTimeout(() => setCopiedFlash((cur) => (cur === key ? null : cur)), 1100);
  };

  useEffect(() => {
    if (selectedStyleIds.length === 0) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest?.('[data-rp-style-row="true"]') ||
        target.closest?.('[data-rp-style-bulk="true"]') ||
        target.closest?.('[class*="fig-pop-in"]')
      ) {
        return;
      }
      setSelectedStyleIds([]);
      setLastSelectedStyleId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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

  const node = selectedNodes.length === 1 ? selectedNodes[0] : null;
  const isFrameLike = node && ['frame', 'component', 'component-set', 'instance', 'section'].includes(node.type);
  const isComponentLike = node && (node.type === 'component' || node.type === 'component-set');

  const groupedStyles = useMemo(() => groupColorStyles(doc.colorStyles), [doc.colorStyles]);
  const existingGroups = useMemo(() => listStyleGroups(doc.colorStyles), [doc.colorStyles]);

  const pageColors = useMemo(() => {
    const set = new Set<string>();
    for (const n of Object.values(doc.nodes)) {
      if (n.pageId !== activePage.id) continue;
      for (const f of n.fills) if (f.visible && f.type === 'solid') set.add(f.color.toLowerCase());
    }
    return Array.from(set);
  }, [doc.nodes, activePage.id]);

  const selectionColors = useMemo(() => {
    if (selectedNodes.length === 0) return [];
    const set = new Set<string>();
    const visit = (id: string) => {
      const cur = doc.nodes[id];
      if (!cur) return;
      for (const f of cur.fills) if (f.visible && f.type === 'solid') set.add(f.color.toUpperCase());
      for (const child of Object.values(doc.nodes)) if (child.parentId === id) visit(child.id);
    };
    selectedNodes.forEach((n) => visit(n.id));
    return Array.from(set);
  }, [selectedNodes, doc.nodes]);

  const patchSelected = (patch: Partial<CanvasNode>) => {
    if (!node) return;
    onUpdateNodes([{ id: node.id, patch }]);
  };

  const patchAllSelected = (patch: Partial<CanvasNode>) => {
    onUpdateNodes(selectedNodes.map((n) => ({ id: n.id, patch })));
  };

  const pageFrames = Object.values(doc.nodes).filter(
    (n) => n.pageId === activePage.id && n.parentId === null && n.type !== 'connector'
  );

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedCode(key);
    setTimeout(() => setCopiedCode(null), 1600);
  };

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(252, Math.min(440, startW + (startX - ev.clientX)));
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

  const iconBtn = (title: string, onClick: () => void, children: React.ReactNode, active = false) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[5px] transition-colors ${
        active
          ? 'bg-[#0d99ff]/25 text-[#0d99ff]'
          : 'text-[#b3b3b3] hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      {children}
    </button>
  );

  const findStyle = (color: string, styleId?: string) =>
    (styleId ? doc.colorStyles.find((s) => s.id === styleId) : undefined) ||
    doc.colorStyles.find((s) => s.color.toLowerCase() === color.toLowerCase());

  const renderStylePickerPanel = (target: 'fill' | 'stroke') => {
    const activeColor = target === 'fill' ? node?.fills[0]?.color || '#0d99ff' : node?.strokes[0]?.color || '#000000';
    const activeOpacity = target === 'fill' ? node?.fills[0]?.opacity ?? 1 : node?.strokes[0]?.opacity ?? 1;
    const currentItem =
      target === 'fill'
        ? (stylePickerItemId ? node?.fills.find((f) => f.id === stylePickerItemId) : node?.fills[0])
        : (stylePickerItemId ? node?.strokes.find((s) => s.id === stylePickerItemId) : node?.strokes[0]);
    const currentStyleId = currentItem?.styleId;
    const q = styleSearchQuery.trim().toLowerCase();
    const filteredGroupedStyles = groupedStyles
      .map(({ group, items }) => {
        if (!q) return { group, items };
        const groupMatch = group.toLowerCase().includes(q);
        const filteredItems = groupMatch
          ? items
          : items.filter(
              (st) =>
                getStyleDisplayName(st).toLowerCase().includes(q) ||
                st.name.toLowerCase().includes(q) ||
                st.color.toLowerCase().includes(q)
            );
        return { group, items: filteredItems };
      })
      .filter((g) => g.items.length > 0);

    return createPortal(
      <>
        <div
          className="fixed inset-0 z-[234]"
          onClick={() => {
            setStylePickerTarget(null);
            setStylePickerItemId(null);
            setStyleSearchQuery('');
          }}
        />
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            right: Math.max(12, Math.min(width + 14, window.innerWidth - 278)),
            top: Math.max(12, Math.min(96, window.innerHeight - 400)),
            maxHeight: 'calc(100vh - 24px)',
            zIndex: 235,
          }}
          className="fig-pop-in flex w-[262px] flex-col overflow-hidden rounded-[12px] border border-white/[0.12] bg-[#242424] shadow-[0_18px_46px_rgba(0,0,0,0.68)]"
        >
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-3 py-2.5">
          <span className="text-[11px] font-semibold text-[#e5e5e5]">
            {target === 'fill' ? 'Fill styles' : 'Stroke styles'}
          </span>
          <div className="flex items-center gap-1">
            {currentStyleId && currentItem && (
              <button
                type="button"
                title="Detach style"
                onClick={() => {
                  if (!node) return;
                  if (target === 'fill') {
                    patchSelected({
                      fills: node.fills.map((f) => (f.id === currentItem.id ? { ...f, styleId: undefined } : f)),
                    });
                  } else {
                    patchSelected({
                      strokes: node.strokes.map((s) => (s.id === currentItem.id ? { ...s, styleId: undefined } : s)),
                    });
                  }
                  setStylePickerTarget(null);
                  setStylePickerItemId(null);
                }}
                className="flex h-[20px] items-center gap-1 rounded-[5px] px-1.5 text-[10px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
              >
                <Unlink className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowNewStyleForm((v) => !v)}
              className="rounded-[5px] bg-[#0d99ff]/15 px-2 py-0.5 text-[10px] font-medium text-[#3eb0ff] hover:bg-[#0d99ff]/25"
            >
              + New
            </button>
            <button
              type="button"
              onClick={() => {
                setStylePickerTarget(null);
                setStylePickerItemId(null);
                setStyleSearchQuery('');
              }}
              className="rounded p-0.5 text-[#8c8c8c] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Search styles input */}
        <div className="shrink-0 border-b border-white/[0.07] bg-[#1f1f1f] px-2.5 py-2">
          <div className="flex h-[28px] items-center gap-1.5 rounded-[6px] border border-white/[0.08] bg-[#2e2e2e] px-2 focus-within:border-[#0d99ff]">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#8c8c8c]" />
            <input
              autoFocus
              value={styleSearchQuery}
              onChange={(e) => setStyleSearchQuery(e.target.value)}
              placeholder="Search styles or category…"
              className="w-full min-w-0 bg-transparent text-[11px] text-white placeholder-[#7c7c7c] outline-none"
            />
            {styleSearchQuery && (
              <button
                type="button"
                onClick={() => setStyleSearchQuery('')}
                className="text-[#8c8c8c] hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {showNewStyleForm && (
          <div className="shrink-0 space-y-1.5 border-b border-white/[0.08] bg-[#1f1f1f] p-2.5">
            <input
              autoFocus
              value={newStyleName}
              onChange={(e) => setNewStyleName(e.target.value)}
              placeholder="Style name…"
              className="h-[26px] w-full rounded-[5px] border border-white/[0.1] bg-[#333] px-2 text-[11px] text-white outline-none focus:border-[#0d99ff]"
            />
            <div className="flex items-center gap-1.5">
              <input
                value={newStyleGroup}
                onChange={(e) => setNewStyleGroup(e.target.value)}
                placeholder="Category (e.g. Brand)"
                list="rp-style-cats"
                className="h-[26px] min-w-0 flex-1 rounded-[5px] border border-white/[0.1] bg-[#333] px-2 text-[10.5px] text-white outline-none focus:border-[#0d99ff]"
              />
              <datalist id="rp-style-cats">
                {existingGroups.map((g) => <option key={g} value={g} />)}
              </datalist>
              <button
                type="button"
                onClick={() => {
                  if (!newStyleName.trim()) return;
                  onCreateColorStyle(newStyleName.trim(), activeColor, activeOpacity, newStyleGroup.trim() || DEFAULT_STYLE_GROUP);
                  setNewStyleName('');
                  setShowNewStyleForm(false);
                }}
                className="h-[26px] rounded-[5px] bg-[#0d99ff] px-2.5 text-[10.5px] font-semibold text-white hover:bg-[#007be5]"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto fig-scroll p-2 space-y-2">
          {filteredGroupedStyles.length === 0 ? (
            <p className="py-5 text-center text-[11px] text-[#8c8c8c]">
              {q ? 'No matching styles found.' : 'No styles yet. Click + New to create one.'}
            </p>
          ) : (
            filteredGroupedStyles.map(({ group, items }) => {
              const collapsed = !q && !!collapsedStyleGroups[group];
              return (
                <div key={group} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setCollapsedStyleGroups((c) => ({ ...c, [group]: !c[group] }))}
                    className="flex w-full items-center gap-1.5 rounded-[5px] px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#9e9e9e] hover:bg-white/[0.05] hover:text-white"
                  >
                    {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    <FigFolderIcon size={12} />
                    <span className="flex-1 truncate text-left">{group}</span>
                    <span className="font-normal tabular-nums">{items.length}</span>
                  </button>
                  {!collapsed &&
                    items.map((st) => {
                      const isApplied = currentStyleId === st.id;
                      return (
                        <div
                          key={st.id}
                          className={`group flex items-center gap-1 rounded-[6px] px-1.5 py-1.5 transition-colors ${
                            isApplied ? 'bg-[#0d99ff]/20 text-white' : 'hover:bg-[#383838]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!node) return;
                              if (target === 'fill') {
                                if (stylePickerItemId && node.fills.some((f) => f.id === stylePickerItemId)) {
                                  patchSelected({
                                    fills: node.fills.map((f) =>
                                      f.id === stylePickerItemId
                                        ? { ...f, type: 'solid', color: st.color, opacity: st.opacity, styleId: st.id }
                                        : f
                                    ),
                                  });
                                } else {
                                  patchSelected({
                                    fills: [{ id: uid('f'), type: 'solid', visible: true, opacity: st.opacity, color: st.color, styleId: st.id }],
                                  });
                                }
                              } else {
                                if (stylePickerItemId && node.strokes.some((s) => s.id === stylePickerItemId)) {
                                  patchSelected({
                                    strokes: node.strokes.map((s) =>
                                      s.id === stylePickerItemId
                                        ? { ...s, color: st.color, opacity: st.opacity, styleId: st.id }
                                        : s
                                    ),
                                  });
                                } else {
                                  patchSelected({
                                    strokes: [{
                                      id: uid('s'), visible: true, color: st.color, opacity: st.opacity,
                                      weight: node.strokes[0]?.weight ?? 1, align: node.strokes[0]?.align ?? 'inside',
                                      style: node.strokes[0]?.style ?? 'solid', styleId: st.id,
                                    }],
                                  });
                                }
                              }
                              setStylePickerTarget(null);
                              setStylePickerItemId(null);
                              setStyleSearchQuery('');
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className={`h-4 w-4 shrink-0 rounded-full border ${isApplied ? 'border-[#0d99ff] ring-1 ring-[#0d99ff]' : 'border-white/20'}`}
                              style={{ backgroundColor: st.color, opacity: st.opacity }}
                            />
                            <span className="flex-1 truncate text-[11px] font-medium text-white">{getStyleDisplayName(st)}</span>
                            {isApplied && <Check className="h-3 w-3 shrink-0 text-[#3eb0ff]" />}
                          </button>
                          <div className="hidden items-center gap-0.5 group-hover:flex">
                            <button
                              type="button"
                              title="Edit style"
                              onClick={() => setEditingStyle(st)}
                              className="flex h-5 w-5 items-center justify-center rounded text-[#9e9e9e] hover:bg-white/10 hover:text-white"
                            >
                              <SlidersHorizontal className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="Unlink & remove style"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteColorStyle(st.id);
                              }}
                              className="flex h-5 w-5 items-center justify-center rounded text-[#9e9e9e] hover:bg-red-500/20 hover:text-red-400"
                            >
                              <Unlink className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              );
            })
          )}
        </div>
        </div>
      </>,
      document.body
    );
  };

  return (
    <>
      <aside
        style={{ width }}
        className="fixed right-0 top-0 bottom-0 z-30 flex flex-col border-l border-white/[0.08] bg-[#2c2c2c] text-white"
      >
        {/* Left-edge Resize Handle */}
        <div
          onPointerDown={startResize}
          title="Drag to resize panel"
          className="group absolute left-0 top-0 bottom-0 z-40 w-[5px] -translate-x-1/2 cursor-col-resize"
        >
          <div className="mx-auto h-full w-[2px] bg-transparent transition-colors group-hover:bg-[#0d99ff]" />
        </div>

        {/* Top collaboration + Play + Share bar */}
        <div className="relative flex h-[50px] shrink-0 items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            title="View profile & collaborators"
            className="flex items-center gap-1 rounded-full p-0.5 transition-colors hover:bg-white/[0.08]"
          >
            <div className="flex items-center -space-x-1.5">
              <div
                className={`relative flex h-[26px] w-[26px] items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ${
                  spotlightActive ? 'ring-[#0d99ff]' : 'ring-[#2c2c2c]'
                }`}
                style={{ backgroundColor: userColor }}
              >
                {userName.slice(0, 1).toUpperCase()}
              </div>
              {collaborators.slice(0, 2).map((c) => (
                <div
                  key={c.clientId}
                  className={`flex h-[26px] w-[26px] items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ${
                    followingClientId === c.clientId ? 'ring-[#0acf83]' : 'ring-[#2c2c2c]'
                  }`}
                  style={{ backgroundColor: c.color }}
                >
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
              ))}
              {collaborators.length > 0 && (
                <div className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#383838] text-[10px] font-semibold text-white ring-2 ring-[#2c2c2c] tabular-nums">
                  {collaborators.length + 1}
                </div>
              )}
            </div>
            <ChevronDown className="h-3 w-3 text-[#8c8c8c]" />
          </button>

          {/* Profile & Collaborators Popover (Figma Spotlight + Follow) */}
          {profileOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
              <div className="fig-pop-in fig-popover absolute left-3 top-[46px] z-50 w-[264px] rounded-[12px] border border-white/[0.12] bg-[#242424] p-3 text-white shadow-2xl">
                {/* Current user */}
                <div className="flex items-center gap-2.5 pb-2.5">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white ring-2 ring-white/15"
                    style={{ backgroundColor: userColor }}
                  >
                    {userName.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold text-white">
                      {userName} <span className="font-normal text-[#8c8c8c]">(You)</span>
                    </div>
                    <div className="truncate text-[10.5px] text-[#8c8c8c]">{userEmail || 'Owner · Online'}</div>
                  </div>
                </div>

                {/* Inline quick profile edit for your own account */}
                {onChangeProfile && (
                  <div className="mb-2.5 space-y-1.5 rounded-[7px] bg-white/[0.04] p-2">
                    <input
                      value={userName}
                      onChange={(e) => onChangeProfile(e.target.value, userColor, userEmail)}
                      placeholder="Display name"
                      className="h-[24px] w-full rounded-[5px] bg-[#1c1c1c] px-2 text-[11px] text-white outline-none focus:ring-1 focus:ring-[#0d99ff]"
                    />
                    <input
                      value={userEmail || ''}
                      onChange={(e) => onChangeProfile(userName, userColor, e.target.value)}
                      placeholder="Email address"
                      className="h-[24px] w-full rounded-[5px] bg-[#1c1c1c] px-2 text-[10.5px] text-[#cfcfcf] outline-none focus:ring-1 focus:ring-[#0d99ff]"
                    />
                  </div>
                )}

                {/* Spotlight me + Audio button */}
                <div className="flex items-center gap-1.5 pb-3">
                  <button
                    type="button"
                    onClick={() => onToggleSpotlight?.()}
                    className={`flex h-[32px] flex-1 items-center justify-center gap-1.5 rounded-[7px] text-[12px] font-semibold transition-colors ${
                      spotlightActive
                        ? 'bg-[#007be5] text-white ring-1 ring-white/30'
                        : 'bg-[#0d99ff] text-white hover:bg-[#007be5]'
                    }`}
                  >
                    {spotlightActive && <Radio className="h-3.5 w-3.5 animate-pulse" />}
                    <span>{spotlightActive ? 'Stop spotlight' : 'Spotlight me'}</span>
                  </button>
                  <button
                    type="button"
                    title={audioMuted ? 'Unmute audio' : 'Mute audio'}
                    onClick={() => setAudioMuted((m) => !m)}
                    className={`flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[7px] border transition-colors ${
                      audioMuted
                        ? 'border-red-500/40 bg-red-500/15 text-red-400'
                        : 'border-white/[0.1] bg-white/[0.04] text-[#d4d4d4] hover:bg-white/[0.08]'
                    }`}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Other collaborators & invited people */}
                <div className="border-t border-white/[0.08] pt-2.5 space-y-1">
                  {collaborators.length === 0 && (doc.sharedWith || []).length === 0 ? (
                    <div className="py-2 text-center text-[10.5px] text-[#8c8c8c]">
                      No other collaborators yet. Use Share to invite by email.
                    </div>
                  ) : (
                    <>
                      {collaborators.map((c) => {
                        const isFollowing = followingClientId === c.clientId;
                        const expanded = expandedCollabId === c.clientId;
                        return (
                          <div key={c.clientId} className="rounded-[7px] bg-white/[0.02] overflow-hidden">
                            <div
                              onClick={() => setExpandedCollabId(expanded ? null : c.clientId)}
                              className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 hover:bg-white/[0.06]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ backgroundColor: c.color }}
                                >
                                  {c.name.slice(0, 1).toUpperCase()}
                                  <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#242424] bg-[#0acf83]" />
                                </span>
                                <span className="truncate text-[11.5px] font-medium text-white">{c.name}</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onFollowCollaborator?.(isFollowing ? null : c.clientId);
                                }}
                                className={`flex h-[22px] shrink-0 items-center gap-1 rounded-[5px] px-2 text-[10px] font-semibold transition-colors ${
                                  isFollowing
                                    ? 'bg-[#0acf83]/20 text-[#0acf83]'
                                    : 'bg-white/[0.08] text-white hover:bg-[#0d99ff]'
                                }`}
                              >
                                {isFollowing && <UserCheck className="h-3 w-3" />}
                                {isFollowing ? 'Following' : 'Follow'}
                              </button>
                            </div>
                            {expanded && (
                              <div className="space-y-1 border-t border-white/[0.06] bg-black/20 px-2.5 py-2 text-[10.5px] text-[#b3b3b3]">
                                <div className="flex justify-between gap-2">
                                  <span className="text-[#8c8c8c]">Email</span>
                                  <span className="truncate text-white">{c.email || 'Not provided'}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[#8c8c8c]">Role</span>
                                  <span className="capitalize text-white">{c.role || 'Editor'}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-[#8c8c8c]">Active tool</span>
                                  <span className="capitalize text-[#5bbbff]">{c.activeTool}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {(doc.sharedWith || []).map((member) => (
                        <div key={member.id} className="flex items-center justify-between gap-2 rounded-[7px] px-2 py-1.5 hover:bg-white/[0.04]">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white opacity-85"
                              style={{ backgroundColor: member.color }}
                            >
                              {member.name.slice(0, 1).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-[11px] font-medium text-[#e5e5e5]">{member.name}</div>
                              <div className="truncate text-[9.5px] text-[#8c8c8c]">{member.email}</div>
                            </div>
                          </div>
                          <span className="shrink-0 text-[9.5px] text-[#8c8c8c]">
                            {member.role === 'editor' ? 'Can edit' : 'Can view'}
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenPresent}
              title="Present prototype"
              className="flex h-[28px] items-center gap-1 rounded-[6px] px-1.5 text-[#e5e5e5] hover:bg-white/[0.08]"
            >
              <Play className="h-3.5 w-3.5 stroke-[1.6]" />
              <ChevronDown className="h-2.5 w-2.5 text-[#8c8c8c]" />
            </button>
            <button
              onClick={onOpenShare}
              className="flex h-[28px] items-center rounded-[7px] bg-[#0d99ff] px-3.5 text-[11.5px] font-semibold text-white hover:bg-[#007be5] transition-colors"
            >
              Share
            </button>
          </div>
        </div>

        {/* Design | Prototype | Zoom bar */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 pb-2.5">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('design')}
              className={`rounded-[6px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                !devMode && activeTab === 'design' ? 'bg-[#383838] text-white' : 'text-[#9e9e9e] hover:text-white'
              }`}
            >
              Design
            </button>
            <button
              onClick={() => setActiveTab('prototype')}
              className={`rounded-[6px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                !devMode && activeTab === 'prototype' ? 'bg-[#383838] text-white' : 'text-[#9e9e9e] hover:text-white'
              }`}
            >
              Prototype
            </button>
          </div>

          <div className="relative">
            <button
              onClick={() => setZoomMenuOpen((o) => !o)}
              className="flex items-center gap-0.5 rounded-[5px] px-1.5 py-1 text-[11px] font-semibold text-white hover:bg-white/[0.08] tabular-nums"
            >
              <span>{Math.round(zoom * 100)}%</span>
              <ChevronDown className="h-3 w-3 text-[#8c8c8c]" />
            </button>
            {zoomMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setZoomMenuOpen(false)} />
                <div className="fig-pop-in fig-popover absolute right-0 top-8 z-50 w-48 rounded-[10px] border border-white/[0.12] bg-[#242424]/95 p-1.5 backdrop-blur-md">
                  <button
                    onClick={() => { onSetZoom(Math.min(25, zoom * 1.25)); setZoomMenuOpen(false); }}
                    className="flex w-full justify-between rounded-[6px] px-2.5 py-1.5 text-[11px] text-white hover:bg-[#0d99ff]"
                  >
                    <span>Zoom in</span><span className="font-mono text-[10px] opacity-60">+</span>
                  </button>
                  <button
                    onClick={() => { onSetZoom(Math.max(0.05, zoom / 1.25)); setZoomMenuOpen(false); }}
                    className="flex w-full justify-between rounded-[6px] px-2.5 py-1.5 text-[11px] text-white hover:bg-[#0d99ff]"
                  >
                    <span>Zoom out</span><span className="font-mono text-[10px] opacity-60">−</span>
                  </button>
                  <div className="my-1 border-t border-white/[0.08]" />
                  {[0.25, 0.5, 1, 2, 4].map((z) => (
                    <button
                      key={z}
                      onClick={() => { onSetZoom(z); setZoomMenuOpen(false); }}
                      className="flex w-full justify-between rounded-[6px] px-2.5 py-1.5 text-[11px] text-white hover:bg-[#0d99ff] tabular-nums"
                    >
                      <span>Zoom to {Math.round(z * 100)}%</span>
                      {z === 1 && <span className="font-mono text-[10px] opacity-60">⇧0</span>}
                    </button>
                  ))}
                  <div className="my-1 border-t border-white/[0.08]" />
                  <button
                    onClick={() => { onZoomToFit(); setZoomMenuOpen(false); }}
                    className="flex w-full justify-between rounded-[6px] px-2.5 py-1.5 text-[11px] text-white hover:bg-[#0d99ff]"
                  >
                    <span>Zoom to fit</span><span className="font-mono text-[10px] opacity-60">⇧1</span>
                  </button>
                  <button
                    onClick={() => { onZoomToSelection(); setZoomMenuOpen(false); }}
                    className="flex w-full justify-between rounded-[6px] px-2.5 py-1.5 text-[11px] text-white hover:bg-[#0d99ff]"
                  >
                    <span>Zoom to selection</span><span className="font-mono text-[10px] opacity-60">⇧2</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto fig-scroll pb-16">
          {activeTool === 'frame' && selectedNodes.length === 0 ? (
            <div className="divide-y divide-white/[0.08]">
              <div className="px-4 py-3">
                <div className="text-[11.5px] font-semibold text-white">Frame presets</div>
                <p className="mt-0.5 text-[10.5px] text-[#8c8c8c]">Click a size to insert or drag on canvas.</p>
              </div>
              {FRAME_PRESET_CATEGORIES.map(({ category, items }) => {
                const collapsed = !!collapsedPresetCats[category];
                return (
                  <div key={category} className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setCollapsedPresetCats((p) => ({ ...p, [category]: !p[category] }))}
                      className="flex w-full items-center justify-between rounded-[6px] px-1.5 py-1.5 text-[11px] font-semibold text-[#d4d4d4] hover:bg-white/[0.05] hover:text-white"
                    >
                      <span className="flex items-center gap-1.5">
                        {collapsed ? <ChevronRight className="h-3.5 w-3.5 text-[#8c8c8c]" /> : <ChevronDown className="h-3.5 w-3.5 text-[#8c8c8c]" />}
                        {category}
                      </span>
                      <span className="text-[10px] font-normal text-[#8c8c8c] tabular-nums">{items.length}</span>
                    </button>
                    {!collapsed && (
                      <div className="mt-1 space-y-0.5 pl-2">
                        {items.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => onInsertFramePreset?.(preset.name, preset.w, preset.h)}
                            className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-[11px] text-[#e5e5e5] transition-colors hover:bg-[#0d99ff] hover:text-white"
                          >
                            <span className="truncate">{preset.name}</span>
                            <span className="ml-2 shrink-0 font-mono text-[10px] opacity-65 tabular-nums">
                              {preset.w} × {preset.h}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : selectedNodes.length === 0 ? (
            <div className="divide-y divide-white/[0.08]">
              <div className="px-4 py-3 space-y-2.5">
                <div className="text-[11px] font-semibold tracking-[-0.005em] text-white">Page</div>
                <SimpleColorInput
                  color={activePage.backgroundColor}
                  opacity={1}
                  onChange={(color) => onUpdatePage({ backgroundColor: color })}
                />
              </div>

              <div className="px-4 py-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Local styles</span>
                  <button
                    onClick={() => onCreateColorStyle(`Style ${doc.colorStyles.length + 1}`, '#0d99ff', 1, DEFAULT_STYLE_GROUP)}
                    title="Create style"
                    className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Shift = range select, Ctrl = toggle multi-select bulk bar */}
                {selectedStyleIds.length >= 2 && (
                  <div data-rp-style-bulk="true" className="fig-pop-in space-y-2 rounded-[8px] border border-[#0d99ff]/40 bg-[#0d99ff]/10 p-2.5">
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

                <div
                  className="space-y-2"
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (!target.closest?.('[data-rp-style-row="true"]') && !target.closest?.('[data-rp-style-bulk="true"]')) {
                      setSelectedStyleIds([]);
                      setLastSelectedStyleId(null);
                    }
                  }}
                >
                  {(() => {
                    const visibleStyleIds = groupedStyles.flatMap(({ group, items }) =>
                      collapsedStyleGroups[group] ? [] : items.map((s) => s.id)
                    );
                    const handleLocalStyleClick = (e: React.MouseEvent, id: string) => {
                      e.stopPropagation();
                      if (e.shiftKey && lastSelectedStyleId) {
                        const a = visibleStyleIds.indexOf(lastSelectedStyleId);
                        const b = visibleStyleIds.indexOf(id);
                        if (a >= 0 && b >= 0) {
                          setSelectedStyleIds(visibleStyleIds.slice(Math.min(a, b), Math.max(a, b) + 1));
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
                                  data-rp-style-row="true"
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
                                  onClick={(e) => handleLocalStyleClick(e, st.id)}
                                  className={`group relative flex cursor-pointer select-none items-center gap-2 rounded-[6px] px-2 py-1.5 text-[11px] transition-colors ${
                                    isSel
                                      ? 'bg-[#0d99ff]/20 ring-1 ring-[#0d99ff]/60'
                                      : 'hover:bg-white/[0.05]'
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
                                  <span className="h-4 w-4 shrink-0 rounded-full border border-white/15" style={{ backgroundColor: st.color, opacity: st.opacity }} />
                                  <span className="flex-1 truncate text-[#e5e5e5]">{getStyleDisplayName(st)}</span>
                                  <span className="font-mono text-[9.5px] text-[#7f7f7f] uppercase group-hover:hidden">{st.color}</span>
                                  <div className="hidden items-center gap-0.5 group-hover:flex">
                                    <button
                                      type="button"
                                      title="Edit style"
                                      onClick={(e) => { e.stopPropagation(); setEditingStyle(st); }}
                                      className="flex h-5 w-5 items-center justify-center rounded text-[#a3a3a3] hover:bg-white/10 hover:text-white"
                                    >
                                      <SlidersHorizontal className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Unlink & remove style"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteColorStyle(st.id);
                                        setSelectedStyleIds((p) => p.filter((x) => x !== st.id));
                                        if (lastSelectedStyleId === st.id) setLastSelectedStyleId(null);
                                      }}
                                      className="flex h-5 w-5 items-center justify-center rounded text-[#8c8c8c] hover:bg-red-500/20 hover:text-red-400"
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

              <div className="px-4 py-3 space-y-2.5">
                <div className="text-[11px] font-semibold tracking-[-0.005em] text-white">Export page</div>
                <button
                  onClick={() => {
                    const roots = Object.values(doc.nodes).filter((n) => n.pageId === activePage.id && n.parentId === null);
                    if (roots.length) exportNodes(roots, doc.nodes, 'png', 2, activePage.name);
                  }}
                  className="flex h-[32px] w-full items-center justify-center gap-2 rounded-[7px] border border-white/[0.14] text-[11px] font-medium hover:bg-white/[0.06]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export {activePage.name} (2x PNG)
                </button>
              </div>
            </div>
          ) : devMode ? (
            <div className="px-4 py-4 space-y-4">
              {node ? (
                <>
                  <div className="flex items-center justify-between text-[12px] font-semibold">
                    <span className="truncate">{node.name}</span>
                    <span className="text-[10px] font-medium text-[#0acf83]">Ready for dev</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-[8px] bg-[#383838] p-3 font-mono text-[10.5px] text-[#b3b3b3] tabular-nums">
                    <div>W: <span className="text-white">{Math.round(node.width)}px</span></div>
                    <div>H: <span className="text-white">{Math.round(node.height)}px</span></div>
                    <div>X: <span className="text-white">{Math.round(node.x)}px</span></div>
                    <div>Y: <span className="text-white">{Math.round(node.y)}px</span></div>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-0.5 rounded-[6px] bg-[#383838] p-0.5">
                        {(['css', 'tailwind', 'svg'] as const).map((ct) => (
                          <button
                            key={ct}
                            onClick={() => setCodeTab(ct)}
                            className={`rounded-[4px] px-2.5 py-1 text-[10px] font-medium uppercase ${codeTab === ct ? 'bg-[#2c2c2c] text-white' : 'text-[#9e9e9e]'}`}
                          >
                            {ct}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => copyText(codeTab, codeTab === 'css' ? generateCssCode(node) : codeTab === 'tailwind' ? generateTailwindCode(node) : buildExportSvg([node], doc.nodes))}
                        className="flex items-center gap-1 rounded px-2 py-1 text-[10.5px] text-[#b3b3b3] hover:text-white"
                      >
                        {copiedCode === codeTab ? <Check className="h-3 w-3 text-[#0acf83]" /> : <Copy className="h-3 w-3" />}
                        {copiedCode === codeTab ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="max-h-[340px] overflow-auto fig-scroll rounded-[8px] border border-white/[0.08] bg-[#1e1e1e] p-3 font-mono text-[10.5px] leading-relaxed text-[#cfcfcf] whitespace-pre-wrap break-all">
                      {codeTab === 'css' ? generateCssCode(node) : codeTab === 'tailwind' ? generateTailwindCode(node) : buildExportSvg([node], doc.nodes)}
                    </pre>
                  </div>
                </>
              ) : (
                <p className="text-[11px] text-[#8c8c8c]">Select a single layer to inspect code.</p>
              )}
            </div>
          ) : activeTab === 'prototype' ? (
            <div className="px-4 py-4 space-y-4">
              {node ? (
                <>
                  {isFrameLike && node.parentId === null && (
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                      <span className="text-[11.5px] font-medium">Flow starting point</span>
                      <button
                        onClick={() => patchSelected({ isFlowStart: !node.isFlowStart, flowName: node.flowName || 'Flow 1' })}
                        className={`rounded-[6px] px-2.5 py-1 text-[10.5px] font-medium ${node.isFlowStart ? 'bg-[#0d99ff] text-white' : 'bg-[#383838] text-[#b3b3b3]'}`}
                      >
                        {node.isFlowStart ? 'Active' : 'Add'}
                      </button>
                    </div>
                  )}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold">Interactions</span>
                      {iconBtn('Add interaction', () => {
                        const dest = pageFrames.find((f) => f.id !== node.id)?.id || pageFrames[0]?.id;
                        const next: PrototypeInteraction = { id: uid('int'), trigger: 'on-click', action: 'navigate', destinationId: dest, transition: 'dissolve', durationMs: 300 };
                        patchSelected({ interactions: [...(node.interactions || []), next] });
                      }, <Plus className="h-3.5 w-3.5" />)}
                    </div>
                    {(node.interactions || []).length === 0 ? (
                      <p className="text-[11px] text-[#8c8c8c]">No interactions yet. Click + to connect frames.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {(node.interactions || []).map((inter, idx) => {
                          const updateInter = (p: Partial<PrototypeInteraction>) => {
                            const list = [...(node.interactions || [])];
                            list[idx] = { ...list[idx], ...p };
                            patchSelected({ interactions: list });
                          };
                          return (
                            <div key={inter.id} className="space-y-2 rounded-[8px] border border-white/[0.08] bg-[#242424] p-2.5">
                              <div className="flex items-center gap-1.5">
                                <div className="flex-1">
                                  <ModernSelect
                                    value={inter.trigger}
                                    compact
                                    options={[
                                      { value: 'on-click', label: 'On click' },
                                      { value: 'on-hover', label: 'On hover' },
                                      { value: 'after-delay', label: 'After delay' },
                                    ]}
                                    onChange={(v) => updateInter({ trigger: v as PrototypeInteraction['trigger'] })}
                                  />
                                </div>
                                <button
                                  onClick={() => patchSelected({ interactions: (node.interactions || []).filter((x) => x.id !== inter.id) })}
                                  className="flex h-6 w-6 items-center justify-center rounded text-[#9e9e9e] hover:bg-white/[0.08] hover:text-red-400"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                              </div>
                              <ModernSelect
                                value={inter.destinationId || ''}
                                compact
                                placeholder="Destination…"
                                options={[
                                  { value: '', label: 'None' },
                                  ...pageFrames.map((f) => ({ value: f.id, label: f.name })),
                                ]}
                                onChange={(v) => updateInter({ action: 'navigate', destinationId: v })}
                              />
                              <div className="grid grid-cols-2 gap-1.5">
                                <ModernSelect
                                  value={inter.transition}
                                  compact
                                  options={[
                                    { value: 'instant', label: 'Instant' },
                                    { value: 'dissolve', label: 'Dissolve' },
                                    { value: 'slide-left', label: 'Slide left' },
                                    { value: 'slide-right', label: 'Slide right' },
                                  ]}
                                  onChange={(v) => updateInter({ transition: v as PrototypeInteraction['transition'] })}
                                />
                                <NumericInput value={inter.durationMs} min={0} max={3000} step={50} suffix="ms" onChange={(v) => updateInter({ durationMs: v })} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-[11px] text-[#8c8c8c]">Select a layer to add interactions.</p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {/* Node / Multi-selection Header with Component dropdown & Boolean/More actions menu */}
              <div className="relative flex h-[46px] items-center justify-between gap-2 px-4">
                <button className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold capitalize text-white hover:opacity-80">
                  <span className="truncate">
                    {node ? node.name : `${selectedNodes.length} layers`}
                  </span>
                  <ChevronDown className="h-3 w-3 shrink-0 text-[#8c8c8c]" />
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  {/* Component Split Button + Dropdown */}
                  {node?.type === 'instance' ? (
                    iconBtn('Detach instance', onDetachInstance, <Unlink className="h-3.5 w-3.5" />)
                  ) : isComponentLike ? (
                    <>
                      {iconBtn('Add variant', () => onAddVariant?.(), <FigComponentSetIcon size={14} className="text-[#9747ff]" />)}
                    </>
                  ) : (
                    <div className="relative flex items-center">
                      <button
                        type="button"
                        title="Create component (Ctrl+Alt+K)"
                        onClick={onCreateComponent}
                        className="flex h-[26px] w-[24px] items-center justify-center rounded-l-[5px] text-[#b3b3b3] hover:bg-white/[0.08] hover:text-white"
                      >
                        <FigComponentIcon size={14} />
                      </button>
                      <button
                        type="button"
                        title="More component options"
                        onClick={() => { setCompMenuOpen((v) => !v); setMoreMenuOpen(false); }}
                        className={`flex h-[26px] w-[16px] items-center justify-center rounded-r-[5px] transition-colors ${
                          compMenuOpen ? 'bg-[#0d99ff]/25 text-[#5bbbff]' : 'text-[#8c8c8c] hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                      {compMenuOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setCompMenuOpen(false)} />
                          <div className="fig-pop-in fig-popover absolute right-0 top-8 z-50 w-[228px] rounded-[10px] border border-white/[0.12] bg-[#242424] p-1.5 shadow-2xl">
                            <button
                              type="button"
                              onClick={() => { onCreateComponent(); setCompMenuOpen(false); }}
                              className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                            >
                              <span className="flex items-center gap-2"><FigComponentIcon size={14} />Create component</span>
                              <span className="text-[10px] opacity-60">Ctrl+Alt+K</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { onCreateMultipleComponents?.(); setCompMenuOpen(false); }}
                              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                            >
                              <FigMultipleComponentsIcon size={14} />
                              <span>Create multiple components</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { onCreateComponentSet?.(); setCompMenuOpen(false); }}
                              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                            >
                              <FigComponentSetIcon size={14} />
                              <span>Create component set</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {node && iconBtn('Use as mask (Ctrl+Alt+M)', () => onToggleMask?.(), <FigMaskIcon size={14} />, !!node.isMask)}
                  {node && iconBtn('Rotate 90°', () => patchSelected({ rotation: (node.rotation + 90) % 360 }), <RotateCw className="h-3.5 w-3.5" />)}

                  {/* More actions menu (...) — Ready for dev, Mask, Union, Subtract, Intersect, Exclude, Flatten */}
                  <div className="relative">
                    <button
                      type="button"
                      title="Boolean & more actions"
                      onClick={() => { setMoreMenuOpen((v) => !v); setCompMenuOpen(false); }}
                      className={`flex h-[26px] w-[26px] items-center justify-center rounded-[5px] transition-colors ${
                        moreMenuOpen ? 'bg-white/[0.12] text-white' : 'text-[#b3b3b3] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {moreMenuOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setMoreMenuOpen(false)} />
                        <div className="fig-pop-in fig-popover absolute right-0 top-8 z-50 w-[224px] rounded-[10px] border border-white/[0.12] bg-[#242424] p-1.5 shadow-2xl">
                          <button
                            type="button"
                            onClick={() => { onToggleReadyForDev?.(); setMoreMenuOpen(false); }}
                            className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                          >
                            <FigDevStatusIcon size={14} className={selectedNodes.some((n) => n.readyForDev) ? 'text-[#0acf83]' : ''} />
                            <span>Toggle ready for dev status</span>
                          </button>
                          <div className="my-1 border-t border-white/[0.08]" />
                          <button
                            type="button"
                            onClick={() => { onToggleMask?.(); setMoreMenuOpen(false); }}
                            className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                          >
                            <span className="flex items-center gap-2.5"><FigMaskIcon size={14} />Use as mask</span>
                            <span className="text-[10px] opacity-60">Ctrl+Alt+M</span>
                          </button>
                          <div className="my-1 border-t border-white/[0.08]" />
                          {(
                            [
                              { op: 'union', label: 'Union', key: 'Alt+Shift+U', icon: <FigUnionIcon size={14} /> },
                              { op: 'subtract', label: 'Subtract', key: 'Alt+Shift+S', icon: <FigSubtractIcon size={14} /> },
                              { op: 'intersect', label: 'Intersect', key: 'Alt+Shift+I', icon: <FigIntersectIcon size={14} /> },
                              { op: 'exclude', label: 'Exclude', key: 'Alt+Shift+E', icon: <FigExcludeIcon size={14} /> },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.op}
                              type="button"
                              disabled={selectedNodes.length < 2 && node?.type !== 'boolean'}
                              onClick={() => { onBooleanOp?.(item.op); setMoreMenuOpen(false); }}
                              className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff] disabled:opacity-40 disabled:hover:bg-transparent"
                            >
                              <span className="flex items-center gap-2.5">{item.icon}{item.label}</span>
                              <span className="text-[10px] opacity-60">{item.key}</span>
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => { onFlattenSelected?.(); setMoreMenuOpen(false); }}
                            className="flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                          >
                            <span className="flex items-center gap-2.5"><FigFlattenIcon size={14} />Flatten</span>
                            <span className="text-[10px] opacity-60">Alt+Shift+F</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Component Properties Section (matching Figma Component Properties menu) */}
              {node && isComponentLike && (
                <div className="relative px-4 py-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Properties</span>
                    <div className="relative">
                      <button
                        type="button"
                        title="Create property"
                        onClick={() => setPropMenuOpen((v) => !v)}
                        className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#a3a3a3] hover:bg-white/[0.08] hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      {propMenuOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setPropMenuOpen(false)} />
                          <div className="fig-pop-in fig-popover absolute right-0 top-7 z-50 w-[206px] rounded-[10px] border border-white/[0.12] bg-[#242424] p-1.5 shadow-2xl">
                            <div className="px-2.5 py-1 text-[10.5px] font-medium text-[#8c8c8c]">Create property</div>
                            {(
                              [
                                { type: 'variant', label: 'Variant', icon: <FigVariantIcon size={14} />, def: 'Default' },
                                { type: 'text', label: 'Text', icon: <Type className="h-3.5 w-3.5" />, def: 'Label' },
                                { type: 'boolean', label: 'Boolean', icon: <FigBooleanPropIcon size={14} />, def: 'true' },
                                { type: 'instance-swap', label: 'Instance swap', icon: <FigVariantIcon size={14} />, def: 'Default' },
                                { type: 'slot', label: 'Slot', icon: <FigSlotPropIcon size={14} />, def: 'Content' },
                              ] as { type: ComponentPropertyType; label: string; icon: React.ReactNode; def: string }[]
                            ).map((item) => (
                              <button
                                key={item.type}
                                type="button"
                                onClick={() => {
                                  const existing = node.componentProperties || [];
                                  const prop: ComponentProperty = {
                                    id: uid('cp'),
                                    name: item.type === 'variant' ? `Property ${existing.length + 1}` : `${item.label} ${existing.length + 1}`,
                                    type: item.type,
                                    defaultValue: item.def,
                                    options: item.type === 'variant' ? ['Default', 'Hover'] : undefined,
                                  };
                                  patchSelected({ componentProperties: [...existing, prop] });
                                  setPropMenuOpen(false);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                              >
                                {item.icon}
                                <span>{item.label}</span>
                              </button>
                            ))}
                            <div className="my-1 border-t border-white/[0.08]" />
                            <div className="px-2.5 py-1 text-[10.5px] font-medium text-[#8c8c8c]">Expose properties from</div>
                            <button
                              type="button"
                              onClick={() => {
                                patchSelected({ exposedNestedInstances: !node.exposedNestedInstances });
                                setPropMenuOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0d99ff]"
                            >
                              <span className="flex items-center gap-2.5">
                                <FigNestedExposeIcon size={14} />
                                Nested instances
                              </span>
                              {node.exposedNestedInstances && <Check className="h-3.5 w-3.5 text-[#0acf83]" />}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {(node.componentProperties || []).length === 0 && !node.exposedNestedInstances ? (
                    <p className="text-[10.5px] text-[#8c8c8c]">Click + to add Variant, Text, Boolean, Instance swap, or Slot properties.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {(node.componentProperties || []).map((prop) => (
                        <div
                          key={prop.id}
                          className="group flex items-center gap-2 rounded-[6px] bg-[#383838] px-2 py-1.5 text-[11px]"
                        >
                          <span className="shrink-0 text-[#b3b3b3]">
                            {prop.type === 'boolean' ? (
                              <FigBooleanPropIcon size={13} />
                            ) : prop.type === 'text' ? (
                              <Type className="h-3 w-3" />
                            ) : prop.type === 'slot' ? (
                              <FigSlotPropIcon size={13} />
                            ) : (
                              <FigVariantIcon size={13} />
                            )}
                          </span>
                          <input
                            value={prop.name}
                            onChange={(e) =>
                              patchSelected({
                                componentProperties: (node.componentProperties || []).map((p) =>
                                  p.id === prop.id ? { ...p, name: e.target.value } : p
                                ),
                              })
                            }
                            className="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-white outline-none"
                          />
                          {prop.type === 'boolean' ? (
                            <button
                              type="button"
                              onClick={() =>
                                patchSelected({
                                  componentProperties: (node.componentProperties || []).map((p) =>
                                    p.id === prop.id ? { ...p, defaultValue: p.defaultValue === 'true' ? 'false' : 'true' } : p
                                  ),
                                })
                              }
                              className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                                prop.defaultValue === 'true' ? 'bg-[#0d99ff]/25 text-[#5bbbff]' : 'bg-white/10 text-[#9e9e9e]'
                              }`}
                            >
                              {prop.defaultValue === 'true' ? 'True' : 'False'}
                            </button>
                          ) : (
                            <input
                              value={prop.defaultValue}
                              onChange={(e) =>
                                patchSelected({
                                  componentProperties: (node.componentProperties || []).map((p) =>
                                    p.id === prop.id ? { ...p, defaultValue: e.target.value } : p
                                  ),
                                })
                              }
                              className="w-[68px] shrink-0 rounded bg-black/25 px-1.5 py-0.5 text-right text-[10px] text-[#d4d4d4] outline-none"
                            />
                          )}
                          <button
                            type="button"
                            title="Remove property"
                            onClick={() =>
                              patchSelected({
                                componentProperties: (node.componentProperties || []).filter((p) => p.id !== prop.id),
                              })
                            }
                            className="hidden h-4 w-4 shrink-0 items-center justify-center rounded text-[#8c8c8c] hover:text-red-400 group-hover:flex"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {node.exposedNestedInstances && (
                        <div className="flex items-center justify-between rounded-[6px] border border-[#9747ff]/30 bg-[#9747ff]/10 px-2.5 py-1.5 text-[10.5px] text-[#c89eff]">
                          <span className="flex items-center gap-1.5">
                            <FigNestedExposeIcon size={12} />
                            Nested instances exposed
                          </span>
                          <button
                            type="button"
                            onClick={() => patchSelected({ exposedNestedInstances: false })}
                            className="text-[#a3a3a3] hover:text-white"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Connector Settings (when a workflow Connector is selected) */}
              {node && node.type === 'connector' && node.connector && (
                <div className="px-4 py-3 space-y-2.5">
                  <div className="text-[11px] font-semibold tracking-[-0.005em] text-white">Connector</div>
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-medium text-[#9e9e9e]">Path style</div>
                    <div className="grid grid-cols-3 gap-1 rounded-[6px] bg-[#383838] p-0.5">
                      {(['elbow', 'curved', 'straight'] as const).map((rt) => (
                        <button
                          key={rt}
                          type="button"
                          onClick={() => patchSelected({ connector: { ...node.connector!, routing: rt } })}
                          className={`h-[24px] rounded-[4px] text-[10.5px] font-medium capitalize transition-colors ${
                            node.connector!.routing === rt ? 'bg-[#2c2c2c] text-white shadow-sm' : 'text-[#9e9e9e] hover:text-white'
                          }`}
                        >
                          {rt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-medium text-[#9e9e9e]">Label</div>
                    <input
                      value={node.connector.label || ''}
                      placeholder="e.g. Yes, Next, Submit…"
                      onChange={(e) => patchSelected({ connector: { ...node.connector!, label: e.target.value } })}
                      className="h-[28px] w-full rounded-[6px] border border-white/[0.08] bg-[#383838] px-2.5 text-[11px] text-white outline-none focus:border-[#0d99ff]"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] text-[#d4d4d4]">
                    <input
                      type="checkbox"
                      checked={node.connector.arrowEnd !== false}
                      onChange={(e) => patchSelected({ connector: { ...node.connector!, arrowEnd: e.target.checked } })}
                      className="h-3.5 w-3.5 rounded accent-[#0d99ff]"
                    />
                    Arrowhead at end
                  </label>
                </div>
              )}

              {/* Position Section — EXACT match to Figma screenshot */}
              {(() => {
                const first = selectedNodes[0];
                const isMixedX = selectedNodes.length > 1 && selectedNodes.some((n) => Math.round(n.x) !== Math.round(first.x));
                const isMixedY = selectedNodes.length > 1 && selectedNodes.some((n) => Math.round(n.y) !== Math.round(first.y));
                const isMixedRot = selectedNodes.length > 1 && selectedNodes.some((n) => Math.round(n.rotation) !== Math.round(first.rotation));
                const allFlipH = selectedNodes.length > 0 && selectedNodes.every((n) => n.flipH);
                const allFlipV = selectedNodes.length > 0 && selectedNodes.every((n) => n.flipV);
                return (
                  <div className="px-4 py-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Position</span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10.5px] text-[#8c8c8c]">Alignment</div>
                      <div className="flex items-center gap-1.5">
                        <div className="flex flex-1 rounded-[6px] bg-[#383838] p-0.5">
                          <button title="Align left" onClick={() => onAlign('left')} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"><AlignStartVertical className="h-3.5 w-3.5" /></button>
                          <button title="Center horizontal" onClick={() => onAlign('hcenter')} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"><AlignCenterVertical className="h-3.5 w-3.5" /></button>
                          <button title="Align right" onClick={() => onAlign('right')} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"><AlignEndVertical className="h-3.5 w-3.5" /></button>
                        </div>
                        <div className="flex flex-1 rounded-[6px] bg-[#383838] p-0.5">
                          <button title="Align top" onClick={() => onAlign('top')} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"><AlignStartHorizontal className="h-3.5 w-3.5" /></button>
                          <button title="Center vertical" onClick={() => onAlign('vcenter')} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"><AlignCenterHorizontal className="h-3.5 w-3.5" /></button>
                          <button title="Align bottom" onClick={() => onAlign('bottom')} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"><AlignEndHorizontal className="h-3.5 w-3.5" /></button>
                        </div>
                        <button
                          type="button"
                          title="Tidy up / Align center"
                          onClick={() => onAlign('hcenter')}
                          className="flex h-[28px] w-[24px] shrink-0 items-center justify-center rounded-[5px] text-[#b3b3b3] hover:bg-white/[0.08] hover:text-white"
                        >
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                            <line x1="2" y1="3" x2="12" y2="3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                            <rect x="4" y="5.5" width="6" height="3" rx="0.6" fill="currentColor" />
                            <line x1="2" y1="11" x2="12" y2="11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10.5px] text-[#8c8c8c]">Position</div>
                      <div className="grid grid-cols-2 gap-2">
                        <NumericInput
                          label="X"
                          value={Math.round(first.x)}
                          mixed={isMixedX}
                          onChange={(v) => patchAllSelected({ x: v })}
                        />
                        <NumericInput
                          label="Y"
                          value={Math.round(first.y)}
                          mixed={isMixedY}
                          onChange={(v) => patchAllSelected({ y: v })}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10.5px] text-[#8c8c8c]">Rotation</div>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <NumericInput
                            label={<FigRotationIcon size={12} />}
                            value={Math.round(first.rotation)}
                            mixed={isMixedRot}
                            suffix="°"
                            onChange={(v) => patchAllSelected({ rotation: v })}
                          />
                        </div>
                        <div className="flex shrink-0 rounded-[6px] bg-[#383838] p-0.5">
                          <button
                            type="button"
                            title="Rotate 90°"
                            onClick={() => onUpdateNodes(selectedNodes.map((n) => ({ id: n.id, patch: { rotation: (n.rotation + 90) % 360 } })))}
                            className="flex h-[24px] w-[28px] items-center justify-center rounded-[4px] text-[#d4d4d4] hover:bg-white/[0.08] hover:text-white"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Flip horizontal"
                            onClick={() => onUpdateNodes(selectedNodes.map((n) => ({ id: n.id, patch: { flipH: !allFlipH } })))}
                            className={`flex h-[24px] w-[28px] items-center justify-center rounded-[4px] hover:bg-white/[0.08] ${allFlipH ? 'bg-white/[0.08] text-[#0d99ff]' : 'text-[#d4d4d4]'}`}
                          >
                            <FlipHorizontal2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Flip vertical"
                            onClick={() => onUpdateNodes(selectedNodes.map((n) => ({ id: n.id, patch: { flipV: !allFlipV } })))}
                            className={`flex h-[24px] w-[28px] items-center justify-center rounded-[4px] hover:bg-white/[0.08] ${allFlipV ? 'bg-white/[0.08] text-[#0d99ff]' : 'text-[#d4d4d4]'}`}
                          >
                            <FlipVertical2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Auto Layout Section */}
              {node && (
                <div className="px-4 py-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Auto layout</span>
                    {isFrameLike && (
                      <button
                        title={node.autoLayout?.enabled ? 'Remove auto layout (⌥⇧A)' : 'Add auto layout (⇧A)'}
                        onClick={() =>
                          patchSelected({
                            autoLayout: node.autoLayout?.enabled
                              ? undefined
                              : {
                                  enabled: true, direction: 'vertical', gap: 16,
                                  paddingTop: 24, paddingRight: 24, paddingBottom: 24, paddingLeft: 24,
                                  alignItems: 'start', justifyContent: 'start', wrap: false,
                                },
                          })
                        }
                        className={`flex h-[26px] w-[26px] items-center justify-center rounded-[5px] transition-colors ${
                          node.autoLayout?.enabled ? 'bg-[#0d99ff]/25 text-[#0d99ff]' : 'text-[#9e9e9e] hover:bg-white/[0.08]'
                        }`}
                      >
                        <FigAutoLayoutIcon size={14} dir={node.autoLayout?.direction || 'vertical'} />
                      </button>
                    )}
                  </div>

                  {node.autoLayout?.enabled && (
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] text-[#8c8c8c]">Flow</div>
                      <div className="flex items-center gap-1.5">
                        <div className="flex flex-1 rounded-[6px] bg-[#383838] p-0.5">
                          <button title="Freeform" onClick={() => patchSelected({ autoLayout: undefined })} className="flex h-[24px] flex-1 items-center justify-center rounded-[4px] text-[#9e9e9e] hover:text-white"><Grid className="h-3 w-3" /></button>
                          <button title="Vertical" onClick={() => patchSelected({ autoLayout: { ...node.autoLayout!, direction: 'vertical' } })} className={`flex h-[24px] flex-1 items-center justify-center rounded-[4px] ${node.autoLayout.direction === 'vertical' ? 'bg-[#2c2c2c] text-white' : 'text-[#9e9e9e]'}`}><ArrowDown className="h-3.5 w-3.5" /></button>
                          <button title="Horizontal" onClick={() => patchSelected({ autoLayout: { ...node.autoLayout!, direction: 'horizontal' } })} className={`flex h-[24px] flex-1 items-center justify-center rounded-[4px] ${node.autoLayout.direction === 'horizontal' ? 'bg-[#2c2c2c] text-white' : 'text-[#9e9e9e]'}`}><ArrowRight className="h-3.5 w-3.5" /></button>
                        </div>
                        <button
                          title="Wrap"
                          onClick={() => patchSelected({ autoLayout: { ...node.autoLayout!, wrap: !node.autoLayout!.wrap } })}
                          className={`flex h-[28px] w-[28px] items-center justify-center rounded-[5px] ${node.autoLayout.wrap ? 'bg-[#0d99ff]/20 text-[#0d99ff]' : 'text-[#9e9e9e] hover:bg-white/[0.08]'}`}
                        >
                          <WrapText className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-[10.5px] text-[#8c8c8c]">Resizing</div>
                    <div className="grid grid-cols-2 gap-2">
                      <NumericInput label="W" min={1} value={node.width} onChange={(v) => patchSelected({ width: v })} />
                      <NumericInput label="H" min={1} value={node.height} onChange={(v) => patchSelected({ height: v })} />
                    </div>
                    {isFrameLike && (
                      <ModernSelect
                        value=""
                        compact
                        placeholder="Frame presets…"
                        menuMinWidth={224}
                        options={FRAME_PRESET_CATEGORIES.flatMap((c) =>
                          c.items.map((p) => ({
                            value: p.name,
                            label: `${c.category} · ${p.name}`,
                            sublabel: `${p.w}×${p.h}`,
                          }))
                        )}
                        onChange={(val) => {
                          const p = FRAME_PRESET_CATEGORIES.flatMap((c) => c.items).find((x) => x.name === val);
                          if (p) patchSelected({ width: p.w, height: p.h });
                        }}
                      />
                    )}
                  </div>

                  {node.autoLayout?.enabled && (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <div className="mb-1.5 text-[10.5px] text-[#8c8c8c]">Alignment</div>
                          <div className="grid h-[68px] w-full grid-cols-3 grid-rows-3 rounded-[6px] bg-[#383838] p-1.5">
                            {(['start', 'center', 'end'] as const).map((vy) =>
                              (['start', 'center', 'end'] as const).map((hx) => {
                                const isActive = node.autoLayout!.alignItems === vy && node.autoLayout!.justifyContent === hx;
                                return (
                                  <button
                                    key={`${vy}_${hx}`}
                                    onClick={() => patchSelected({ autoLayout: { ...node.autoLayout!, alignItems: vy, justifyContent: hx } })}
                                    className="flex items-center justify-center rounded hover:bg-white/[0.06]"
                                  >
                                    {isActive ? (
                                      <span className="flex flex-col gap-[2px]">
                                        <span className="h-[1.5px] w-2.5 rounded bg-[#0d99ff]" />
                                        <span className="h-[1.5px] w-3.5 rounded bg-[#0d99ff]" />
                                        <span className="h-[1.5px] w-2 rounded bg-[#0d99ff]" />
                                      </span>
                                    ) : (
                                      <span className="h-[2.5px] w-[2.5px] rounded-full bg-[#7f7f7f]" />
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 text-[10.5px] text-[#8c8c8c]">Gap</div>
                          <NumericInput
                            label={<FigGapIcon size={12} />}
                            min={0}
                            value={node.autoLayout.gap}
                            onChange={(v) => patchSelected({ autoLayout: { ...node.autoLayout!, gap: v } })}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10.5px] text-[#8c8c8c]">Padding</div>
                        <div className="grid grid-cols-2 gap-2">
                          <NumericInput
                            label={<FigPaddingHIcon size={12} />}
                            min={0}
                            value={node.autoLayout.paddingLeft}
                            onChange={(v) => patchSelected({ autoLayout: { ...node.autoLayout!, paddingLeft: v, paddingRight: v } })}
                          />
                          <NumericInput
                            label={<FigPaddingVIcon size={12} />}
                            min={0}
                            value={node.autoLayout.paddingTop}
                            onChange={(v) => patchSelected({ autoLayout: { ...node.autoLayout!, paddingTop: v, paddingBottom: v } })}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {isFrameLike && (
                    <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] text-[#d4d4d4]">
                      <input
                        type="checkbox"
                        checked={!!node.clipContent}
                        onChange={(e) => patchSelected({ clipContent: e.target.checked })}
                        className="h-3.5 w-3.5 rounded accent-[#0d99ff]"
                      />
                      Clip content
                    </label>
                  )}
                </div>
              )}

              {/* Appearance */}
              <div className="px-4 py-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Appearance</span>
                  <div className="flex items-center gap-0.5">
                    {node && iconBtn(node.visible ? 'Hide' : 'Show', () => patchSelected({ visible: !node.visible }), node.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />)}
                    {node && iconBtn('Blend mode', () => {}, <Droplet className="h-3.5 w-3.5" />)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label={<FigOpacityIcon size={12} />}
                    min={0}
                    max={100}
                    value={Math.round((node?.opacity ?? selectedNodes[0].opacity) * 100)}
                    suffix="%"
                    onChange={(v) => patchAllSelected({ opacity: v / 100 })}
                  />
                  {node && (
                    <NumericInput
                      label={<FigCornerRadiusIcon size={12} />}
                      min={0}
                      max={999}
                      value={node.cornerRadius}
                      onChange={(v) => patchSelected({ cornerRadius: v, independentCorners: false })}
                    />
                  )}
                </div>
                {node && (
                  <ModernSelect
                    value={node.blendMode}
                    compact
                    options={BLEND_MODES.map((m) => ({
                      value: m,
                      label: m.replace('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                    }))}
                    onChange={(v) => patchSelected({ blendMode: v as BlendMode })}
                  />
                )}
              </div>

              {/* Typography */}
              {node && node.type === 'text' && (
                <div className="px-4 py-3 space-y-2.5">
                  <div className="text-[11px] font-semibold tracking-[-0.005em] text-white">Typography</div>
                  <ModernSelect
                    value={node.fontFamily || 'DM Sans'}
                    compact
                    options={FONT_FAMILIES.map((f) => ({ value: f, label: f }))}
                    onChange={(v) => patchSelected({ fontFamily: v })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <ModernSelect
                      value={node.fontWeight || 400}
                      compact
                      options={[
                        { value: 300, label: 'Light' },
                        { value: 400, label: 'Regular' },
                        { value: 500, label: 'Medium' },
                        { value: 600, label: 'Semi Bold' },
                        { value: 700, label: 'Bold' },
                        { value: 800, label: 'Extra Bold' },
                      ]}
                      onChange={(v) => patchSelected({ fontWeight: Number(v) })}
                    />
                    <NumericInput label="Sz" min={6} max={320} value={node.fontSize || 16} onChange={(v) => patchSelected({ fontSize: v })} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 rounded-[6px] bg-[#383838] p-0.5">
                      {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight], ['justify', AlignJustify]] as const).map(([val, Icon]) => (
                        <button key={val} onClick={() => patchSelected({ textAlign: val })} className={`flex flex-1 items-center justify-center rounded-[4px] py-1 ${node.textAlign === val ? 'bg-[#2c2c2c] text-white' : 'text-[#8c8c8c]'}`}>
                          <Icon className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => patchSelected({ textDirection: node.textDirection === 'rtl' ? 'ltr' : 'rtl' })}
                      className={`h-[26px] rounded-[6px] px-2.5 text-[10px] font-medium ${node.textDirection === 'rtl' ? 'bg-[#0d99ff]/20 text-[#0d99ff]' : 'bg-[#383838] text-[#b3b3b3]'}`}
                    >
                      {node.textDirection === 'rtl' ? 'RTL' : 'LTR'}
                    </button>
                  </div>
                </div>
              )}

              {/* Fill Section — symmetric padding + full Fill↔Stroke copy/paste */}
              {node && (
                <div className="relative px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Fill</span>
                    <div className="flex items-center gap-1">
                      {paintClipboard &&
                        iconBtn(
                          paintClipboard.kind === 'fill' ? 'Paste fill (all properties)' : 'Paste stroke color into fill',
                          () => {
                            if (paintClipboard.kind === 'fill') {
                              const pasted: Fill = {
                                ...JSON.parse(JSON.stringify(paintClipboard.data)),
                                id: uid('f'),
                              };
                              patchSelected({ fills: [...node.fills, pasted] });
                            } else {
                              const s = paintClipboard.data;
                              const pasted: Fill = {
                                id: uid('f'),
                                type: 'solid',
                                visible: s.visible,
                                color: s.color,
                                opacity: s.opacity,
                                styleId: s.styleId,
                              };
                              patchSelected({ fills: [...node.fills, pasted] });
                            }
                            flashCopied('paste-fill');
                          },
                          copiedFlash === 'paste-fill' ? <Check className="h-3.5 w-3.5 text-[#0acf83]" /> : <ClipboardPaste className="h-3.5 w-3.5" />
                        )}
                      {iconBtn('Apply color style', () => {
                        setStyleSearchQuery('');
                        setStylePickerItemId(node.fills[0]?.id || null);
                        setStylePickerTarget((v) => (v === 'fill' && !stylePickerItemId ? null : 'fill'));
                      }, <FigStylesGridIcon size={14} />, stylePickerTarget === 'fill')}
                      {iconBtn('Add fill', () => {
                        const next: Fill = { id: uid('f'), type: 'solid', visible: true, opacity: 1, color: '#d9d9d9' };
                        patchSelected({ fills: [...node.fills, next] });
                      }, <Plus className="h-3.5 w-3.5" />)}
                    </div>
                  </div>

                  {stylePickerTarget === 'fill' && renderStylePickerPanel('fill')}

                  {node.fills.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {node.fills.map((fill) => {
                      const matched = fill.type === 'solid' ? findStyle(fill.color, fill.styleId) : undefined;
                      const updateFill = (p: Partial<Fill>) => {
                        patchSelected({ fills: node.fills.map((f) => (f.id === fill.id ? { ...f, ...p } : f)) });
                      };
                      return (
                        <div key={fill.id} className="flex items-center gap-1.5">
                          {/* Unified Figma pill: [swatch | label | opacity %] */}
                          <div className="flex h-[30px] min-w-0 flex-1 items-center overflow-hidden rounded-[6px] border border-transparent bg-[#383838] transition-colors hover:border-white/[0.12] focus-within:border-[#0d99ff]">
                            <button
                              type="button"
                              onClick={() => {
                                if (fill.type === 'image') {
                                  onSelectImageForFill(node.id, fill.id);
                                } else if (matched) {
                                  // Clicking an applied color style opens the searchable, categorized style list FIRST
                                  setActiveFillPicker(null);
                                  setStyleSearchQuery('');
                                  if (stylePickerTarget === 'fill' && stylePickerItemId === fill.id) {
                                    setStylePickerTarget(null);
                                    setStylePickerItemId(null);
                                  } else {
                                    setStylePickerTarget('fill');
                                    setStylePickerItemId(fill.id);
                                  }
                                } else {
                                  setActiveFillPicker(activeFillPicker === fill.id ? null : fill.id);
                                }
                              }}
                              className="flex h-full min-w-0 flex-1 items-center gap-2 px-2 text-left"
                            >
                              {fill.type === 'image' && fill.imageSrc ? (
                                <img
                                  src={fill.imageSrc}
                                  alt=""
                                  className="h-[18px] w-[18px] shrink-0 rounded-[3px] border border-white/15 object-cover"
                                />
                              ) : (
                                <span
                                  className={`fig-checker relative h-[18px] w-[18px] shrink-0 overflow-hidden border border-white/20 ${matched ? 'rounded-full' : 'rounded-[3px]'}`}
                                >
                                  <span
                                    className="absolute inset-0"
                                    style={{
                                      background:
                                        fill.type === 'linear-gradient' && fill.gradientStops?.length
                                          ? `linear-gradient(${fill.gradientAngle ?? 135}deg, ${fill.gradientStops[0].color}, ${fill.gradientStops[1]?.color || '#9747ff'})`
                                          : hexToRgba(fill.color || '#d9d9d9', fill.opacity),
                                    }}
                                  />
                                </span>
                              )}

                              {matched ? (
                                <span className="truncate text-[11px] font-medium text-white">
                                  {getStyleDisplayName(matched)}
                                </span>
                              ) : fill.type === 'solid' ? (
                                <input
                                  type="text"
                                  value={fill.color.replace('#', '').toUpperCase()}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const v = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                                    if (v.length === 6) updateFill({ color: `#${v}`, styleId: undefined });
                                  }}
                                  className="w-full min-w-0 bg-transparent font-mono text-[11px] font-medium text-white outline-none"
                                />
                              ) : (
                                <span className="truncate text-[11px] font-medium text-white">
                                  {fill.type === 'image' ? 'Image' : 'Gradient'}
                                </span>
                              )}
                            </button>

                            {matched && (
                              <button
                                type="button"
                                title="Edit style"
                                onClick={() => setEditingStyle(matched)}
                                className="flex h-full items-center px-1 text-[#9e9e9e] hover:text-white"
                              >
                                <SlidersHorizontal className="h-3 w-3" />
                              </button>
                            )}

                            <div className="h-full w-px bg-white/[0.08]" />
                            <div className="flex h-full w-[54px] shrink-0 items-center justify-between px-2">
                              <input
                                type="text"
                                value={Math.round(fill.opacity * 100)}
                                onChange={(e) => {
                                  const n = parseInt(e.target.value, 10);
                                  if (!Number.isNaN(n)) updateFill({ opacity: Math.max(0, Math.min(100, n)) / 100 });
                                }}
                                className="w-full bg-transparent text-right font-mono text-[11px] text-white outline-none tabular-nums"
                              />
                              <span className="ml-0.5 text-[10px] text-[#9e9e9e]">%</span>
                            </div>
                          </div>

                          {iconBtn(
                            'Copy fill (paste into Fill or Stroke)',
                            () => {
                              setPaintClipboard({ kind: 'fill', data: JSON.parse(JSON.stringify(fill)) });
                              flashCopied(`cf_${fill.id}`);
                            },
                            copiedFlash === `cf_${fill.id}` ? <Check className="h-3 w-3 text-[#0acf83]" /> : <Copy className="h-3 w-3" />
                          )}
                          {iconBtn(fill.visible ? 'Hide' : 'Show', () => updateFill({ visible: !fill.visible }), fill.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />)}
                          {iconBtn('Remove', () => patchSelected({ fills: node.fills.filter((f) => f.id !== fill.id) }), <Minus className="h-3.5 w-3.5" />)}

                          {activeFillPicker === fill.id && (
                            <FillPickerPopover
                              fill={fill}
                              colorStyles={doc.colorStyles}
                              pageColors={pageColors}
                              rightOffset={width + 14}
                              onChange={updateFill}
                              onCreateStyle={onCreateColorStyle}
                              onEditStyle={(st) => setEditingStyle(st)}
                              onClose={() => setActiveFillPicker(null)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              )}

              {/* Stroke Section — symmetric padding + full Stroke↔Fill copy/paste */}
              {node && (
                <div className="relative px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Stroke</span>
                    <div className="flex items-center gap-1">
                      {paintClipboard &&
                        iconBtn(
                          paintClipboard.kind === 'stroke' ? 'Paste stroke (all properties)' : 'Paste fill color into stroke',
                          () => {
                            if (paintClipboard.kind === 'stroke') {
                              const pasted: Stroke = {
                                ...JSON.parse(JSON.stringify(paintClipboard.data)),
                                id: uid('s'),
                              };
                              patchSelected({ strokes: [...node.strokes, pasted] });
                            } else {
                              const f = paintClipboard.data;
                              const resolvedColor =
                                (f.type === 'linear-gradient' || f.type === 'radial-gradient') && f.gradientStops?.length
                                  ? f.gradientStops[0].color
                                  : f.color;
                              const resolvedOpacity =
                                (f.type === 'linear-gradient' || f.type === 'radial-gradient') && f.gradientStops?.length
                                  ? f.gradientStops[0].opacity * f.opacity
                                  : f.opacity;
                              const pasted: Stroke = {
                                id: uid('s'),
                                visible: f.visible,
                                color: resolvedColor,
                                opacity: resolvedOpacity,
                                styleId: f.type === 'solid' ? f.styleId : undefined,
                                weight: node.strokes[0]?.weight ?? 1,
                                align: node.strokes[0]?.align ?? 'inside',
                                style: node.strokes[0]?.style ?? 'solid',
                              };
                              patchSelected({ strokes: [...node.strokes, pasted] });
                            }
                            flashCopied('paste-stroke');
                          },
                          copiedFlash === 'paste-stroke' ? <Check className="h-3.5 w-3.5 text-[#0acf83]" /> : <ClipboardPaste className="h-3.5 w-3.5" />
                        )}
                      {iconBtn('Apply stroke style', () => {
                        setStyleSearchQuery('');
                        setStylePickerItemId(node.strokes[0]?.id || null);
                        setStylePickerTarget((v) => (v === 'stroke' && !stylePickerItemId ? null : 'stroke'));
                      }, <FigStylesGridIcon size={14} />, stylePickerTarget === 'stroke')}
                      {iconBtn('Add stroke', () => {
                        const next: Stroke = { id: uid('s'), visible: true, color: '#000000', opacity: 1, weight: 1, align: 'inside', style: 'solid' };
                        patchSelected({ strokes: [...node.strokes, next] });
                      }, <Plus className="h-3.5 w-3.5" />)}
                    </div>
                  </div>

                  {stylePickerTarget === 'stroke' && renderStylePickerPanel('stroke')}

                  {node.strokes.length > 0 && (
                  <div className="mt-2.5 space-y-3">
                    {node.strokes.map((st) => {
                      const matched = findStyle(st.color, st.styleId);
                      const updateStroke = (p: Partial<Stroke>) =>
                        patchSelected({ strokes: node.strokes.map((s) => (s.id === st.id ? { ...s, ...p } : s)) });
                      const sides = st.sideWeights || { top: st.weight, right: st.weight, bottom: st.weight, left: st.weight };
                      const isLineLike = node.type === 'line' || node.type === 'arrow' || node.type === 'connector' || (node.type === 'vector' && !node.closedPath);
                      const effStartCap: LineCapMarker =
                        st.startCap ??
                        (st.cap === 'round' ? 'round' : st.cap === 'square' ? 'square' : 'none');
                      const effEndCap: LineCapMarker =
                        st.endCap ??
                        (node.type === 'arrow'
                          ? 'line-arrow'
                          : node.type === 'connector'
                            ? node.connector?.arrowEnd === false ? 'none' : 'line-arrow'
                            : st.cap === 'round'
                              ? 'round'
                              : st.cap === 'square'
                                ? 'square'
                                : 'none');

                      return (
                        <div key={st.id} className="space-y-2.5">
                          {/* Row 1: Unified pill [swatch | hex | 100 %] + eye + minus */}
                          <div className="flex items-center gap-1.5">
                            <div className="flex h-[30px] min-w-0 flex-1 items-center overflow-hidden rounded-[6px] border border-transparent bg-[#383838] transition-colors hover:border-white/[0.12] focus-within:border-[#0d99ff]">
                              <button
                                type="button"
                                onClick={() => {
                                  if (matched) {
                                    setActiveStrokePicker(null);
                                    setStyleSearchQuery('');
                                    if (stylePickerTarget === 'stroke' && stylePickerItemId === st.id) {
                                      setStylePickerTarget(null);
                                      setStylePickerItemId(null);
                                    } else {
                                      setStylePickerTarget('stroke');
                                      setStylePickerItemId(st.id);
                                    }
                                  } else {
                                    setActiveStrokePicker(activeStrokePicker === st.id ? null : st.id);
                                  }
                                }}
                                className="flex h-full min-w-0 flex-1 items-center gap-2 px-2 text-left"
                              >
                                <span
                                  className={`fig-checker relative h-[18px] w-[18px] shrink-0 overflow-hidden border border-white/20 ${matched ? 'rounded-full' : 'rounded-[3px]'}`}
                                >
                                  <span
                                    className="absolute inset-0"
                                    style={{ backgroundColor: hexToRgba(st.color, st.opacity) }}
                                  />
                                </span>
                                {matched ? (
                                  <span className="truncate text-[11px] font-medium text-white">
                                    {getStyleDisplayName(matched)}
                                  </span>
                                ) : (
                                  <input
                                    type="text"
                                    value={st.color.replace('#', '').toUpperCase()}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      const v = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                                      if (v.length === 6) updateStroke({ color: `#${v}`, styleId: undefined });
                                    }}
                                    className="w-full min-w-0 bg-transparent font-mono text-[11px] font-medium text-white outline-none"
                                  />
                                )}
                              </button>
                              {matched && (
                                <button
                                  type="button"
                                  title="Edit style"
                                  onClick={() => setEditingStyle(matched)}
                                  className="flex h-full items-center px-1 text-[#9e9e9e] hover:text-white"
                                >
                                  <SlidersHorizontal className="h-3 w-3" />
                                </button>
                              )}
                              <div className="h-full w-px bg-white/[0.08]" />
                              <div className="flex h-full w-[54px] shrink-0 items-center justify-between px-2">
                                <input
                                  type="text"
                                  value={Math.round(st.opacity * 100)}
                                  onChange={(e) => {
                                    const n = parseInt(e.target.value, 10);
                                    if (!Number.isNaN(n)) updateStroke({ opacity: Math.max(0, Math.min(100, n)) / 100 });
                                  }}
                                  className="w-full bg-transparent text-right font-mono text-[11px] text-white outline-none tabular-nums"
                                />
                                <span className="ml-0.5 text-[10px] text-[#9e9e9e]">%</span>
                              </div>
                            </div>

                            {iconBtn(
                              'Copy stroke (paste into Stroke or Fill)',
                              () => {
                                setPaintClipboard({ kind: 'stroke', data: JSON.parse(JSON.stringify(st)) });
                                flashCopied(`cs_${st.id}`);
                              },
                              copiedFlash === `cs_${st.id}` ? <Check className="h-3 w-3 text-[#0acf83]" /> : <Copy className="h-3 w-3" />
                            )}
                            {iconBtn(st.visible ? 'Hide stroke' : 'Show stroke', () => updateStroke({ visible: !st.visible }), st.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />)}
                            {iconBtn('Remove stroke', () => patchSelected({ strokes: node.strokes.filter((s) => s.id !== st.id) }), <Minus className="h-3.5 w-3.5" />)}

                            {activeStrokePicker === st.id && (
                              <FillPickerPopover
                                fill={{ id: st.id, type: 'solid', visible: st.visible, color: st.color, opacity: st.opacity, styleId: st.styleId }}
                                colorStyles={doc.colorStyles}
                                pageColors={pageColors}
                                rightOffset={width + 14}
                                onChange={(p) => {
                                  if (p.color !== undefined || p.opacity !== undefined || p.styleId !== undefined) {
                                    updateStroke({
                                      ...(p.color !== undefined ? { color: p.color } : {}),
                                      ...(p.opacity !== undefined ? { opacity: p.opacity } : {}),
                                      ...(p.styleId !== undefined ? { styleId: p.styleId } : {}),
                                    });
                                  }
                                }}
                                onCreateStyle={onCreateColorStyle}
                                onEditStyle={(s) => setEditingStyle(s)}
                                onClose={() => setActiveStrokePicker(null)}
                              />
                            )}
                          </div>

                          {/* Row 2: Position + Weight + Settings sliders + Individual strokes */}
                          <div className="flex items-end gap-2">
                            <div className="flex-1 space-y-1.5">
                              <div className="text-[10.5px] text-[#9e9e9e]">Position</div>
                              <ModernSelect
                                value={st.align}
                                menuMinWidth={116}
                                options={[
                                  { value: 'inside', label: 'Inside' },
                                  { value: 'center', label: 'Center' },
                                  { value: 'outside', label: 'Outside' },
                                ]}
                                onChange={(v) => updateStroke({ align: v as Stroke['align'] })}
                              />
                            </div>
                            <div className="flex-1 space-y-1.5">
                              <div className="text-[10.5px] text-[#9e9e9e]">Weight</div>
                              <NumericInput
                                label={<FigStrokeWeightIcon size={13} />}
                                min={0}
                                max={100}
                                value={st.weight}
                                className="!h-[28px] !rounded-[6px] border border-white/[0.08]"
                                onChange={(v) =>
                                  updateStroke({
                                    weight: v,
                                    ...(st.individualSides ? { sideWeights: { top: v, right: v, bottom: v, left: v } } : {}),
                                  })
                                }
                              />
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5 pb-[1px]">
                              {iconBtn(
                                'Stroke settings (Dash / Cap / Join)',
                                () => setActiveStrokeSettings(activeStrokeSettings === st.id ? null : st.id),
                                <SlidersHorizontal className="h-3.5 w-3.5" />,
                                activeStrokeSettings === st.id
                              )}
                              {iconBtn(
                                'Individual strokes',
                                () =>
                                  updateStroke({
                                    individualSides: !st.individualSides,
                                    sideWeights: st.sideWeights || { top: st.weight, right: st.weight, bottom: st.weight, left: st.weight },
                                  }),
                                <FigIndividualStrokesIcon size={14} />,
                                !!st.individualSides
                              )}
                            </div>
                          </div>

                          {/* Row 3: Start point / End point arrow caps for lines, arrows, open vectors & connectors */}
                          {isLineLike && (
                            <div className="grid grid-cols-2 gap-2">
                              <LineCapPicker
                                label="Start point"
                                value={effStartCap}
                                side="start"
                                onChange={(cap) => {
                                  const nextCapAttr = cap === 'round' ? 'round' : cap === 'square' ? 'square' : cap === 'none' ? 'butt' : st.cap;
                                  updateStroke({ startCap: cap, cap: nextCapAttr });
                                }}
                              />
                              <LineCapPicker
                                label="End point"
                                value={effEndCap}
                                side="end"
                                onChange={(cap) => {
                                  const nextCapAttr = cap === 'round' ? 'round' : cap === 'square' ? 'square' : cap === 'none' ? 'butt' : st.cap;
                                  if (node.type === 'connector' && node.connector) {
                                    patchSelected({
                                      strokes: node.strokes.map((s) =>
                                        s.id === st.id ? { ...s, endCap: cap, cap: nextCapAttr } : s
                                      ),
                                      connector: { ...node.connector, arrowEnd: cap !== 'none' && cap !== 'round' && cap !== 'square' },
                                    });
                                  } else {
                                    updateStroke({ endCap: cap, cap: nextCapAttr });
                                  }
                                }}
                              />
                            </div>
                          )}

                          {/* Individual Side Weights */}
                          {st.individualSides && (
                            <div className="grid grid-cols-4 gap-1.5 rounded-[7px] bg-[#242424] p-2">
                              <NumericInput label="T" min={0} max={100} value={sides.top} onChange={(v) => updateStroke({ sideWeights: { ...sides, top: v } })} />
                              <NumericInput label="R" min={0} max={100} value={sides.right} onChange={(v) => updateStroke({ sideWeights: { ...sides, right: v } })} />
                              <NumericInput label="B" min={0} max={100} value={sides.bottom} onChange={(v) => updateStroke({ sideWeights: { ...sides, bottom: v } })} />
                              <NumericInput label="L" min={0} max={100} value={sides.left} onChange={(v) => updateStroke({ sideWeights: { ...sides, left: v } })} />
                            </div>
                          )}

                          {/* Advanced Stroke Settings (Dash / Cap / Join) */}
                          {activeStrokeSettings === st.id && (
                            <div className="fig-pop-in space-y-2.5 rounded-[8px] border border-white/[0.1] bg-[#242424] p-3">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <div className="text-[10px] text-[#9e9e9e]">Stroke style</div>
                                  <ModernSelect
                                    value={st.style}
                                    compact
                                    options={[
                                      { value: 'solid', label: 'Solid' },
                                      { value: 'dashed', label: 'Dashed' },
                                      { value: 'dotted', label: 'Dotted' },
                                    ]}
                                    onChange={(v) => updateStroke({ style: v as Stroke['style'] })}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <div className="text-[10px] text-[#9e9e9e]">Dash pattern</div>
                                  <input
                                    value={st.dashPattern || ''}
                                    onChange={(e) => updateStroke({ dashPattern: e.target.value })}
                                    placeholder="e.g. 6 4"
                                    className="h-[26px] w-full rounded-[6px] border border-white/[0.08] bg-[#383838] px-2 font-mono text-[10.5px] text-white outline-none focus:border-[#0d99ff]"
                                  />
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <div className="text-[10px] text-[#9e9e9e]">End cap</div>
                                  <ModernSelect
                                    value={st.cap || 'butt'}
                                    compact
                                    options={[
                                      { value: 'butt', label: 'None' },
                                      { value: 'round', label: 'Round' },
                                      { value: 'square', label: 'Square' },
                                    ]}
                                    onChange={(v) => updateStroke({ cap: v as Stroke['cap'] })}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <div className="text-[10px] text-[#9e9e9e]">Join</div>
                                  <ModernSelect
                                    value={st.join || 'miter'}
                                    compact
                                    options={[
                                      { value: 'miter', label: 'Miter' },
                                      { value: 'round', label: 'Round' },
                                      { value: 'bevel', label: 'Bevel' },
                                    ]}
                                    onChange={(v) => updateStroke({ join: v as Stroke['join'] })}
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              )}

              {/* Effects */}
              {node && (
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Effects</span>
                    {iconBtn('Add effect', () => {
                      const next: Effect = { id: uid('ef'), type: 'drop-shadow', visible: true, x: 0, y: 8, blur: 20, spread: 0, color: '#000000', opacity: 0.3 };
                      patchSelected({ effects: [...node.effects, next] });
                    }, <Plus className="h-3.5 w-3.5" />)}
                  </div>
                  {node.effects.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {node.effects.map((ef) => {
                      const updateEf = (p: Partial<Effect>) => patchSelected({ effects: node.effects.map((e) => (e.id === ef.id ? { ...e, ...p } : e)) });
                      return (
                        <div key={ef.id} className="space-y-2 rounded-[8px] border border-white/[0.08] bg-[#242424] p-2.5">
                          <div className="flex items-center gap-1.5">
                            <div className="flex-1">
                              <ModernSelect
                                value={ef.type}
                                compact
                                options={[
                                  { value: 'drop-shadow', label: 'Drop shadow' },
                                  { value: 'inner-shadow', label: 'Inner shadow' },
                                  { value: 'layer-blur', label: 'Layer blur' },
                                  { value: 'background-blur', label: 'Background blur' },
                                ]}
                                onChange={(v) => updateEf({ type: v as Effect['type'] })}
                              />
                            </div>
                            {iconBtn('Remove', () => patchSelected({ effects: node.effects.filter((e) => e.id !== ef.id) }), <Minus className="h-3 w-3" />)}
                          </div>
                          {ef.type.includes('shadow') ? (
                            <div className="grid grid-cols-3 gap-1.5">
                              <NumericInput label="X" value={ef.x} onChange={(v) => updateEf({ x: v })} />
                              <NumericInput label="Y" value={ef.y} onChange={(v) => updateEf({ y: v })} />
                              <NumericInput label="B" min={0} value={ef.blur} onChange={(v) => updateEf({ blur: v })} />
                            </div>
                          ) : (
                            <NumericInput label="Blur" min={0} max={200} value={ef.blur} onChange={(v) => updateEf({ blur: v })} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              )}

              {/* Selection Colors */}
              {selectionColors.length > 0 && (
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-[11.5px] font-semibold">Selection colors</span>
                  <div className="flex items-center gap-1.5">
                    {selectionColors.slice(0, 3).map((hex) => (
                      <span key={hex} title={hex} className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: hex }} />
                    ))}
                    {selectionColors.length > 3 && (
                      <span className="ml-0.5 text-[10.5px] text-[#9e9e9e] tabular-nums">+{selectionColors.length - 3}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Layout Guide */}
              {node && isFrameLike && (
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Layout guide</span>
                    {iconBtn('Add layout guide', () => {
                      const next: LayoutGridType = { id: uid('lg'), type: 'columns', visible: true, color: '#ff0000', opacity: 0.08, count: 12, size: 10, gutter: 20, margin: 24 };
                      patchSelected({ layoutGrids: [...(node.layoutGrids || []), next] });
                    }, <Plus className="h-3.5 w-3.5" />)}
                  </div>
                  {(node.layoutGrids || []).length > 0 && (
                    <div className="mt-2 space-y-2">
                      {(node.layoutGrids || []).map((g) => (
                        <div key={g.id} className="flex items-center justify-between rounded-[6px] bg-[#383838] px-2.5 py-1.5 text-[11px]">
                          <span className="capitalize">{g.type} ({g.type === 'grid' ? `${g.size}px` : g.count})</span>
                          <button onClick={() => patchSelected({ layoutGrids: (node.layoutGrids || []).filter((x) => x.id !== g.id) })} className="text-[#9e9e9e] hover:text-white">
                            <Minus className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Export */}
              <div className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[-0.005em] text-white">Export</span>
                  {iconBtn('Add export', () => {
                    if (!node) return;
                    const next: ExportSetting = { id: uid('ex'), scale: 2, format: 'png' };
                    patchSelected({ exports: [...(node.exports || []), next] });
                  }, <Plus className="h-3.5 w-3.5" />)}
                </div>
                {node && (node.exports || []).length > 0 && (
                  <div className="mt-2.5 space-y-2.5">
                {node && (node.exports || []).map((ex) => (
                  <div key={ex.id} className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <ModernSelect
                        value={ex.scale}
                        compact
                        options={[
                          { value: 1, label: '1x' },
                          { value: 2, label: '2x' },
                          { value: 3, label: '3x' },
                          { value: 4, label: '4x' },
                        ]}
                        onChange={(v) => patchSelected({ exports: (node.exports || []).map((x) => (x.id === ex.id ? { ...x, scale: Number(v) as ExportSetting['scale'] } : x)) })}
                      />
                      <ModernSelect
                        value={ex.format}
                        compact
                        options={[
                          { value: 'png', label: 'PNG' },
                          { value: 'jpg', label: 'JPG' },
                          { value: 'svg', label: 'SVG' },
                          { value: 'webp', label: 'WEBP' },
                        ]}
                        onChange={(v) => patchSelected({ exports: (node.exports || []).map((x) => (x.id === ex.id ? { ...x, format: v as ExportSetting['format'] } : x)) })}
                      />
                    </div>
                    <button
                      onClick={() => exportNodes(selectedNodes, doc.nodes, ex.format, ex.scale, node.name.replace(/[^a-z0-9-_]/gi, '_') || 'export')}
                      className="flex h-[30px] w-full items-center justify-center gap-1.5 rounded-[7px] border border-white/[0.14] text-[11px] font-medium hover:bg-white/[0.06]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export {node.name.slice(0, 14)}
                    </button>
                  </div>
                ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Edit Color Style floating popover */}
      {editingStyle && (
        <StyleEditorPopover
          style={editingStyle}
          existingGroups={existingGroups}
          rightOffset={width + 14}
          side="right"
          onSave={(updated) => {
            onUpdateColorStyle(updated);
            setEditingStyle(updated);
          }}
          onDelete={(id) => {
            onDeleteColorStyle(id);
            setEditingStyle(null);
          }}
          onClose={() => setEditingStyle(null)}
        />
      )}

      {/* Floating ? Help / Shortcuts button */}
      <button
        title="Help & Keyboard shortcuts (?)"
        onClick={onOpenShortcuts}
        style={{ right: width + 14 }}
        className="fig-popover fixed bottom-4 z-40 flex h-[32px] w-[32px] items-center justify-center rounded-full border border-white/[0.1] bg-[#2c2c2c] text-[13px] font-semibold text-[#d4d4d4] hover:bg-[#383838] hover:text-white transition-colors"
      >
        ?
      </button>
    </>
  );
};
