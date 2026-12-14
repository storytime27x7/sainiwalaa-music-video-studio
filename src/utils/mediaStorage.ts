export type MediaSlot = 'audio' | 'bgImage' | 'bgVideo' | 'logo';

interface StoredMediaRecord {
  key: string;
  projectId: string;
  slot: MediaSlot;
  fileName: string;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
}

const DB_NAME = 'sainiwalaa_studio_media_v1';
const DB_VERSION = 1;
const STORE_NAME = 'media_blobs';

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('projectId', 'projectId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function makeKey(projectId: string, slot: MediaSlot): string {
  return `${projectId}:${slot}`;
}

export async function saveProjectMedia(
  projectId: string,
  slot: MediaSlot,
  blob: Blob,
  fileName: string,
): Promise<boolean> {
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredMediaRecord = {
        key: makeKey(projectId, slot),
        projectId,
        slot,
        fileName,
        mimeType: blob.type || 'application/octet-stream',
        blob,
        updatedAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadProjectMedia(
  projectId: string,
  slot: MediaSlot,
): Promise<{ blob: Blob; fileName: string; mimeType: string } | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(makeKey(projectId, slot));
      req.onsuccess = () => {
        const rec = req.result as StoredMediaRecord | undefined;
        if (!rec || !(rec.blob instanceof Blob)) {
          resolve(null);
          return;
        }
        resolve({
          blob: rec.blob,
          fileName: rec.fileName,
          mimeType: rec.mimeType,
        });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteProjectMediaSlot(
  projectId: string,
  slot: MediaSlot,
): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(makeKey(projectId, slot));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteAllMediaForProject(projectId: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('projectId');
      const req = index.getAllKeys(projectId);
      req.onsuccess = () => {
        const keys = req.result || [];
        for (const key of keys) {
          store.delete(key);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllProjectMedia(): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getBrowserStorageEstimate(): Promise<{
  usageBytes: number;
  quotaBytes: number;
} | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
      return null;
    }
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}
