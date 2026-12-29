import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BooleanOp,
  CanvasComment,
  CanvasNode,
  ColorStyle,
  CommunityPlugin,
  DesignVariable,
  DocCollaboratorAccess,
  DocumentVersion,
  FigmaDocument,
  FigmaPage,
  Guide,
  PrototypeInteraction,
  ServerMessage,
  ToolType,
  VectorPoint,
} from './types/figma';
import {
  deleteLocalDocument,
  getAllLocalDocuments,
  getMeta,
  saveLocalDocument,
  setMeta,
} from './utils/db';
import {
  applyAutoLayout,
  BoxAnchor,
  buildConnectorPath,
  computeSnap,
  getAbsoluteBounds,
  getAbsolutePosition,
  getAncestorChain,
  getBoxAnchorPoint,
  getChildrenSorted,
  getClosestAnchor,
  getSelectionBounds,
  isDescendantOf,
  pickAutoAnchors,
  RectBox,
  refitAncestorGroups,
  SnapLine,
} from './utils/geometry';
import { createBlankDocument, makeStroke, solidFill, uid } from './utils/seeds';
import { buildExportSvg, exportDocumentJson, exportNodes } from './utils/export';
import { getStyleGroup } from './utils/styles';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { CanvasNodeView } from './components/CanvasNodeView';
import { FloatingToolbar } from './components/FloatingToolbar';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { Rulers } from './components/Rulers';
import { FileBrowser } from './components/FileBrowser';
import { PrototypePlayer } from './components/PrototypePlayer';
import { CommandItem, CommandPalette } from './components/CommandPalette';
import { ShareModal, VersionHistoryModal } from './components/ShareAndVersionsModals';
import { PluginsModal } from './components/PluginsModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { renderModernSvgMarker } from './components/LineCapPicker';
import { MessageSquare, PanelLeftOpen, Send, X } from 'lucide-react';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  mode: 'pan' | 'move' | 'resize' | 'marquee' | 'create' | 'pencil' | 'guide' | 'connector' | 'proto-link';
  startX: number;
  startY: number;
  startPanX?: number;
  startPanY?: number;
  handle?: ResizeHandle;
  guideId?: string;
  createNodeId?: string;
  fromId?: string;
  fromAnchor?: BoxAnchor;
  initialNodes?: Record<string, CanvasNode>;
  initialAbs?: Record<string, { x: number; y: number }>;
  initialChildren?: Record<string, { groupId: string; node: CanvasNode }>;
  initialBox?: RectBox;
  pencilPoints?: VectorPoint[];
  moved?: boolean;
}

interface LinkDraft {
  kind: 'connector' | 'proto-link';
  fromId?: string;
  fromAnchor: BoxAnchor;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  toId?: string;
  toAnchor?: BoxAnchor;
}

const DEFAULT_COLORS = ['#0d99ff', '#a259ff', '#0acf83', '#f24e1e', '#f59e0b', '#ec4899'];

