export type MediaSlot = 'audio' | 'bgImage' | 'bgVideo' | 'logo' | 'bgMusic' | 'sfx';

export type CategorizedMediaKind = 'library' | 'mixer' | 'exported' | 'temp' | 'product';

interface StoredMediaRecord {
  key: string;
  projectId: string;
  slot: MediaSlot;
  fileName: string;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
}

export interface CategorizedMediaRecord {
  key: string;
  kind: CategorizedMediaKind;
  refId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fingerprint: string;
  blob: Blob;
  updatedAt: number;
}

export interface StorageBreakdown {
  musicLibraryBytes: number;
  musicLibraryCount: number;
  projectMediaBytes: number;
  projectMediaCount: number;
  mixerMediaBytes: number;
  mixerMediaCount: number;
  productMediaBytes: number;
  productMediaCount: number;
  exportedVideosBytes: number;
  exportedVideosCount: number;
  tempFilesBytes: number;
  tempFilesCount: number;
  orphanedProjectMediaCount: number;
  orphanedProjectMediaBytes: number;
  duplicateCount: number;
  totalIndexedDbBytes: number;
  quotaEstimate: { usageBytes: number; quotaBytes: number } | null;
}

const DB_NAME = 'sainiwalaa_studio_media_v1';
const DB_VERSION = 3;
const STORE_NAME = 'media_blobs';
const CATEGORIZED_STORE = 'categorized_media';
const JOBS_STORE = 'active_jobs';

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openMediaDb(): Promise<IDBDatabase | null> {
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
        if (!db.objectStoreNames.contains(CATEGORIZED_STORE)) {
          const catStore = db.createObjectStore(CATEGORIZED_STORE, { keyPath: 'key' });
          catStore.createIndex('kind', 'kind', { unique: false });
          catStore.createIndex('fingerprint', 'fingerprint', { unique: false });
        }
        if (!db.objectStoreNames.contains(JOBS_STORE)) {
          db.createObjectStore(JOBS_STORE, { keyPath: 'jobId' });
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

export function computeQuickFileFingerprint(file: {
  name: string;
  size: number;
  type?: string;
}): string {
  const cleanName = file.name.trim().toLowerCase();
  const cleanType = (file.type || 'unknown').toLowerCase();
  return `${cleanName}::${file.size}::${cleanType}`;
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

export async function saveCategorizedMedia(
  kind: CategorizedMediaKind,
  refId: string,
  blob: Blob,
  fileName: string,
  fingerprint?: string,
): Promise<string | null> {
  const db = await openMediaDb();
  if (!db) return null;
  const key = `${kind}:${refId}`;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CATEGORIZED_STORE, 'readwrite');
      const record: CategorizedMediaRecord = {
        key,
        kind,
        refId,
        fileName,
        mimeType: blob.type || 'application/octet-stream',
        sizeBytes: blob.size,
        fingerprint: fingerprint || computeQuickFileFingerprint({ name: fileName, size: blob.size, type: blob.type }),
        blob,
        updatedAt: Date.now(),
      };
      tx.objectStore(CATEGORIZED_STORE).put(record);
      tx.oncomplete = () => resolve(key);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadCategorizedMedia(
  key: string,
): Promise<CategorizedMediaRecord | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CATEGORIZED_STORE, 'readonly');
      const req = tx.objectStore(CATEGORIZED_STORE).get(key);
      req.onsuccess = () => {
        const rec = req.result as CategorizedMediaRecord | undefined;
        if (!rec || !(rec.blob instanceof Blob)) {
          resolve(null);
          return;
        }
        resolve(rec);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function moveCategorizedMediaToTemp(key: string): Promise<boolean> {
  const rec = await loadCategorizedMedia(key);
  if (!rec) return false;
  const savedKey = await saveCategorizedMedia(
    'temp',
    rec.refId,
    rec.blob,
    rec.fileName,
    rec.fingerprint,
  );
  await deleteCategorizedMedia(key);
  return Boolean(savedKey);
}

export async function deleteCategorizedMedia(key: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(CATEGORIZED_STORE, 'readwrite');
      tx.objectStore(CATEGORIZED_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listCategorizedMedia(
  kind?: CategorizedMediaKind,
): Promise<CategorizedMediaRecord[]> {
  const db = await openMediaDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CATEGORIZED_STORE, 'readonly');
      const store = tx.objectStore(CATEGORIZED_STORE);
      const req = kind ? store.index('kind').getAll(kind) : store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as CategorizedMediaRecord[] | undefined) ?? [];
        resolve(rows.sort((a, b) => b.updatedAt - a.updatedAt));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function clearCategorizedMediaByKind(
  kind: CategorizedMediaKind,
): Promise<number> {
  const db = await openMediaDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CATEGORIZED_STORE, 'readwrite');
      const store = tx.objectStore(CATEGORIZED_STORE);
      const req = store.index('kind').getAllKeys(kind);
      let count = 0;
      req.onsuccess = () => {
        const keys = req.result || [];
        count = keys.length;
        for (const key of keys) {
          store.delete(key);
        }
      };
      tx.oncomplete = () => resolve(count);
      tx.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function cleanupOrphanedProjectMedia(
  activeProjectIds: string[],
): Promise<number> {
  const db = await openMediaDb();
  if (!db) return 0;
  const activeSet = new Set(activeProjectIds);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      let removed = 0;
      req.onsuccess = () => {
        const rows = (req.result as StoredMediaRecord[] | undefined) ?? [];
        for (const row of rows) {
          if (!activeSet.has(row.projectId)) {
            store.delete(row.key);
            removed++;
          }
        }
      };
      tx.oncomplete = () => resolve(removed);
      tx.onerror = () => resolve(0);
    } catch {
      resolve(0);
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

export async function getDetailedStorageBreakdown(
  activeProjectIds: string[],
): Promise<StorageBreakdown> {
  const db = await openMediaDb();
  const quotaEstimate = await getBrowserStorageEstimate();
  const activeSet = new Set(activeProjectIds);

  const empty: StorageBreakdown = {
    musicLibraryBytes: 0,
    musicLibraryCount: 0,
    projectMediaBytes: 0,
    projectMediaCount: 0,
    mixerMediaBytes: 0,
    mixerMediaCount: 0,
    productMediaBytes: 0,
    productMediaCount: 0,
    exportedVideosBytes: 0,
    exportedVideosCount: 0,
    tempFilesBytes: 0,
    tempFilesCount: 0,
    orphanedProjectMediaCount: 0,
    orphanedProjectMediaBytes: 0,
    duplicateCount: 0,
    totalIndexedDbBytes: 0,
    quotaEstimate,
  };

  if (!db) return empty;

  const [projectRecords, catRecords] = await Promise.all([
    new Promise<StoredMediaRecord[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredMediaRecord[] | undefined) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    }),
    listCategorizedMedia(),
  ]);

  const seenFingerprints = new Set<string>();
  let duplicateCount = 0;

  for (const rec of projectRecords) {
    const size = rec.blob?.size ?? 0;
    empty.projectMediaBytes += size;
    empty.projectMediaCount += 1;
    if (!activeSet.has(rec.projectId)) {
      empty.orphanedProjectMediaCount += 1;
      empty.orphanedProjectMediaBytes += size;
    }
    const fp = computeQuickFileFingerprint({
      name: rec.fileName,
      size,
      type: rec.mimeType,
    });
    if (seenFingerprints.has(fp)) duplicateCount += 1;
    else seenFingerprints.add(fp);
  }

  for (const rec of catRecords) {
    const size = rec.sizeBytes || rec.blob?.size || 0;
    if (rec.kind === 'library') {
      empty.musicLibraryBytes += size;
      empty.musicLibraryCount += 1;
    } else if (rec.kind === 'mixer') {
      empty.mixerMediaBytes += size;
      empty.mixerMediaCount += 1;
    } else if (rec.kind === 'product') {
      empty.productMediaBytes += size;
      empty.productMediaCount += 1;
    } else if (rec.kind === 'exported') {
      empty.exportedVideosBytes += size;
      empty.exportedVideosCount += 1;
    } else if (rec.kind === 'temp') {
      empty.tempFilesBytes += size;
      empty.tempFilesCount += 1;
    }
    if (rec.fingerprint) {
      if (seenFingerprints.has(rec.fingerprint)) duplicateCount += 1;
      else seenFingerprints.add(rec.fingerprint);
    }
  }

  empty.duplicateCount = duplicateCount;
  empty.totalIndexedDbBytes =
    empty.musicLibraryBytes +
    empty.projectMediaBytes +
    empty.mixerMediaBytes +
    empty.productMediaBytes +
    empty.exportedVideosBytes +
    empty.tempFilesBytes;

  return empty;
}
