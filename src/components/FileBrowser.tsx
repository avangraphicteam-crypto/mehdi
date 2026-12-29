import React, { useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Download,
  FilePlus2,
  Folder,
  Grid3X3,
  List,
  Moon,
  MoreHorizontal,
  RotateCcw,
  Search,
  Star,
  Sun,
  Trash2,
  Upload,
  WifiOff,
  Wifi,
} from 'lucide-react';
import { FigmaDocument } from '../types/figma';
import { buildExportSvg, exportDocumentJson, exportNodes } from '../utils/export';
import { FigmaLogo } from './FigmaLogo';
import { ProjectMenu } from './ProjectMenu';
import { CreateBranchModal, ExportModal, MoveFileModal } from './ProjectModals';
import { PWAInstallButton } from './PWAInstallButton';

interface FileBrowserProps {
  docs: FigmaDocument[];
  isOnline: boolean;
  theme: 'dark' | 'light';
  userName: string;
  userColor: string;
  onOpenDoc: (id: string) => void;
  onCreateDoc: () => void;
  onDuplicateDoc: (id: string) => void;
  onToggleStar: (id: string) => void;
  onTrashDoc: (id: string, trashed: boolean) => void;
  onDeleteForever: (id: string) => void;
  onRenameDoc: (id: string, name: string) => void;
  onUpdateDocMeta?: (id: string, patch: Partial<Pick<FigmaDocument, 'folder' | 'colorProfile' | 'thumbnailDataUrl'>>) => void;
  onCreateBranch?: (id: string, branchName: string) => void;
  onOpenVersions?: (id: string) => void;
  onImportJson: () => void;
  onToggleTheme: () => void;
}

type Section = 'recents' | 'drafts' | 'starred' | 'trash';

function formatRelative(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Edited just now';
  if (mins < 60) return `Edited ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Edited ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Edited ${days}d ago`;
}