export default function App() {
  const isOnline = useOnlineStatus();
  const [ready, setReady] = useState(false);
  const [docs, setDocs] = useState<FigmaDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activePageId, setActivePageId] = useState<string>('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Collaborator profile
  const [clientId] = useState(() => uid('client'));
  const [userName, setUserName] = useState('Designer');
  const [userEmail, setUserEmail] = useState('');
  const [userColor, setUserColor] = useState(() => DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)]);
  const [spotlightActive, setSpotlightActive] = useState(false);
  const [followingClientId, setFollowingClientId] = useState<string | null>(null);

  // Editor UI state
  const [showPanels, setShowPanels] = useState(true);
  const [leftWidth, setLeftWidth] = useState(() => {
    try {
      const v = Number(localStorage.getItem('fig_left_w'));
      return v >= 248 && v <= 480 ? v : 300;
    } catch { return 300; }
  });
  const [rightWidth, setRightWidth] = useState(() => {
    try {
      const v = Number(localStorage.getItem('fig_right_w'));
      return v >= 252 && v <= 440 ? v : 284;
    } catch { return 284; }
  });
  const [activeTool, setActiveTool] = useState<ToolType>('move');
  const [inspectorTab, setInspectorTab] = useState<'design' | 'prototype'>('design');
  const [devMode, setDevMode] = useState(false);
  const [showRulers, setShowRulers] = useState(true);
  const [showPixelGrid, setShowPixelGrid] = useState(false);
  const [snapToObjects, setSnapToObjects] = useState(true);
  const [outlineMode, setOutlineMode] = useState(false);

  // Selection & viewport
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredProtoId, setHoveredProtoId] = useState<string | null>(null);
  const [altPressed, setAltPressed] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [panX, setPanX] = useState(120);
  const [panY, setPanY] = useState(60);
  const [zoom, setZoom] = useState(0.75);
  const [viewportSize, setViewportSize] = useState({ w: 1440, h: 900 });

  // Interactive overlays
  const [marquee, setMarquee] = useState<RectBox | null>(null);
  const [snapLines, setSnapLines] = useState<SnapLine[]>([]);
  const [penDraft, setPenDraft] = useState<VectorPoint[]>([]);
  const [linkDraft, setLinkDraft] = useState<LinkDraft | null>(null);
  const linkDraftRef = useRef<LinkDraft | null>(null);
  const [openCommentId, setOpenCommentId] = useState<string | null>(null);
  const [commentReply, setCommentReply] = useState('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string | null } | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [pluginsOpen, setPluginsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [installedPlugins, setInstalledPlugins] = useState<CommunityPlugin[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Undo/Redo history & Clipboard
  const [historyPast, setHistoryPast] = useState<FigmaDocument[]>([]);
  const [historyFuture, setHistoryFuture] = useState<FigmaDocument[]>([]);
  const historyBeforeDragRef = useRef<FigmaDocument | null>(null);
  const clipboardRef = useRef<CanvasNode[]>([]);
  const dragRef = useRef<DragState | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const fillImageTargetRef = useRef<{ nodeId: string; fillId: string } | null>(null);
  const presenceThrottleRef = useRef<number>(0);

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) || null,
    [docs, activeDocId]
  );
  const localDocRef = useRef<FigmaDocument | null>(null);
  localDocRef.current = activeDoc;

  const activePage: FigmaPage | undefined = useMemo(() => {
    if (!activeDoc) return undefined;
    return activeDoc.pages.find((p) => p.id === activePageId) || activeDoc.pages[0];
  }, [activeDoc, activePageId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  }, []);

  // Theme sync with <html> .dark
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#1e1e1e' : '#e5e5e5');
    setMeta('theme', theme).catch(() => {});
  }, [theme]);

  // Viewport resize tracking
  useEffect(() => {
    const update = () => setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Boot: load local IndexedDB documents + profile + theme, check ?file= URL
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [localDocs, savedTheme, savedName, savedEmail, savedColor, savedPlugins] = await Promise.all([
        getAllLocalDocuments(),
        getMeta<'dark' | 'light'>('theme', 'dark'),
        getMeta<string>('userName', 'Designer'),
        getMeta<string>('userEmail', ''),
        getMeta<string>('userColor', DEFAULT_COLORS[0]),
        getMeta<CommunityPlugin[]>('installedPlugins', []),
      ]);
      if (!mounted) return;
      setDocs(localDocs);
      setTheme(savedTheme);
      setUserName(savedName);
      setUserEmail(savedEmail);
      setUserColor(savedColor);
      setInstalledPlugins(savedPlugins || []);

      const urlFile = new URLSearchParams(window.location.search).get('file');
      if (urlFile) {
        const found = localDocs.find((d) => d.id === urlFile);
        if (found) {
          setActiveDocId(found.id);
          setActivePageId(found.pages[0]?.id || '');
        } else if (navigator.onLine) {
          try {
            const res = await fetch(`/api/docs/${encodeURIComponent(urlFile)}`);
            if (res.ok) {
              const remoteDoc = (await res.json()) as FigmaDocument;
              await saveLocalDocument(remoteDoc);
              setDocs((prev) => [remoteDoc, ...prev.filter((d) => d.id !== remoteDoc.id)]);
              setActiveDocId(remoteDoc.id);
              setActivePageId(remoteDoc.pages[0]?.id || '');
            }
          } catch {
            // offline fallback
          }
        }
      } else if (localDocs.length > 0 && !urlFile) {
        // Open first starter file immediately so users land straight in Figma!
        setActiveDocId(localDocs[0].id);
        setActivePageId(localDocs[0].pages[0]?.id || '');
      }
      setReady(true);

      // Background sync server documents list if online
      if (navigator.onLine) {
        try {
          const res = await fetch('/api/docs');
          if (res.ok) {
            const serverDocs = (await res.json()) as FigmaDocument[];
            if (serverDocs.length > 0 && mounted) {
              setDocs((prev) => {
                const map = new Map(prev.map((d) => [d.id, d]));
                for (const sd of serverDocs) {
                  const local = map.get(sd.id);
                  if (!local || sd.updatedAt > local.updatedAt) {
                    map.set(sd.id, sd);
                    saveLocalDocument(sd).catch(() => {});
                  }
                }
                return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
              });
            }
          }
        } catch {
          // stay offline-first
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Apply remote WebSocket messages cleanly (idempotent LWW)
  const handleRemoteMessage = useCallback((msg: ServerMessage) => {
    setDocs((prev) => {
      if (msg.type === 'doc:init' || msg.type === 'doc:replace') {
        const incoming = msg.doc;
        saveLocalDocument(incoming).catch(() => {});
        const exists = prev.some((d) => d.id === incoming.id);
        return exists
          ? prev.map((d) => (d.id === incoming.id ? incoming : d))
          : [incoming, ...prev];
      }
      if (!('docId' in msg)) return prev;
      return prev.map((d) => {
        if (d.id !== msg.docId) return d;
        let next = d;
        switch (msg.type) {
          case 'node:upsert': {
            const nodes = { ...d.nodes };
            for (const n of msg.nodes) {
              if (!nodes[n.id] || n.updatedAt >= nodes[n.id].updatedAt) nodes[n.id] = n;
            }
            next = { ...d, nodes, updatedAt: Date.now() };
            break;
          }
          case 'node:delete': {
            const nodes = { ...d.nodes };
            for (const id of msg.nodeIds) delete nodes[id];
            next = { ...d, nodes, updatedAt: Date.now() };
            break;
          }
          case 'page:upsert': {
            const pages = [...d.pages];
            const idx = pages.findIndex((p) => p.id === msg.page.id);
            if (idx >= 0) pages[idx] = msg.page;
            else pages.push(msg.page);
            pages.sort((a, b) => a.order - b.order);
            next = { ...d, pages, updatedAt: Date.now() };
            break;
          }
          case 'page:delete': {
            const pages = d.pages.filter((p) => p.id !== msg.pageId);
            const nodes = { ...d.nodes };
            for (const [k, v] of Object.entries(nodes)) if (v.pageId === msg.pageId) delete nodes[k];
            next = { ...d, pages, nodes, updatedAt: Date.now() };
            break;
          }
          case 'guide:upsert': {
            const guides = [...d.guides.filter((g) => g.id !== msg.guide.id), msg.guide];
            next = { ...d, guides, updatedAt: Date.now() };
            break;
          }
          case 'guide:delete': {
            next = { ...d, guides: d.guides.filter((g) => g.id !== msg.guideId), updatedAt: Date.now() };
            break;
          }
          case 'comment:upsert': {
            const idx = d.comments.findIndex((c) => c.id === msg.comment.id);
            const comments = [...d.comments];
            if (idx >= 0) comments[idx] = msg.comment;
            else comments.push(msg.comment);
            next = { ...d, comments, updatedAt: Date.now() };
            break;
          }
          case 'comment:delete': {
            next = { ...d, comments: d.comments.filter((c) => c.id !== msg.commentId), updatedAt: Date.now() };
            break;
          }
          case 'style:upsert': {
            const styles = [...d.colorStyles.filter((s) => s.id !== msg.style.id), msg.style];
            next = { ...d, colorStyles: styles, updatedAt: Date.now() };
            break;
          }
          case 'style:delete': {
            next = { ...d, colorStyles: d.colorStyles.filter((s) => s.id !== msg.styleId), updatedAt: Date.now() };
            break;
          }
          case 'doc:meta': {
            next = { ...d, ...msg.patch };
            break;
          }
        }
        saveLocalDocument(next).catch(() => {});
        return next;
      });
    });
  }, []);

  const { syncStatus, collaborators, sendMutation, sendPresence } = useRealtimeSync({
    docId: activeDocId,
    clientId,
    userName,
    userEmail,
    userColor,
    isOnline,
    localDocRef,
    onRemoteMessage: handleRemoteMessage,
  });

  // StrictMode-safe commit: updates history outside setDocs so Ctrl+Z tracks every action exactly once
  const commitDoc = useCallback(
    (updater: (doc: FigmaDocument) => FigmaDocument, recordHistory = true, wsMsg?: ServerMessage) => {
      const currentDoc = localDocRef.current;
      if (!activeDocId || !currentDoc || currentDoc.id !== activeDocId) {
        setDocs((prev) =>
          prev.map((d) => {
            if (d.id !== activeDocId) return d;
            const next = updater(d);
            saveLocalDocument(next).catch(() => {});
            return next;
          })
        );
        if (wsMsg) sendMutation(wsMsg);
        return;
      }
      const nextDoc = updater(currentDoc);
      localDocRef.current = nextDoc;
      if (recordHistory) {
        setHistoryPast((h) => [...h.slice(-79), currentDoc]);
        setHistoryFuture([]);
      }
      setDocs((prev) => prev.map((d) => (d.id === activeDocId ? nextDoc : d)));
      saveLocalDocument(nextDoc).catch(() => {});
      if (wsMsg) sendMutation(wsMsg);
    },
    [activeDocId, sendMutation]
  );

  // Sync URL with active file ID
  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeDocId) url.searchParams.set('file', activeDocId);
    else url.searchParams.delete('file');
    window.history.replaceState({}, '', url.toString());
  }, [activeDocId]);

  // Keep a live ref of viewport transform so rapid wheel/pinch zoom never lags on stale closures
  const viewRef = useRef({ panX, panY, zoom });
  viewRef.current = { panX, panY, zoom };

  const getCanvasCenter = useCallback(() => {
    const cx = showPanels ? leftWidth + (viewportSize.w - leftWidth - rightWidth) / 2 : viewportSize.w / 2;
    const cy = viewportSize.h / 2;
    return { cx, cy };
  }, [showPanels, leftWidth, rightWidth, viewportSize]);

  const zoomAt = useCallback((nextZoomRaw: number, screenX: number, screenY: number) => {
    const { panX: curX, panY: curY, zoom: curZ } = viewRef.current;
    const nextZ = Math.max(0.05, Math.min(25, nextZoomRaw));
    if (Math.abs(nextZ - curZ) < 0.0001) return;
    const worldX = (screenX - curX) / curZ;
    const worldY = (screenY - curY) / curZ;
    const nextPanX = screenX - worldX * nextZ;
    const nextPanY = screenY - worldY * nextZ;
    viewRef.current = { panX: nextPanX, panY: nextPanY, zoom: nextZ };
    setZoom(nextZ);
    setPanX(nextPanX);
    setPanY(nextPanY);
  }, []);

  const zoomToCenter = useCallback(
    (nextZoom: number) => {
      const { cx, cy } = getCanvasCenter();
      zoomAt(nextZoom, cx, cy);
    },
    [getCanvasCenter, zoomAt]
  );

  const zoomIn = useCallback(() => {
    const cur = viewRef.current.zoom;
    const steps = [0.05, 0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8, 12, 16, 25];
    const next = steps.find((s) => s > cur + 0.01) ?? Math.min(25, cur * 1.25);
    zoomToCenter(next);
  }, [zoomToCenter]);

  const zoomOut = useCallback(() => {
    const cur = viewRef.current.zoom;
    const steps = [25, 16, 12, 8, 6, 4, 3, 2, 1.5, 1.25, 1, 0.75, 0.67, 0.5, 0.33, 0.25, 0.15, 0.1, 0.05];
    const next = steps.find((s) => s < cur - 0.01) ?? Math.max(0.05, cur / 1.25);
    zoomToCenter(next);
  }, [zoomToCenter]);

  // Zoom-to-fit utility
  const zoomToFit = useCallback(() => {
    if (!activeDoc || !activePage) return;
    const roots = Object.values(activeDoc.nodes).filter((n) => n.pageId === activePage.id && n.parentId === null);
    if (roots.length === 0) {
      const { cx, cy } = getCanvasCenter();
      viewRef.current = { panX: cx, panY: cy, zoom: 1 };
      setPanX(cx);
      setPanY(cy);
      setZoom(1);
      return;
    }
    const b = getSelectionBounds(roots.map((r) => r.id), activeDoc.nodes);
    if (!b) return;
    const availW = viewportSize.w - (showPanels ? leftWidth + rightWidth + 40 : 80);
    const availH = viewportSize.h - 140;
    const z = Math.max(0.1, Math.min(2, Math.min(availW / Math.max(1, b.width), availH / Math.max(1, b.height)) * 0.9));
    const { cx, cy } = getCanvasCenter();
    const nx = cx - (b.x + b.width / 2) * z;
    const ny = cy - (b.y + b.height / 2) * z;
    viewRef.current = { panX: nx, panY: ny, zoom: z };
    setZoom(z);
    setPanX(nx);
    setPanY(ny);
  }, [activeDoc, activePage, viewportSize, showPanels, leftWidth, rightWidth, getCanvasCenter]);

  // Auto fit when switching documents or pages
  const lastFittedRef = useRef<string>('');
  useEffect(() => {
    if (activeDoc && activePage) {
      const key = `${activeDoc.id}:${activePage.id}`;
      if (lastFittedRef.current !== key) {
        lastFittedRef.current = key;
        setTimeout(() => zoomToFit(), 20);
      }
    }
  }, [activeDoc, activePage, zoomToFit]);

  const zoomToSelection = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const b = getSelectionBounds(selectedIds, activeDoc.nodes);
    if (!b) return;
    const availW = viewportSize.w - (showPanels ? leftWidth + rightWidth + 40 : 80);
    const availH = viewportSize.h - 140;
    const z = Math.max(0.1, Math.min(4, Math.min(availW / Math.max(1, b.width), availH / Math.max(1, b.height)) * 0.8));
    const { cx, cy } = getCanvasCenter();
    const nx = cx - (b.x + b.width / 2) * z;
    const ny = cy - (b.y + b.height / 2) * z;
    viewRef.current = { panX: nx, panY: ny, zoom: z };
    setZoom(z);
    setPanX(nx);
    setPanY(ny);
  }, [activeDoc, selectedIds, viewportSize, showPanels, leftWidth, rightWidth, getCanvasCenter]);

  const handleChangeProfile = useCallback(
    (name: string, color: string, email?: string) => {
      setUserName(name);
      setUserColor(color);
      setMeta('userName', name).catch(() => {});
      setMeta('userColor', color).catch(() => {});
      if (email !== undefined) {
        const clean = email.trim();
        setUserEmail(clean);
        setMeta('userEmail', clean).catch(() => {});
      }
      if (activePage) {
        sendPresence({
          pageId: activePage.id,
          cursorX: 0,
          cursorY: 0,
          selectedIds,
          activeTool,
          email: email !== undefined ? email.trim() : userEmail,
          panX: Math.round(viewRef.current.panX),
          panY: Math.round(viewRef.current.panY),
          zoom: viewRef.current.zoom,
          spotlight: spotlightActive,
        });
      }
    },
    [activePage, selectedIds, activeTool, userEmail, spotlightActive, sendPresence]
  );

  const toggleSpotlight = useCallback(() => {
    setSpotlightActive((prev) => {
      const next = !prev;
      if (activePage) {
        sendPresence({
          pageId: activePage.id,
          cursorX: 0,
          cursorY: 0,
          selectedIds,
          activeTool,
          panX: Math.round(viewRef.current.panX),
          panY: Math.round(viewRef.current.panY),
          zoom: viewRef.current.zoom,
          spotlight: next,
        });
      }
      showToast(next ? 'You are spotlighting your view' : 'Spotlight ended');
      return next;
    });
  }, [activePage, selectedIds, activeTool, sendPresence, showToast]);

  // Broadcast viewport updates immediately while spotlighting
  useEffect(() => {
    if (!spotlightActive || !activePage) return;
    const t = window.setTimeout(() => {
      sendPresence({
        pageId: activePage.id,
        cursorX: 0,
        cursorY: 0,
        selectedIds,
        activeTool,
        panX: Math.round(panX),
        panY: Math.round(panY),
        zoom,
        spotlight: true,
      });
    }, 80);
    return () => window.clearTimeout(t);
  }, [spotlightActive, panX, panY, zoom, activePage, selectedIds, activeTool, sendPresence]);

  // Live Follow collaborator viewport
  useEffect(() => {
    if (!followingClientId) return;
    const target = collaborators.find((c) => c.clientId === followingClientId);
    if (!target) {
      setFollowingClientId(null);
      return;
    }
    if (target.pageId && target.pageId !== activePageId && activeDoc?.pages.some((p) => p.id === target.pageId)) {
      setActivePageId(target.pageId);
    }
    if (typeof target.zoom === 'number' && typeof target.panX === 'number' && typeof target.panY === 'number') {
      const nextZ = Math.max(0.05, Math.min(25, target.zoom));
      viewRef.current = { panX: target.panX, panY: target.panY, zoom: nextZ };
      setPanX(target.panX);
      setPanY(target.panY);
      setZoom(nextZ);
    } else if (typeof target.cursorX === 'number' && typeof target.cursorY === 'number') {
      const { cx, cy } = getCanvasCenter();
      const nx = cx - target.cursorX * viewRef.current.zoom;
      const ny = cy - target.cursorY * viewRef.current.zoom;
      viewRef.current = { ...viewRef.current, panX: nx, panY: ny };
      setPanX(nx);
      setPanY(ny);
    }
  }, [followingClientId, collaborators, activePageId, activeDoc, getCanvasCenter]);

  const handleInviteEmail = useCallback(
    (email: string, role: 'editor' | 'viewer') => {
      if (!activeDoc) return;
      const normalized = email.trim().toLowerCase();
      if (!normalized) return;
      const existing = activeDoc.sharedWith || [];
      const found = existing.find((m) => m.email.toLowerCase() === normalized);
      const nextShared: DocCollaboratorAccess[] = found
        ? existing.map((m) => (m.id === found.id ? { ...m, role } : m))
        : [
            ...existing,
            {
              id: uid('acc'),
              email: normalized,
              name: normalized.split('@')[0],
              role,
              color: DEFAULT_COLORS[existing.length % DEFAULT_COLORS.length],
              invitedAt: Date.now(),
            },
          ];
      const updatedAt = Date.now();
      commitDoc(
        (d) => ({ ...d, sharedWith: nextShared, updatedAt }),
        false,
        { type: 'doc:meta', docId: activeDoc.id, patch: { sharedWith: nextShared, updatedAt }, senderId: clientId }
      );
      showToast(`Invited ${normalized} (${role === 'editor' ? 'Can edit' : 'Can view'})`);
    },
    [activeDoc, commitDoc, clientId, showToast]
  );

  const handleUpdateAccessRole = useCallback(
    (id: string, role: 'editor' | 'viewer' | 'remove') => {
      if (!activeDoc) return;
      const existing = activeDoc.sharedWith || [];
      const nextShared =
        role === 'remove'
          ? existing.filter((m) => m.id !== id)
          : existing.map((m) => (m.id === id ? { ...m, role } : m));
      const updatedAt = Date.now();
      commitDoc(
        (d) => ({ ...d, sharedWith: nextShared, updatedAt }),
        false,
        { type: 'doc:meta', docId: activeDoc.id, patch: { sharedWith: nextShared, updatedAt }, senderId: clientId }
      );
      showToast(role === 'remove' ? 'Access removed' : 'Permission updated');
    },
    [activeDoc, commitDoc, clientId, showToast]
  );

  const handleChangeGeneralAccess = useCallback(
    (access: 'restricted' | 'anyone-view' | 'anyone-edit') => {
      if (!activeDoc) return;
      const updatedAt = Date.now();
      commitDoc(
        (d) => ({ ...d, generalAccess: access, updatedAt }),
        false,
        { type: 'doc:meta', docId: activeDoc.id, patch: { generalAccess: access, updatedAt }, senderId: clientId }
      );
    },
    [activeDoc, commitDoc, clientId]
  );

  // Undo / Redo (syncs localDocRef immediately so rapid Ctrl+Z steps never race)
  const undo = useCallback(() => {
    const current = localDocRef.current;
    if (historyPast.length === 0 || !current) return;
    const previous = historyPast[historyPast.length - 1];
    localDocRef.current = previous;
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [current, ...f.slice(0, 79)]);
    setDocs((prev) => prev.map((d) => (d.id === previous.id ? previous : d)));
    setSelectedIds((prev) => prev.filter((id) => Boolean(previous.nodes[id])));
    saveLocalDocument(previous).catch(() => {});
    sendMutation({ type: 'doc:replace', docId: previous.id, doc: previous, senderId: clientId });
    showToast('Undo');
  }, [historyPast, sendMutation, clientId, showToast]);

  const redo = useCallback(() => {
    const current = localDocRef.current;
    if (historyFuture.length === 0 || !current) return;
    const next = historyFuture[0];
    localDocRef.current = next;
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-79), current]);
    setDocs((prev) => prev.map((d) => (d.id === next.id ? next : d)));
    setSelectedIds((prev) => prev.filter((id) => Boolean(next.nodes[id])));
    saveLocalDocument(next).catch(() => {});
    sendMutation({ type: 'doc:replace', docId: next.id, doc: next, senderId: clientId });
    showToast('Redo');
  }, [historyFuture, sendMutation, clientId, showToast]);

  // Move nodes using target ABSOLUTE canvas coordinates so live group refitting never causes drag feedback drift
  const moveNodesAbsolute = useCallback(
    (targets: { id: string; absX: number; absY: number }[], recordHistory = false) => {
      if (!activeDoc || targets.length === 0) return;
      const now = Date.now();
      const changedMap = new Map<string, CanvasNode>();
      commitDoc(
        (doc) => {
          const nextNodes = { ...doc.nodes };
          const groupsToRefit = new Set<string>();
          const parentsToReflow = new Set<string>();
          for (const { id, absX, absY } of targets) {
            const cur = nextNodes[id];
            if (!cur) continue;
            const parentAbs = cur.parentId && nextNodes[cur.parentId]
              ? getAbsolutePosition(nextNodes[cur.parentId], nextNodes)
              : { x: 0, y: 0 };
            const lx = Math.round((absX - parentAbs.x) * 10) / 10;
            const ly = Math.round((absY - parentAbs.y) * 10) / 10;
            const updated: CanvasNode = { ...cur, x: lx, y: ly, updatedAt: now };
            nextNodes[id] = updated;
            changedMap.set(updated.id, updated);
            if (cur.parentId && (nextNodes[cur.parentId]?.type === 'group' || nextNodes[cur.parentId]?.type === 'boolean')) groupsToRefit.add(cur.parentId);
            if (cur.parentId && nextNodes[cur.parentId]?.autoLayout?.enabled) parentsToReflow.add(cur.parentId);
          }
          for (const pid of parentsToReflow) {
            const p = nextNodes[pid];
            if (!p) continue;
            for (const u of applyAutoLayout(p, nextNodes)) {
              nextNodes[u.id] = u;
              changedMap.set(u.id, u);
            }
          }
          if (groupsToRefit.size > 0) {
            for (const u of refitAncestorGroups(groupsToRefit, nextNodes, now)) {
              changedMap.set(u.id, u);
            }
          }
          return { ...doc, nodes: nextNodes, updatedAt: now };
        },
        recordHistory,
        changedMap.size
          ? { type: 'node:upsert', docId: activeDoc.id, nodes: Array.from(changedMap.values()), senderId: clientId }
          : undefined
      );
    },
    [activeDoc, commitDoc, clientId]
  );

  // Update node(s) with automatic Auto-Layout reflow and dynamic Group bounds refitting
  const updateNodes = useCallback(
    (
      updates: { id: string; patch: Partial<CanvasNode> }[],
      recordHistory = true,
      options?: { skipGroupRefit?: boolean }
    ) => {
      if (!activeDoc || updates.length === 0) return;
      const now = Date.now();
      const changedMap = new Map<string, CanvasNode>();
      commitDoc(
        (doc) => {
          const nextNodes = { ...doc.nodes };
          const parentsToReflow = new Set<string>();
          const groupsToRefit = new Set<string>();
          for (const { id, patch } of updates) {
            const cur = nextNodes[id];
            if (!cur) continue;
            const oldParent = cur.parentId;
            const updated = { ...cur, ...patch, updatedAt: now };
            nextNodes[id] = updated;
            changedMap.set(updated.id, updated);
            if (updated.autoLayout?.enabled) parentsToReflow.add(updated.id);
            if (updated.parentId && nextNodes[updated.parentId]?.autoLayout?.enabled) {
              parentsToReflow.add(updated.parentId);
            }
            if (!options?.skipGroupRefit) {
              if (oldParent && (nextNodes[oldParent]?.type === 'group' || nextNodes[oldParent]?.type === 'boolean')) groupsToRefit.add(oldParent);
              if (updated.parentId && (nextNodes[updated.parentId]?.type === 'group' || nextNodes[updated.parentId]?.type === 'boolean')) groupsToRefit.add(updated.parentId);
            }
          }
          for (const pid of parentsToReflow) {
            const p = nextNodes[pid];
            if (!p) continue;
            for (const u of applyAutoLayout(p, nextNodes)) {
              nextNodes[u.id] = u;
              changedMap.set(u.id, u);
            }
          }
          if (groupsToRefit.size > 0) {
            const refitUpdates = refitAncestorGroups(groupsToRefit, nextNodes, now);
            for (const u of refitUpdates) changedMap.set(u.id, u);
          }
          return { ...doc, nodes: nextNodes, updatedAt: now };
        },
        recordHistory,
        changedMap.size
          ? { type: 'node:upsert', docId: activeDoc.id, nodes: Array.from(changedMap.values()), senderId: clientId }
          : undefined
      );
    },
    [activeDoc, commitDoc, clientId]
  );

  // Delete selected nodes + descendants and refit/clean ancestor groups
  const deleteNodes = useCallback(
    (ids: string[]) => {
      if (!activeDoc || ids.length === 0) return;
      const toRemove = new Set<string>();
      const affectedGroups = new Set<string>();
      const collect = (id: string) => {
        toRemove.add(id);
        const node = activeDoc.nodes[id];
        if (node?.parentId && (activeDoc.nodes[node.parentId]?.type === 'group' || activeDoc.nodes[node.parentId]?.type === 'boolean')) {
          affectedGroups.add(node.parentId);
        }
        for (const n of Object.values(activeDoc.nodes)) {
          if (n.parentId === id && !toRemove.has(n.id)) collect(n.id);
        }
      };
      ids.forEach(collect);
      const removeList = Array.from(toRemove);
      const extraChanged: CanvasNode[] = [];
      commitDoc(
        (doc) => {
          const nodes = { ...doc.nodes };
          for (const id of removeList) delete nodes[id];
          // Remove any emptied groups upward
          const checkGroups = Array.from(affectedGroups).filter((gid) => nodes[gid]);
          while (checkGroups.length > 0) {
            const gid = checkGroups.shift()!;
            const g = nodes[gid];
            if (!g || (g.type !== 'group' && g.type !== 'boolean')) continue;
            const remaining = Object.values(nodes).filter((n) => n.parentId === gid);
            if (remaining.length === 0) {
              const gp = g.parentId;
              delete nodes[gid];
              removeList.push(gid);
              if (gp && (nodes[gp]?.type === 'group' || nodes[gp]?.type === 'boolean')) checkGroups.push(gp);
            }
          }
          const refitUpdates = refitAncestorGroups(affectedGroups, nodes, Date.now());
          for (const u of refitUpdates) extraChanged.push(u);
          return { ...doc, nodes, updatedAt: Date.now() };
        },
        true,
        { type: 'node:delete', docId: activeDoc.id, nodeIds: removeList, senderId: clientId }
      );
      if (extraChanged.length > 0) {
        sendMutation({ type: 'node:upsert', docId: activeDoc.id, nodes: extraChanged, senderId: clientId });
      }
      setSelectedIds([]);
    },
    [activeDoc, commitDoc, clientId, sendMutation]
  );

  // Duplicate selected nodes (with children) returning both IDs and cloned node objects for synchronous drag snapshots
  const cloneNodes = useCallback(
    (ids: string[], offsetX = 24, offsetY = 24): { topIds: string[]; topNodes: CanvasNode[] } => {
      if (!activeDoc || ids.length === 0) return { topIds: [], topNodes: [] };
      // Only clone top-most selected nodes so descendants aren't cloned twice
      const topSelIds = ids.filter((id) => !ids.some((other) => other !== id && isDescendantOf(id, other, activeDoc.nodes)));
      const created: CanvasNode[] = [];
      const newTopIds: string[] = [];
      const newTopNodes: CanvasNode[] = [];
      const cloneSubtree = (nodeId: string, newParentId: string | null, isRoot: boolean) => {
        const orig = activeDoc.nodes[nodeId];
        if (!orig) return;
        const newId = uid('n');
        const copy: CanvasNode = {
          ...JSON.parse(JSON.stringify(orig)),
          id: newId,
          parentId: newParentId,
          x: orig.x + (isRoot ? offsetX : 0),
          y: orig.y + (isRoot ? offsetY : 0),
          order: orig.order + (isRoot ? 0.5 : 0),
          updatedAt: Date.now(),
        };
        created.push(copy);
        if (isRoot) {
          newTopIds.push(newId);
          newTopNodes.push(copy);
        }
        const kids = getChildrenSorted(nodeId, orig.pageId, activeDoc.nodes);
        for (const k of kids) cloneSubtree(k.id, newId, false);
      };
      topSelIds.forEach((id) => {
        const n = activeDoc.nodes[id];
        if (n) cloneSubtree(id, n.parentId, true);
      });
      if (created.length === 0) return { topIds: [], topNodes: [] };
      commitDoc(
        (doc) => {
          const nodes = { ...doc.nodes };
          for (const c of created) nodes[c.id] = c;
          return { ...doc, nodes, updatedAt: Date.now() };
        },
        true,
        { type: 'node:upsert', docId: activeDoc.id, nodes: created, senderId: clientId }
      );
      setSelectedIds(newTopIds);
      return { topIds: newTopIds, topNodes: newTopNodes };
    },
    [activeDoc, commitDoc, clientId]
  );

  const duplicateIds = useCallback(
    (ids: string[], offsetX = 24, offsetY = 24) => cloneNodes(ids, offsetX, offsetY).topIds,
    [cloneNodes]
  );

  const alignSelected = useCallback(
    (mode: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') => {
      if (!activeDoc || selectedIds.length === 0) return;
      if (selectedIds.length === 1) {
        const n = activeDoc.nodes[selectedIds[0]];
        if (!n || !n.parentId) return;
        const p = activeDoc.nodes[n.parentId];
        if (!p) return;
        const patch: Partial<CanvasNode> = {};
        if (mode === 'left') patch.x = 0;
        if (mode === 'hcenter') patch.x = (p.width - n.width) / 2;
        if (mode === 'right') patch.x = p.width - n.width;
        if (mode === 'top') patch.y = 0;
        if (mode === 'vcenter') patch.y = (p.height - n.height) / 2;
        if (mode === 'bottom') patch.y = p.height - n.height;
        updateNodes([{ id: n.id, patch }]);
        return;
      }
      const box = getSelectionBounds(selectedIds, activeDoc.nodes);
      if (!box) return;
      const updates = selectedIds
        .map((id) => {
          const n = activeDoc.nodes[id];
          if (!n) return null;
          const b = getAbsoluteBounds(n, activeDoc.nodes);
          const patch: Partial<CanvasNode> = {};
          if (mode === 'left') patch.x = n.x + (box.x - b.x);
          if (mode === 'hcenter') patch.x = n.x + (box.x + box.width / 2 - (b.x + b.width / 2));
          if (mode === 'right') patch.x = n.x + (box.x + box.width - (b.x + b.width));
          if (mode === 'top') patch.y = n.y + (box.y - b.y);
          if (mode === 'vcenter') patch.y = n.y + (box.y + box.height / 2 - (b.y + b.height / 2));
          if (mode === 'bottom') patch.y = n.y + (box.y + box.height - (b.y + b.height));
          return { id, patch };
        })
        .filter(Boolean) as { id: string; patch: Partial<CanvasNode> }[];
      updateNodes(updates);
    },
    [activeDoc, selectedIds, updateNodes]
  );

  // Layer ordering
  const shiftLayerOrder = useCallback(
    (dir: 'front' | 'back' | 'forward' | 'backward') => {
      if (!activeDoc || selectedIds.length !== 1) return;
      const n = activeDoc.nodes[selectedIds[0]];
      if (!n) return;
      const siblings = getChildrenSorted(n.parentId, n.pageId, activeDoc.nodes);
      const idx = siblings.findIndex((s) => s.id === n.id);
      if (idx < 0) return;
      const copy = [...siblings];
      copy.splice(idx, 1);
      if (dir === 'front') copy.push(n);
      else if (dir === 'back') copy.unshift(n);
      else if (dir === 'forward') copy.splice(Math.min(siblings.length - 1, idx + 1), 0, n);
      else copy.splice(Math.max(0, idx - 1), 0, n);
      updateNodes(copy.map((s, i) => ({ id: s.id, patch: { order: i } })));
    },
    [activeDoc, selectedIds, updateNodes]
  );

  // Wrap helper (Group / Frame / Auto Layout) preserving exact tight bounding box, parent & properties
  const wrapSelection = useCallback(
    (kind: 'group' | 'frame' | 'auto-layout') => {
      if (!activeDoc || !activePage || selectedIds.length === 0) return;
      // Exclude any node whose ancestor is also selected so hierarchies stay intact
      const topIds = selectedIds.filter(
        (id) => activeDoc.nodes[id] && !selectedIds.some((other) => other !== id && isDescendantOf(id, other, activeDoc.nodes))
      );
      if (topIds.length === 0) return;

      const box = getSelectionBounds(topIds, activeDoc.nodes);
      if (!box) return;

      // Preserve common parent if all selected layers share one
      const firstParent = activeDoc.nodes[topIds[0]].parentId;
      const commonParent = topIds.every((id) => activeDoc.nodes[id].parentId === firstParent) ? firstParent : null;
      const parentAbs = commonParent && activeDoc.nodes[commonParent]
        ? getAbsolutePosition(activeDoc.nodes[commonParent], activeDoc.nodes)
        : { x: 0, y: 0 };

      const siblings = getChildrenSorted(commonParent, activePage.id, activeDoc.nodes);
      const maxOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1);

      const isAuto = kind === 'auto-layout';
      // Tight wrap: padding = 0 so the Auto Layout frame matches the EXACT bounding box of selected shapes!
      const localX = Math.round((box.x - parentAbs.x) * 10) / 10;
      const localY = Math.round((box.y - parentAbs.y) * 10) / 10;
      const exactW = Math.max(1, Math.round(box.width * 10) / 10);
      const exactH = Math.max(1, Math.round(box.height * 10) / 10);

      // Detect flow direction, visual reading order, actual measured gap, and cross-axis alignment
      let direction: 'horizontal' | 'vertical' = 'horizontal';
      let measuredGap = 0;
      let alignItems: 'start' | 'center' | 'end' = 'start';
      const itemBounds = topIds.map((id) => ({
        id,
        order: activeDoc.nodes[id].order,
        abs: getAbsoluteBounds(activeDoc.nodes[id], activeDoc.nodes),
      }));

      if (isAuto && itemBounds.length >= 2) {
        const centersX = itemBounds.map((i) => i.abs.x + i.abs.width / 2);
        const centersY = itemBounds.map((i) => i.abs.y + i.abs.height / 2);
        const spanX = Math.max(...centersX) - Math.min(...centersX);
        const spanY = Math.max(...centersY) - Math.min(...centersY);
        direction = spanX >= spanY ? 'horizontal' : 'vertical';

        const isRow = direction === 'horizontal';
        itemBounds.sort((a, b) => (isRow ? a.abs.x - b.abs.x : a.abs.y - b.abs.y));

        // Measure actual average gap between adjacent shapes along main axis
        const gaps: number[] = [];
        for (let i = 1; i < itemBounds.length; i++) {
          const prev = itemBounds[i - 1].abs;
          const curr = itemBounds[i].abs;
          const g = isRow ? curr.x - (prev.x + prev.width) : curr.y - (prev.y + prev.height);
          gaps.push(Math.max(0, g));
        }
        measuredGap = Math.round((gaps.reduce((s, g) => s + g, 0) / gaps.length) * 10) / 10;

        // Detect cross-axis alignment
        const startSpread = Math.max(...itemBounds.map((i) => (isRow ? i.abs.y : i.abs.x))) - Math.min(...itemBounds.map((i) => (isRow ? i.abs.y : i.abs.x)));
        const centerSpread = Math.max(...itemBounds.map((i) => (isRow ? i.abs.y + i.abs.height / 2 : i.abs.x + i.abs.width / 2))) - Math.min(...itemBounds.map((i) => (isRow ? i.abs.y + i.abs.height / 2 : i.abs.x + i.abs.width / 2)));
        const endSpread = Math.max(...itemBounds.map((i) => (isRow ? i.abs.y + i.abs.height : i.abs.x + i.abs.width))) - Math.min(...itemBounds.map((i) => (isRow ? i.abs.y + i.abs.height : i.abs.x + i.abs.width)));
        if (centerSpread < startSpread && centerSpread <= endSpread && centerSpread <= 4) alignItems = 'center';
        else if (endSpread < startSpread && endSpread <= 4) alignItems = 'end';
        else alignItems = 'start';
      } else {
        itemBounds.sort((a, b) => a.order - b.order);
      }

      const containerId = uid(kind === 'group' ? 'grp' : 'fr');
      const container: CanvasNode = {
        id: containerId,
        parentId: commonParent,
        pageId: activePage.id,
        type: kind === 'group' ? 'group' : 'frame',
        name: kind === 'group' ? 'Group' : isAuto ? 'Auto layout' : 'Frame',
        x: localX,
        y: localY,
        width: exactW,
        height: exactH,
        rotation: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        isExpanded: true,
        cornerRadius: 0,
        clipContent: false,
        fills: [],
        strokes: [],
        effects: [],
        autoLayout: isAuto
          ? {
              enabled: true,
              direction,
              gap: measuredGap,
              paddingTop: 0,
              paddingRight: 0,
              paddingBottom: 0,
              paddingLeft: 0,
              alignItems,
              justifyContent: 'start',
              wrap: false,
            }
          : undefined,
        order: maxOrder + 1,
        updatedAt: Date.now(),
      };

      const updated: CanvasNode[] = [container];
      commitDoc(
        (doc) => {
          const nodes: Record<string, CanvasNode> = { ...doc.nodes, [containerId]: container };
          itemBounds.forEach((item, idx) => {
            const orig = doc.nodes[item.id];
            if (!orig) return;
            const moved: CanvasNode = {
              ...orig,
              parentId: containerId,
              x: Math.round((item.abs.x - box.x) * 10) / 10,
              y: Math.round((item.abs.y - box.y) * 10) / 10,
              order: idx,
              updatedAt: Date.now(),
            };
            nodes[item.id] = moved;
            updated.push(moved);
          });
          // Refit parent group if wrapped inside another group
          if (commonParent && (nodes[commonParent]?.type === 'group' || nodes[commonParent]?.type === 'boolean')) {
            for (const u of refitAncestorGroups([commonParent], nodes)) {
              updated.push(u);
            }
          }
          return { ...doc, nodes, updatedAt: Date.now() };
        },
        true,
        { type: 'node:upsert', docId: activeDoc.id, nodes: updated, senderId: clientId }
      );
      setSelectedIds([containerId]);
      showToast(kind === 'group' ? 'Grouped' : isAuto ? 'Auto layout added' : 'Frame created');
    },
    [activeDoc, activePage, selectedIds, commitDoc, clientId, showToast]
  );

  const groupSelected = useCallback(() => wrapSelection('group'), [wrapSelection]);
  const frameSelected = useCallback(() => wrapSelection('frame'), [wrapSelection]);

  const addAutoLayout = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    if (selectedIds.length === 1) {
      const n = activeDoc.nodes[selectedIds[0]];
      if (n && ['frame', 'component', 'instance', 'section'].includes(n.type)) {
        if (n.autoLayout?.enabled) {
          showToast('Auto layout already enabled');
          return;
        }
        const kids = getChildrenSorted(n.id, n.pageId, activeDoc.nodes);
        let dir: 'horizontal' | 'vertical' = 'vertical';
        let gap = 0;
        let pt = 0, pr = 0, pb = 0, pl = 0;
        if (kids.length >= 1) {
          const minX = Math.min(...kids.map((k) => k.x));
          const minY = Math.min(...kids.map((k) => k.y));
          const maxX = Math.max(...kids.map((k) => k.x + k.width));
          const maxY = Math.max(...kids.map((k) => k.y + k.height));
          pl = Math.max(0, Math.round(minX));
          pt = Math.max(0, Math.round(minY));
          pr = Math.max(0, Math.round(n.width - maxX));
          pb = Math.max(0, Math.round(n.height - maxY));
        }
        if (kids.length >= 2) {
          const spanX = Math.max(...kids.map((k) => k.x + k.width / 2)) - Math.min(...kids.map((k) => k.x + k.width / 2));
          const spanY = Math.max(...kids.map((k) => k.y + k.height / 2)) - Math.min(...kids.map((k) => k.y + k.height / 2));
          dir = spanX >= spanY ? 'horizontal' : 'vertical';
          const sorted = [...kids].sort((a, b) => (dir === 'horizontal' ? a.x - b.x : a.y - b.y));
          const gaps = sorted.slice(1).map((k, i) => {
            const prev = sorted[i];
            return Math.max(0, dir === 'horizontal' ? k.x - (prev.x + prev.width) : k.y - (prev.y + prev.height));
          });
          gap = Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length);
        }
        updateNodes([{
          id: n.id,
          patch: {
            autoLayout: {
              enabled: true, direction: dir, gap,
              paddingTop: pt, paddingRight: pr, paddingBottom: pb, paddingLeft: pl,
              alignItems: 'start', justifyContent: 'start', wrap: false,
            },
          },
        }]);
        showToast('Auto layout enabled');
        return;
      }
    }
    wrapSelection('auto-layout');
  }, [activeDoc, selectedIds, updateNodes, wrapSelection, showToast]);

  const removeAutoLayout = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const targets = selectedIds
      .map((id) => activeDoc.nodes[id])
      .filter((n): n is CanvasNode => !!n && !!n.autoLayout?.enabled);
    if (targets.length === 0) return;
    updateNodes(targets.map((n) => ({ id: n.id, patch: { autoLayout: undefined } })));
    showToast('Auto layout removed');
  }, [activeDoc, selectedIds, updateNodes, showToast]);

  const ungroupSelected = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const containers = selectedIds
      .map((id) => activeDoc.nodes[id])
      .filter((n): n is CanvasNode => !!n && (n.type === 'group' || n.type === 'frame' || n.type === 'boolean'));
    if (containers.length === 0) return;

    const moved: CanvasNode[] = [];
    const deletedIds: string[] = [];
    const nextSel: string[] = [];

    commitDoc(
      (doc) => {
        const nodes = { ...doc.nodes };
        for (const g of containers) {
          const kids = getChildrenSorted(g.id, g.pageId, nodes);
          const parentAbs = g.parentId && nodes[g.parentId]
            ? getAbsolutePosition(nodes[g.parentId], nodes)
            : { x: 0, y: 0 };
          for (const k of kids) {
            const kAbs = getAbsolutePosition(k, nodes);
            const u: CanvasNode = {
              ...k,
              parentId: g.parentId,
              x: Math.round((kAbs.x - parentAbs.x) * 10) / 10,
              y: Math.round((kAbs.y - parentAbs.y) * 10) / 10,
              updatedAt: Date.now(),
            };
            nodes[k.id] = u;
            moved.push(u);
            nextSel.push(k.id);
          }
          delete nodes[g.id];
          deletedIds.push(g.id);
        }
        return { ...doc, nodes, updatedAt: Date.now() };
      },
      true,
      { type: 'node:upsert', docId: activeDoc.id, nodes: moved, senderId: clientId }
    );
    if (deletedIds.length > 0) {
      sendMutation({ type: 'node:delete', docId: activeDoc.id, nodeIds: deletedIds, senderId: clientId });
    }
    setSelectedIds(nextSel);
    showToast('Ungrouped');
  }, [activeDoc, selectedIds, commitDoc, clientId, sendMutation, showToast]);

  const createComponentFromSelection = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    if (selectedIds.length === 1) {
      const n = activeDoc.nodes[selectedIds[0]];
      if (!n) return;
      updateNodes([{ id: n.id, patch: { type: 'component', name: n.name || 'Component' } }]);
      showToast('Component created');
      return;
    }
    const bounds = getSelectionBounds(selectedIds, activeDoc.nodes);
    if (!bounds) return;
    const first = activeDoc.nodes[selectedIds[0]];
    const parentId = first?.parentId ?? null;
    const parentAbs = parentId && activeDoc.nodes[parentId]
      ? getAbsolutePosition(activeDoc.nodes[parentId], activeDoc.nodes)
      : { x: 0, y: 0 };
    const compId = uid('cmp');
    const compCount = Object.values(activeDoc.nodes).filter((n) => n.type === 'component').length + 1;
    const compNode: CanvasNode = {
      id: compId,
      parentId,
      pageId: first.pageId,
      type: 'component',
      name: `Component ${compCount}`,
      x: Math.round(bounds.x - parentAbs.x),
      y: Math.round(bounds.y - parentAbs.y),
      width: Math.max(1, Math.round(bounds.width)),
      height: Math.max(1, Math.round(bounds.height)),
      rotation: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      cornerRadius: 0,
      clipContent: false,
      fills: [],
      strokes: [],
      effects: [],
      order: Object.keys(activeDoc.nodes).length,
      updatedAt: Date.now(),
    };
    const updated: CanvasNode[] = [compNode];
    commitDoc(
      (doc) => {
        const nodes = { ...doc.nodes, [compId]: compNode };
        for (const id of selectedIds) {
          const child = nodes[id];
          if (!child) continue;
          const abs = getAbsolutePosition(child, nodes);
          const moved: CanvasNode = {
            ...child,
            parentId: compId,
            x: Math.round((abs.x - bounds.x) * 10) / 10,
            y: Math.round((abs.y - bounds.y) * 10) / 10,
            updatedAt: Date.now(),
          };
          nodes[id] = moved;
          updated.push(moved);
        }
        return { ...doc, nodes, updatedAt: Date.now() };
      },
      true,
      { type: 'node:upsert', docId: activeDoc.id, nodes: updated, senderId: clientId }
    );
    setSelectedIds([compId]);
    showToast('Component created');
  }, [activeDoc, selectedIds, updateNodes, commitDoc, clientId, showToast]);

  const createMultipleComponents = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const patches = selectedIds
      .map((id) => activeDoc.nodes[id])
      .filter((n): n is CanvasNode => !!n && n.type !== 'component' && n.type !== 'component-set')
      .map((n) => ({ id: n.id, patch: { type: 'component' as const, name: n.name || 'Component' } }));
    if (patches.length === 0) return;
    updateNodes(patches);
    showToast(`Created ${patches.length} component${patches.length > 1 ? 's' : ''}`);
  }, [activeDoc, selectedIds, updateNodes, showToast]);

  const createComponentSet = useCallback(() => {
    if (!activeDoc || !activePage || selectedIds.length === 0) return;
    const items = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
    if (items.length === 0) return;
    const gap = 24;
    const pad = 24;
    const setId = uid('cset');
    const first = items[0];
    const parentId = items.every((n) => n.parentId === first.parentId) ? first.parentId : null;
    const parentAbs = parentId && activeDoc.nodes[parentId]
      ? getAbsolutePosition(activeDoc.nodes[parentId], activeDoc.nodes)
      : { x: 0, y: 0 };
    const bounds = getSelectionBounds(items.map((i) => i.id), activeDoc.nodes);
    if (!bounds) return;

    let cursorX = pad;
    let maxH = 0;
    const upserted: CanvasNode[] = [];
    const variantNodes: CanvasNode[] = [];
    const optionValues: string[] = [];

    if (items.length === 1) {
      const src = items[0];
      const v1Id = src.id;
      const v1: CanvasNode = {
        ...src,
        parentId: setId,
        type: 'component',
        name: 'Property 1=Default',
        variantValues: { 'Property 1': 'Default' },
        x: pad,
        y: pad,
        order: 0,
        updatedAt: Date.now(),
      };
      variantNodes.push(v1);
      optionValues.push('Default');

      const v2Id = uid('cmp');
      const v2: CanvasNode = {
        ...JSON.parse(JSON.stringify(src)),
        id: v2Id,
        parentId: setId,
        type: 'component',
        name: 'Property 1=Variant2',
        variantValues: { 'Property 1': 'Variant2' },
        x: pad + src.width + gap,
        y: pad,
        order: 1,
        updatedAt: Date.now(),
      };
      variantNodes.push(v2);
      optionValues.push('Variant2');

      const cloneKids = (origParentId: string, newParentId: string) => {
        for (const k of getChildrenSorted(origParentId, src.pageId, activeDoc.nodes)) {
          const kidId = uid('nd');
          const kidCopy: CanvasNode = {
            ...JSON.parse(JSON.stringify(k)),
            id: kidId,
            parentId: newParentId,
            updatedAt: Date.now(),
          };
          upserted.push(kidCopy);
          cloneKids(k.id, kidId);
        }
      };
      cloneKids(v1Id, v2Id);

      cursorX = pad + src.width * 2 + gap + pad;
      maxH = src.height;
    } else {
      items.forEach((n, idx) => {
        const label = idx === 0 ? 'Default' : `Variant${idx + 1}`;
        optionValues.push(label);
        const vn: CanvasNode = {
          ...n,
          parentId: setId,
          type: 'component',
          name: `Property 1=${label}`,
          variantValues: { 'Property 1': label },
          x: Math.round(cursorX),
          y: pad,
          order: idx,
          updatedAt: Date.now(),
        };
        variantNodes.push(vn);
        cursorX += n.width + gap;
        maxH = Math.max(maxH, n.height);
      });
      cursorX = cursorX - gap + pad;
    }

    const setCount = Object.values(activeDoc.nodes).filter((n) => n.type === 'component-set').length + 1;
    const setNode: CanvasNode = {
      id: setId,
      parentId,
      pageId: first.pageId,
      type: 'component-set',
      name: `Component Set ${setCount}`,
      x: Math.round(bounds.x - parentAbs.x - pad),
      y: Math.round(bounds.y - parentAbs.y - pad),
      width: Math.max(80, Math.round(cursorX)),
      height: Math.max(80, Math.round(maxH + pad * 2)),
      rotation: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      cornerRadius: 8,
      clipContent: false,
      fills: [],
      strokes: [makeStroke('#9747ff', 1, 'inside')],
      effects: [],
      componentProperties: [
        {
          id: uid('cp'),
          name: 'Property 1',
          type: 'variant',
          defaultValue: optionValues[0] || 'Default',
          options: optionValues,
        },
      ],
      order: Object.keys(activeDoc.nodes).length,
      updatedAt: Date.now(),
    };

    const allUpserted = [setNode, ...variantNodes, ...upserted];
    commitDoc(
      (doc) => {
        const nodes = { ...doc.nodes };
        for (const u of allUpserted) nodes[u.id] = u;
        return { ...doc, nodes, updatedAt: Date.now() };
      },
      true,
      { type: 'node:upsert', docId: activeDoc.id, nodes: allUpserted, senderId: clientId }
    );
    setSelectedIds([setId]);
    showToast('Component set created');
  }, [activeDoc, activePage, selectedIds, commitDoc, clientId, showToast]);

  const addVariantToComponent = useCallback(() => {
    if (!activeDoc || selectedIds.length !== 1) return;
    const target = activeDoc.nodes[selectedIds[0]];
    if (!target) return;
    if (target.type === 'component') {
      createComponentSet();
      return;
    }
    if (target.type !== 'component-set') return;
    const kids = getChildrenSorted(target.id, target.pageId, activeDoc.nodes);
    const src = kids[kids.length - 1] || kids[0];
    if (!src) return;
    const gap = 24;
    const pad = 24;
    const nextIdx = kids.length + 1;
    const newId = uid('cmp');
    const newX = Math.round(src.x + src.width + gap);
    const variantLabel = `Variant${nextIdx}`;
    const propName = target.componentProperties?.find((p) => p.type === 'variant')?.name || 'Property 1';
    const newVariant: CanvasNode = {
      ...JSON.parse(JSON.stringify(src)),
      id: newId,
      parentId: target.id,
      type: 'component',
      name: `${propName}=${variantLabel}`,
      variantValues: { ...(src.variantValues || {}), [propName]: variantLabel },
      x: newX,
      y: src.y,
      order: nextIdx,
      updatedAt: Date.now(),
    };
    const clonedKids: CanvasNode[] = [];
    const cloneTree = (origParentId: string, newParentId: string) => {
      for (const k of getChildrenSorted(origParentId, src.pageId, activeDoc.nodes)) {
        const kidId = uid('nd');
        const kid: CanvasNode = {
          ...JSON.parse(JSON.stringify(k)),
          id: kidId,
          parentId: newParentId,
          updatedAt: Date.now(),
        };
        clonedKids.push(kid);
        cloneTree(k.id, kidId);
      }
    };
    cloneTree(src.id, newId);

    const nextProps = (target.componentProperties || []).map((p) =>
      p.type === 'variant' && p.name === propName
        ? { ...p, options: [...(p.options || []), variantLabel] }
        : p
    );
    const nextSet: CanvasNode = {
      ...target,
      width: Math.max(target.width, newX + newVariant.width + pad),
      height: Math.max(target.height, newVariant.y + newVariant.height + pad),
      componentProperties: nextProps.length > 0 ? nextProps : target.componentProperties,
      updatedAt: Date.now(),
    };
    const upserted = [nextSet, newVariant, ...clonedKids];
    commitDoc(
      (doc) => {
        const nodes = { ...doc.nodes };
        for (const u of upserted) nodes[u.id] = u;
        return { ...doc, nodes, updatedAt: Date.now() };
      },
      true,
      { type: 'node:upsert', docId: activeDoc.id, nodes: upserted, senderId: clientId }
    );
    setSelectedIds([newId]);
    showToast(`Added ${variantLabel}`);
  }, [activeDoc, selectedIds, createComponentSet, commitDoc, clientId, showToast]);

  const applyBooleanOp = useCallback(
    (op: BooleanOp) => {
      if (!activeDoc || selectedIds.length === 0) return;
      if (selectedIds.length === 1 && activeDoc.nodes[selectedIds[0]]?.type === 'boolean') {
        const bn = activeDoc.nodes[selectedIds[0]];
        updateNodes([{ id: bn.id, patch: { booleanOp: op, name: op[0].toUpperCase() + op.slice(1) } }]);
        showToast(`Boolean: ${op}`);
        return;
      }
      if (selectedIds.length < 2) {
        showToast('Select 2 or more shapes for boolean operation');
        return;
      }
      const items = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
      if (items.length < 2) return;
      const bounds = getSelectionBounds(items.map((i) => i.id), activeDoc.nodes);
      if (!bounds) return;
      const first = items[0];
      const parentId = items.every((i) => i.parentId === first.parentId) ? first.parentId : null;
      const parentAbs = parentId && activeDoc.nodes[parentId]
        ? getAbsolutePosition(activeDoc.nodes[parentId], activeDoc.nodes)
        : { x: 0, y: 0 };
      const boolId = uid('bool');
      const baseFills = first.fills.length > 0 ? JSON.parse(JSON.stringify(first.fills)) : [solidFill('#d9d9d9')];
      const boolNode: CanvasNode = {
        id: boolId,
        parentId,
        pageId: first.pageId,
        type: 'boolean',
        booleanOp: op,
        name: op[0].toUpperCase() + op.slice(1),
        x: Math.round(bounds.x - parentAbs.x),
        y: Math.round(bounds.y - parentAbs.y),
        width: Math.max(1, Math.round(bounds.width)),
        height: Math.max(1, Math.round(bounds.height)),
        rotation: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        cornerRadius: 0,
        fills: baseFills,
        strokes: first.strokes.length > 0 ? JSON.parse(JSON.stringify(first.strokes)) : [],
        effects: [],
        order: Object.keys(activeDoc.nodes).length,
        updatedAt: Date.now(),
      };
      const upserted: CanvasNode[] = [boolNode];
      commitDoc(
        (doc) => {
          const nodes = { ...doc.nodes, [boolId]: boolNode };
          items.forEach((n, idx) => {
            const abs = getAbsolutePosition(n, nodes);
            const moved: CanvasNode = {
              ...n,
              parentId: boolId,
              x: Math.round((abs.x - bounds.x) * 10) / 10,
              y: Math.round((abs.y - bounds.y) * 10) / 10,
              order: idx,
              updatedAt: Date.now(),
            };
            nodes[n.id] = moved;
            upserted.push(moved);
          });
          return { ...doc, nodes, updatedAt: Date.now() };
        },
        true,
        { type: 'node:upsert', docId: activeDoc.id, nodes: upserted, senderId: clientId }
      );
      setSelectedIds([boolId]);
      showToast(`${op[0].toUpperCase() + op.slice(1)} created`);
    },
    [activeDoc, selectedIds, updateNodes, commitDoc, clientId, showToast]
  );

  const flattenSelected = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const bounds = getSelectionBounds(selectedIds, activeDoc.nodes);
    if (!bounds) return;
    const first = activeDoc.nodes[selectedIds[0]];
    if (!first) return;
    const parentId = first.parentId;
    const parentAbs = parentId && activeDoc.nodes[parentId]
      ? getAbsolutePosition(activeDoc.nodes[parentId], activeDoc.nodes)
      : { x: 0, y: 0 };
    const w = Math.max(1, Math.round(bounds.width));
    const h = Math.max(1, Math.round(bounds.height));
    const pts: VectorPoint[] =
      selectedIds.length === 1 && first.vectorPoints?.length
        ? first.vectorPoints
        : selectedIds.length === 1 && first.type === 'ellipse'
          ? Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2;
              return { x: Math.round((w / 2 + (Math.cos(a) * w) / 2) * 10) / 10, y: Math.round((h / 2 + (Math.sin(a) * h) / 2) * 10) / 10 };
            })
          : [
              { x: 0, y: 0 },
              { x: w, y: 0 },
              { x: w, y: h },
              { x: 0, y: h },
            ];
    const vecId = uid('vec');
    const vecNode: CanvasNode = {
      id: vecId,
      parentId,
      pageId: first.pageId,
      type: 'vector',
      name: selectedIds.length === 1 ? first.name : 'Vector',
      x: Math.round(bounds.x - parentAbs.x),
      y: Math.round(bounds.y - parentAbs.y),
      width: w,
      height: h,
      rotation: selectedIds.length === 1 ? first.rotation : 0,
      opacity: first.opacity,
      blendMode: first.blendMode,
      visible: true,
      locked: false,
      cornerRadius: selectedIds.length === 1 ? first.cornerRadius : 0,
      fills: first.fills.length > 0 ? JSON.parse(JSON.stringify(first.fills)) : [solidFill('#d9d9d9')],
      strokes: first.strokes.length > 0 ? JSON.parse(JSON.stringify(first.strokes)) : [],
      effects: first.effects.length > 0 ? JSON.parse(JSON.stringify(first.effects)) : [],
      vectorPoints: pts,
      closedPath: true,
      order: first.order,
      updatedAt: Date.now(),
    };
    const toDelete = new Set<string>();
    const collect = (id: string) => {
      toDelete.add(id);
      const node = activeDoc.nodes[id];
      if (!node) return;
      for (const k of getChildrenSorted(id, node.pageId, activeDoc.nodes)) collect(k.id);
    };
    selectedIds.forEach(collect);
    const deleteIds = Array.from(toDelete);
    commitDoc(
      (doc) => {
        const nodes = { ...doc.nodes };
        for (const id of deleteIds) delete nodes[id];
        nodes[vecId] = vecNode;
        return { ...doc, nodes, updatedAt: Date.now() };
      },
      true,
      { type: 'node:upsert', docId: activeDoc.id, nodes: [vecNode], senderId: clientId }
    );
    if (deleteIds.length > 0) {
      sendMutation({ type: 'node:delete', docId: activeDoc.id, nodeIds: deleteIds, senderId: clientId });
    }
    setSelectedIds([vecId]);
    showToast('Flattened selection');
  }, [activeDoc, selectedIds, commitDoc, clientId, sendMutation, showToast]);

  const toggleMask = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const targets = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
    if (targets.length === 0) return;
    const nextVal = !targets.every((n) => n.isMask);
    updateNodes(targets.map((n) => ({ id: n.id, patch: { isMask: nextVal } })));
    showToast(nextVal ? 'Using as mask' : 'Mask disabled');
  }, [activeDoc, selectedIds, updateNodes, showToast]);

  const toggleReadyForDev = useCallback(() => {
    if (!activeDoc || selectedIds.length === 0) return;
    const targets = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
    if (targets.length === 0) return;
    const nextVal = !targets.every((n) => n.readyForDev);
    updateNodes(targets.map((n) => ({ id: n.id, patch: { readyForDev: nextVal } })));
    showToast(nextVal ? 'Marked ready for dev' : 'Removed ready for dev');
  }, [activeDoc, selectedIds, updateNodes, showToast]);

  const insertFramePreset = useCallback(
    (name: string, w: number, h: number) => {
      if (!activeDoc || !activePage) return;
      const roots = Object.values(activeDoc.nodes).filter((n) => n.pageId === activePage.id && n.parentId === null);
      let x = 0;
      let y = 0;
      if (roots.length > 0) {
        const rightEdge = Math.max(...roots.map((r) => r.x + r.width));
        const topEdge = Math.min(...roots.map((r) => r.y));
        x = Math.round(rightEdge + 80);
        y = Math.round(topEdge);
      } else {
        const { cx, cy } = getCanvasCenter();
        x = Math.round((cx - viewRef.current.panX) / viewRef.current.zoom - w / 2);
        y = Math.round((cy - viewRef.current.panY) / viewRef.current.zoom - h / 2);
      }
      const id = uid('frm');
      const node: CanvasNode = {
        id,
        parentId: null,
        pageId: activePage.id,
        type: 'frame',
        name,
        x,
        y,
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        cornerRadius: 0,
        clipContent: true,
        fills: [solidFill('#ffffff')],
        strokes: [],
        effects: [],
        order: Object.keys(activeDoc.nodes).length,
        updatedAt: Date.now(),
      };
      commitDoc(
        (doc) => ({ ...doc, nodes: { ...doc.nodes, [id]: node }, updatedAt: Date.now() }),
        true,
        { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId }
      );
      setSelectedIds([id]);
      setActiveTool('move');
      // Pan/zoom smoothly so the new preset frame is centered and visible
      const availW = viewportSize.w - (showPanels ? leftWidth + rightWidth + 80 : 120);
      const availH = viewportSize.h - 160;
      const nextZ = Math.max(0.15, Math.min(1, Math.min(availW / Math.max(1, w), availH / Math.max(1, h)) * 0.85));
      const { cx, cy } = getCanvasCenter();
      const nx = cx - (x + w / 2) * nextZ;
      const ny = cy - (y + h / 2) * nextZ;
      viewRef.current = { panX: nx, panY: ny, zoom: nextZ };
      setZoom(nextZ);
      setPanX(nx);
      setPanY(ny);
      showToast(`Added ${name} (${w} × ${h})`);
    },
    [activeDoc, activePage, getCanvasCenter, commitDoc, clientId, viewportSize, showPanels, leftWidth, rightWidth, showToast]
  );

  const insertComponentInstance = useCallback(
    (componentId: string) => {
      if (!activeDoc || !activePage) return;
      const comp = activeDoc.nodes[componentId];
      if (!comp) return;
      const cx = (viewportSize.w / 2 - panX) / zoom - comp.width / 2;
      const cy = (viewportSize.h / 2 - panY) / zoom - comp.height / 2;
      const created: CanvasNode[] = [];
      const cloneTree = (srcId: string, parentId: string | null, isRoot: boolean) => {
        const orig = activeDoc.nodes[srcId];
        if (!orig) return;
        const nid = uid('inst');
        const node: CanvasNode = {
          ...JSON.parse(JSON.stringify(orig)),
          id: nid,
          pageId: activePage.id,
          parentId,
          type: isRoot ? 'instance' : orig.type,
          componentId: isRoot ? componentId : orig.componentId,
          x: isRoot ? Math.round(cx) : orig.x,
          y: isRoot ? Math.round(cy) : orig.y,
          updatedAt: Date.now(),
        };
        created.push(node);
        for (const k of getChildrenSorted(srcId, orig.pageId, activeDoc.nodes)) cloneTree(k.id, nid, false);
      };
      cloneTree(componentId, null, true);
      commitDoc(
        (doc) => {
          const nodes = { ...doc.nodes };
          for (const c of created) nodes[c.id] = c;
          return { ...doc, nodes, updatedAt: Date.now() };
        },
        true,
        { type: 'node:upsert', docId: activeDoc.id, nodes: created, senderId: clientId }
      );
      if (created[0]) setSelectedIds([created[0].id]);
    },
    [activeDoc, activePage, viewportSize, panX, panY, zoom, commitDoc, clientId]
  );

  // Place uploaded image on canvas or into fill
  const handleImageFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        if (!activeDoc || !activePage) return;
        if (fillImageTargetRef.current) {
          const { nodeId, fillId } = fillImageTargetRef.current;
          fillImageTargetRef.current = null;
          const n = activeDoc.nodes[nodeId];
          if (n) {
            updateNodes([{
              id: nodeId,
              patch: { fills: n.fills.map((f) => (f.id === fillId ? { ...f, type: 'image', imageSrc: dataUrl, imageScaleMode: 'cover' } : f)) },
            }]);
          }
          return;
        }
        const img = new Image();
        img.onload = () => {
          const maxDim = 420;
          const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.round(img.width * ratio);
          const h = Math.round(img.height * ratio);
          const cx = (viewportSize.w / 2 - panX) / zoom - w / 2;
          const cy = (viewportSize.h / 2 - panY) / zoom - h / 2;
          const node: CanvasNode = {
            id: uid('img'), parentId: null, pageId: activePage.id, type: 'image', name: file.name.replace(/\.[^.]+$/, ''),
            x: Math.round(cx), y: Math.round(cy), width: w, height: h,
            rotation: 0, opacity: 1, blendMode: 'normal', visible: true, locked: false, cornerRadius: 0,
            fills: [{ id: uid('f'), type: 'image', visible: true, opacity: 1, color: '#000000', imageSrc: dataUrl, imageScaleMode: 'cover' }],
            strokes: [], effects: [], order: Object.keys(activeDoc.nodes).length, updatedAt: Date.now(),
          };
          commitDoc(
            (doc) => ({ ...doc, nodes: { ...doc.nodes, [node.id]: node }, updatedAt: Date.now() }),
            true,
            { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId }
          );
          setSelectedIds([node.id]);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [activeDoc, activePage, viewportSize, panX, panY, zoom, commitDoc, clientId, updateNodes]
  );

  const handleImportJsonFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result as string) as FigmaDocument;
          if (!parsed || !parsed.pages || !parsed.nodes) throw new Error('Invalid');
          const imported: FigmaDocument = { ...parsed, id: uid('doc'), updatedAt: Date.now() };
          setDocs((prev) => [imported, ...prev]);
          saveLocalDocument(imported).catch(() => {});
          setActiveDocId(imported.id);
          setActivePageId(imported.pages[0]?.id || '');
          showToast('Imported file');
        } catch {
          showToast('Invalid .fig.json file');
        }
      };
      reader.readAsText(file);
    },
    [showToast]
  );

  // Global keyboard shortcuts (using e.code so shortcuts work in both English & Persian layouts!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeDoc) return;
      const target = e.target as HTMLElement;
      const inInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;
      if (e.key === 'Alt') setAltPressed(true);
      if (e.code === 'Space' && !inInput) {
        e.preventDefault();
        setSpacePressed(true);
      }

      const mod = e.metaKey || e.ctrlKey;
      const code = e.code;
      if (mod && (code === 'KeyK' || code === 'Slash')) {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }
      if (inInput) return;

      if (mod && code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && code === 'KeyY' && !e.shiftKey) {
        e.preventDefault();
        setOutlineMode((v) => !v);
        return;
      }
      if (mod && code === 'KeyA') {
        e.preventDefault();
        setSelectedIds(Object.values(activeDoc.nodes).filter((n) => n.pageId === activePageId && n.parentId === null).map((n) => n.id));
        return;
      }
      if (mod && code === 'KeyD') {
        e.preventDefault();
        duplicateIds(selectedIds);
        return;
      }
      if (mod && code === 'KeyC') {
        clipboardRef.current = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
        showToast('Copied');
        return;
      }
      if (mod && code === 'KeyV') {
        if (clipboardRef.current.length > 0 && activePage) {
          duplicateIds(clipboardRef.current.map((n) => n.id), 24, 24);
        }
        return;
      }
      if (mod && code === 'KeyG') {
        e.preventDefault();
        if (e.altKey) frameSelected();
        else if (e.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }
      if (mod && e.altKey && code === 'KeyK') {
        e.preventDefault();
        createComponentFromSelection();
        return;
      }
      if (mod && e.altKey && code === 'KeyM') {
        e.preventDefault();
        toggleMask();
        return;
      }
      if (!mod && e.altKey && e.shiftKey) {
        if (code === 'KeyU') { e.preventDefault(); applyBooleanOp('union'); return; }
        if (code === 'KeyS') { e.preventDefault(); applyBooleanOp('subtract'); return; }
        if (code === 'KeyI') { e.preventDefault(); applyBooleanOp('intersect'); return; }
        if (code === 'KeyE') { e.preventDefault(); applyBooleanOp('exclude'); return; }
        if (code === 'KeyF') { e.preventDefault(); flattenSelected(); return; }
      }
      if (mod && code === 'BracketRight') {
        e.preventDefault();
        shiftLayerOrder(e.shiftKey ? 'front' : 'forward');
        return;
      }
      if (mod && code === 'BracketLeft') {
        e.preventDefault();
        shiftLayerOrder(e.shiftKey ? 'back' : 'backward');
        return;
      }
      if (mod && code === 'Backslash') { e.preventDefault(); setShowPanels((v) => !v); return; }

      // Auto Layout shortcuts (Shift+A = Add, Alt+Shift+A = Remove)
      if (!mod && e.shiftKey && code === 'KeyA') {
        e.preventDefault();
        if (e.altKey) removeAutoLayout();
        else addAutoLayout();
        return;
      }

      // Canvas zoom shortcuts (prevent browser page zoom on Ctrl/Cmd + = / - / 0)
      if (mod && (code === 'Equal' || code === 'NumpadAdd')) {
        e.preventDefault();
        zoomIn();
        return;
      }
      if (mod && (code === 'Minus' || code === 'NumpadSubtract')) {
        e.preventDefault();
        zoomOut();
        return;
      }
      if (mod && (code === 'Digit0' || code === 'Numpad0')) {
        e.preventDefault();
        zoomToCenter(1);
        return;
      }
      if (!mod && !e.shiftKey && (code === 'Equal' || code === 'NumpadAdd' || e.key === '+')) {
        e.preventDefault();
        zoomIn();
        return;
      }
      if (!mod && !e.shiftKey && (code === 'Minus' || code === 'NumpadSubtract' || e.key === '-')) {
        e.preventDefault();
        zoomOut();
        return;
      }

      if (e.key === '?' || (e.shiftKey && code === 'Slash')) { setShortcutsOpen((v) => !v); return; }
      if (e.shiftKey && code === 'Digit1') { zoomToFit(); return; }
      if (e.shiftKey && code === 'Digit2') { zoomToSelection(); return; }
      if (e.shiftKey && code === 'Digit0') { zoomToCenter(1); return; }
      if (e.shiftKey && code === 'KeyR') { e.preventDefault(); setShowRulers((v) => !v); return; }
      if (mod && e.shiftKey && code === 'KeyE') {
        e.preventDefault();
        if (!activeDoc || !activePage) return;
        const roots = selectedNodes.length
          ? selectedNodes
          : getChildrenSorted(null, activePage.id, activeDoc.nodes);
        if (roots.length) exportNodes(roots, activeDoc.nodes, 'png', 2, selectedNodes.length === 1 ? selectedNodes[0].name : activePage.name);
        else showToast('Nothing to export on this page');
        return;
      }
      if (!e.altKey && e.shiftKey && code === 'KeyS') { setActiveTool('section'); return; }
      if (e.shiftKey && code === 'KeyL') { setActiveTool('arrow'); return; }
      if (e.shiftKey && code === 'KeyP') { setActiveTool('pencil'); return; }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteNodes(selectedIds);
        return;
      }
      if (e.key === 'Escape') {
        if (linkDraftRef.current) {
          linkDraftRef.current = null;
          setLinkDraft(null);
          dragRef.current = null;
        } else if (penDraft.length > 1) {
          finalizePenPath(false);
        } else if (contextMenu || openCommentId) {
          setContextMenu(null);
          setOpenCommentId(null);
        } else if (followingClientId) {
          setFollowingClientId(null);
        } else if (selectedIds.length === 1 && activeDoc.nodes[selectedIds[0]]?.parentId) {
          // Figma behavior: Escape climbs one level up from inner layer to its parent group/frame
          setSelectedIds([activeDoc.nodes[selectedIds[0]].parentId!]);
        } else {
          setPenDraft([]);
          setSelectedIds([]);
          setActiveTool('move');
        }
        return;
      }
      if (e.key === 'Enter' && penDraft.length > 1) {
        finalizePenPath(false);
        return;
      }

      // Arrow nudging
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIds.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        updateNodes(
          selectedIds
            .map((id) => {
              const n = activeDoc.nodes[id];
              return n ? { id, patch: { x: n.x + dx, y: n.y + dy } } : null;
            })
            .filter(Boolean) as { id: string; patch: Partial<CanvasNode> }[]
        );
        return;
      }

      // Tool hotkeys (layout-independent via e.code)
      if (!mod && !e.altKey) {
        if (code === 'KeyV') setActiveTool('move');
        else if (code === 'KeyK') setActiveTool('scale');
        else if (code === 'KeyF') setActiveTool('frame');
        else if (code === 'KeyR') setActiveTool('rect');
        else if (code === 'KeyO') setActiveTool('ellipse');
        else if (code === 'KeyL') setActiveTool('line');
        else if (code === 'KeyT') setActiveTool('text');
        else if (code === 'KeyP') setActiveTool('pen');
        else if (code === 'KeyX') setActiveTool('connector');
        else if (code === 'KeyH') setActiveTool('hand');
        else if (code === 'KeyC') setActiveTool('comment');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(false);
      if (e.code === 'Space') setSpacePressed(false);
    };
    const onBlur = () => {
      setAltPressed(false);
      setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Finalize Pen vector path
  const finalizePenPath = (closed: boolean) => {
    if (!activeDoc || !activePage || penDraft.length < 2) {
      setPenDraft([]);
      return;
    }
    const minX = Math.min(...penDraft.map((p) => p.x));
    const minY = Math.min(...penDraft.map((p) => p.y));
    const maxX = Math.max(...penDraft.map((p) => p.x));
    const maxY = Math.max(...penDraft.map((p) => p.y));
    const rel = penDraft.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY }));
    const node: CanvasNode = {
      id: uid('vec'), parentId: null, pageId: activePage.id, type: 'vector', name: 'Vector',
      x: Math.round(minX), y: Math.round(minY),
      width: Math.max(2, Math.round(maxX - minX)), height: Math.max(2, Math.round(maxY - minY)),
      rotation: 0, opacity: 1, blendMode: 'normal', visible: true, locked: false, cornerRadius: 0,
      fills: closed ? [solidFill('#0d99ff', 0.25)] : [],
      strokes: [makeStroke('#ffffff', 2, 'center')],
      effects: [], vectorPoints: rel, closedPath: closed,
      order: Object.keys(activeDoc.nodes).length, updatedAt: Date.now(),
    };
    commitDoc(
      (doc) => ({ ...doc, nodes: { ...doc.nodes, [node.id]: node }, updatedAt: Date.now() }),
      true,
      { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId }
    );
    setPenDraft([]);
    setSelectedIds([node.id]);
    setActiveTool('move');
  };

  // Convert screen coords -> canvas world coords
  const screenToCanvas = (clientX: number, clientY: number) => ({
    x: (clientX - panX) / zoom,
    y: (clientY - panY) / zoom,
  });

  // Native NON-PASSIVE wheel listener so Ctrl/Cmd+Wheel and trackpad pinch zoom the canvas instead of the browser page!
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (followingClientId) setFollowingClientId(null);
      // Normalize line/page wheel deltas (e.g. Firefox or Windows mouse wheel)
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
      const dx = e.deltaX * scale;
      const dy = e.deltaY * scale;
      if (e.ctrlKey || e.metaKey) {
        const curZ = viewRef.current.zoom;
        const factor = Math.exp(-dy * 0.008);
        zoomAt(curZ * factor, e.clientX, e.clientY);
      } else {
        const nx = viewRef.current.panX - dx;
        const ny = viewRef.current.panY - dy;
        viewRef.current = { ...viewRef.current, panX: nx, panY: ny };
        setPanX(nx);
        setPanY(ny);
      }
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [zoomAt, activeDocId, ready, followingClientId]);

  // Canvas pointer down
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (!activeDoc || !activePage) return;
    setContextMenu(null);
    setOpenCommentId(null);
    if (editingTextId) setEditingTextId(null);
    if (e.button === 1 || activeTool === 'hand' || spacePressed) {
      if (followingClientId) setFollowingClientId(null);
      dragRef.current = { mode: 'pan', startX: e.clientX, startY: e.clientY, startPanX: panX, startPanY: panY };
      return;
    }
    if (e.button !== 0) return;
    const pt = screenToCanvas(e.clientX, e.clientY);

    if (activeTool === 'comment') {
      const comment: CanvasComment = {
        id: uid('cm'), pageId: activePage.id, x: pt.x, y: pt.y,
        authorName: userName, authorColor: userColor, text: '',
        createdAt: Date.now(), resolved: false, replies: [],
      };
      commitDoc(
        (doc) => ({ ...doc, comments: [...doc.comments, comment], updatedAt: Date.now() }),
        false,
        { type: 'comment:upsert', docId: activeDoc.id, comment, senderId: clientId }
      );
      setOpenCommentId(comment.id);
      setActiveTool('move');
      return;
    }

    if (activeTool === 'pen') {
      if (penDraft.length >= 2) {
        const first = penDraft[0];
        if (Math.hypot(pt.x - first.x, pt.y - first.y) < 12 / zoom) {
          finalizePenPath(true);
          return;
        }
      }
      setPenDraft((prev) => [...prev, { x: pt.x, y: pt.y }]);
      return;
    }

    if (activeTool === 'pencil') {
      dragRef.current = { mode: 'pencil', startX: pt.x, startY: pt.y, pencilPoints: [{ x: pt.x, y: pt.y }] };
      setPenDraft([{ x: pt.x, y: pt.y }]);
      return;
    }

    if (activeTool === 'connector') {
      const target = findConnectTarget(pt.x, pt.y);
      const anchor: BoxAnchor = target ? getClosestAnchor(getAbsoluteBounds(target, activeDoc.nodes), pt.x, pt.y) : 'right';
      const startPt = target ? getBoxAnchorPoint(getAbsoluteBounds(target, activeDoc.nodes), anchor) : pt;
      const draft: LinkDraft = {
        kind: 'connector',
        fromId: target?.id,
        fromAnchor: anchor,
        x1: startPt.x,
        y1: startPt.y,
        x2: pt.x,
        y2: pt.y,
      };
      linkDraftRef.current = draft;
      setLinkDraft(draft);
      dragRef.current = {
        mode: 'connector',
        startX: startPt.x,
        startY: startPt.y,
        fromId: target?.id,
        fromAnchor: anchor,
      };
      return;
    }

    if (activeTool === 'text') {
      const nid = uid('txt');
      const node: CanvasNode = {
        id: nid, parentId: null, pageId: activePage.id, type: 'text', name: 'Text',
        x: Math.round(pt.x), y: Math.round(pt.y), width: 220, height: 34,
        rotation: 0, opacity: 1, blendMode: 'normal', visible: true, locked: false, cornerRadius: 0,
        text: 'Type something', fontFamily: 'DM Sans', fontSize: 18, fontWeight: 500, lineHeight: 1.35,
        textAlign: 'left', textDirection: 'auto',
        fills: [solidFill(theme === 'dark' ? '#ffffff' : '#18181b')],
        strokes: [], effects: [], order: Object.keys(activeDoc.nodes).length, updatedAt: Date.now(),
      };
      commitDoc(
        (doc) => ({ ...doc, nodes: { ...doc.nodes, [nid]: node }, updatedAt: Date.now() }),
        true,
        { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId }
      );
      setSelectedIds([nid]);
      setEditingTextId(nid);
      setActiveTool('move');
      return;
    }

    if (['frame', 'section', 'rect', 'ellipse', 'line', 'arrow', 'polygon', 'star'].includes(activeTool)) {
      const nid = uid(activeTool);
      const isLine = activeTool === 'line' || activeTool === 'arrow';
      const defaultFill =
        activeTool === 'frame'
          ? solidFill('#ffffff')
          : activeTool === 'section'
            ? solidFill('#2a2a2e', 0.65)
            : isLine
              ? undefined
              : solidFill('#0d99ff');
      const node: CanvasNode = {
        id: nid,
        parentId: null,
        pageId: activePage.id,
        type: activeTool as CanvasNode['type'],
        name:
          activeTool === 'frame' ? 'Frame'
            : activeTool === 'section' ? 'Section'
              : activeTool === 'rect' ? 'Rectangle'
                : activeTool === 'ellipse' ? 'Ellipse'
                  : activeTool === 'polygon' ? 'Polygon'
                    : activeTool === 'star' ? 'Star'
                      : activeTool === 'arrow' ? 'Arrow' : 'Line',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        width: 1,
        height: isLine ? 12 : 1,
        rotation: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        cornerRadius: 0,
        clipContent: activeTool === 'frame',
        sides: activeTool === 'star' ? 5 : activeTool === 'polygon' ? 3 : undefined,
        innerRadius: activeTool === 'star' ? 0.45 : undefined,
        fills: defaultFill ? [defaultFill] : [],
        strokes: isLine
          ? [{ ...makeStroke(theme === 'dark' ? '#ffffff' : '#18181b', 2, 'center'), ...(activeTool === 'arrow' ? { endCap: 'line-arrow' as const } : { startCap: 'none' as const, endCap: 'none' as const }) }]
          : activeTool === 'section'
            ? [makeStroke('#52525b', 1, 'inside')]
            : [],
        effects: [],
        order: Object.keys(activeDoc.nodes).length,
        updatedAt: Date.now(),
      };
      commitDoc(
        (doc) => ({ ...doc, nodes: { ...doc.nodes, [nid]: node }, updatedAt: Date.now() }),
        true
      );
      setSelectedIds([nid]);
      dragRef.current = { mode: 'create', startX: pt.x, startY: pt.y, createNodeId: nid };
      return;
    }

    // Marquee selection
    setSelectedIds([]);
    dragRef.current = { mode: 'marquee', startX: pt.x, startY: pt.y };
  };

  /**
   * Resolves which node to select on a single click following Figma group semantics:
   * - Ctrl/Cmd (deepSelect) always selects the exact clicked node directly.
   * - Otherwise, if an ancestor in the chain (or a sibling inside an entered group) is already selected,
   *   keep/select at that depth; otherwise select the outermost group wrapping the clicked shape.
   */
  const resolveGroupSelectionTarget = (
    clickedNode: CanvasNode,
    nodes: Record<string, CanvasNode>,
    currentSel: string[],
    deepSelect: boolean
  ): string => {
    if (deepSelect) return clickedNode.id;
    const chain = getAncestorChain(clickedNode.id, nodes);
    if (chain.length <= 1) return clickedNode.id;

    // 1. If any node in this ancestor chain is already selected, keep it selected (so dragging works smoothly)
    for (let i = 0; i < chain.length; i++) {
      if (currentSel.includes(chain[i].id)) return chain[i].id;
    }

    // 2. If any group in the chain already has another descendant selected, user has drilled into it — check deeper!
    let target: CanvasNode = clickedNode;
    for (let i = 0; i < chain.length; i++) {
      const candidate = chain[i];
      if (candidate.type !== 'group' && candidate.type !== 'boolean') continue;
      const groupAlreadyEntered = currentSel.some((sid) => sid !== candidate.id && isDescendantOf(sid, candidate.id, nodes));
      if (!groupAlreadyEntered) {
        target = candidate;
        break;
      }
    }
    return target.id;
  };

  // Find topmost connectable node near a canvas point (ignores connectors & hidden nodes)
  const findConnectTarget = (px: number, py: number, excludeId?: string): CanvasNode | null => {
    if (!activeDoc || !activePage) return null;
    const candidates = Object.values(activeDoc.nodes)
      .filter((n) => n.pageId === activePage.id && n.visible && n.type !== 'connector' && n.id !== excludeId)
      .sort((a, b) => {
        const depthA = getAncestorChain(a.id, activeDoc.nodes).length;
        const depthB = getAncestorChain(b.id, activeDoc.nodes).length;
        if (depthA !== depthB) return depthB - depthA;
        return b.order - a.order;
      });
    const pad = 12 / zoom;
    for (const n of candidates) {
      const b = getAbsoluteBounds(n, activeDoc.nodes);
      if (px >= b.x - pad && px <= b.x + b.width + pad && py >= b.y - pad && py <= b.y + b.height + pad) {
        return n;
      }
    }
    return null;
  };

  // Start dragging a Connector or Prototype wire from an explicit edge anchor handle
  const startLinkDrag = (
    e: React.PointerEvent,
    kind: 'connector' | 'proto-link',
    node: CanvasNode,
    anchor: BoxAnchor
  ) => {
    if (!activeDoc) return;
    e.stopPropagation();
    const b = getAbsoluteBounds(node, activeDoc.nodes);
    const startPt = getBoxAnchorPoint(b, anchor);
    const draft: LinkDraft = {
      kind,
      fromId: node.id,
      fromAnchor: anchor,
      x1: startPt.x,
      y1: startPt.y,
      x2: startPt.x,
      y2: startPt.y,
    };
    linkDraftRef.current = draft;
    setLinkDraft(draft);
    dragRef.current = {
      mode: kind,
      startX: startPt.x,
      startY: startPt.y,
      fromId: node.id,
      fromAnchor: anchor,
    };
  };

  // Pointer down on node
  const handleNodePointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    if (!activeDoc) return;
    if (spacePressed || e.button === 1) return;

    // In Connector tool mode, dragging from any node starts a live connector wire
    if (activeTool === 'connector' && e.button === 0) {
      if (node.type === 'connector') {
        e.stopPropagation();
        setSelectedIds([node.id]);
        return;
      }
      e.stopPropagation();
      const pt = screenToCanvas(e.clientX, e.clientY);
      const b = getAbsoluteBounds(node, activeDoc.nodes);
      const anchor = getClosestAnchor(b, pt.x, pt.y);
      startLinkDrag(e, 'connector', node, anchor);
      return;
    }

    if (activeTool !== 'move' && activeTool !== 'scale') return;
    e.stopPropagation();
    setContextMenu(null);
    if (node.locked) return;

    const deepSelect = e.ctrlKey || e.metaKey;
    const targetId = resolveGroupSelectionTarget(node, activeDoc.nodes, selectedIds, deepSelect);
    const multi = e.shiftKey;

    let nextSel = selectedIds;
    if (multi) {
      nextSel = selectedIds.includes(targetId)
        ? selectedIds.filter((id) => id !== targetId)
        : [...selectedIds, targetId];
    } else if (!selectedIds.includes(targetId)) {
      nextSel = [targetId];
    }
    setSelectedIds(nextSel);

    const pt = screenToCanvas(e.clientX, e.clientY);
    const snapshot: Record<string, CanvasNode> = {};

    // Alt-drag duplicate: cloneNodes records history once, so the duplicate + drag is a single undo step
    if (e.altKey) {
      historyBeforeDragRef.current = null;
      const { topNodes } = cloneNodes(nextSel, 0, 0);
      if (topNodes.length > 0) {
        const clonedMap = { ...activeDoc.nodes };
        for (const clonedNode of topNodes) clonedMap[clonedNode.id] = clonedNode;
        const absSnap: Record<string, { x: number; y: number }> = {};
        for (const clonedNode of topNodes) {
          snapshot[clonedNode.id] = { ...clonedNode };
          absSnap[clonedNode.id] = getAbsolutePosition(clonedNode, clonedMap);
        }
        dragRef.current = { mode: 'move', startX: pt.x, startY: pt.y, initialNodes: snapshot, initialAbs: absSnap, moved: false };
        showToast('Duplicated');
        return;
      }
    }

    historyBeforeDragRef.current = localDocRef.current || activeDoc;
    const absSnap: Record<string, { x: number; y: number }> = {};
    for (const id of nextSel) {
      if (activeDoc.nodes[id]) {
        snapshot[id] = { ...activeDoc.nodes[id] };
        absSnap[id] = getAbsolutePosition(activeDoc.nodes[id], activeDoc.nodes);
      }
    }
    dragRef.current = { mode: 'move', startX: pt.x, startY: pt.y, initialNodes: snapshot, initialAbs: absSnap, moved: false };
  };

  // Double-click drills down ONE level at a time inside groups; edits text once reached!
  const handleNodeDoubleClick = (e: React.MouseEvent, node: CanvasNode) => {
    if (!activeDoc || (activeTool !== 'move' && activeTool !== 'scale')) return;
    e.stopPropagation();
    if (node.locked) return;

    const chain = getAncestorChain(node.id, activeDoc.nodes);
    const selectedIdx = chain.findIndex((c) => selectedIds.includes(c.id));

    if (selectedIdx >= 0 && selectedIdx < chain.length - 1) {
      // Drill one level down toward the clicked shape!
      setSelectedIds([chain[selectedIdx + 1].id]);
      return;
    }

    if (node.type === 'text') {
      setSelectedIds([node.id]);
      setEditingTextId(node.id);
    } else {
      setSelectedIds([node.id]);
    }
  };

  // Pointer down on resize handle
  const handleResizePointerDown = (e: React.PointerEvent, handle: ResizeHandle) => {
    if (!activeDoc || selectedIds.length === 0) return;
    e.stopPropagation();
    const box = getSelectionBounds(selectedIds, activeDoc.nodes);
    if (!box) return;
    const pt = screenToCanvas(e.clientX, e.clientY);
    const snapshot: Record<string, CanvasNode> = {};
    const childrenSnapshot: Record<string, { groupId: string; node: CanvasNode }> = {};

    const collectGroupDescendants = (groupId: string, rootGroupId: string) => {
      const kids = getChildrenSorted(groupId, activeDoc.nodes[groupId]?.pageId || '', activeDoc.nodes);
      for (const k of kids) {
        childrenSnapshot[k.id] = { groupId: rootGroupId, node: { ...k } };
        if (k.type === 'group' || k.type === 'boolean') collectGroupDescendants(k.id, rootGroupId);
      }
    };

    for (const id of selectedIds) {
      const n = activeDoc.nodes[id];
      if (!n) continue;
      snapshot[id] = { ...n };
      if (n.type === 'group' || n.type === 'boolean') {
        collectGroupDescendants(n.id, n.id);
      }
    }
    historyBeforeDragRef.current = localDocRef.current || activeDoc;
    dragRef.current = {
      mode: 'resize',
      handle,
      startX: pt.x,
      startY: pt.y,
      initialBox: box,
      initialNodes: snapshot,
      initialChildren: Object.keys(childrenSnapshot).length > 0 ? childrenSnapshot : undefined,
      moved: false,
    };
  };

  // Global pointer move & up
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (activeDoc && activePage) {
        const now = Date.now();
        if (now - presenceThrottleRef.current > 60) {
          presenceThrottleRef.current = now;
          const pt = screenToCanvas(e.clientX, e.clientY);
          sendPresence({
            pageId: activePage.id,
            cursorX: Math.round(pt.x),
            cursorY: Math.round(pt.y),
            selectedIds,
            activeTool,
            panX: Math.round(viewRef.current.panX),
            panY: Math.round(viewRef.current.panY),
            zoom: viewRef.current.zoom,
            spotlight: spotlightActive,
          });
        }
      }

      const d = dragRef.current;
      if (!d || !activeDoc || !activePage) return;

      if (d.mode === 'pan') {
        setPanX((d.startPanX || 0) + (e.clientX - d.startX));
        setPanY((d.startPanY || 0) + (e.clientY - d.startY));
        return;
      }

      const pt = screenToCanvas(e.clientX, e.clientY);

      if (d.mode === 'pencil' && d.pencilPoints) {
        const last = d.pencilPoints[d.pencilPoints.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) > 4 / zoom) {
          d.pencilPoints.push({ x: pt.x, y: pt.y });
          setPenDraft([...d.pencilPoints]);
        }
        return;
      }

      if (d.mode === 'marquee') {
        const box: RectBox = {
          x: Math.min(d.startX, pt.x),
          y: Math.min(d.startY, pt.y),
          width: Math.abs(pt.x - d.startX),
          height: Math.abs(pt.y - d.startY),
        };
        setMarquee(box);
        const hit = Object.values(activeDoc.nodes)
          .filter((n) => n.pageId === activePage.id && n.parentId === null && n.visible && !n.locked)
          .filter((n) => {
            const b = getAbsoluteBounds(n, activeDoc.nodes);
            return b.x < box.x + box.width && b.x + b.width > box.x && b.y < box.y + box.height && b.y + b.height > box.y;
          })
          .map((n) => n.id);
        setSelectedIds(hit);
        return;
      }

      if (d.mode === 'create' && d.createNodeId) {
        const x = Math.min(d.startX, pt.x);
        const y = Math.min(d.startY, pt.y);
        let w = Math.max(2, Math.abs(pt.x - d.startX));
        let h = Math.max(2, Math.abs(pt.y - d.startY));
        if (e.shiftKey) {
          const s = Math.max(w, h);
          w = s;
          h = s;
        }
        const n = activeDoc.nodes[d.createNodeId];
        if (n) {
          updateNodes(
            [{ id: d.createNodeId, patch: { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: n.type === 'line' || n.type === 'arrow' ? 12 : Math.round(h) } }],
            false
          );
        }
        return;
      }

      if (d.mode === 'connector' || d.mode === 'proto-link') {
        const target = findConnectTarget(pt.x, pt.y, d.fromId);
        let x2 = pt.x;
        let y2 = pt.y;
        let toId: string | undefined;
        let toAnchor: BoxAnchor | undefined;
        if (target) {
          const tb = getAbsoluteBounds(target, activeDoc.nodes);
          toId = target.id;
          toAnchor = getClosestAnchor(tb, pt.x, pt.y);
          const snapPt = getBoxAnchorPoint(tb, toAnchor);
          x2 = snapPt.x;
          y2 = snapPt.y;
        }
        const nextDraft: LinkDraft = {
          kind: d.mode,
          fromId: d.fromId,
          fromAnchor: d.fromAnchor || 'right',
          x1: d.startX,
          y1: d.startY,
          x2,
          y2,
          toId,
          toAnchor,
        };
        linkDraftRef.current = nextDraft;
        setLinkDraft(nextDraft);
        return;
      }

      if (d.mode === 'move' && d.initialNodes) {
        let dx = pt.x - d.startX;
        let dy = pt.y - d.startY;
        if (e.shiftKey) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0;
          else dx = 0;
        }
        if (Math.hypot(dx, dy) > 0.5) d.moved = true;

        const movingIds = Object.keys(d.initialNodes);
        const firstId = movingIds[0];
        const firstInit = d.initialNodes[firstId];
        const firstAbs = d.initialAbs?.[firstId] || (firstInit ? getAbsolutePosition(firstInit, activeDoc.nodes) : null);

        if (snapToObjects && firstInit && firstAbs && movingIds.length === 1) {
          const movingBox: RectBox = { x: firstAbs.x + dx, y: firstAbs.y + dy, width: firstInit.width, height: firstInit.height };
          const others = Object.values(activeDoc.nodes)
            .filter((n) => n.pageId === activePage.id && !movingIds.includes(n.id) && n.visible && n.type !== 'connector' && !isDescendantOf(n.id, firstId, activeDoc.nodes) && !isDescendantOf(firstId, n.id, activeDoc.nodes))
            .map((n) => getAbsoluteBounds(n, activeDoc.nodes));
          const snap = computeSnap(movingBox, others, 6 / zoom);
          dx += snap.dx;
          dy += snap.dy;
          setSnapLines(snap.lines);
        } else {
          setSnapLines([]);
        }

        if (d.initialAbs) {
          const targets = movingIds
            .map((id) => {
              const initA = d.initialAbs![id];
              return initA ? { id, absX: initA.x + dx, absY: initA.y + dy } : null;
            })
            .filter(Boolean) as { id: string; absX: number; absY: number }[];
          moveNodesAbsolute(targets, false);
        } else {
          const updates = movingIds.map((id) => ({
            id,
            patch: { x: Math.round((d.initialNodes![id].x + dx) * 10) / 10, y: Math.round((d.initialNodes![id].y + dy) * 10) / 10 },
          }));
          updateNodes(updates, false);
        }
        return;
      }

      if (d.mode === 'resize' && d.initialBox && d.initialNodes && d.handle) {
        const dx = pt.x - d.startX;
        const dy = pt.y - d.startY;
        if (Math.hypot(dx, dy) > 0.5) d.moved = true;
        const b = d.initialBox;
        let nx = b.x, ny = b.y, nw = b.width, nh = b.height;
        if (d.handle.includes('e')) nw = Math.max(4, b.width + dx);
        if (d.handle.includes('s')) nh = Math.max(4, b.height + dy);
        if (d.handle.includes('w')) { nw = Math.max(4, b.width - dx); nx = b.x + (b.width - nw); }
        if (d.handle.includes('n')) { nh = Math.max(4, b.height - dy); ny = b.y + (b.height - nh); }
        if (e.shiftKey && b.height > 0) {
          const ratio = b.width / b.height;
          nh = Math.max(4, nw / ratio);
        }
        const sx = nw / Math.max(1, b.width);
        const sy = nh / Math.max(1, b.height);
        const updates: { id: string; patch: Partial<CanvasNode> }[] = Object.values(d.initialNodes).map((orig) => ({
          id: orig.id,
          patch: {
            x: Math.round(orig.x + (nx - b.x)),
            y: Math.round(orig.y + (ny - b.y)),
            width: Math.max(2, Math.round(orig.width * sx)),
            height: Math.max(2, Math.round(orig.height * sy)),
          },
        }));
        if (d.initialChildren) {
          for (const entry of Object.values(d.initialChildren)) {
            const c = entry.node;
            updates.push({
              id: c.id,
              patch: {
                x: Math.round(c.x * sx * 10) / 10,
                y: Math.round(c.y * sy * 10) / 10,
                width: Math.max(2, Math.round(c.width * sx * 10) / 10),
                height: Math.max(2, Math.round(c.height * sy * 10) / 10),
              },
            });
          }
        }
        updateNodes(updates, false, { skipGroupRefit: Boolean(d.initialChildren) });
      }

      if (d.mode === 'guide' && d.guideId) {
        const g = activeDoc.guides.find((x) => x.id === d.guideId);
        if (g) {
          d.moved = true;
          const updated: Guide = { ...g, position: Math.round(g.axis === 'x' ? pt.x : pt.y) };
          commitDoc(
            (doc) => ({ ...doc, guides: doc.guides.map((x) => (x.id === g.id ? updated : x)) }),
            false,
            { type: 'guide:upsert', docId: activeDoc.id, guide: updated, senderId: clientId }
          );
        }
      }
    };

    const onUp = () => {
      const d = dragRef.current;
      const draft = linkDraftRef.current;
      dragRef.current = null;
      linkDraftRef.current = null;
      setLinkDraft(null);
      setMarquee(null);
      setSnapLines([]);
      if (!d || !activeDoc || !activePage) {
        historyBeforeDragRef.current = null;
        return;
      }

      // Push pre-drag snapshot once per completed move / resize / guide drag so Ctrl+Z undoes every action cleanly
      if ((d.mode === 'move' || d.mode === 'resize' || d.mode === 'guide') && d.moved && historyBeforeDragRef.current) {
        const snap = historyBeforeDragRef.current;
        setHistoryPast((h) => [...h.slice(-79), snap]);
        setHistoryFuture([]);
      }
      historyBeforeDragRef.current = null;

      if (d.mode === 'connector' && draft) {
        const dist = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1);
        const valid = (draft.fromId && draft.toId && draft.fromId !== draft.toId) || dist >= 16;
        if (valid) {
          const nid = uid('conn');
          const minX = Math.min(draft.x1, draft.x2);
          const minY = Math.min(draft.y1, draft.y2);
          const node: CanvasNode = {
            id: nid,
            parentId: null,
            pageId: activePage.id,
            type: 'connector',
            name: 'Connector',
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.max(4, Math.round(Math.abs(draft.x2 - draft.x1))),
            height: Math.max(4, Math.round(Math.abs(draft.y2 - draft.y1))),
            rotation: 0,
            opacity: 1,
            blendMode: 'normal',
            visible: true,
            locked: false,
            cornerRadius: 0,
            fills: [],
            strokes: [{ ...makeStroke('#0d99ff', 2, 'center'), startCap: 'none', endCap: 'line-arrow' }],
            effects: [],
            connector: {
              fromId: draft.fromId,
              fromAnchor: draft.fromAnchor,
              toId: draft.toId,
              toAnchor: draft.toAnchor,
              fromPoint: draft.fromId ? undefined : { x: Math.round(draft.x1), y: Math.round(draft.y1) },
              toPoint: draft.toId ? undefined : { x: Math.round(draft.x2), y: Math.round(draft.y2) },
              routing: 'elbow',
              arrowEnd: true,
            },
            order: Object.keys(activeDoc.nodes).length,
            updatedAt: Date.now(),
          };
          commitDoc(
            (doc) => ({ ...doc, nodes: { ...doc.nodes, [nid]: node }, updatedAt: Date.now() }),
            true,
            { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId }
          );
          setSelectedIds([nid]);
          showToast('Connector added');
        } else {
          setSelectedIds([]);
        }
        return;
      }

      if (d.mode === 'proto-link' && draft && draft.fromId && draft.toId && draft.fromId !== draft.toId) {
        const src = activeDoc.nodes[draft.fromId];
        if (src) {
          const newInter: PrototypeInteraction = {
            id: uid('pi'),
            trigger: 'on-click',
            action: 'navigate',
            destinationId: draft.toId,
            transition: 'smart-animate',
            durationMs: 300,
          };
          updateNodes([{ id: src.id, patch: { interactions: [...(src.interactions || []), newInter] } }], true);
          setSelectedIds([src.id]);
          showToast('Prototype link added');
        }
        return;
      }

      if (d.mode === 'create' && d.createNodeId) {
        const created = activeDoc.nodes[d.createNodeId];
        if (created && created.width < 8 && created.height < 8) {
          const size = created.type === 'frame' ? { w: 393, h: 852 } : created.type === 'section' ? { w: 600, h: 420 } : { w: 160, h: 120 };
          updateNodes([{ id: d.createNodeId, patch: { width: size.w, height: created.type === 'line' || created.type === 'arrow' ? 12 : size.h } }], false);
        }
        setActiveTool('move');
      }
      if (d.mode === 'pencil' && d.pencilPoints && d.pencilPoints.length >= 2) {
        finalizePenPath(false);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  // Execute real built-in or custom script plugins on the active canvas
  const runPlugin = useCallback(
    (plugin: CommunityPlugin) => {
      if (!activeDoc || !activePage) return;
      const key = plugin.actionKey;
      const sel = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
      const baseOrder = Object.keys(activeDoc.nodes).length;

      if (key === 'lorem') {
        const textNodes = sel.filter((n) => n.type === 'text');
        if (textNodes.length > 0) {
          const sample = 'Design systems empower teams to move faster with visual clarity and reusable components across every screen.';
          updateNodes(textNodes.map((n) => ({ id: n.id, patch: { text: sample } })));
          showToast('Lorem Ipsum applied');
        } else {
          const id = uid('txt');
          const node: CanvasNode = {
            id, parentId: null, pageId: activePage.id, type: 'text', name: 'Lorem Ipsum',
            x: 120, y: 120, width: 320, height: 80, rotation: 0, opacity: 1, blendMode: 'normal',
            visible: true, locked: false, cornerRadius: 0,
            text: 'Design systems empower teams to move faster with visual clarity and reusable components.',
            fontFamily: 'DM Sans', fontSize: 16, fontWeight: 400, lineHeight: 1.5,
            fills: [solidFill(theme === 'dark' ? '#ffffff' : '#18181b')],
            strokes: [], effects: [], order: baseOrder, updatedAt: Date.now(),
          };
          commitDoc((d) => ({ ...d, nodes: { ...d.nodes, [id]: node }, updatedAt: Date.now() }), true, { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId });
          setSelectedIds([id]);
          showToast('Inserted Lorem Ipsum text');
        }
        return;
      }

      if (key === 'rtl') {
        const targets = sel.filter((n) => n.type === 'text');
        if (targets.length === 0) { showToast('Select a text layer first'); return; }
        updateNodes(targets.map((n) => ({ id: n.id, patch: { fontFamily: 'Vazirmatn', textDirection: 'rtl', textAlign: 'right' } })));
        showToast('Applied Vazirmatn + RTL');
        return;
      }

      if (key === 'gradient') {
        const targets = sel.length > 0 ? sel : [];
        if (targets.length === 0) { showToast('Select a frame or shape first'); return; }
        updateNodes(targets.map((n) => ({
          id: n.id,
          patch: {
            fills: [{
              id: uid('f'), type: 'linear-gradient', visible: true, opacity: 1, color: '#0d99ff', gradientAngle: 135,
              gradientStops: [{ offset: 0, color: '#0d99ff', opacity: 1 }, { offset: 1, color: '#a259ff', opacity: 1 }],
            }],
          },
        })));
        showToast('Mesh gradient applied');
        return;
      }

      if (key === 'grid') {
        const frames = sel.filter((n) => ['frame', 'component', 'instance'].includes(n.type));
        if (frames.length === 0) { showToast('Select a frame first'); return; }
        updateNodes(frames.map((n) => ({
          id: n.id,
          patch: {
            layoutGrids: [...(n.layoutGrids || []), { id: uid('lg'), type: 'columns', visible: true, color: '#ff0000', opacity: 0.08, count: 12, size: 10, gutter: 20, margin: 24 }],
          },
        })));
        showToast('12-column grid added');
        return;
      }

      if (key === 'rename') {
        if (sel.length === 0) { showToast('Select layers to rename'); return; }
        updateNodes(sel.map((n, i) => ({ id: n.id, patch: { name: `Layer ${String(i + 1).padStart(2, '0')}` } })));
        showToast(`Renamed ${sel.length} layers`);
        return;
      }

      if (key === 'contrast') {
        const fg = sel[0]?.fills?.[0]?.color || '#ffffff';
        const lum = (hex: string) => {
          const c = hex.replace('#', '').padEnd(6, '0');
          const r = parseInt(c.slice(0, 2), 16) / 255;
          const g = parseInt(c.slice(2, 4), 16) / 255;
          const b = parseInt(c.slice(4, 6), 16) / 255;
          const toLin = (x: number) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
          return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
        };
        const bgHex = sel[0]?.parentId ? (activeDoc.nodes[sel[0].parentId]?.fills?.[0]?.color || activePage.backgroundColor) : activePage.backgroundColor;
        const l1 = Math.max(lum(fg), lum(bgHex));
        const l2 = Math.min(lum(fg), lum(bgHex));
        const ratio = (l1 + 0.05) / (l2 + 0.05);
        showToast(`Contrast: ${ratio.toFixed(2)}:1 (${ratio >= 4.5 ? 'AA Pass' : 'Low'})`);
        return;
      }

      if (key === 'icons') {
        const nid = uid('vec');
        const node: CanvasNode = {
          id: nid, parentId: null, pageId: activePage.id, type: 'star', name: 'Icon / Star',
          x: 160, y: 160, width: 48, height: 48, rotation: 0, opacity: 1, blendMode: 'normal',
          visible: true, locked: false, cornerRadius: 0, sides: 5, innerRadius: 0.45,
          fills: [solidFill('#0d99ff')], strokes: [], effects: [], order: baseOrder, updatedAt: Date.now(),
        };
        commitDoc((d) => ({ ...d, nodes: { ...d.nodes, [nid]: node }, updatedAt: Date.now() }), true, { type: 'node:upsert', docId: activeDoc.id, nodes: [node], senderId: clientId });
        setSelectedIds([nid]);
        showToast('Vector icon inserted');
        return;
      }

      if (key === 'chart') {
        const fid = uid('ch');
        const frame: CanvasNode = {
          id: fid, parentId: null, pageId: activePage.id, type: 'frame', name: 'Bar Chart',
          x: 140, y: 140, width: 320, height: 180, rotation: 0, opacity: 1, blendMode: 'normal',
          visible: true, locked: false, cornerRadius: 16, clipContent: true,
          fills: [solidFill('#18181b')], strokes: [makeStroke('#3f3f46', 1, 'inside')], effects: [], order: baseOrder, updatedAt: Date.now(),
        };
        const heights = [60, 110, 82, 134, 96, 120];
        const bars: CanvasNode[] = heights.map((h, i) => ({
          id: uid('bar'), parentId: fid, pageId: activePage.id, type: 'rect', name: `Bar ${i + 1}`,
          x: 24 + i * 46, y: 158 - h, width: 32, height: h, rotation: 0, opacity: 1, blendMode: 'normal',
          visible: true, locked: false, cornerRadius: 6,
          fills: [solidFill(i === 3 ? '#0d99ff' : '#3f3f46')], strokes: [], effects: [], order: i, updatedAt: Date.now(),
        }));
        const created = [frame, ...bars];
        commitDoc((d) => {
          const nodes = { ...d.nodes };
          for (const c of created) nodes[c.id] = c;
          return { ...d, nodes, updatedAt: Date.now() };
        }, true, { type: 'node:upsert', docId: activeDoc.id, nodes: created, senderId: clientId });
        setSelectedIds([fid]);
        showToast('Chart inserted');
        return;
      }

      if (key === 'script' && plugin.scriptCode) {
        try {
          const created: CanvasNode[] = [];
          const api = {
            createRect: (x = 100, y = 100, w = 160, h = 100, color = '#0d99ff') => {
              const n: CanvasNode = {
                id: uid('p_r'), parentId: null, pageId: activePage.id, type: 'rect', name: 'Plugin Rect',
                x, y, width: w, height: h, rotation: 0, opacity: 1, blendMode: 'normal',
                visible: true, locked: false, cornerRadius: 8,
                fills: [solidFill(color)], strokes: [], effects: [], order: baseOrder + created.length, updatedAt: Date.now(),
              };
              created.push(n);
              return n;
            },
            createText: (text = 'Text', x = 100, y = 100, color = '#ffffff', fontSize = 18) => {
              const n: CanvasNode = {
                id: uid('p_t'), parentId: null, pageId: activePage.id, type: 'text', name: text.slice(0, 18),
                x, y, width: 280, height: fontSize * 2, rotation: 0, opacity: 1, blendMode: 'normal',
                visible: true, locked: false, cornerRadius: 0, text, fontFamily: 'DM Sans', fontSize, fontWeight: 600,
                fills: [solidFill(color)], strokes: [], effects: [], order: baseOrder + created.length, updatedAt: Date.now(),
              };
              created.push(n);
              return n;
            },
            notify: (msg: string) => showToast(msg),
          };
          // Sandboxed execution using mini figma API object
          const fn = new Function('figma', plugin.scriptCode);
          fn(api);
          if (created.length > 0) {
            commitDoc((d) => {
              const nodes = { ...d.nodes };
              for (const c of created) nodes[c.id] = c;
              return { ...d, nodes, updatedAt: Date.now() };
            }, true, { type: 'node:upsert', docId: activeDoc.id, nodes: created, senderId: clientId });
            setSelectedIds([created[0].id]);
          }
        } catch (err) {
          showToast(`Plugin error: ${(err as Error).message}`);
        }
        return;
      }

      // External community plugin without local runner
      showToast(`Installed "${plugin.name}" — open from figma.com or add custom script`);
    },
    [activeDoc, activePage, selectedIds, theme, commitDoc, updateNodes, clientId, showToast]
  );

  // Render File Browser if no document open
  if (!ready) {
    return <div className="flex h-full w-full items-center justify-center bg-[var(--fig-canvas)]" />;
  }

  if (!activeDoc || !activePage) {
    return (
      <>
        <FileBrowser
          docs={docs}
          isOnline={isOnline}
          theme={theme}
          userName={userName}
          userColor={userColor}
          onOpenDoc={(id) => {
            const doc = docs.find((d) => d.id === id);
            if (doc) {
              setActiveDocId(doc.id);
              setActivePageId(doc.pages[0]?.id || '');
              setSelectedIds([]);
              setHistoryPast([]);
              setHistoryFuture([]);
            }
          }}
          onCreateDoc={() => {
            const blank = createBlankDocument('Untitled');
            blank.lastEditedBy = userName;
            setDocs((prev) => [blank, ...prev]);
            saveLocalDocument(blank).catch(() => {});
            if (isOnline) {
              fetch(`/api/docs/${blank.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(blank) }).catch(() => {});
            }
            setActiveDocId(blank.id);
            setActivePageId(blank.pages[0].id);
            setSelectedIds([]);
          }}
          onDuplicateDoc={(id) => {
            const orig = docs.find((d) => d.id === id);
            if (!orig) return;
            const copy: FigmaDocument = {
              ...JSON.parse(JSON.stringify(orig)),
              id: uid('doc'),
              name: `${orig.name} (copy)`,
              updatedAt: Date.now(),
            };
            setDocs((prev) => [copy, ...prev]);
            saveLocalDocument(copy).catch(() => {});
          }}
          onToggleStar={(id) => {
            setDocs((prev) => prev.map((d) => {
              if (d.id !== id) return d;
              const next = { ...d, starred: !d.starred };
              saveLocalDocument(next).catch(() => {});
              return next;
            }));
          }}
          onTrashDoc={(id, trashed) => {
            setDocs((prev) => prev.map((d) => {
              if (d.id !== id) return d;
              const next = { ...d, trashed };
              saveLocalDocument(next).catch(() => {});
              return next;
            }));
          }}
          onDeleteForever={(id) => {
            setDocs((prev) => prev.filter((d) => d.id !== id));
            deleteLocalDocument(id).catch(() => {});
            if (isOnline) fetch(`/api/docs/${id}`, { method: 'DELETE' }).catch(() => {});
          }}
          onRenameDoc={(id, name) => {
            setDocs((prev) => prev.map((d) => {
              if (d.id !== id) return d;
              const next = { ...d, name, updatedAt: Date.now() };
              saveLocalDocument(next).catch(() => {});
              return next;
            }));
          }}
          onUpdateDocMeta={(id, patch) => {
            setDocs((prev) => prev.map((d) => {
              if (d.id !== id) return d;
              const next = { ...d, ...patch, updatedAt: Date.now() };
              saveLocalDocument(next).catch(() => {});
              return next;
            }));
            if (patch.folder) showToast(`Moved to ${patch.folder}`);
            else if (patch.colorProfile) showToast(`Color profile: ${patch.colorProfile === 'display-p3' ? 'Display P3' : 'sRGB'}`);
            else if (patch.thumbnailDataUrl === null) showToast('Default thumbnail restored');
          }}
          onCreateBranch={(id, branchName) => {
            const orig = docs.find((d) => d.id === id);
            if (!orig) return;
            const branch: FigmaDocument = {
              ...JSON.parse(JSON.stringify(orig)),
              id: uid('doc'),
              name: branchName,
              parentBranchOf: orig.id,
              updatedAt: Date.now(),
              createdAt: Date.now(),
            };
            setDocs((prev) => [branch, ...prev]);
            saveLocalDocument(branch).catch(() => {});
            setActiveDocId(branch.id);
            setActivePageId(branch.pages[0]?.id || '');
            setSelectedIds([]);
            showToast(`Branch "${branchName}" created`);
          }}
          onOpenVersions={(id) => {
            const doc = docs.find((d) => d.id === id);
            if (!doc) return;
            setActiveDocId(doc.id);
            setActivePageId(doc.pages[0]?.id || '');
            setSelectedIds([]);
            setVersionsOpen(true);
          }}
          onImportJson={() => jsonInputRef.current?.click()}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,.fig.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImportJsonFile(f);
            e.target.value = '';
          }}
        />
      </>
    );
  }

  const rootNodes = getChildrenSorted(null, activePage.id, activeDoc.nodes);
  const canvasRootNodes = rootNodes.filter((n) => n.type !== 'connector');
  const connectorNodes = Object.values(activeDoc.nodes).filter(
    (n) => n.pageId === activePage.id && n.type === 'connector' && n.visible
  );
  const selectedNodes = selectedIds.map((id) => activeDoc.nodes[id]).filter(Boolean);
  const singleConnectorSelected = selectedNodes.length === 1 && selectedNodes[0].type === 'connector';
  const selectionBounds = singleConnectorSelected ? null : getSelectionBounds(selectedIds, activeDoc.nodes);
  const pageGuides = activeDoc.guides.filter((g) => g.pageId === activePage.id);
  const pageComments = activeDoc.comments.filter((c) => c.pageId === activePage.id && !c.resolved);

  // Alt-hover distance indicator
  const hoveredNode = altPressed && hoveredNodeId && !selectedIds.includes(hoveredNodeId) ? activeDoc.nodes[hoveredNodeId] : null;
  const hoveredBounds = hoveredNode ? getAbsoluteBounds(hoveredNode, activeDoc.nodes) : null;

  // Command palette entries
  const commands: CommandItem[] = [
    { id: 't_move', label: 'Move tool', shortcut: 'V', group: 'Tools', action: () => setActiveTool('move') },
    { id: 't_frame', label: 'Frame tool', shortcut: 'F', group: 'Tools', action: () => setActiveTool('frame') },
    { id: 't_rect', label: 'Rectangle tool', shortcut: 'R', group: 'Tools', action: () => setActiveTool('rect') },
    { id: 't_ellipse', label: 'Ellipse tool', shortcut: 'O', group: 'Tools', action: () => setActiveTool('ellipse') },
    { id: 't_text', label: 'Text tool', shortcut: 'T', group: 'Tools', action: () => setActiveTool('text') },
    { id: 't_pen', label: 'Pen tool', shortcut: 'P', group: 'Tools', action: () => setActiveTool('pen') },
    { id: 't_connector', label: 'Connector tool', shortcut: 'X', group: 'Tools', action: () => setActiveTool('connector') },
    { id: 'v_fit', label: 'Zoom to fit', shortcut: '⇧1', group: 'View', action: zoomToFit },
    { id: 'v_sel', label: 'Zoom to selection', shortcut: '⇧2', group: 'View', action: zoomToSelection },
    { id: 'v_theme', label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`, group: 'View', action: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) },
    { id: 'v_outline', label: outlineMode ? 'Exit outline mode' : 'Outline mode', shortcut: '⌘Y', group: 'View', action: () => setOutlineMode((v) => !v) },
    { id: 'v_rulers', label: showRulers ? 'Hide rulers' : 'Show rulers', shortcut: '⇧R', group: 'View', action: () => setShowRulers((v) => !v) },
    { id: 'o_auto', label: 'Add auto layout', shortcut: '⇧A', group: 'Object', action: addAutoLayout },
    { id: 'o_rmauto', label: 'Remove auto layout', shortcut: '⌥⇧A', group: 'Object', action: removeAutoLayout },
    { id: 'o_frame', label: 'Frame selection', shortcut: '⌘⌥G', group: 'Object', action: frameSelected },
    { id: 'o_group', label: 'Group selection', shortcut: '⌘G', group: 'Object', action: groupSelected },
    { id: 'o_ungroup', label: 'Ungroup selection', shortcut: '⌘⇧G', group: 'Object', action: ungroupSelected },
    { id: 'o_comp', label: 'Create component', shortcut: '⌘⌥K', group: 'Object', action: createComponentFromSelection },
    { id: 'o_mcomp', label: 'Create multiple components', group: 'Object', action: createMultipleComponents },
    { id: 'o_cset', label: 'Create component set', group: 'Object', action: createComponentSet },
    { id: 'o_mask', label: 'Use as mask', shortcut: '⌘⌥M', group: 'Object', action: toggleMask },
    { id: 'o_dev', label: 'Toggle ready for dev status', group: 'Object', action: toggleReadyForDev },
    { id: 'b_union', label: 'Union selection', shortcut: '⌥⇧U', group: 'Boolean', action: () => applyBooleanOp('union') },
    { id: 'b_sub', label: 'Subtract selection', shortcut: '⌥⇧S', group: 'Boolean', action: () => applyBooleanOp('subtract') },
    { id: 'b_int', label: 'Intersect selection', shortcut: '⌥⇧I', group: 'Boolean', action: () => applyBooleanOp('intersect') },
    { id: 'b_exc', label: 'Exclude selection', shortcut: '⌥⇧E', group: 'Boolean', action: () => applyBooleanOp('exclude') },
    { id: 'b_flat', label: 'Flatten selection', shortcut: '⌥⇧F', group: 'Boolean', action: flattenSelected },
    { id: 'p_play', label: 'Present prototype', group: 'Prototype', action: () => setPresentOpen(true) },
    { id: 'f_export', label: 'Save local copy (.fig.json)', group: 'File', action: () => exportDocumentJson(activeDoc) },
    { id: 'f_versions', label: 'Open version history', group: 'File', action: () => setVersionsOpen(true) },
    { id: 'f_home', label: 'Back to file browser', group: 'File', action: () => setActiveDocId(null) },
  ];

  // Prototype curved connector arrows across frames and shapes
  const protoConnectors: { id: string; sourceId: string; from: RectBox; to: RectBox }[] = [];
  for (const n of Object.values(activeDoc.nodes)) {
    if (n.pageId !== activePage.id || !n.interactions?.length) continue;
    for (const inter of n.interactions) {
      if (inter.action === 'navigate' && inter.destinationId && activeDoc.nodes[inter.destinationId]) {
        protoConnectors.push({
          id: inter.id,
          sourceId: n.id,
          from: getAbsoluteBounds(n, activeDoc.nodes),
          to: getAbsoluteBounds(activeDoc.nodes[inter.destinationId], activeDoc.nodes),
        });
      }
    }
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{ backgroundColor: activePage.backgroundColor }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        if (file.type.startsWith('image/')) handleImageFile(file);
        else if (file.name.endsWith('.json')) handleImportJsonFile(file);
      }}
    >
      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,.fig.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportJsonFile(f);
          e.target.value = '';
        }}
      />

      {/* Pixel grid background */}
      {(showPixelGrid || zoom >= 8) && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(128,128,128,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(128,128,128,0.18) 1px, transparent 1px)',
            backgroundSize: `${zoom}px ${zoom}px`,
            backgroundPosition: `${panX}px ${panY}px`,
          }}
        />
      )}

      {/* Infinite Interactive Canvas Stage */}
      <div
        ref={canvasRef}
        className="absolute inset-0"
        style={{
          cursor:
            spacePressed || activeTool === 'hand'
              ? 'grab'
              : activeTool === 'text'
                ? 'text'
                : activeTool !== 'move' && activeTool !== 'scale'
                  ? 'crosshair'
                  : 'default',
        }}
        onPointerDown={handleCanvasPointerDown}
        onContextMenu={(e) => {
          e.preventDefault();
          const el = (e.target as HTMLElement).closest('[data-node-id]');
          const rawNodeId = el?.getAttribute('data-node-id') || null;
          if (rawNodeId && activeDoc.nodes[rawNodeId]) {
            const targetId = resolveGroupSelectionTarget(activeDoc.nodes[rawNodeId], activeDoc.nodes, selectedIds, e.ctrlKey || e.metaKey);
            if (!selectedIds.includes(targetId)) setSelectedIds([targetId]);
            setContextMenu({ x: e.clientX, y: e.clientY, nodeId: targetId });
          } else {
            setContextMenu({ x: e.clientX, y: e.clientY, nodeId: null });
          }
        }}
      >
        {/* World transform container */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
            transformOrigin: '0 0',
            textRendering: 'geometricPrecision',
          }}
        >
          {canvasRootNodes.map((n) => (
            <CanvasNodeView
              key={n.id}
              node={n}
              allNodes={activeDoc.nodes}
              zoom={zoom}
              selectedIds={selectedIds}
              outlineMode={outlineMode}
              editingTextId={editingTextId}
              onStartEditText={(id) => setEditingTextId(id)}
              onCommitText={(id, text) => {
                setEditingTextId(null);
                updateNodes([{ id, patch: { text } }]);
              }}
              onNodePointerDown={handleNodePointerDown}
              onNodeDoubleClick={handleNodeDoubleClick}
              onNodeHover={(n) => setHoveredNodeId(n ? n.id : null)}
            />
          ))}

          {/* Workflow Connectors (live auto-routing SVG layer) */}
          {connectorNodes.length > 0 && (
            <svg className="pointer-events-none overflow-visible" style={{ position: 'absolute', left: 0, top: 0 }}>
              <defs>
                {connectorNodes.map((cn) => {
                  const stroke = cn.strokes.find((s) => s.visible);
                  const color = selectedIds.includes(cn.id) ? '#0d99ff' : stroke?.color || '#0d99ff';
                  const sCap = stroke?.startCap ?? 'none';
                  const eCap = stroke?.endCap ?? (cn.connector?.arrowEnd === false ? 'none' : 'line-arrow');
                  return (
                    <React.Fragment key={cn.id}>
                      {renderModernSvgMarker(`conn-start-${cn.id}`, sCap, color, true)}
                      {renderModernSvgMarker(`conn-arrow-${cn.id}`, eCap, color, false)}
                    </React.Fragment>
                  );
                })}
              </defs>
              {connectorNodes.map((cn) => {
                const c = cn.connector;
                if (!c) return null;
                const fromNode = c.fromId ? activeDoc.nodes[c.fromId] : undefined;
                const toNode = c.toId ? activeDoc.nodes[c.toId] : undefined;
                const fromBox = fromNode ? getAbsoluteBounds(fromNode, activeDoc.nodes) : null;
                const toBox = toNode ? getAbsoluteBounds(toNode, activeDoc.nodes) : null;
                let a1: BoxAnchor = c.fromAnchor || 'right';
                let a2: BoxAnchor = c.toAnchor || 'left';
                if (fromBox && toBox && (!c.fromAnchor || !c.toAnchor)) {
                  const auto = pickAutoAnchors(fromBox, toBox);
                  a1 = c.fromAnchor || auto.fromAnchor;
                  a2 = c.toAnchor || auto.toAnchor;
                }
                const p1 = fromBox ? getBoxAnchorPoint(fromBox, a1) : c.fromPoint || { x: cn.x, y: cn.y };
                const p2 = toBox ? getBoxAnchorPoint(toBox, a2) : c.toPoint || { x: cn.x + cn.width, y: cn.y + cn.height };
                const { d, midX, midY } = buildConnectorPath(p1.x, p1.y, a1, p2.x, p2.y, a2, c.routing || 'elbow');
                const stroke = cn.strokes.find((s) => s.visible);
                const isSel = selectedIds.includes(cn.id);
                const color = stroke?.color || '#0d99ff';
                const weight = (stroke?.weight || 2) / zoom;
                const dash =
                  stroke?.dashPattern && stroke.dashPattern.trim().length > 0
                    ? stroke.dashPattern
                        .split(/[,\s]+/)
                        .map((v) => Number(v))
                        .filter((v) => Number.isFinite(v) && v > 0)
                        .map((v) => v / zoom)
                        .join(' ')
                    : stroke?.style === 'dashed'
                      ? `${8 / zoom} ${5 / zoom}`
                      : stroke?.style === 'dotted'
                        ? `${2 / zoom} ${4 / zoom}`
                        : undefined;
                return (
                  <g key={cn.id} style={{ opacity: cn.opacity }}>
                    {isSel && (
                      <path d={d} fill="none" stroke="rgba(13,153,255,0.28)" strokeWidth={weight + 6 / zoom} strokeLinecap="round" strokeLinejoin="round" />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(12, 14 / zoom)}
                      style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setContextMenu(null);
                        if (e.shiftKey) {
                          setSelectedIds((prev) => (prev.includes(cn.id) ? prev.filter((id) => id !== cn.id) : [...prev, cn.id]));
                        } else {
                          setSelectedIds([cn.id]);
                        }
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth={weight}
                      strokeDasharray={dash}
                      strokeLinecap={stroke?.cap || 'round'}
                      strokeLinejoin={stroke?.join || 'round'}
                      markerStart={stroke?.startCap && stroke.startCap !== 'none' && stroke.startCap !== 'round' && stroke.startCap !== 'square' ? `url(#conn-start-${cn.id})` : undefined}
                      markerEnd={(() => {
                        const ec = stroke?.endCap ?? (c.arrowEnd === false ? 'none' : 'line-arrow');
                        return ec !== 'none' && ec !== 'round' && ec !== 'square' ? `url(#conn-arrow-${cn.id})` : undefined;
                      })()}
                    />
                    {isSel && (
                      <>
                        <circle cx={p1.x} cy={p1.y} r={4.5 / zoom} fill="#ffffff" stroke="#0d99ff" strokeWidth={1.5 / zoom} />
                        <circle cx={p2.x} cy={p2.y} r={4.5 / zoom} fill="#ffffff" stroke="#0d99ff" strokeWidth={1.5 / zoom} />
                      </>
                    )}
                    {c.label && (
                      <g
                        transform={`translate(${midX}, ${midY})`}
                        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedIds([cn.id]);
                        }}
                      >
                        <rect
                          x={-(Math.max(28, c.label.length * 6.5 + 14)) / (2 * zoom)}
                          y={-11 / zoom}
                          width={Math.max(28, c.label.length * 6.5 + 14) / zoom}
                          height={22 / zoom}
                          rx={6 / zoom}
                          fill="#2c2c2c"
                          stroke={isSel ? '#0d99ff' : 'rgba(255,255,255,0.18)'}
                          strokeWidth={1 / zoom}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#ffffff"
                          fontSize={11 / zoom}
                          fontFamily="DM Sans, Vazirmatn, sans-serif"
                          fontWeight={500}
                        >
                          {c.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {/* Guides */}
          {pageGuides.map((g) => (
            <div
              key={g.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                historyBeforeDragRef.current = localDocRef.current || activeDoc;
                dragRef.current = { mode: 'guide', guideId: g.id, startX: 0, startY: 0, moved: false };
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                commitDoc(
                  (doc) => ({ ...doc, guides: doc.guides.filter((x) => x.id !== g.id) }),
                  true,
                  { type: 'guide:delete', docId: activeDoc.id, guideId: g.id, senderId: clientId }
                );
              }}
              style={
                g.axis === 'x'
                  ? { position: 'absolute', left: g.position, top: -10000, width: 1 / zoom, height: 20000, backgroundColor: '#0d99ff', cursor: 'col-resize' }
                  : { position: 'absolute', top: g.position, left: -10000, height: 1 / zoom, width: 20000, backgroundColor: '#0d99ff', cursor: 'row-resize' }
              }
            />
          ))}

          {/* Prototype connector noodles (always visible in Prototype tab, or when a node is selected) */}
          {(inspectorTab === 'prototype' || selectedIds.length > 0) && protoConnectors.length > 0 && (
            <svg className="pointer-events-none overflow-visible" style={{ position: 'absolute', left: 0, top: 0 }}>
              <defs>
                <marker id="proto-arrow" viewBox="0 0 12 12" refX="9.4" refY="6" markerWidth="7" markerHeight="7" markerUnits="strokeWidth" orient="auto-start-reverse">
                  <path d="M 3.2 2.2 L 9.4 6 L 3.2 9.8" fill="none" stroke="#0d99ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </marker>
              </defs>
              {protoConnectors.map((c) => {
                const { fromAnchor, toAnchor } = pickAutoAnchors(c.from, c.to);
                const p1 = getBoxAnchorPoint(c.from, fromAnchor);
                const p2 = getBoxAnchorPoint(c.to, toAnchor);
                const { d, midX, midY } = buildConnectorPath(p1.x, p1.y, fromAnchor, p2.x, p2.y, toAnchor, 'curved');
                const active = hoveredProtoId === c.id || selectedIds.includes(c.sourceId);
                return (
                  <g
                    key={c.id}
                    onPointerEnter={() => setHoveredProtoId(c.id)}
                    onPointerLeave={() => setHoveredProtoId((cur) => (cur === c.id ? null : cur))}
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={Math.max(12, 14 / zoom)}
                      style={{ pointerEvents: inspectorTab === 'prototype' ? 'stroke' : 'none', cursor: 'pointer' }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#0d99ff"
                      strokeWidth={(active ? 2.2 : 1.5) / zoom}
                      opacity={active ? 1 : 0.65}
                      markerEnd="url(#proto-arrow)"
                    />
                    <circle cx={p1.x} cy={p1.y} r={4 / zoom} fill="#ffffff" stroke="#0d99ff" strokeWidth={1.5 / zoom} />
                    {inspectorTab === 'prototype' && hoveredProtoId === c.id && (
                      <g
                        transform={`translate(${midX}, ${midY})`}
                        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const src = activeDoc.nodes[c.sourceId];
                          if (!src) return;
                          updateNodes([{ id: src.id, patch: { interactions: (src.interactions || []).filter((i) => i.id !== c.id) } }], true);
                          setHoveredProtoId(null);
                          showToast('Prototype link removed');
                        }}
                      >
                        <circle r={9 / zoom} fill="#ef4444" stroke="#ffffff" strokeWidth={1.5 / zoom} />
                        <path
                          d={`M ${-3 / zoom} ${-3 / zoom} L ${3 / zoom} ${3 / zoom} M ${3 / zoom} ${-3 / zoom} L ${-3 / zoom} ${3 / zoom}`}
                          stroke="#ffffff"
                          strokeWidth={1.6 / zoom}
                          strokeLinecap="round"
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {/* Live wire preview when dragging a Connector or Prototype link */}
          {linkDraft && (
            <svg className="pointer-events-none overflow-visible" style={{ position: 'absolute', left: 0, top: 0 }}>
              <defs>
                <marker id="draft-arrow" viewBox="0 0 12 12" refX="9.4" refY="6" markerWidth="7" markerHeight="7" markerUnits="strokeWidth" orient="auto-start-reverse">
                  <path d="M 3.2 2.2 L 9.4 6 L 3.2 9.8" fill="none" stroke="#0d99ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </marker>
              </defs>
              {linkDraft.toId && activeDoc.nodes[linkDraft.toId] && (() => {
                const tb = getAbsoluteBounds(activeDoc.nodes[linkDraft.toId!], activeDoc.nodes);
                return (
                  <rect
                    x={tb.x - 2 / zoom}
                    y={tb.y - 2 / zoom}
                    width={tb.width + 4 / zoom}
                    height={tb.height + 4 / zoom}
                    fill="rgba(13,153,255,0.06)"
                    stroke="#0d99ff"
                    strokeWidth={2 / zoom}
                    rx={4 / zoom}
                  />
                );
              })()}
              <path
                d={buildConnectorPath(
                  linkDraft.x1,
                  linkDraft.y1,
                  linkDraft.fromAnchor,
                  linkDraft.x2,
                  linkDraft.y2,
                  linkDraft.toAnchor || (linkDraft.x2 >= linkDraft.x1 ? 'left' : 'right'),
                  linkDraft.kind === 'proto-link' ? 'curved' : 'elbow'
                ).d}
                fill="none"
                stroke="#0d99ff"
                strokeWidth={2 / zoom}
                strokeDasharray={linkDraft.kind === 'proto-link' ? `${5 / zoom} ${4 / zoom}` : undefined}
                markerEnd="url(#draft-arrow)"
              />
              <circle cx={linkDraft.x1} cy={linkDraft.y1} r={4.5 / zoom} fill="#ffffff" stroke="#0d99ff" strokeWidth={1.5 / zoom} />
            </svg>
          )}

          {/* Anchor handles: Prototype (+) handles in Prototype tab, or anchor dots in Connector tool */}
          {!linkDraft && (() => {
            const showProto = inspectorTab === 'prototype' && activeTool === 'move' && !editingTextId;
            const showConn = activeTool === 'connector';
            if (!showProto && !showConn) return null;
            const handleIds = showProto
              ? Array.from(new Set([...(hoveredNodeId ? [hoveredNodeId] : []), ...selectedIds]))
              : hoveredNodeId
                ? [hoveredNodeId]
                : [];
            const anchors: BoxAnchor[] = ['top', 'right', 'bottom', 'left'];
            return handleIds.map((nid) => {
              const n = activeDoc.nodes[nid];
              if (!n || n.type === 'connector' || !n.visible) return null;
              const b = getAbsoluteBounds(n, activeDoc.nodes);
              return anchors.map((anchor) => {
                const pt = getBoxAnchorPoint(b, anchor);
                const off = showProto ? 10 / zoom : 0;
                const ox = anchor === 'right' ? off : anchor === 'left' ? -off : 0;
                const oy = anchor === 'bottom' ? off : anchor === 'top' ? -off : 0;
                const size = (showProto ? 16 : 10) / zoom;
                return (
                  <button
                    key={`${nid}-${anchor}`}
                    type="button"
                    title={showProto ? 'Drag to link prototype' : 'Drag to connect'}
                    onPointerEnter={() => setHoveredNodeId(nid)}
                    onPointerDown={(e) => startLinkDrag(e, showProto ? 'proto-link' : 'connector', n, anchor)}
                    className="absolute flex items-center justify-center rounded-full bg-[#0d99ff] text-white shadow-md transition-transform hover:scale-125"
                    style={{
                      left: pt.x + ox - size / 2,
                      top: pt.y + oy - size / 2,
                      width: size,
                      height: size,
                      border: `${1.5 / zoom}px solid #ffffff`,
                      fontSize: `${12 / zoom}px`,
                      lineHeight: 1,
                      cursor: 'crosshair',
                      zIndex: 60,
                    }}
                  >
                    {showProto ? '+' : null}
                  </button>
                );
              });
            });
          })()}

          {/* Smart Red Alignment Snap Lines */}
          {snapLines.map((line, i) => (
            <div
              key={i}
              className="pointer-events-none"
              style={
                line.axis === 'x'
                  ? { position: 'absolute', left: line.position, top: line.start, width: 1 / zoom, height: line.end - line.start, backgroundColor: '#ff5c35' }
                  : { position: 'absolute', top: line.position, left: line.start, height: 1 / zoom, width: line.end - line.start, backgroundColor: '#ff5c35' }
              }
            />
          ))}

          {/* Pen / Pencil live path preview */}
          {penDraft.length > 0 && (
            <svg className="pointer-events-none overflow-visible" style={{ position: 'absolute', left: 0, top: 0 }}>
              <polyline
                points={penDraft.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#0d99ff"
                strokeWidth={2 / zoom}
              />
              {activeTool === 'pen' &&
                penDraft.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={4 / zoom} fill="#ffffff" stroke="#0d99ff" strokeWidth={1.5 / zoom} />
                ))}
            </svg>
          )}

          {/* Alt-hover Red Distance Measurements */}
          {selectionBounds && hoveredBounds && (
            <svg className="pointer-events-none overflow-visible" style={{ position: 'absolute', left: 0, top: 0 }}>
              <rect
                x={hoveredBounds.x}
                y={hoveredBounds.y}
                width={hoveredBounds.width}
                height={hoveredBounds.height}
                fill="none"
                stroke="#ff5c35"
                strokeWidth={1 / zoom}
              />
              {(() => {
                const distX =
                  selectionBounds.x >= hoveredBounds.x + hoveredBounds.width
                    ? selectionBounds.x - (hoveredBounds.x + hoveredBounds.width)
                    : hoveredBounds.x >= selectionBounds.x + selectionBounds.width
                      ? hoveredBounds.x - (selectionBounds.x + selectionBounds.width)
                      : null;
                if (distX === null) return null;
                const x1 = selectionBounds.x >= hoveredBounds.x + hoveredBounds.width ? hoveredBounds.x + hoveredBounds.width : selectionBounds.x + selectionBounds.width;
                const yMid = selectionBounds.y + selectionBounds.height / 2;
                return (
                  <g>
                    <line x1={x1} y1={yMid} x2={x1 + distX} y2={yMid} stroke="#ff5c35" strokeWidth={1 / zoom} />
                    <text
                      x={x1 + distX / 2}
                      y={yMid - 6 / zoom}
                      textAnchor="middle"
                      fill="#ff5c35"
                      fontSize={11 / zoom}
                      fontFamily="JetBrains Mono"
                    >
                      {Math.round(distX)}
                    </text>
                  </g>
                );
              })()}
            </svg>
          )}

          {/* Selection Bounding Box & 8 Resize Handles */}
          {selectionBounds && !editingTextId && (
            <div
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: selectionBounds.x,
                top: selectionBounds.y,
                width: selectionBounds.width,
                height: selectionBounds.height,
                border: `${1.25 / zoom}px solid ${selectedNodes.some((n) => n.type === 'component' || n.type === 'instance') ? '#9747ff' : '#0d99ff'}`,
              }}
            >
              {/* Dimension pill under selection */}
              <div
                className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 font-mono font-medium text-white tabular-nums"
                style={{
                  bottom: -22 / zoom,
                  fontSize: `${10 / zoom}px`,
                  backgroundColor: selectedNodes.some((n) => n.type === 'component' || n.type === 'instance') ? '#9747ff' : '#0d99ff',
                }}
              >
                {Math.round(selectionBounds.width)} × {Math.round(selectionBounds.height)}
              </div>

              {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as ResizeHandle[]).map((h) => {
                const pos: React.CSSProperties = {};
                if (h.includes('n')) pos.top = -4 / zoom;
                else if (h.includes('s')) pos.bottom = -4 / zoom;
                else pos.top = `calc(50% - ${4 / zoom}px)`;
                if (h.includes('w')) pos.left = -4 / zoom;
                else if (h.includes('e')) pos.right = -4 / zoom;
                else pos.left = `calc(50% - ${4 / zoom}px)`;
                const cursor = `${h}-resize`;
                return (
                  <div
                    key={h}
                    onPointerDown={(e) => handleResizePointerDown(e, h)}
                    style={{
                      position: 'absolute',
                      ...pos,
                      width: 8 / zoom,
                      height: 8 / zoom,
                      backgroundColor: '#ffffff',
                      border: `${1.25 / zoom}px solid #0d99ff`,
                      borderRadius: 1.5 / zoom,
                      cursor,
                      pointerEvents: 'auto',
                    }}
                  />
                );
              })}
            </div>
          )}

          {/* Marquee selection rectangle */}
          {marquee && (
            <div
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: marquee.x,
                top: marquee.y,
                width: marquee.width,
                height: marquee.height,
                border: `${1 / zoom}px solid #0d99ff`,
                backgroundColor: 'rgba(13, 153, 255, 0.12)',
              }}
            />
          )}

          {/* Comment pins */}
          {pageComments.map((c) => (
            <div
              key={c.id}
              style={{ position: 'absolute', left: c.x, top: c.y, transform: `scale(${1 / zoom})`, transformOrigin: '0 0' }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setOpenCommentId(openCommentId === c.id ? null : c.id)}
                className="flex h-7 w-7 items-center justify-center rounded-full rounded-bl-sm text-white shadow-lg ring-2 ring-white"
                style={{ backgroundColor: c.authorColor }}
              >
                <MessageSquare className="h-3.5 w-3.5" />
              </button>
              {openCommentId === c.id && (
                <div className="fig-popover absolute left-9 top-0 z-50 w-64 rounded-[10px] p-3 text-[var(--fig-text)]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold">{c.authorName}</span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          const resolved = { ...c, resolved: true };
                          commitDoc(
                            (doc) => ({ ...doc, comments: doc.comments.map((x) => (x.id === c.id ? resolved : x)) }),
                            false,
                            { type: 'comment:upsert', docId: activeDoc.id, comment: resolved, senderId: clientId }
                          );
                          setOpenCommentId(null);
                        }}
                        className="rounded px-1.5 py-0.5 text-[10px] text-[#0acf83] hover:bg-[#0acf83]/10"
                      >
                        Resolve
                      </button>
                      <button onClick={() => setOpenCommentId(null)} className="rounded p-0.5 text-[var(--fig-text-muted)] hover:bg-[var(--fig-hover)]">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  {c.text ? (
                    <p className="text-[12px] leading-snug text-[var(--fig-text-secondary)]">{c.text}</p>
                  ) : null}
                  {c.replies.map((r) => (
                    <div key={r.id} className="mt-2 border-t border-[var(--fig-border)] pt-1.5 text-[11px]">
                      <span className="font-semibold">{r.authorName}: </span>
                      <span className="text-[var(--fig-text-secondary)]">{r.text}</span>
                    </div>
                  ))}
                  <div className="mt-2 flex gap-1">
                    <input
                      autoFocus
                      value={commentReply}
                      onChange={(e) => setCommentReply(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && commentReply.trim()) {
                          const updated: CanvasComment = c.text
                            ? {
                                ...c,
                                replies: [...c.replies, { id: uid('r'), authorName: userName, authorColor: userColor, text: commentReply.trim(), createdAt: Date.now() }],
                              }
                            : { ...c, text: commentReply.trim() };
                          commitDoc(
                            (doc) => ({ ...doc, comments: doc.comments.map((x) => (x.id === c.id ? updated : x)) }),
                            false,
                            { type: 'comment:upsert', docId: activeDoc.id, comment: updated, senderId: clientId }
                          );
                          setCommentReply('');
                        }
                      }}
                      placeholder={c.text ? 'Reply…' : 'Add comment…'}
                      className="h-7 flex-1 rounded-[5px] bg-[var(--fig-input)] px-2 text-[11px] outline-none"
                    />
                    <button
                      onClick={() => {
                        if (!commentReply.trim()) return;
                        const updated: CanvasComment = c.text
                          ? {
                              ...c,
                              replies: [...c.replies, { id: uid('r'), authorName: userName, authorColor: userColor, text: commentReply.trim(), createdAt: Date.now() }],
                            }
                          : { ...c, text: commentReply.trim() };
                        commitDoc(
                          (doc) => ({ ...doc, comments: doc.comments.map((x) => (x.id === c.id ? updated : x)) }),
                          false,
                          { type: 'comment:upsert', docId: activeDoc.id, comment: updated, senderId: clientId }
                        );
                        setCommentReply('');
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-[5px] bg-[var(--fig-accent)] text-white"
                    >
                      <Send className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Live Remote Collaborator Cursors */}
          {collaborators
            .filter((c) => c.pageId === activePage.id)
            .map((c) => (
              <div
                key={c.clientId}
                className="pointer-events-none"
                style={{
                  position: 'absolute',
                  left: c.cursorX,
                  top: c.cursorY,
                  transform: `scale(${1 / zoom})`,
                  transformOrigin: '0 0',
                  transition: 'left 70ms linear, top 70ms linear',
                }}
              >
                <svg width="16" height="20" viewBox="0 0 16 20" fill="none">
                  <path d="M1 1L14 9.5L7.5 11L4.5 18L1 1Z" fill={c.color} stroke="#ffffff" strokeWidth="1.2" />
                </svg>
                <span
                  className="ml-3 -mt-1 inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-white shadow"
                  style={{ backgroundColor: c.color }}
                >
                  {c.name}
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Rulers */}
      {showRulers && (
        <Rulers
          panX={panX}
          panY={panY}
          zoom={zoom}
          width={viewportSize.w}
          height={viewportSize.h}
          onCreateGuide={(axis, position) => {
            const g: Guide = { id: uid('g'), pageId: activePage.id, axis, position };
            commitDoc(
              (doc) => ({ ...doc, guides: [...doc.guides, g], updatedAt: Date.now() }),
              false,
              { type: 'guide:upsert', docId: activeDoc.id, guide: g, senderId: clientId }
            );
          }}
        />
      )}

      {/* Floating Panels (UI3) */}
      {showPanels ? (
        <>
          <LeftPanel
            doc={activeDoc}
            activePageId={activePage.id}
            selectedIds={selectedIds}
            width={leftWidth}
            syncStatus={syncStatus}
            theme={theme}
            showRulers={showRulers}
            showPixelGrid={showPixelGrid}
            snapToObjects={snapToObjects}
            outlineMode={outlineMode}
            installedPlugins={installedPlugins}
            onResize={(w) => {
              setLeftWidth(w);
              try { localStorage.setItem('fig_left_w', String(w)); } catch {}
            }}
            onClosePanel={() => setShowPanels(false)}
            onBackHome={() => setActiveDocId(null)}
            onRenameDoc={(name) =>
              commitDoc(
                (d) => ({ ...d, name, updatedAt: Date.now() }),
                false,
                { type: 'doc:meta', docId: activeDoc.id, patch: { name, updatedAt: Date.now() }, senderId: clientId }
              )
            }
            onUpdateDocMeta={(patch) => {
              const updatedAt = Date.now();
              commitDoc(
                (d) => ({ ...d, ...patch, updatedAt }),
                false,
                { type: 'doc:meta', docId: activeDoc.id, patch: { ...patch, updatedAt }, senderId: clientId }
              );
              if (patch.folder) showToast(`Moved to ${patch.folder}`);
              else if (patch.colorProfile) showToast(`Color profile: ${patch.colorProfile === 'display-p3' ? 'Display P3' : 'sRGB'}`);
              else if (patch.thumbnailDataUrl === null) showToast('Default thumbnail restored');
            }}
            onDuplicateDoc={() => {
              const copy: FigmaDocument = {
                ...JSON.parse(JSON.stringify(activeDoc)),
                id: uid('doc'),
                name: `${activeDoc.name} (copy)`,
                folder: 'drafts',
                updatedAt: Date.now(),
                createdAt: Date.now(),
              };
              setDocs((prev) => [copy, ...prev]);
              saveLocalDocument(copy).catch(() => {});
              setActiveDocId(copy.id);
              setActivePageId(copy.pages[0]?.id || '');
              setSelectedIds([]);
              showToast('Duplicated to your drafts');
            }}
            onCreateBranch={(branchName) => {
              const branch: FigmaDocument = {
                ...JSON.parse(JSON.stringify(activeDoc)),
                id: uid('doc'),
                name: branchName,
                parentBranchOf: activeDoc.id,
                updatedAt: Date.now(),
                createdAt: Date.now(),
              };
              setDocs((prev) => [branch, ...prev]);
              saveLocalDocument(branch).catch(() => {});
              setActiveDocId(branch.id);
              setActivePageId(branch.pages[0]?.id || '');
              setSelectedIds([]);
              showToast(`Branch "${branchName}" created`);
            }}
            onPublishLibrary={() => {
              const v: DocumentVersion = {
                id: uid('ver'),
                label: `Library v${(activeDoc.versions || []).length + 1}`,
                createdAt: Date.now(),
                authorName: userName,
                snapshot: JSON.parse(JSON.stringify({
                  pages: activeDoc.pages,
                  nodes: activeDoc.nodes,
                  guides: activeDoc.guides,
                  colorStyles: activeDoc.colorStyles,
                })),
              };
              commitDoc((d) => ({ ...d, versions: [...(d.versions || []), v], updatedAt: Date.now() }), false);
              showToast('Library published');
            }}
            onSelectPage={(pid) => {
              setActivePageId(pid);
              setSelectedIds([]);
            }}
            onAddPage={() => {
              const p: FigmaPage = { id: uid('p'), name: `Page ${activeDoc.pages.length + 1}`, backgroundColor: theme === 'dark' ? '#1e1e1e' : '#e5e5e5', order: activeDoc.pages.length };
              commitDoc(
                (d) => ({ ...d, pages: [...d.pages, p], updatedAt: Date.now() }),
                false,
                { type: 'page:upsert', docId: activeDoc.id, page: p, senderId: clientId }
              );
              setActivePageId(p.id);
              setSelectedIds([]);
            }}
            onRenamePage={(pid, name) => {
              const cur = activeDoc.pages.find((p) => p.id === pid);
              if (!cur) return;
              const next = { ...cur, name };
              commitDoc(
                (d) => ({ ...d, pages: d.pages.map((p) => (p.id === pid ? next : p)), updatedAt: Date.now() }),
                false,
                { type: 'page:upsert', docId: activeDoc.id, page: next, senderId: clientId }
              );
            }}
            onDuplicatePage={(pid) => {
              const origPage = activeDoc.pages.find((p) => p.id === pid);
              if (!origPage) return;
              const newPageId = uid('p');
              const newPage: FigmaPage = {
                ...origPage,
                id: newPageId,
                name: `${origPage.name} (copy)`,
                order: activeDoc.pages.length,
              };
              const pageNodes = Object.values(activeDoc.nodes).filter((n) => n.pageId === pid);
              const idMap = new Map<string, string>();
              pageNodes.forEach((n) => idMap.set(n.id, uid(n.type.slice(0, 2))));
              const clonedNodes: Record<string, CanvasNode> = {};
              pageNodes.forEach((n) => {
                const newId = idMap.get(n.id)!;
                clonedNodes[newId] = {
                  ...JSON.parse(JSON.stringify(n)),
                  id: newId,
                  pageId: newPageId,
                  parentId: n.parentId ? (idMap.get(n.parentId) ?? null) : null,
                  updatedAt: Date.now(),
                };
              });
              commitDoc((d) => {
                const idx = d.pages.findIndex((p) => p.id === pid);
                const pages = [...d.pages];
                pages.splice(idx >= 0 ? idx + 1 : pages.length, 0, newPage);
                return {
                  ...d,
                  pages: pages.map((p, i) => ({ ...p, order: i })),
                  nodes: { ...d.nodes, ...clonedNodes },
                  updatedAt: Date.now(),
                };
              }, true);
              setActivePageId(newPageId);
              setSelectedIds([]);
              showToast(`Duplicated "${origPage.name}"`);
            }}
            onReorderPage={(draggedPageId, targetPageId, position) => {
              if (draggedPageId === targetPageId) return;
              commitDoc((d) => {
                const dragged = d.pages.find((p) => p.id === draggedPageId);
                if (!dragged) return d;
                const rest = d.pages.filter((p) => p.id !== draggedPageId);
                const tIdx = rest.findIndex((p) => p.id === targetPageId);
                if (tIdx < 0) return d;
                const insertIdx = position === 'before' ? tIdx : tIdx + 1;
                rest.splice(insertIdx, 0, dragged);
                return { ...d, pages: rest.map((p, i) => ({ ...p, order: i })), updatedAt: Date.now() };
              }, true);
            }}
            onCopyPageLink={(pid) => {
              const url = `${window.location.origin}/?file=${encodeURIComponent(activeDoc.id)}&page=${encodeURIComponent(pid)}`;
              navigator.clipboard?.writeText(url).catch(() => {});
              showToast('Page link copied');
            }}
            onDeletePage={(pid) => {
              if (activeDoc.pages.length <= 1) return;
              commitDoc(
                (d) => {
                  const pages = d.pages.filter((p) => p.id !== pid);
                  const nodes = { ...d.nodes };
                  for (const [k, v] of Object.entries(nodes)) if (v.pageId === pid) delete nodes[k];
                  return { ...d, pages, nodes, updatedAt: Date.now() };
                },
                true,
                { type: 'page:delete', docId: activeDoc.id, pageId: pid, senderId: clientId }
              );
              if (activePageId === pid) setActivePageId(activeDoc.pages.find((p) => p.id !== pid)?.id || '');
            }}
            onSelectNode={(id, multi) => {
              if (multi) setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
              else setSelectedIds([id]);
            }}
            onDeselectAll={() => {
              setSelectedIds([]);
              setEditingTextId(null);
              setOpenCommentId(null);
            }}
            onUpdateNode={(id, patch) => updateNodes([{ id, patch }])}
            onReorderNode={(draggedId, targetId) => {
              const dragged = activeDoc.nodes[draggedId];
              const target = activeDoc.nodes[targetId];
              if (!dragged || !target) return;
              const siblings = getChildrenSorted(target.parentId, activePage.id, activeDoc.nodes).filter((s) => s.id !== draggedId);
              const tIdx = siblings.findIndex((s) => s.id === targetId);
              siblings.splice(tIdx + 1, 0, { ...dragged, parentId: target.parentId });
              updateNodes(siblings.map((s, i) => ({ id: s.id, patch: { parentId: target.parentId, order: i } })));
            }}
            onInsertComponent={insertComponentInstance}
            onAddColorStyle={() => {
              const color = selectedNodes[0]?.fills[0]?.color || '#0d99ff';
              const st: ColorStyle = { id: uid('cs'), name: `Color ${activeDoc.colorStyles.length + 1}`, group: 'General', color, opacity: 1 };
              commitDoc(
                (d) => ({ ...d, colorStyles: [...d.colorStyles, st], updatedAt: Date.now() }),
                true,
                { type: 'style:upsert', docId: activeDoc.id, style: st, senderId: clientId }
              );
            }}
            onUpdateColorStyle={(updated: ColorStyle) => {
              commitDoc(
                (d) => {
                  const nextNodes = { ...d.nodes };
                  for (const [nid, n] of Object.entries(nextNodes)) {
                    let changed = false;
                    const fills = n.fills.map((f) => {
                      if (f.styleId === updated.id) {
                        changed = true;
                        return { ...f, color: updated.color, opacity: updated.opacity };
                      }
                      return f;
                    });
                    const strokes = n.strokes.map((s) => {
                      if (s.styleId === updated.id) {
                        changed = true;
                        return { ...s, color: updated.color, opacity: updated.opacity };
                      }
                      return s;
                    });
                    if (changed) nextNodes[nid] = { ...n, fills, strokes, updatedAt: Date.now() };
                  }
                  return {
                    ...d,
                    nodes: nextNodes,
                    colorStyles: d.colorStyles.map((s) => (s.id === updated.id ? updated : s)),
                    updatedAt: Date.now(),
                  };
                },
                true,
                { type: 'style:upsert', docId: activeDoc.id, style: updated, senderId: clientId }
              );
            }}
            onReorderColorStyle={(draggedIds, targetId, position) => {
              commitDoc((d) => {
                const target = d.colorStyles.find((s) => s.id === targetId);
                if (!target) return d;
                const targetGroup = getStyleGroup(target);
                const movedSet = new Set(draggedIds);
                const moving = d.colorStyles
                  .filter((s) => movedSet.has(s.id))
                  .map((s) => ({ ...s, group: targetGroup }));
                if (moving.length === 0) return d;
                const rest = d.colorStyles.filter((s) => !movedSet.has(s.id));
                const tIdx = rest.findIndex((s) => s.id === targetId);
                if (tIdx < 0) return d;
                const insertIdx = position === 'before' ? tIdx : tIdx + 1;
                rest.splice(insertIdx, 0, ...moving);
                return { ...d, colorStyles: rest, updatedAt: Date.now() };
              }, true);
            }}
            onDeleteColorStyle={(id) =>
              commitDoc(
                (d) => {
                  const nextNodes = { ...d.nodes };
                  for (const [nid, n] of Object.entries(nextNodes)) {
                    let changed = false;
                    const fills = n.fills.map((f) => (f.styleId === id ? (changed = true, { ...f, styleId: undefined }) : f));
                    const strokes = n.strokes.map((s) => (s.styleId === id ? (changed = true, { ...s, styleId: undefined }) : s));
                    if (changed) nextNodes[nid] = { ...n, fills, strokes };
                  }
                  return { ...d, nodes: nextNodes, colorStyles: d.colorStyles.filter((s) => s.id !== id), updatedAt: Date.now() };
                },
                true,
                { type: 'style:delete', docId: activeDoc.id, styleId: id, senderId: clientId }
              )
            }
            onAddVariable={(v: DesignVariable) =>
              commitDoc((d) => ({ ...d, variables: [...(d.variables || []), v], updatedAt: Date.now() }), false)
            }
            onDeleteVariable={(id: string) =>
              commitDoc((d) => ({ ...d, variables: (d.variables || []).filter((x) => x.id !== id), updatedAt: Date.now() }), false)
            }
            onApplyVariableToSelected={(v: DesignVariable) => {
              if (selectedIds.length === 0) { showToast('Select a layer first'); return; }
              updateNodes(selectedIds.map((id) => ({ id, patch: { fills: [solidFill(theme === 'dark' ? v.darkValue : v.lightValue)] } })));
              showToast(`Applied ${v.name}`);
            }}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onToggleRulers={() => setShowRulers((v) => !v)}
            onTogglePixelGrid={() => setShowPixelGrid((v) => !v)}
            onToggleSnap={() => setSnapToObjects((v) => !v)}
            onToggleOutline={() => setOutlineMode((v) => !v)}
            onOpenCommandPalette={() => setCommandOpen(true)}
            onOpenVersions={() => setVersionsOpen(true)}
            onOpenPlugins={() => setPluginsOpen(true)}
            onRunPlugin={runPlugin}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onExportJson={() => exportDocumentJson(activeDoc)}
            onImportFile={() => jsonInputRef.current?.click()}
            onExportPage={(format = 'png', scale = 2) => {
              if (rootNodes.length === 0) { showToast('Nothing to export on this page'); return; }
              exportNodes(rootNodes, activeDoc.nodes, format, scale, activePage.name);
            }}
          />

          <RightPanel
            doc={activeDoc}
            activePage={activePage}
            selectedNodes={selectedNodes}
            zoom={zoom}
            width={rightWidth}
            collaborators={collaborators}
            userName={userName}
            userEmail={userEmail}
            userColor={userColor}
            devMode={devMode}
            activeTool={activeTool}
            spotlightActive={spotlightActive}
            followingClientId={followingClientId}
            inspectorTab={inspectorTab}
            onChangeInspectorTab={setInspectorTab}
            onResize={(w) => {
              setRightWidth(w);
              try { localStorage.setItem('fig_right_w', String(w)); } catch {}
            }}
            onUpdateNodes={updateNodes}
            onUpdatePage={(patch) => {
              const next = { ...activePage, ...patch };
              commitDoc(
                (d) => ({ ...d, pages: d.pages.map((p) => (p.id === activePage.id ? next : p)), updatedAt: Date.now() }),
                false,
                { type: 'page:upsert', docId: activeDoc.id, page: next, senderId: clientId }
              );
            }}
            onAlign={alignSelected}
            onCreateComponent={createComponentFromSelection}
            onCreateMultipleComponents={createMultipleComponents}
            onCreateComponentSet={createComponentSet}
            onAddVariant={addVariantToComponent}
            onDetachInstance={() => {
              if (selectedNodes[0]) updateNodes([{ id: selectedNodes[0].id, patch: { type: 'frame', componentId: undefined } }]);
            }}
            onBooleanOp={applyBooleanOp}
            onFlattenSelected={flattenSelected}
            onToggleMask={toggleMask}
            onToggleReadyForDev={toggleReadyForDev}
            onInsertFramePreset={insertFramePreset}
            onToggleSpotlight={toggleSpotlight}
            onFollowCollaborator={(cid) => {
              setFollowingClientId(cid);
              if (cid) {
                const target = collaborators.find((c) => c.clientId === cid);
                if (target) showToast(`Following ${target.name}`);
              }
            }}
            onChangeProfile={handleChangeProfile}
            onSetZoom={zoomToCenter}
            onZoomToFit={zoomToFit}
            onZoomToSelection={zoomToSelection}
            onOpenShare={() => setShareOpen(true)}
            onOpenPresent={() => setPresentOpen(true)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onCreateColorStyle={(name, color, opacity, group) => {
              const st: ColorStyle = { id: uid('cs'), name, group: group || 'General', color, opacity };
              commitDoc(
                (d) => ({ ...d, colorStyles: [...d.colorStyles, st], updatedAt: Date.now() }),
                true,
                { type: 'style:upsert', docId: activeDoc.id, style: st, senderId: clientId }
              );
              showToast(`Saved style "${name}"`);
            }}
            onUpdateColorStyle={(updated: ColorStyle) => {
              commitDoc(
                (d) => {
                  const nextNodes = { ...d.nodes };
                  for (const [nid, n] of Object.entries(nextNodes)) {
                    let changed = false;
                    const fills = n.fills.map((f) => {
                      if (f.styleId === updated.id) {
                        changed = true;
                        return { ...f, color: updated.color, opacity: updated.opacity };
                      }
                      return f;
                    });
                    const strokes = n.strokes.map((s) => {
                      if (s.styleId === updated.id) {
                        changed = true;
                        return { ...s, color: updated.color, opacity: updated.opacity };
                      }
                      return s;
                    });
                    if (changed) nextNodes[nid] = { ...n, fills, strokes, updatedAt: Date.now() };
                  }
                  return {
                    ...d,
                    nodes: nextNodes,
                    colorStyles: d.colorStyles.map((s) => (s.id === updated.id ? updated : s)),
                    updatedAt: Date.now(),
                  };
                },
                true,
                { type: 'style:upsert', docId: activeDoc.id, style: updated, senderId: clientId }
              );
            }}
            onReorderColorStyle={(draggedIds, targetId, position) => {
              commitDoc((d) => {
                const target = d.colorStyles.find((s) => s.id === targetId);
                if (!target) return d;
                const targetGroup = getStyleGroup(target);
                const movedSet = new Set(draggedIds);
                const moving = d.colorStyles
                  .filter((s) => movedSet.has(s.id))
                  .map((s) => ({ ...s, group: targetGroup }));
                if (moving.length === 0) return d;
                const rest = d.colorStyles.filter((s) => !movedSet.has(s.id));
                const tIdx = rest.findIndex((s) => s.id === targetId);
                if (tIdx < 0) return d;
                const insertIdx = position === 'before' ? tIdx : tIdx + 1;
                rest.splice(insertIdx, 0, ...moving);
                return { ...d, colorStyles: rest, updatedAt: Date.now() };
              }, true);
            }}
            onDeleteColorStyle={(id) =>
              commitDoc(
                (d) => {
                  const nextNodes = { ...d.nodes };
                  for (const [nid, n] of Object.entries(nextNodes)) {
                    let changed = false;
                    const fills = n.fills.map((f) => (f.styleId === id ? (changed = true, { ...f, styleId: undefined }) : f));
                    const strokes = n.strokes.map((s) => (s.styleId === id ? (changed = true, { ...s, styleId: undefined }) : s));
                    if (changed) nextNodes[nid] = { ...n, fills, strokes };
                  }
                  return { ...d, nodes: nextNodes, colorStyles: d.colorStyles.filter((s) => s.id !== id), updatedAt: Date.now() };
                },
                true,
                { type: 'style:delete', docId: activeDoc.id, styleId: id, senderId: clientId }
              )
            }
            onSelectImageForFill={(nodeId, fillId) => {
              fillImageTargetRef.current = { nodeId, fillId };
              imageInputRef.current?.click();
            }}
          />
        </>
      ) : (
        <button
          onClick={() => setShowPanels(true)}
          title="Show UI"
          className="fig-panel-float fixed left-3 top-3 z-40 flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--fig-text)] hover:bg-[var(--fig-hover)]"
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}

      {/* Bottom Center Floating Toolbar */}
      <FloatingToolbar
        activeTool={activeTool}
        devMode={devMode}
        hasUnreadComments={pageComments.length > 0}
        onSelectTool={setActiveTool}
        onToggleDevMode={(mode) => {
          setDevMode(mode === 'dev');
          if (mode === 'draw') setActiveTool('pencil');
          else if (mode === 'design') setActiveTool('move');
          else if (mode === 'motion') setPresentOpen(true);
        }}
        onTriggerImageUpload={() => {
          fillImageTargetRef.current = null;
          imageInputRef.current?.click();
        }}
        onOpenPlugins={() => setPluginsOpen(true)}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Right-click context menu */}
      {contextMenu && (
        <div
          className="fig-popover fixed z-[170] w-48 overflow-hidden rounded-[8px] py-1 text-[12px]"
          style={{ left: Math.min(contextMenu.x, viewportSize.w - 200), top: Math.min(contextMenu.y, viewportSize.h - 260) }}
          onClick={() => setContextMenu(null)}
        >
          {contextMenu.nodeId ? (
            <>
              <button onClick={() => duplicateIds(selectedIds)} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Duplicate</span><span className="font-mono text-[10px] opacity-60">⌘D</span>
              </button>
              <button onClick={() => shiftLayerOrder('front')} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Bring to front</span><span className="font-mono text-[10px] opacity-60">⌘⇧]</span>
              </button>
              <button onClick={() => shiftLayerOrder('back')} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Send to back</span><span className="font-mono text-[10px] opacity-60">⌘⇧[</span>
              </button>
              <div className="my-1 border-t border-[var(--fig-border)]" />
              <button onClick={addAutoLayout} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Add auto layout</span><span className="font-mono text-[10px] opacity-60">⇧A</span>
              </button>
              <button onClick={frameSelected} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Frame selection</span><span className="font-mono text-[10px] opacity-60">⌘⌥G</span>
              </button>
              <button onClick={groupSelected} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Group selection</span><span className="font-mono text-[10px] opacity-60">⌘G</span>
              </button>
              <button onClick={ungroupSelected} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Ungroup</span><span className="font-mono text-[10px] opacity-60">⌘⇧G</span>
              </button>
              <button onClick={createComponentFromSelection} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Create component</span><span className="font-mono text-[10px] opacity-60">⌘⌥K</span>
              </button>
              <button onClick={toggleMask} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Use as mask</span><span className="font-mono text-[10px] opacity-60">⌘⌥M</span>
              </button>
              <button onClick={flattenSelected} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Flatten</span><span className="font-mono text-[10px] opacity-60">⌥⇧F</span>
              </button>
              <div className="my-1 border-t border-[var(--fig-border)]" />
              <button
                onClick={() => {
                  const svg = buildExportSvg(selectedNodes, activeDoc.nodes);
                  navigator.clipboard.writeText(svg).catch(() => {});
                  showToast('Copied SVG');
                }}
                className="flex w-full px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white"
              >
                Copy as SVG
              </button>
              <button onClick={() => deleteNodes(selectedIds)} className="flex w-full justify-between px-3 py-1.5 text-red-400 hover:bg-red-500 hover:text-white">
                <span>Delete</span><span className="font-mono text-[10px] opacity-60">⌫</span>
              </button>
            </>
          ) : (
            <>
              <button onClick={zoomToFit} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>Zoom to fit</span><span className="font-mono text-[10px] opacity-60">⇧1</span>
              </button>
              <button onClick={() => setShowRulers((v) => !v)} className="flex w-full justify-between px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                <span>{showRulers ? 'Hide rulers' : 'Show rulers'}</span><span className="font-mono text-[10px] opacity-60">⇧R</span>
              </button>
              <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} className="flex w-full px-3 py-1.5 hover:bg-[var(--fig-accent)] hover:text-white">
                Toggle theme
              </button>
            </>
          )}
        </div>
      )}

      {/* Real offline connectivity banner (only shown when offline) */}
      {!isOnline && (
        <div
          style={{ left: showPanels ? leftWidth + 14 : 16 }}
          className="fixed bottom-4 z-40 rounded-[8px] bg-amber-500 px-3 py-1.5 text-[11px] font-medium text-white shadow-lg"
        >
          Offline — Saved locally
        </div>
      )}

      {/* Subtle transient feedback toast */}
      {toast && (
        <div className="fixed bottom-[64px] left-1/2 z-[180] -translate-x-1/2 rounded-[7px] bg-black/80 px-3 py-1 text-[11px] font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Active Follow / Spotlight status banner */}
      {(() => {
        const followingPeer = followingClientId ? collaborators.find((c) => c.clientId === followingClientId) : null;
        const spotlightPeer = !followingPeer && !spotlightActive ? collaborators.find((c) => c.spotlight) : null;
        if (followingPeer) {
          return (
            <div className="fixed left-1/2 top-3 z-[150] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-[#0d99ff] px-3.5 py-1 text-[11px] font-medium text-white shadow-lg">
              <span>Following {followingPeer.name}</span>
              <button
                onClick={() => setFollowingClientId(null)}
                className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
              >
                Stop
              </button>
            </div>
          );
        }
        if (spotlightActive) {
          return (
            <div className="fixed left-1/2 top-3 z-[150] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-[#0d99ff] px-3.5 py-1 text-[11px] font-medium text-white shadow-lg">
              <span>You are spotlighting</span>
              <button
                onClick={toggleSpotlight}
                className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] hover:bg-white/30"
              >
                Stop
              </button>
            </div>
          );
        }
        if (spotlightPeer) {
          return (
            <div className="fixed left-1/2 top-3 z-[150] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-[#2c2c2c] px-3.5 py-1 text-[11px] font-medium text-white shadow-lg">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: spotlightPeer.color }} />
              <span>{spotlightPeer.name} is spotlighting</span>
              <button
                onClick={() => setFollowingClientId(spotlightPeer.clientId)}
                className="rounded-full bg-[#0d99ff] px-2.5 py-0.5 text-[10px] hover:bg-[#0b85de]"
              >
                Follow
              </button>
            </div>
          );
        }
        return null;
      })()}

      {/* Modals & Players */}
      <CommandPalette open={commandOpen} commands={commands} onClose={() => setCommandOpen(false)} />

      <ShareModal
        open={shareOpen}
        doc={activeDoc}
        isOnline={isOnline}
        userName={userName}
        userEmail={userEmail}
        userColor={userColor}
        collaborators={collaborators}
        onChangeProfile={handleChangeProfile}
        onInviteEmail={handleInviteEmail}
        onUpdateAccessRole={handleUpdateAccessRole}
        onChangeGeneralAccess={handleChangeGeneralAccess}
        onClose={() => setShareOpen(false)}
      />

      <VersionHistoryModal
        open={versionsOpen}
        versions={activeDoc.versions || []}
        onSaveSnapshot={(label) => {
          const v: DocumentVersion = {
            id: uid('ver'),
            label,
            createdAt: Date.now(),
            authorName: userName,
            snapshot: JSON.parse(JSON.stringify({
              pages: activeDoc.pages,
              nodes: activeDoc.nodes,
              guides: activeDoc.guides,
              colorStyles: activeDoc.colorStyles,
            })),
          };
          commitDoc((d) => ({ ...d, versions: [...(d.versions || []), v], updatedAt: Date.now() }), false);
          showToast('Version saved');
        }}
        onRestore={(v) => {
          const restored: FigmaDocument = {
            ...activeDoc,
            ...JSON.parse(JSON.stringify(v.snapshot)),
            updatedAt: Date.now(),
          };
          commitDoc(() => restored, true, { type: 'doc:replace', docId: activeDoc.id, doc: restored, senderId: clientId });
          setVersionsOpen(false);
          showToast(`Restored "${v.label}"`);
        }}
        onClose={() => setVersionsOpen(false)}
      />

      {presentOpen && (
        <PrototypePlayer
          doc={activeDoc}
          pageId={activePage.id}
          initialFrameId={selectedNodes[0]?.type === 'frame' ? selectedNodes[0].id : undefined}
          onClose={() => setPresentOpen(false)}
        />
      )}

      <PluginsModal
        open={pluginsOpen}
        isOnline={isOnline}
        installedPlugins={installedPlugins}
        onInstallPlugin={(plugin) => {
          setInstalledPlugins((prev) => {
            const next = [plugin, ...prev.filter((p) => p.id !== plugin.id)];
            setMeta('installedPlugins', next).catch(() => {});
            return next;
          });
          showToast(`Installed "${plugin.name}"`);
        }}
        onRemovePlugin={(id) => {
          setInstalledPlugins((prev) => {
            const next = prev.filter((p) => p.id !== id);
            setMeta('installedPlugins', next).catch(() => {});
            return next;
          });
        }}
        onRunPlugin={runPlugin}
        onClose={() => setPluginsOpen(false)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
