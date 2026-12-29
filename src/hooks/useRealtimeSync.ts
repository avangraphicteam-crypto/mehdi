import { useCallback, useEffect, useRef, useState } from 'react';
import { CollaboratorPresence, FigmaDocument, ServerMessage, SyncStatus } from '../types/figma';
import { clearOutboxKeys, enqueueOutbox, getOutboxForDoc } from '../utils/db';

interface UseRealtimeSyncOptions {
  docId: string | null;
  clientId: string;
  userName: string;
  userEmail?: string;
  userColor: string;
  isOnline: boolean;
  localDocRef: React.MutableRefObject<FigmaDocument | null>;
  onRemoteMessage: (msg: ServerMessage) => void;
}

export function useRealtimeSync({
  docId,
  clientId,
  userName,
  userEmail,
  userColor,
  isOnline,
  localDocRef,
  onRemoteMessage,
}: UseRealtimeSyncOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const onRemoteRef = useRef(onRemoteMessage);
  onRemoteRef.current = onRemoteMessage;

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isOnline ? 'syncing' : 'offline');
  const [collaborators, setCollaborators] = useState<CollaboratorPresence[]>([]);

  const flushOutbox = useCallback(async (ws: WebSocket, activeDocId: string) => {
    try {
      const items = await getOutboxForDoc(activeDocId);
      if (items.length === 0) return;
      const sentIds: number[] = [];
      for (const item of items) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(item.message));
          if (item.id !== undefined) sentIds.push(item.id);
        }
      }
      if (sentIds.length > 0) await clearOutboxKeys(sentIds);
    } catch {
      // keep queued items for next reconnect
    }
  }, []);

  useEffect(() => {
    if (!docId || !isOnline) {
      setSyncStatus('offline');
      setCollaborators([]);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      setSyncStatus('syncing');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = new URLSearchParams({
        docId,
        clientId,
        name: userName,
        email: userEmail || '',
        color: userColor,
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/ws?${qs.toString()}`);
      wsRef.current = ws;

      ws.onopen = async () => {
        if (cancelled) return;
        setSyncStatus('synced');
        // Upload local doc if server doesn't have it yet or local is newer
        const localDoc = localDocRef.current;
        if (localDoc && localDoc.id === docId) {
          // Wait briefly for doc:init; flush queued offline ops
          await flushOutbox(ws, docId);
        }
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(event.data) as ServerMessage;
          if (msg.type === 'doc:init') {
            setCollaborators(msg.presence.filter((p) => p.clientId !== clientId));
            const localDoc = localDocRef.current;
            if (localDoc && localDoc.updatedAt > msg.doc.updatedAt) {
              // Local edits were newer (offline edits) — push local doc to server
              ws.send(JSON.stringify({ type: 'doc:replace', docId, doc: localDoc, senderId: clientId } satisfies ServerMessage));
            } else {
              onRemoteRef.current(msg);
            }
            return;
          }
          if (msg.type === 'presence:state') {
            setCollaborators(msg.presence.filter((p) => p.clientId !== clientId));
            // Server had no doc yet, seed it with our local copy
            const localDoc = localDocRef.current;
            if (localDoc && localDoc.id === docId) {
              ws.send(JSON.stringify({ type: 'doc:replace', docId, doc: localDoc, senderId: clientId } satisfies ServerMessage));
            }
            return;
          }
          if (msg.type === 'presence:update') {
            if (msg.member.clientId === clientId) return;
            setCollaborators((prev) => {
              const rest = prev.filter((p) => p.clientId !== msg.member.clientId);
              return [...rest, msg.member];
            });
            return;
          }
          if (msg.type === 'presence:leave') {
            setCollaborators((prev) => prev.filter((p) => p.clientId !== msg.clientId));
            return;
          }
          if ('senderId' in msg && msg.senderId === clientId) return;
          onRemoteRef.current(msg);
        } catch {
          // ignore parse errors
        }
      };

      ws.onerror = () => {
        if (!cancelled) setSyncStatus('offline');
      };

      ws.onclose = () => {
        if (cancelled) return;
        setSyncStatus('offline');
        setCollaborators([]);
        if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
        reconnectTimer.current = window.setTimeout(connect, 2500);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [docId, clientId, userName, userEmail, userColor, isOnline, flushOutbox, localDocRef]);

  const sendMutation = useCallback(
    (msg: ServerMessage) => {
      if (!docId) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
        setSyncStatus('synced');
      } else {
        // Queue for automatic sync when back online
        if (msg.type !== 'presence:update') {
          enqueueOutbox(docId, msg).catch(() => {});
        }
      }
    },
    [docId]
  );

  const sendPresence = useCallback(
    (member: Omit<CollaboratorPresence, 'clientId' | 'name' | 'color' | 'lastSeen'>) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'presence:update',
            member: {
              ...member,
              clientId,
              name: userName,
              email: userEmail,
              color: userColor,
              lastSeen: Date.now(),
            },
          } satisfies ServerMessage)
        );
      }
    },
    [clientId, userName, userEmail, userColor]
  );

  return { syncStatus, collaborators, sendMutation, sendPresence };
}
