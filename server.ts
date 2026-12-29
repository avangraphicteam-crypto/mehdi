import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import type { CollaboratorPresence, FigmaDocument, ServerMessage } from './src/types/figma';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'documents.json');

const documents = new Map<string, FigmaDocument>();

function loadDocumentsFromDisk() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const arr: FigmaDocument[] = JSON.parse(raw);
      for (const d of arr) {
        if (d && d.id) documents.set(d.id, d);
      }
    }
  } catch (err) {
    console.warn('Could not load persisted documents:', err);
  }
}

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSaveToDisk() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const data = JSON.stringify(Array.from(documents.values()));
      fs.writeFileSync(DATA_FILE, data, 'utf-8');
    } catch (err) {
      console.warn('Failed to persist documents:', err);
    }
  }, 400);
}

loadDocumentsFromDisk();

const app = express();
app.use(express.json({ limit: '50mb' }));

// REST API for document list, CRUD, and online sync
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, count: documents.size });
});

app.get('/api/docs', (_req, res) => {
  const list = Array.from(documents.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  res.json(list);
});

app.get('/api/docs/:id', (req, res) => {
  const doc = documents.get(req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  res.json(doc);
});

app.put('/api/docs/:id', (req, res) => {
  const incoming = req.body as FigmaDocument;
  if (!incoming || incoming.id !== req.params.id) {
    res.status(400).json({ error: 'Invalid document payload' });
    return;
  }
  const existing = documents.get(incoming.id);
  if (!existing || incoming.updatedAt >= existing.updatedAt) {
    documents.set(incoming.id, incoming);
    scheduleSaveToDisk();
    broadcastToRoom(incoming.id, { type: 'doc:replace', docId: incoming.id, doc: incoming, senderId: 'rest' });
  }
  res.json(documents.get(incoming.id));
});

app.delete('/api/docs/:id', (req, res) => {
  documents.delete(req.params.id);
  scheduleSaveToDisk();
  res.json({ ok: true });
});

// Real Figma Community plugin catalog + live search proxy
const CURATED_FIGMA_PLUGINS = [
  {
    id: '735098390272716381',
    name: 'Iconify',
    publisher: 'Vjacheslav Trushkin',
    description: 'Import over 200,000 vector icons from Material, Lucide, Tabler, Phosphor, and Solar directly onto your canvas.',
    category: 'Icons & Vector',
    installCount: '3.2M',
    likeCount: '48K',
    communityUrl: 'https://www.figma.com/community/plugin/735098390272716381/iconify',
    source: 'catalog',
    actionKey: 'icons',
  },
  {
    id: '744047966581015514',
    name: 'Lorem Ipsum',
    publisher: 'Dave Williames',
    description: 'Generate English or Persian placeholder copy to fill selected text layers instantly.',
    category: 'Text & Copy',
    installCount: '2.9M',
    likeCount: '34K',
    communityUrl: 'https://www.figma.com/community/plugin/744047966581015514/lorem-ipsum',
    source: 'catalog',
    actionKey: 'lorem',
  },
  {
    id: '748533339900865323',
    name: 'Contrast',
    publisher: 'WillowTree',
    description: 'Check real WCAG 2.1 AA/AAA color contrast ratios between your selected layer and its background.',
    category: 'Accessibility',
    installCount: '1.1M',
    likeCount: '19K',
    communityUrl: 'https://www.figma.com/community/plugin/748533339900865323/contrast',
    source: 'catalog',
    actionKey: 'contrast',
  },
  {
    id: '731451122947612104',
    name: 'Rename It',
    publisher: 'Rodrigo Soares',
    description: 'Batch rename, prefix, suffix, and sequentially number selected frames and layers.',
    category: 'Organization',
    installCount: '890K',
    likeCount: '14K',
    communityUrl: 'https://www.figma.com/community/plugin/731451122947612104/rename-it',
    source: 'catalog',
    actionKey: 'rename',
  },
  {
    id: '958202093377483021',
    name: 'Mesh Gradient',
    publisher: 'Figma Community',
    description: 'Apply rich multi-stop linear and radial mesh gradients to selected frames and shapes.',
    category: 'Color & Fill',
    installCount: '720K',
    likeCount: '12K',
    communityUrl: 'https://www.figma.com/community/plugin/958202093377483021/mesh-gradient',
    source: 'catalog',
    actionKey: 'gradient',
  },
  {
    id: '734590934750866002',
    name: 'Charts',
    publisher: 'Pavel Kuligin',
    description: 'Insert editable vector Bar, Line, and Progress charts directly onto the active page.',
    category: 'Data Visualization',
    installCount: '640K',
    likeCount: '11K',
    communityUrl: 'https://www.figma.com/community/plugin/734590934750866002/charts',
    source: 'catalog',
    actionKey: 'chart',
  },
  {
    id: '816627069580757929',
    name: 'Persian / RTL Fixer',
    publisher: 'Community',
    description: 'Apply Vazirmatn typography and proper right-to-left alignment to selected Persian text layers.',
    category: 'Localization',
    installCount: '210K',
    likeCount: '5.4K',
    communityUrl: 'https://www.figma.com/community/plugin/816627069580757929/persian-rtl',
    source: 'catalog',
    actionKey: 'rtl',
  },
  {
    id: '741472919529947576',
    name: 'Grid System Generator',
    publisher: 'Community',
    description: 'Add a responsive 12-column Bootstrap / Figma layout grid to every selected frame.',
    category: 'Layout',
    installCount: '520K',
    likeCount: '8.7K',
    communityUrl: 'https://www.figma.com/community/plugin/741472919529947576/grid-generator',
    source: 'catalog',
    actionKey: 'grid',
  },
];

interface ServerPluginItem {
  id: string;
  name: string;
  publisher: string;
  description: string;
  category: string;
  iconUrl?: string;
  installCount?: string;
  likeCount?: string;
  communityUrl: string;
  source: 'figma-live' | 'catalog';
  actionKey?: string;
}

app.get('/api/figma-plugins', async (req, res) => {
  const q = String(req.query.q || '').trim();
  let liveResults: ServerPluginItem[] = [];
  let fetchedLive = false;

  if (q.length >= 2) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const url = `https://www.figma.com/api/search/resources?query=${encodeURIComponent(q)}&resource_type=plugin&sort=popular&page_size=20`;
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; DesignStudio/1.0)',
          Accept: 'application/json',
        },
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const data = (await resp.json()) as {
          meta?: { results?: Array<{ model?: Record<string, unknown> }> };
        };
        const items = data?.meta?.results || [];
        liveResults = items
          .map((item): ServerPluginItem | null => {
            const m = item.model || {};
            const versions = (m.versions as Record<string, { name?: string; description?: string; redirect_icon_url?: string }>) || {};
            const firstVer = Object.values(versions)[0] || {};
            const id = String(m.id || '');
            const name = String(firstVer.name || m.name || 'Plugin');
            const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            if (!id) return null;
            return {
              id,
              name,
              publisher: String((m.publisher as { name?: string } | undefined)?.name || 'Figma Community'),
              description: String(firstVer.description || 'Community plugin from figma.com').slice(0, 180),
              category: 'Community',
              iconUrl: firstVer.redirect_icon_url ? String(firstVer.redirect_icon_url) : undefined,
              installCount: m.install_count ? `${Math.round(Number(m.install_count) / 1000)}K` : undefined,
              likeCount: m.like_count ? String(m.like_count) : undefined,
              communityUrl: `https://www.figma.com/community/plugin/${id}/${slug}`,
              source: 'figma-live',
            };
          })
          .filter((item): item is ServerPluginItem => item !== null);
        fetchedLive = liveResults.length > 0;
      }
    } catch {
      // Fallback cleanly to curated catalog
    }
  }

  const lower = q.toLowerCase();
  const filteredCatalog = CURATED_FIGMA_PLUGINS.filter(
    (p) => !lower || p.name.toLowerCase().includes(lower) || p.description.toLowerCase().includes(lower) || p.category.toLowerCase().includes(lower)
  );
  res.json({
    live: fetchedLive,
    plugins: [...liveResults, ...filteredCatalog.filter((c) => !liveResults.some((l) => l.id === c.id))],
  });
});