const DocThumbnail: React.FC<{ doc: FigmaDocument }> = ({ doc }) => {
  const svgUrl = useMemo(() => {
    const firstPage = doc.pages[0];
    if (!firstPage) return null;
    const roots = Object.values(doc.nodes).filter((n) => n.pageId === firstPage.id && n.parentId === null);
    if (roots.length === 0) return null;
    try {
      const svg = buildExportSvg(roots, doc.nodes, 24);
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      return null;
    }
  }, [doc]);

  return (
    <div
      className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border-b border-[var(--fig-border)]"
      style={{ backgroundColor: doc.pages[0]?.backgroundColor || '#1e1e1e' }}
    >
      {svgUrl ? (
        <img
          src={svgUrl}
          alt={doc.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain p-3 transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-[var(--fig-text-muted)]">
          <FigmaLogo size={24} />
          <span className="text-[11px]">Blank canvas</span>
        </div>
      )}
    </div>
  );
};

export const FileBrowser: React.FC<FileBrowserProps> = ({
  docs,
  isOnline,
  theme,
  userName,
  userColor,
  onOpenDoc,
  onCreateDoc,
  onDuplicateDoc,
  onToggleStar,
  onTrashDoc,
  onDeleteForever,
  onRenameDoc,
  onUpdateDocMeta,
  onCreateBranch,
  onOpenVersions,
  onImportJson,
  onToggleTheme,
}) => {
  const [section, setSection] = useState<Section>('recents');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [projectMenu, setProjectMenu] = useState<{ docId: string; rect: DOMRect } | null>(null);
  const [branchDocId, setBranchDocId] = useState<string | null>(null);
  const [moveDocId, setMoveDocId] = useState<string | null>(null);
  const [exportDocId, setExportDocId] = useState<string | null>(null);
  const menuDoc = projectMenu ? docs.find((d) => d.id === projectMenu.docId) || null : null;
  const branchDoc = branchDocId ? docs.find((d) => d.id === branchDocId) || null : null;
  const moveDoc = moveDocId ? docs.find((d) => d.id === moveDocId) || null : null;
  const exportDoc = exportDocId ? docs.find((d) => d.id === exportDocId) || null : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs
      .filter((d) => {
        if (section === 'trash') return d.trashed;
        if (d.trashed) return false;
        if (section === 'drafts') return d.folder === 'drafts';
        if (section === 'starred') return d.starred;
        return true;
      })
      .filter((d) => !q || d.name.toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [docs, section, search]);

  const navBtn = (key: Section, label: string, icon: React.ReactNode, count?: number) => (
    <button
      onClick={() => setSection(key)}
      className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
        section === key
          ? 'bg-[var(--fig-accent-soft)] text-[var(--fig-text)]'
          : 'text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)] hover:text-[var(--fig-text)]'
      }`}
    >
      <span className="flex items-center gap-2">
        {icon}
        {label}
      </span>
      {count !== undefined && <span className="text-[11px] opacity-60 tabular-nums">{count}</span>}
    </button>
  );

  return (
    <div className="flex h-full w-full bg-[var(--fig-canvas)] text-[var(--fig-text)]">
      {/* Sidebar */}
      <aside className="flex w-[240px] shrink-0 flex-col border-r border-[var(--fig-border)] bg-[var(--fig-panel)]">
        <div className="flex items-center gap-2.5 border-b border-[var(--fig-border)] px-4 py-3.5">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
            style={{ backgroundColor: userColor }}
          >
            {userName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-semibold">{userName}</div>
            <div className="flex items-center gap-1 text-[10px] text-[var(--fig-text-muted)]">
              {isOnline ? <Wifi className="h-3 w-3 text-[#0acf83]" /> : <WifiOff className="h-3 w-3 text-amber-400" />}
              <span>{isOnline ? 'Online · Synced' : 'Offline · Local'}</span>
            </div>
          </div>
        </div>

        <div className="p-3">
          <div className="flex h-[32px] items-center gap-2 rounded-[7px] bg-[var(--fig-input)] px-2.5 border border-transparent focus-within:border-[var(--fig-accent)]">
            <Search className="h-3.5 w-3.5 text-[var(--fig-text-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files…"
              className="w-full bg-transparent text-[12px] text-[var(--fig-text)] placeholder:text-[var(--fig-text-muted)] outline-none"
            />
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 px-2.5">
          {navBtn('recents', 'Recents', <Clock className="h-3.5 w-3.5" />, docs.filter((d) => !d.trashed).length)}
          {navBtn('drafts', 'Drafts', <Folder className="h-3.5 w-3.5" />, docs.filter((d) => !d.trashed && d.folder === 'drafts').length)}
          {navBtn('starred', 'Starred', <Star className="h-3.5 w-3.5" />, docs.filter((d) => !d.trashed && d.starred).length)}
          {navBtn('trash', 'Trash', <Trash2 className="h-3.5 w-3.5" />, docs.filter((d) => d.trashed).length)}
        </nav>

        <div className="space-y-2 border-t border-[var(--fig-border)] p-3">
          <PWAInstallButton variant="button" />
          <button
            onClick={onToggleTheme}
            className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[12px] text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)] hover:text-[var(--fig-text)]"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--fig-panel)]">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4 border-b border-[var(--fig-border)] px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <FigmaLogo size={18} />
            <h1 className="text-[15px] font-semibold capitalize tracking-tight">{section}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onImportJson}
              className="flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--fig-border-strong)] px-3 text-[12px] font-medium text-[var(--fig-text)] hover:bg-[var(--fig-hover)] transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Import
            </button>
            <button
              onClick={onCreateDoc}
              className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--fig-accent)] px-3.5 text-[12px] font-medium text-white hover:bg-[var(--fig-accent-hover)] transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Design file
            </button>
          </div>
        </header>

        {/* Sub-toolbar */}
        <div className="flex items-center justify-between px-6 py-3">
          <span className="text-[12px] text-[var(--fig-text-secondary)]">
            {filtered.length} {filtered.length === 1 ? 'file' : 'files'}
          </span>
          <div className="flex items-center gap-0.5 rounded-[6px] bg-[var(--fig-input)] p-0.5">
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded-[5px] p-1.5 ${viewMode === 'grid' ? 'bg-[var(--fig-panel)] text-[var(--fig-text)] shadow-sm' : 'text-[var(--fig-text-muted)]'}`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`rounded-[5px] p-1.5 ${viewMode === 'list' ? 'bg-[var(--fig-panel)] text-[var(--fig-text)] shadow-sm' : 'text-[var(--fig-text-muted)]'}`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* File list */}
        <div className="flex-1 overflow-y-auto fig-scroll px-6 pb-8">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--fig-border-strong)] py-20 text-center">
              <FigmaLogo size={28} />
              <p className="mt-3 text-[13px] font-medium text-[var(--fig-text)]">No files found</p>
              <p className="mt-1 text-[12px] text-[var(--fig-text-muted)]">
                Create a new design file or import a local .fig.json project.
              </p>
              {section !== 'trash' && (
                <button
                  onClick={onCreateDoc}
                  className="mt-4 rounded-[7px] bg-[var(--fig-accent)] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[var(--fig-accent-hover)]"
                >
                  New design file
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => { if (!doc.trashed && renamingId !== doc.id) onOpenDoc(doc.id); }}
                  onContextMenu={(e) => {
                    if (doc.trashed) return;
                    e.preventDefault();
                    setProjectMenu({
                      docId: doc.id,
                      rect: { left: e.clientX, top: e.clientY, right: e.clientX, bottom: e.clientY, width: 0, height: 0, x: e.clientX, y: e.clientY, toJSON: () => {} } as DOMRect,
                    });
                  }}
                  className="group cursor-pointer overflow-hidden rounded-[10px] border border-[var(--fig-border)] bg-[var(--fig-panel)] transition-all hover:border-[var(--fig-accent)]"
                >
                  <DocThumbnail doc={doc} />
                  <div className="flex items-start justify-between gap-2 p-3">
                    <div className="min-w-0 flex-1">
                      {renamingId === doc.id ? (
                        <input
                          autoFocus
                          defaultValue={doc.name}
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v) onRenameDoc(doc.id, v);
                            setRenamingId(null);
                          }}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="w-full rounded bg-[var(--fig-input)] px-1.5 py-0.5 text-[12px] font-medium outline-none ring-1 ring-[var(--fig-accent)]"
                        />
                      ) : (
                        <div
                          onDoubleClick={(e) => { e.stopPropagation(); setRenamingId(doc.id); }}
                          className="truncate text-[12px] font-semibold text-[var(--fig-text)]"
                        >
                          {doc.name}
                        </div>
                      )}
                      <div className="mt-0.5 text-[11px] text-[var(--fig-text-muted)]">
                        {formatRelative(doc.updatedAt)} · {Object.keys(doc.nodes).length} layers
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                      {!doc.trashed ? (
                        <>
                          <button
                            title={doc.starred ? 'Unstar' : 'Star'}
                            onClick={() => onToggleStar(doc.id)}
                            className={`rounded p-1 hover:bg-[var(--fig-hover)] ${doc.starred ? 'text-amber-400' : 'text-[var(--fig-text-secondary)]'}`}
                          >
                            <Star className="h-3.5 w-3.5" fill={doc.starred ? 'currentColor' : 'none'} />
                          </button>
                          <button title="Duplicate" onClick={() => onDuplicateDoc(doc.id)} className="rounded p-1 text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)]">
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button title="Export .fig.json" onClick={() => exportDocumentJson(doc)} className="rounded p-1 text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)]">
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button title="More options" onClick={(e) => setProjectMenu({ docId: doc.id, rect: e.currentTarget.getBoundingClientRect() })} className="rounded p-1 text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)]">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                          <button title="Move to trash" onClick={() => onTrashDoc(doc.id, true)} className="rounded p-1 text-[var(--fig-text-secondary)] hover:text-red-400">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button title="Restore" onClick={() => onTrashDoc(doc.id, false)} className="rounded p-1 text-[var(--fig-text-secondary)] hover:bg-[var(--fig-hover)]">
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                          <button title="Delete permanently" onClick={() => onDeleteForever(doc.id)} className="rounded p-1 text-red-400 hover:bg-red-500/10">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[var(--fig-border)] rounded-[10px] border border-[var(--fig-border)]">
              {filtered.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => !doc.trashed && onOpenDoc(doc.id)}
                  className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 hover:bg-[var(--fig-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FigmaLogo size={16} />
                    <span className="truncate text-[13px] font-medium">{doc.name}</span>
                  </div>
                  <div className="flex items-center gap-6 text-[12px] text-[var(--fig-text-muted)] tabular-nums">
                    <span>{doc.pages.length} pages</span>
                    <span>{formatRelative(doc.updatedAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {projectMenu && menuDoc && (
        <ProjectMenu
          anchorRect={projectMenu.rect}
          colorProfile={menuDoc.colorProfile || 'srgb'}
          onShowVersionHistory={() => (onOpenVersions ? onOpenVersions(menuDoc.id) : onOpenDoc(menuDoc.id))}
          onOpenLibraryAssets={() => onOpenDoc(menuDoc.id)}
          onPublishLibrary={() => onOpenDoc(menuDoc.id)}
          onOpenPlugins={() => onOpenDoc(menuDoc.id)}
          onExport={() => setExportDocId(menuDoc.id)}
          onCreateBranch={() => setBranchDocId(menuDoc.id)}
          onChangeColorProfile={(profile) => onUpdateDocMeta?.(menuDoc.id, { colorProfile: profile })}
          onDuplicateToDrafts={() => onDuplicateDoc(menuDoc.id)}
          onRename={() => setRenamingId(menuDoc.id)}
          onMoveFile={() => setMoveDocId(menuDoc.id)}
          onRestoreDefaultThumbnail={() => onUpdateDocMeta?.(menuDoc.id, { thumbnailDataUrl: null })}
          onClose={() => setProjectMenu(null)}
        />
      )}

      <CreateBranchModal
        open={!!branchDoc}
        docName={branchDoc?.name || ''}
        onConfirm={(branchName) => {
          if (branchDoc) onCreateBranch?.(branchDoc.id, branchName);
        }}
        onClose={() => setBranchDocId(null)}
      />

      <MoveFileModal
        open={!!moveDoc}
        docName={moveDoc?.name || ''}
        currentFolder={moveDoc?.folder || 'drafts'}
        onConfirm={(folder) => {
          if (moveDoc) onUpdateDocMeta?.(moveDoc.id, { folder });
        }}
        onClose={() => setMoveDocId(null)}
      />

      <ExportModal
        open={!!exportDoc}
        targetName={exportDoc?.name || ''}
        onExportImage={(format, scale) => {
          if (!exportDoc) return;
          const firstPage = exportDoc.pages[0];
          const roots = firstPage
            ? Object.values(exportDoc.nodes).filter((n) => n.pageId === firstPage.id && n.parentId === null)
            : [];
          if (roots.length) exportNodes(roots, exportDoc.nodes, format, scale, exportDoc.name);
        }}
        onExportJson={() => {
          if (exportDoc) exportDocumentJson(exportDoc);
        }}
        onClose={() => setExportDocId(null)}
      />
    </div>
  );
};
