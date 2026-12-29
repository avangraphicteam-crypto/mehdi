import React, { useEffect, useState } from 'react';
import { Code2, ExternalLink, Play, Plus, Search, Trash2, X, Download, Check } from 'lucide-react';
import { CommunityPlugin } from '../types/figma';
import { FigPluginsIcon } from './FigmaIcons';

interface PluginsModalProps {
  open: boolean;
  isOnline: boolean;
  installedPlugins: CommunityPlugin[];
  onInstallPlugin: (plugin: CommunityPlugin) => void;
  onRemovePlugin: (id: string) => void;
  onRunPlugin: (plugin: CommunityPlugin) => void;
  onClose: () => void;
}

const DEFAULT_SCRIPT = `// Figma-compatible mini Plugin API
// Available: figma.createRect(x,y,w,h,color), figma.createText(text,x,y), figma.notify(msg)
const card = figma.createRect(120, 120, 260, 140, '#0d99ff');
figma.createText('Hello from Plugin!', 148, 175, '#ffffff', 20);
figma.notify('Plugin executed on canvas!');`;

export const PluginsModal: React.FC<PluginsModalProps> = ({
  open,
  isOnline,
  installedPlugins,
  onInstallPlugin,
  onRemovePlugin,
  onRunPlugin,
  onClose,
}) => {
  const [tab, setTab] = useState<'community' | 'installed' | 'create'>('community');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CommunityPlugin[]>([]);
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [pluginUrl, setPluginUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [importingUrl, setImportingUrl] = useState(false);

  // Custom script plugin form
  const [customName, setCustomName] = useState('My Custom Plugin');
  const [customDesc, setCustomDesc] = useState('Runs custom JS commands on the active page.');
  const [customCode, setCustomCode] = useState(DEFAULT_SCRIPT);

  useEffect(() => {
    if (!open || tab !== 'community') return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/figma-plugins?q=${encodeURIComponent(query)}`);
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { live: boolean; plugins: CommunityPlugin[] };
          setResults(data.plugins);
          setIsLive(data.live);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const timer = setTimeout(load, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, tab, query]);

  if (!open) return null;

  const isInstalled = (id: string) => installedPlugins.some((p) => p.id === id);

  const handleImportByUrl = async () => {
    if (!pluginUrl.trim()) return;
    setUrlError(null);
    setImportingUrl(true);
    try {
      const res = await fetch('/api/figma-plugins/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: pluginUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUrlError(data.error || 'Could not load plugin');
        return;
      }
      onInstallPlugin(data as CommunityPlugin);
      setPluginUrl('');
      setTab('installed');
    } catch {
      setUrlError('Unable to reach server while offline.');
    } finally {
      setImportingUrl(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div
        className="fig-popover flex h-[560px] w-full max-w-[700px] flex-col overflow-hidden rounded-[13px] border border-white/10 bg-[#2c2c2c] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <div className="flex items-center gap-2">
            <FigPluginsIcon size={16} className="text-[#0d99ff]" />
            <h2 className="text-[13px] font-semibold">Plugins & Community</h2>
            <span className="text-[10px] text-[#8c8c8c]">
              · {isOnline ? (isLive ? 'Live from figma.com' : 'Figma Community Catalog') : 'Offline Cache'}
            </span>
          </div>
          <button onClick={onClose} className="rounded p-1 text-[#a3a3a3] hover:bg-[#3c3c3c] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-white/[0.08] px-4 py-2">
          {([
            ['community', 'Explore Figma Community'],
            ['installed', `Installed (${installedPlugins.length})`],
            ['create', 'Build Plugin'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-[6px] px-3 py-1 text-[11px] font-medium transition-colors ${
                tab === key ? 'bg-[#3c3c3c] text-white' : 'text-[#9e9e9e] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'community' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Search + URL Import bar */}
            <div className="space-y-2 border-b border-white/[0.08] p-3">
              <div className="flex h-[32px] items-center gap-2 rounded-[7px] bg-[#383838] px-2.5 focus-within:ring-1 focus-within:ring-[#0d99ff]">
                <Search className="h-3.5 w-3.5 text-[#8c8c8c]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search plugins on figma.com (e.g. Iconify, Chart, Contrast, Lorem)…"
                  className="w-full bg-transparent text-[12px] text-white placeholder:text-[#8c8c8c] outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  value={pluginUrl}
                  onChange={(e) => setPluginUrl(e.target.value)}
                  placeholder="Or paste any https://www.figma.com/community/plugin/... URL"
                  className="h-[28px] flex-1 rounded-[6px] bg-[#242424] px-2.5 text-[11px] text-white placeholder:text-[#737373] border border-white/[0.08] outline-none focus:border-[#0d99ff]"
                />
                <button
                  disabled={importingUrl || !pluginUrl.trim()}
                  onClick={handleImportByUrl}
                  className="flex h-[28px] items-center gap-1 rounded-[6px] bg-[#0d99ff] px-3 text-[11px] font-medium text-white hover:bg-[#007be5] disabled:opacity-40 whitespace-nowrap"
                >
                  <Download className="h-3 w-3" />
                  {importingUrl ? 'Loading…' : 'Install from URL'}
                </button>
              </div>
              {urlError && <p className="text-[11px] text-red-400">{urlError}</p>}
            </div>

            {/* Plugin list */}
            <div className="flex-1 overflow-y-auto fig-scroll divide-y divide-white/[0.06]">
              {loading && results.length === 0 ? (
                <div className="p-8 text-center text-[12px] text-[#8c8c8c]">Fetching plugins from figma.com…</div>
              ) : results.length === 0 ? (
                <div className="p-8 text-center text-[12px] text-[#8c8c8c]">No plugins matched your search.</div>
              ) : (
                results.map((p) => {
                  const installed = isInstalled(p.id);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#333333]">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-white/10 bg-[#1e1e1e]">
                          {p.iconUrl ? (
                            <img src={p.iconUrl} alt={p.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                          ) : (
                            <FigPluginsIcon size={18} className="text-[#0d99ff]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[12px] font-semibold">{p.name}</span>
                            <span className="text-[10px] text-[#8c8c8c]">by {p.publisher}</span>
                            {p.installCount && (
                              <span className="text-[10px] text-[#6e6e6e] tabular-nums">· {p.installCount}</span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#a3a3a3]">{p.description}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <a
                          href={p.communityUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open on figma.com"
                          className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#9e9e9e] hover:bg-[#444] hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        {p.actionKey && (
                          <button
                            onClick={() => {
                              onRunPlugin(p);
                              onClose();
                            }}
                            className="flex h-7 items-center gap-1 rounded-[6px] bg-[#3d3d3d] px-2.5 text-[11px] font-medium text-white hover:bg-[#4d4d4d]"
                          >
                            <Play className="h-3 w-3" />
                            Run
                          </button>
                        )}
                        <button
                          onClick={() => (installed ? onRemovePlugin(p.id) : onInstallPlugin(p))}
                          className={`flex h-7 items-center gap-1 rounded-[6px] px-2.5 text-[11px] font-medium transition-colors ${
                            installed
                              ? 'bg-[#0acf83]/15 text-[#0acf83] hover:bg-[#0acf83]/25'
                              : 'bg-[#0d99ff] text-white hover:bg-[#007be5]'
                          }`}
                        >
                          {installed ? <><Check className="h-3 w-3" /> Installed</> : 'Install'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'installed' && (
          <div className="flex-1 overflow-y-auto fig-scroll divide-y divide-white/[0.06]">
            {installedPlugins.length === 0 ? (
              <div className="p-10 text-center text-[12px] text-[#8c8c8c]">
                No plugins installed yet. Explore Figma Community or build a custom script plugin.
              </div>
            ) : (
              installedPlugins.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#333333]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[12px] font-semibold">
                      <span className="truncate">{p.name}</span>
                      <span className="text-[10px] font-normal text-[#8c8c8c]">· {p.source === 'custom' ? 'Local Script' : p.publisher}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#a3a3a3]">{p.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => {
                        onRunPlugin(p);
                        onClose();
                      }}
                      className="flex h-7 items-center gap-1 rounded-[6px] bg-[#0d99ff] px-3 text-[11px] font-medium text-white hover:bg-[#007be5]"
                    >
                      <Play className="h-3 w-3" />
                      Run
                    </button>
                    <button
                      onClick={() => onRemovePlugin(p.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#9e9e9e] hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'create' && (
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-[11px] text-[#a3a3a3]">
                <span>Plugin Name</span>
                <input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="h-8 w-full rounded-[6px] bg-[#383838] px-2.5 text-[12px] text-white outline-none focus:ring-1 focus:ring-[#0d99ff]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[#a3a3a3]">
                <span>Description</span>
                <input
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  className="h-8 w-full rounded-[6px] bg-[#383838] px-2.5 text-[12px] text-white outline-none focus:ring-1 focus:ring-[#0d99ff]"
                />
              </label>
            </div>
            <label className="flex min-h-0 flex-1 flex-col space-y-1 text-[11px] text-[#a3a3a3]">
              <span className="flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5" />
                JavaScript (works completely offline)
              </span>
              <textarea
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
                spellCheck={false}
                className="flex-1 resize-none rounded-[8px] border border-white/[0.08] bg-[#1e1e1e] p-3 font-mono text-[11px] leading-relaxed text-[#d4d4d4] outline-none focus:border-[#0d99ff]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  const plugin: CommunityPlugin = {
                    id: `custom_${Date.now()}`,
                    name: customName.trim() || 'Custom Plugin',
                    publisher: 'Local',
                    description: customDesc.trim() || 'Local JS plugin',
                    category: 'Custom',
                    communityUrl: 'https://www.figma.com/community/plugins',
                    source: 'custom',
                    actionKey: 'script',
                    scriptCode: customCode,
                  };
                  onInstallPlugin(plugin);
                  onRunPlugin(plugin);
                  onClose();
                }}
                className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[#0d99ff] px-3.5 text-[12px] font-medium text-white hover:bg-[#007be5]"
              >
                <Plus className="h-3.5 w-3.5" />
                Save & Run Plugin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