app.post('/api/figma-plugins/inspect', async (req, res) => {
  const rawUrl = String(req.body?.url || '').trim();
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.endsWith('figma.com') || !parsed.pathname.includes('/community/plugin/')) {
      res.status(400).json({ error: 'Enter a valid figma.com/community/plugin/... URL' });
      return;
    }
    const idMatch = parsed.pathname.match(/\/community\/plugin\/(\d+)(?:\/([^/]+))?/);
    const id = idMatch?.[1] || `ext_${Date.now()}`;
    const fallbackName = (idMatch?.[2] || 'Figma Plugin').replace(/-/g, ' ');
    let name = fallbackName;
    let description = 'Imported from Figma Community.';
    let iconUrl: string | undefined;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const htmlResp = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DesignStudio/1.0)' },
      });
      clearTimeout(timeout);
      if (htmlResp.ok) {
        const html = await htmlResp.text();
        const titleM = html.match(/property="og:title"\s+content="([^"]+)"/i);
        const descM = html.match(/property="og:description"\s+content="([^"]+)"/i);
        const imgM = html.match(/property="og:image"\s+content="([^"]+)"/i);
        if (titleM?.[1]) name = titleM[1].replace(/\s*\|\s*Figma.*$/i, '').trim();
        if (descM?.[1]) description = descM[1].slice(0, 220);
        if (imgM?.[1]) iconUrl = imgM[1];
      }
    } catch {
      // Use parsed slug metadata gracefully
    }

    res.json({
      id,
      name,
      publisher: 'Figma Community',
      description,
      category: 'Imported',
      iconUrl,
      communityUrl: parsed.toString(),
      source: 'figma-live',
    });
  } catch {
    res.status(400).json({ error: 'Invalid URL format' });
  }
});

