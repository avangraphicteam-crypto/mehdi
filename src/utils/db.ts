import { openDB, IDBPDatabase } from 'idb';
import { FigmaDocument, ServerMessage } from '../types/figma';
import { createStarterDocuments } from './seeds';

interface OutboxEntry {
  id?: number;
  docId: string;
  message: ServerMessage;
  createdAt: number;
}

interface FigmaDBSchema {
  documents: {
    key: string;
    value: FigmaDocument;
  };
  outbox: {
    key: number;
    value: OutboxEntry;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<FigmaDBSchema>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<FigmaDBSchema>('figma-studio-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('documents')) {
          db.createObjectStore('documents', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllLocalDocuments(): Promise<FigmaDocument[]> {
  const db = await getDB();
  let docs = await db.getAll('documents');
  if (docs.length === 0) {
    docs = createStarterDocuments();
    const tx = db.transaction('documents', 'readwrite');
    for (const d of docs) {
      await tx.store.put(d);
    }
    await tx.done;
  }
  return docs.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getLocalDocument(id: string): Promise<FigmaDocument | undefined> {
  const db = await getDB();
  return db.get('documents', id);
}

export async function saveLocalDocument(doc: FigmaDocument): Promise<void> {
  const db = await getDB();
  await db.put('documents', doc);
}

export async function deleteLocalDocument(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('documents', id);
}

export async function enqueueOutbox(docId: string, message: ServerMessage): Promise<void> {
  const db = await getDB();
  await db.add('outbox', { docId, message, createdAt: Date.now() });
}

export async function getOutboxForDoc(docId: string): Promise<OutboxEntry[]> {
  const db = await getDB();
  const all = await db.getAll('outbox');
  return all.filter((e) => e.docId === docId);
}

export async function clearOutboxKeys(ids: number[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('outbox', 'readwrite');
  for (const id of ids) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const db = await getDB();
  const val = await db.get('meta', key);
  return (val as T) ?? fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put('meta', value, key);
}