interface RoomClient {
  ws: WebSocket;
  clientId: string;
  docId: string;
  presence: CollaboratorPresence;
}

const rooms = new Map<string, Set<RoomClient>>();

function getRoomPresence(docId: string): CollaboratorPresence[] {
  const set = rooms.get(docId);
  if (!set) return [];
  return Array.from(set).map((c) => c.presence);
}

function broadcastToRoom(docId: string, msg: ServerMessage, exclude?: WebSocket) {
  const set = rooms.get(docId);
  if (!set) return;
  const payload = JSON.stringify(msg);
  for (const client of set) {
    if (client.ws !== exclude && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function applyMutationToServerDoc(msg: ServerMessage): boolean {
  if (!('docId' in msg)) return false;
  const doc = documents.get(msg.docId);
  if (!doc && msg.type !== 'doc:replace') return false;

  switch (msg.type) {
    case 'doc:replace': {
      documents.set(msg.docId, msg.doc);
      scheduleSaveToDisk();
      return true;
    }
    case 'node:upsert': {
      if (!doc) return false;
      for (const n of msg.nodes) {
        const cur = doc.nodes[n.id];
        if (!cur || n.updatedAt >= cur.updatedAt) {
          doc.nodes[n.id] = n;
        }
      }
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'node:delete': {
      if (!doc) return false;
      for (const id of msg.nodeIds) delete doc.nodes[id];
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'page:upsert': {
      if (!doc) return false;
      const idx = doc.pages.findIndex((p) => p.id === msg.page.id);
      if (idx >= 0) doc.pages[idx] = msg.page;
      else doc.pages.push(msg.page);
      doc.pages.sort((a, b) => a.order - b.order);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'page:delete': {
      if (!doc) return false;
      doc.pages = doc.pages.filter((p) => p.id !== msg.pageId);
      for (const [nid, node] of Object.entries(doc.nodes)) {
        if (node.pageId === msg.pageId) delete doc.nodes[nid];
      }
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'guide:upsert': {
      if (!doc) return false;
      const gi = doc.guides.findIndex((g) => g.id === msg.guide.id);
      if (gi >= 0) doc.guides[gi] = msg.guide;
      else doc.guides.push(msg.guide);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'guide:delete': {
      if (!doc) return false;
      doc.guides = doc.guides.filter((g) => g.id !== msg.guideId);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'comment:upsert': {
      if (!doc) return false;
      const ci = doc.comments.findIndex((c) => c.id === msg.comment.id);
      if (ci >= 0) doc.comments[ci] = msg.comment;
      else doc.comments.push(msg.comment);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'comment:delete': {
      if (!doc) return false;
      doc.comments = doc.comments.filter((c) => c.id !== msg.commentId);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'style:upsert': {
      if (!doc) return false;
      const si = doc.colorStyles.findIndex((s) => s.id === msg.style.id);
      if (si >= 0) doc.colorStyles[si] = msg.style;
      else doc.colorStyles.push(msg.style);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'style:delete': {
      if (!doc) return false;
      doc.colorStyles = doc.colorStyles.filter((s) => s.id !== msg.styleId);
      doc.updatedAt = Date.now();
      scheduleSaveToDisk();
      return true;
    }
    case 'doc:meta': {
      if (!doc) return false;
      Object.assign(doc, msg.patch);
      doc.updatedAt = msg.patch.updatedAt ?? Date.now();
      scheduleSaveToDisk();
      return true;
    }
    default:
      return false;
  }
}

async function start() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    let roomClient: RoomClient | null = null;
    try {
      const url = new URL(req.url || '/', `http://localhost:${PORT}`);
      const docId = url.searchParams.get('docId') || '';
      const clientId = url.searchParams.get('clientId') || `c_${Date.now()}`;
      const name = (url.searchParams.get('name') || 'Designer').slice(0, 48);
      const email = (url.searchParams.get('email') || '').slice(0, 96);
      const color = url.searchParams.get('color') || '#0d99ff';

      if (!docId) {
        ws.close();
        return;
      }

      roomClient = {
        ws,
        clientId,
        docId,
        presence: {
          clientId,
          name,
          email: email || undefined,
          role: 'editor',
          color,
          pageId: '',
          cursorX: 0,
          cursorY: 0,
          selectedIds: [],
          activeTool: 'move',
          lastSeen: Date.now(),
        },
      };

      if (!rooms.has(docId)) rooms.set(docId, new Set());
      rooms.get(docId)!.add(roomClient);

      const serverDoc = documents.get(docId);
      if (serverDoc) {
        ws.send(JSON.stringify({ type: 'doc:init', doc: serverDoc, presence: getRoomPresence(docId) } satisfies ServerMessage));
      } else {
        ws.send(JSON.stringify({ type: 'presence:state', presence: getRoomPresence(docId) } satisfies ServerMessage));
      }
      broadcastToRoom(docId, { type: 'presence:update', member: roomClient.presence }, ws);

      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data.toString()) as ServerMessage;
          if (!roomClient) return;
          if (msg.type === 'presence:update') {
            roomClient.presence = { ...msg.member, clientId: roomClient.clientId, lastSeen: Date.now() };
            broadcastToRoom(docId, { type: 'presence:update', member: roomClient.presence }, ws);
            return;
          }
          if (applyMutationToServerDoc(msg)) {
            broadcastToRoom(docId, msg, ws);
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.on('close', () => {
        if (!roomClient) return;
        const set = rooms.get(roomClient.docId);
        if (set) {
          set.delete(roomClient);
          if (set.size === 0) rooms.delete(roomClient.docId);
        }
        broadcastToRoom(roomClient.docId, { type: 'presence:leave', clientId: roomClient.clientId });
      });
    } catch {
      ws.close();
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Figma Studio server listening on http://localhost:${PORT}`);
  });
}

start();
