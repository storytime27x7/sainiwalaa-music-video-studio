export interface BuiltInMusicTrack {
  id: string;
  title: string;
  artist?: string;
  duration?: number;
  filePath: string;
  mimeType?: string;
  license?: string;
  attribution?: string;
}

export interface MissingBuiltInMusicTrack {
  id: string;
  title: string;
  filePath: string;
  reason: string;
}

export interface BuiltInMusicManifestResult {
  playable: BuiltInMusicTrack[];
  missing: MissingBuiltInMusicTrack[];
  manifestFound: boolean;
  error?: string;
}

export const BUILT_IN_MUSIC_MANIFEST_URL = '/music/manifest.json';
export const BUILT_IN_MUSIC_CACHE_PREFIX = 'sainiwalaa-builtin-music-';
export const BUILT_IN_MUSIC_CACHE_NAME = `${BUILT_IN_MUSIC_CACHE_PREFIX}v1`;
const MANIFEST_VERSION_CACHE_KEY = '/music/__manifest_version__';
export const BUILT_IN_HEAD_TIMEOUT_MS = 6_000;
export const BUILT_IN_FETCH_TIMEOUT_MS = 25_000;
export const BUILT_IN_VERIFY_CONCURRENCY = 4;
export const BUILT_IN_MAX_FETCH_RETRIES = 1;
const BUILT_IN_CACHE_MAX_ITEMS = 6;

export type BuiltInAddPhase =
  | 'idle'
  | 'downloading'
  | 'decoding'
  | 'connecting'
  | 'added'
  | 'failed';

export type BuiltInUiAddPhase =
  | 'idle'
  | 'loading-first-time'
  | 'decoding'
  | 'connecting';

export interface BuiltInAddProgressState {
  trackId: string | null;
  phase: BuiltInUiAddPhase;
}

export type BuiltInAssetSource = 'memory' | 'cache' | 'network';

export interface BuiltInTrackAssetResult {
  file: File;
  source: BuiltInAssetSource;
}

export interface CacheStorageLike {
  open(cacheName: string): Promise<Cache>;
  keys?(): Promise<string[]>;
  delete?(cacheName: string): Promise<boolean>;
}

export interface FetchBuiltInTrackOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  retries?: number;
  skipCache?: boolean;
  cacheStorage?: CacheStorageLike | null;
  onProgress?: (loadedBytes: number, totalBytes: number) => void;
  onPhase?: (phase: BuiltInAssetSource) => void;
}

export interface LoadBuiltInManifestOptions {
  /** Skip per-track HEAD probes when loading bundled static assets in the browser UI. */
  skipHeadProbes?: boolean;
  /** Bypass the in-memory manifest cache (e.g. when the user explicitly clicks Refresh). */
  forceRefresh?: boolean;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const AUDIO_EXT_RE = /\.(mp3|wav|m4a)$/i;
const builtInFileCache = new Map<string, File>();

let cachedManifestResult: BuiltInMusicManifestResult | null = null;
let inFlightManifestPromise: Promise<BuiltInMusicManifestResult> | null = null;

interface InFlightAssetEntry {
  promise: Promise<BuiltInTrackAssetResult>;
  controller: AbortController;
  subscribers: number;
}
const inFlightAssetLoads = new Map<string, InFlightAssetEntry>();

export function clearBuiltInFileCache(): void {
  builtInFileCache.clear();
}

export function clearBuiltInManifestCache(): void {
  cachedManifestResult = null;
  inFlightManifestPromise = null;
}

export function clearBuiltInRuntimeCaches(): void {
  builtInFileCache.clear();
  cachedManifestResult = null;
  inFlightManifestPromise = null;
  inFlightAssetLoads.clear();
}

function getDefaultCacheStorage(
  fetchFn: FetchLike,
  explicit?: CacheStorageLike | null,
): CacheStorageLike | null {
  if (explicit !== undefined) return explicit;
  if (fetchFn !== fetch) return null;
  if (typeof globalThis !== 'undefined' && 'caches' in globalThis && globalThis.caches) {
    return globalThis.caches;
  }
  return null;
}

async function openBuiltInCache(storage: CacheStorageLike | null): Promise<Cache | null> {
  if (!storage) return null;
  try {
    return await storage.open(BUILT_IN_MUSIC_CACHE_NAME);
  } catch {
    return null;
  }
}

/**
 * Removes older sainiwalaa-builtin-music-* cache buckets without touching any other app cache.
 */
export async function pruneStaleBuiltInMusicCaches(
  storage?: CacheStorageLike | null,
): Promise<void> {
  const target =
    storage ??
    (typeof globalThis !== 'undefined' && 'caches' in globalThis ? globalThis.caches : null);
  if (!target?.keys || !target.delete) return;
  try {
    const names = await target.keys();
    await Promise.all(
      names
        .filter(
          (name) =>
            name.startsWith(BUILT_IN_MUSIC_CACHE_PREFIX) && name !== BUILT_IN_MUSIC_CACHE_NAME,
        )
        .map((name) => target.delete!(name).catch(() => false)),
    );
  } catch {
    // Ignore Cache Storage access errors (e.g., private browsing restrictions)
  }
}

async function syncManifestCacheVersion(
  storage: CacheStorageLike | null,
  rawManifest: unknown,
): Promise<void> {
  if (!storage) return;
  const rawVersion =
    rawManifest && typeof rawManifest === 'object' && 'version' in rawManifest
      ? String((rawManifest as { version?: unknown }).version ?? '1')
      : '1';
  await pruneStaleBuiltInMusicCaches(storage);
  try {
    const cache = await openBuiltInCache(storage);
    if (!cache) return;
    const prev = await cache.match(MANIFEST_VERSION_CACHE_KEY);
    const prevVersion = prev ? (await prev.text()).trim() : null;
    if (prevVersion !== null && prevVersion !== rawVersion) {
      // Manifest version changed — clear cached MP3 entries so updated files reload safely
      if (storage.delete) {
        await storage.delete(BUILT_IN_MUSIC_CACHE_NAME);
      }
      const freshCache = await openBuiltInCache(storage);
      await freshCache?.put(
        MANIFEST_VERSION_CACHE_KEY,
        new Response(rawVersion, { headers: { 'content-type': 'text/plain' } }),
      );
      clearBuiltInFileCache();
    } else if (prevVersion === null) {
      await cache.put(
        MANIFEST_VERSION_CACHE_KEY,
        new Response(rawVersion, { headers: { 'content-type': 'text/plain' } }),
      );
    }
  } catch {
    // Never fail library loading if Cache Storage is restricted or full
  }
}

async function matchBuiltInCacheEntry(
  cache: Cache,
  filePath: string,
): Promise<Response | undefined> {
  const cacheKey = encodeBuiltInMusicUrl(filePath);
  const directHit = await cache.match(cacheKey);
  if (directHit) return directHit;
  if (
    typeof globalThis !== 'undefined' &&
    'location' in globalThis &&
    globalThis.location &&
    typeof globalThis.location.origin === 'string' &&
    globalThis.location.origin.startsWith('http')
  ) {
    try {
      const absoluteKey = new URL(cacheKey, globalThis.location.origin).href;
      return await cache.match(absoluteKey);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function isBuiltInTrackCached(
  track: BuiltInMusicTrack,
  fetchFn: FetchLike = fetch,
  explicitStorage?: CacheStorageLike | null,
): Promise<boolean> {
  if (!isSafeBuiltInMusicPath(track.filePath)) return false;
  if (fetchFn === fetch && builtInFileCache.has(track.filePath)) return true;
  const storage = getDefaultCacheStorage(fetchFn, explicitStorage);
  const cache = await openBuiltInCache(storage);
  if (!cache) return false;
  try {
    const hit = await matchBuiltInCacheEntry(cache, track.filePath);
    return Boolean(hit && isPlausibleAudioResponse(hit));
  } catch {
    return false;
  }
}

/**
 * Returns the cached Blob for a built-in track from memory or persistent Cache Storage
 * with ZERO network requests. Used for instant cache-first preview playback.
 */
export async function getCachedBuiltInTrackBlob(
  track: BuiltInMusicTrack,
  explicitStorage?: CacheStorageLike | null,
): Promise<Blob | null> {
  if (!isSafeBuiltInMusicPath(track.filePath)) return null;
  const memFile = builtInFileCache.get(track.filePath);
  if (memFile && memFile.size > 0) return memFile;
  const storage = getDefaultCacheStorage(fetch, explicitStorage);
  const cache = await openBuiltInCache(storage);
  if (!cache) return null;
  try {
    const hit = await matchBuiltInCacheEntry(cache, track.filePath);
    if (hit && isPlausibleAudioResponse(hit)) {
      const blob = await hit.blob();
      if (blob.size > 0) return blob;
    }
  } catch {
    // Fall back gracefully to streaming URL
  }
  return null;
}

/**
 * Returns the set of track IDs currently available locally in memory or persistent Cache Storage.
 * Performs zero network requests.
 */
export async function getCachedBuiltInTrackIds(
  tracks: BuiltInMusicTrack[],
  explicitStorage?: CacheStorageLike | null,
): Promise<Set<string>> {
  const cachedIds = new Set<string>();
  const storage = getDefaultCacheStorage(fetch, explicitStorage);
  const cache = await openBuiltInCache(storage);
  await Promise.all(
    tracks.map(async (track) => {
      if (!isSafeBuiltInMusicPath(track.filePath)) return;
      if (builtInFileCache.has(track.filePath)) {
        cachedIds.add(track.id);
        return;
      }
      if (!cache) return;
      try {
        const hit = await matchBuiltInCacheEntry(cache, track.filePath);
        if (hit && isPlausibleAudioResponse(hit)) {
          cachedIds.add(track.id);
        }
      } catch {
        // Ignore Cache Storage read failures cleanly
      }
    }),
  );
  return cachedIds;
}

/**
 * Encodes each segment of a safe /music/... path for reliable HTTP fetching
 * while preserving leading slash and folder delimiters.
 */
export function encodeBuiltInMusicUrl(filePath: string): string {
  return filePath
    .split('/')
    .map((segment, idx) => (idx === 0 ? segment : encodeURIComponent(segment)))
    .join('/');
}

function getRequestUrl(filePath: string, fetchFn: FetchLike): string {
  return fetchFn === fetch ? encodeBuiltInMusicUrl(filePath) : filePath;
}

function createCombinedSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void; resetTimeout: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const startTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (timeoutMs > 0 && !controller.signal.aborted) {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort(new DOMException(`Timed out after ${timeoutMs}ms`, 'TimeoutError'));
      }, timeoutMs);
    }
  };
  startTimer();

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    resetTimeout: () => {
      if (!timedOut) startTimer();
    },
    cleanup: () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    },
  };
}

function rememberCachedFile(key: string, file: File): void {
  if (builtInFileCache.has(key)) {
    builtInFileCache.delete(key);
  }
  builtInFileCache.set(key, file);
  while (builtInFileCache.size > BUILT_IN_CACHE_MAX_ITEMS) {
    const oldestKey = builtInFileCache.keys().next().value;
    if (oldestKey === undefined) break;
    builtInFileCache.delete(oldestKey);
  }
}

/**
 * Validates that a manifest filePath points strictly to a safe local audio file inside /music/.
 * Rejects external URLs, path traversal, query strings, hashes, and non-MP3/WAV/M4A files.
 */
export function isSafeBuiltInMusicPath(filePath: string): boolean {
  if (typeof filePath !== 'string') return false;
  const trimmed = filePath.trim();
  if (!trimmed.startsWith('/music/')) return false;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('?') || trimmed.includes('#')) {
    return false;
  }
  if (/^\/music\/[^/]+/.test(trimmed) === false) return false;
  if (!AUDIO_EXT_RE.test(trimmed)) return false;
  return true;
}

function inferAudioMimeType(filePath: string, supplied?: unknown): string | undefined {
  if (typeof supplied === 'string' && supplied.trim().length > 0) {
    return supplied.trim();
  }
  if (/\.wav$/i.test(filePath)) return 'audio/wav';
  if (/\.mp3$/i.test(filePath)) return 'audio/mpeg';
  if (/\.m4a$/i.test(filePath)) return 'audio/mp4';
  return undefined;
}

function cleanOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Normalizes raw manifest JSON into strictly validated BuiltInMusicTrack entries.
 * Never invents artist names, durations, licenses, or attribution details.
 */
export function normalizeBuiltInManifest(raw: unknown): BuiltInMusicTrack[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object' && Array.isArray((raw as { tracks?: unknown }).tracks)) {
    list = (raw as { tracks: unknown[] }).tracks;
  } else {
    return [];
  }

  const seenIds = new Set<string>();
  const seenPaths = new Set<string>();
  const normalized: BuiltInMusicTrack[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    const id = cleanOptionalString(obj.id);
    const title = cleanOptionalString(obj.title);
    const filePathRaw = cleanOptionalString(obj.filePath ?? obj.path ?? obj.url);

    if (!id || !title || !filePathRaw) continue;
    if (!isSafeBuiltInMusicPath(filePathRaw)) continue;
    const normalizedPathKey = filePathRaw.toLowerCase();
    if (seenIds.has(id) || seenPaths.has(normalizedPathKey)) continue;
    seenIds.add(id);
    seenPaths.add(normalizedPathKey);

    const artist = cleanOptionalString(obj.artist);
    const license = cleanOptionalString(obj.license);
    const attribution = cleanOptionalString(obj.attribution);
    const rawDuration = obj.duration;
    const duration =
      typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0
        ? rawDuration
        : undefined;
    const mimeType = inferAudioMimeType(filePathRaw, obj.mimeType);

    const track: BuiltInMusicTrack = {
      id,
      title,
      filePath: filePathRaw,
    };
    if (artist) track.artist = artist;
    if (duration !== undefined) track.duration = duration;
    if (mimeType) track.mimeType = mimeType;
    if (license) track.license = license;
    if (attribution) track.attribution = attribution;

    normalized.push(track);
  }

  return normalized;
}

/**
 * Case-insensitive search across title, artist, file path, and license.
 */
export function filterBuiltInTracks(tracks: BuiltInMusicTrack[], query: string): BuiltInMusicTrack[] {
  const q = query.trim().toLowerCase();
  if (!q) return tracks;
  return tracks.filter((t) => {
    return (
      t.title.toLowerCase().includes(q) ||
      (t.artist?.toLowerCase().includes(q) ?? false) ||
      t.filePath.toLowerCase().includes(q) ||
      (t.license?.toLowerCase().includes(q) ?? false)
    );
  });
}

export type BuiltInSortMode =
  | 'title-asc'
  | 'title-desc'
  | 'artist-asc'
  | 'duration-asc'
  | 'duration-desc';

/**
 * Pure sorter for built-in music tracks. Defaults to alphabetical A-Z by title.
 */
export function sortBuiltInTracks(
  tracks: BuiltInMusicTrack[],
  mode: BuiltInSortMode = 'title-asc',
): BuiltInMusicTrack[] {
  const copy = [...tracks];
  const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });
  copy.sort((a, b) => {
    switch (mode) {
      case 'title-desc':
        return cmp(b.title, a.title);
      case 'artist-asc': {
        const artistCmp = cmp(a.artist ?? '', b.artist ?? '');
        return artistCmp !== 0 ? artistCmp : cmp(a.title, b.title);
      }
      case 'duration-asc': {
        const da = a.duration ?? Number.POSITIVE_INFINITY;
        const db = b.duration ?? Number.POSITIVE_INFINITY;
        return da !== db ? da - db : cmp(a.title, b.title);
      }
      case 'duration-desc': {
        const da = a.duration ?? -1;
        const db = b.duration ?? -1;
        return da !== db ? db - da : cmp(a.title, b.title);
      }
      case 'title-asc':
      default:
        return cmp(a.title, b.title);
    }
  });
  return copy;
}

function isHtmlContentType(res: Response): boolean {
  const ct = (res.headers.get('content-type') ?? '').toLowerCase();
  return ct.includes('text/html');
}

function isPlausibleAudioResponse(res: Response): boolean {
  if (!res.ok) return false;
  if (isHtmlContentType(res)) return false;
  const ct = (res.headers.get('content-type') ?? '').toLowerCase();
  if (
    ct &&
    !ct.includes('audio/') &&
    !ct.includes('application/octet-stream') &&
    !ct.includes('mpeg') &&
    !ct.includes('wav') &&
    !ct.includes('mp4') &&
    !ct.includes('m4a')
  ) {
    return false;
  }
  return true;
}

/**
 * Verifies that a built-in track file actually exists on the server and is not a missing file
 * or SPA HTML fallback page. Enforces a request timeout so probes never stall indefinitely.
 */
export async function verifyBuiltInTrackAvailability(
  track: BuiltInMusicTrack,
  fetchFn: FetchLike = fetch,
  timeoutMs: number = BUILT_IN_HEAD_TIMEOUT_MS,
): Promise<{ available: boolean; reason?: string }> {
  if (!isSafeBuiltInMusicPath(track.filePath)) {
    return { available: false, reason: 'Invalid audio file path.' };
  }
  const { signal, cleanup, didTimeout } = createCombinedSignal(timeoutMs);
  try {
    const res = await fetchFn(getRequestUrl(track.filePath, fetchFn), {
      method: 'HEAD',
      cache: 'default',
      signal,
    });
    if (res.status === 405) {
      return { available: true };
    }
    if (!res.ok) {
      return { available: false, reason: `File not found (HTTP ${res.status}).` };
    }
    if (!isPlausibleAudioResponse(res)) {
      return { available: false, reason: 'Returned non-audio response (missing asset).' };
    }
    return { available: true };
  } catch {
    return {
      available: false,
      reason: didTimeout() ? 'Timed out checking audio file.' : 'File could not be reached.',
    };
  } finally {
    cleanup();
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const current = nextIndex++;
        if (current >= items.length) break;
        results[current] = await worker(items[current], current);
      }
    }),
  );

  return results;
}

/**
 * Loads /music/manifest.json, validates entries, and optionally verifies file reachability
 * with bounded concurrency. Shares an in-memory cache and in-flight promise for the real
 * browser fetch so mounting multiple library views never triggers duplicate manifest/HEAD floods.
 */
export async function loadBuiltInMusicManifest(
  fetchFn: FetchLike = fetch,
  explicitStorage?: CacheStorageLike | null,
  options: LoadBuiltInManifestOptions = {},
): Promise<BuiltInMusicManifestResult> {
  const canUseSharedCache = fetchFn === fetch && explicitStorage === undefined;
  if (canUseSharedCache && !options.forceRefresh) {
    if (cachedManifestResult && cachedManifestResult.manifestFound && cachedManifestResult.playable.length > 0) {
      return cachedManifestResult;
    }
    if (inFlightManifestPromise) {
      return inFlightManifestPromise;
    }
  }

  const execute = async (): Promise<BuiltInMusicManifestResult> => {
    const { signal, cleanup, didTimeout } = createCombinedSignal(10_000);
    try {
      const res = await fetchFn(BUILT_IN_MUSIC_MANIFEST_URL, {
        cache: fetchFn === fetch ? 'default' : 'no-store',
        signal,
      });
      if (!res.ok || isHtmlContentType(res)) {
        return {
          playable: [],
          missing: [],
          manifestFound: false,
          error: 'Built-in music manifest (/music/manifest.json) was not found.',
        };
      }
      const raw = (await res.json()) as unknown;
      const storage = getDefaultCacheStorage(fetchFn, explicitStorage);
      await syncManifestCacheVersion(storage, raw);

      const candidates = normalizeBuiltInManifest(raw);
      if (candidates.length === 0) {
        return {
          playable: [],
          missing: [],
          manifestFound: true,
        };
      }

      // Browser UI skips redundant 19-track HEAD probes so opening the library never starves
      // the connection pool; loadBuiltInTrackAsset still strictly rejects 404/HTML on Add.
      if (options.skipHeadProbes) {
        return {
          playable: candidates,
          missing: [],
          manifestFound: true,
        };
      }

      const playable: BuiltInMusicTrack[] = [];
      const missing: MissingBuiltInMusicTrack[] = [];

      const checks = await mapWithConcurrency(
        candidates,
        BUILT_IN_VERIFY_CONCURRENCY,
        async (track) => {
          // Avoid redundant HEAD requests when the track is already safely cached locally
          if (await isBuiltInTrackCached(track, fetchFn, storage)) {
            return { track, status: { available: true } };
          }
          return {
            track,
            status: await verifyBuiltInTrackAvailability(track, fetchFn),
          };
        },
      );

      for (const { track, status } of checks) {
        if (status.available) {
          playable.push(track);
        } else {
          missing.push({
            id: track.id,
            title: track.title,
            filePath: track.filePath,
            reason: status.reason ?? 'Unavailable',
          });
        }
      }

      return {
        playable,
        missing,
        manifestFound: true,
      };
    } catch (err) {
      return {
        playable: [],
        missing: [],
        manifestFound: false,
        error: didTimeout()
          ? 'Timed out loading built-in music library manifest.'
          : err instanceof Error
            ? err.message
            : 'Could not load built-in music library.',
      };
    } finally {
      cleanup();
    }
  };

  if (!canUseSharedCache) {
    return execute();
  }

  const promise = execute().then((result) => {
    if (result.manifestFound && !result.error) {
      cachedManifestResult = result;
    }
    return result;
  }).finally(() => {
    if (inFlightManifestPromise === promise) {
      inFlightManifestPromise = null;
    }
  });
  inFlightManifestPromise = promise;
  return promise;
}

async function readResponseBlobWithProgress(
  res: Response,
  onProgress?: (loadedBytes: number, totalBytes: number) => void,
  onActivity?: () => void,
): Promise<Blob> {
  const mime = res.headers.get('content-type') || 'audio/mpeg';
  const totalBytes = Number.parseInt(res.headers.get('content-length') || '0', 10) || 0;

  if (!onProgress || !res.body || typeof res.body.getReader !== 'function') {
    const blob = await res.blob();
    onActivity?.();
    if (onProgress) onProgress(blob.size, totalBytes || blob.size);
    return blob;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        onActivity?.();
        chunks.push(value);
        loaded += value.byteLength;
        onProgress(loaded, totalBytes);
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  return new Blob(chunks as BlobPart[], { type: mime });
}

function waitWithAbort<T>(
  promise: Promise<T>,
  title: string,
  signal: AbortSignal | undefined,
  onAbort: () => void,
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    onAbort();
    return Promise.reject(new DOMException(`Cancelled loading "${title}".`, 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const handleAbort = () => {
      onAbort();
      reject(new DOMException(`Cancelled loading "${title}".`, 'AbortError'));
    };
    signal.addEventListener('abort', handleAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', handleAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', handleAbort);
        reject(err);
      },
    );
  });
}

/**
 * Loads a built-in MP3/WAV asset using strict cache-first resolution:
 * 1) In-memory LRU File cache (0ms, 0 network requests)
 * 2) Persistent versioned browser Cache Storage (survives refreshes, 0 network requests)
 * 3) Deduplicated static /music/... GET with single-read body + stall watchdog (no res.clone()
 *    backpressure stall), awaited Cache Storage write for instant subsequent adds.
 */
export async function loadBuiltInTrackAsset(
  track: BuiltInMusicTrack,
  fetchFn: FetchLike = fetch,
  options: FetchBuiltInTrackOptions = {},
): Promise<BuiltInTrackAssetResult> {
  if (!isSafeBuiltInMusicPath(track.filePath)) {
    throw new Error(`Invalid built-in track path: ${track.filePath}`);
  }

  if (options.signal?.aborted) {
    throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
  }

  const fileName = track.filePath.split('/').pop() || `${track.id}.mp3`;
  const useMemoryCache = fetchFn === fetch && !options.skipCache;
  if (useMemoryCache) {
    const cachedMem = builtInFileCache.get(track.filePath);
    if (cachedMem && cachedMem.size > 0) {
      // Refresh LRU position
      rememberCachedFile(track.filePath, cachedMem);
      options.onPhase?.('memory');
      options.onProgress?.(cachedMem.size, cachedMem.size);
      return { file: cachedMem, source: 'memory' };
    }
  }

  const cacheKey = encodeBuiltInMusicUrl(track.filePath);
  const storage = options.skipCache ? null : getDefaultCacheStorage(fetchFn, options.cacheStorage);
  const persistentCache = await openBuiltInCache(storage);

  if (persistentCache) {
    try {
      const cachedRes = await matchBuiltInCacheEntry(persistentCache, track.filePath);
      if (cachedRes && isPlausibleAudioResponse(cachedRes)) {
        const blob = await cachedRes.blob();
        if (blob.size > 0) {
          const mimeType =
            track.mimeType || inferAudioMimeType(fileName) || blob.type || 'audio/mpeg';
          const file = new File([blob], fileName, { type: mimeType });
          if (useMemoryCache) {
            rememberCachedFile(track.filePath, file);
          }
          options.onPhase?.('cache');
          options.onProgress?.(file.size, file.size);
          return { file, source: 'cache' };
        }
      }
    } catch {
      // Cache read failed — fall back cleanly to existing static asset URL
    }
  }

  if (options.signal?.aborted) {
    throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
  }

  // Deduplicate concurrent network GETs for the same track (only on real fetch or matching cacheKey)
  const dedupeKey = fetchFn === fetch && !options.skipCache ? track.filePath : null;
  if (dedupeKey) {
    const existing = inFlightAssetLoads.get(dedupeKey);
    if (existing) {
      existing.subscribers += 1;
      options.onPhase?.('network');
      let released = false;
      const release = (aborted: boolean) => {
        if (released) return;
        released = true;
        existing.subscribers = Math.max(0, existing.subscribers - 1);
        if (aborted && existing.subscribers === 0) {
          existing.controller.abort(new DOMException(`Cancelled loading "${track.title}".`, 'AbortError'));
        }
      };
      try {
        return await waitWithAbort(existing.promise, track.title, options.signal, () => release(true));
      } finally {
        release(false);
      }
    }
  }

  const sharedController = new AbortController();
  const timeoutMs = options.timeoutMs ?? BUILT_IN_FETCH_TIMEOUT_MS;
  const maxRetries = Math.max(0, options.retries ?? BUILT_IN_MAX_FETCH_RETRIES);
  const requestUrl = getRequestUrl(track.filePath, fetchFn);
  options.onPhase?.('network');

  const fetchTask = (async (): Promise<BuiltInTrackAssetResult> => {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (sharedController.signal.aborted) {
        throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
      }
      const { signal, cleanup, resetTimeout, didTimeout } = createCombinedSignal(
        timeoutMs,
        sharedController.signal,
      );
      try {
        const res = await fetchFn(requestUrl, {
          cache: fetchFn === fetch ? 'force-cache' : 'no-store',
          signal,
        });
        if (!isPlausibleAudioResponse(res)) {
          throw new Error(
            `Audio file "${track.filePath}" is missing or invalid (HTTP ${res.status}).`,
          );
        }
        // Reset inactivity timer once headers arrive; every received chunk keeps the timer alive
        // so genuinely active streams on slower networks never abort mid-download.
        resetTimeout();
        const blob = await readResponseBlobWithProgress(res, options.onProgress, resetTimeout);
        if (blob.size === 0) {
          throw new Error(`Audio file "${track.filePath}" is empty.`);
        }
        const mimeType = track.mimeType || inferAudioMimeType(fileName) || blob.type || 'audio/mpeg';

        // Store the single already-read Blob cleanly into Cache Storage (no res.clone() stream stall!)
        // and await commit so immediate re-add/refresh hits persistent cache deterministically.
        if (persistentCache && res.status === 200) {
          try {
            const cacheableRes = new Response(blob, {
              status: 200,
              headers: {
                'content-type': mimeType,
                'content-length': String(blob.size),
              },
            });
            await persistentCache.put(cacheKey, cacheableRes);
          } catch {
            // Ignore Cache Storage quota/restriction failures cleanly
          }
        }

        const file = new File([blob], fileName, { type: mimeType });
        if (useMemoryCache) {
          rememberCachedFile(track.filePath, file);
        }
        return { file, source: 'network' };
      } catch (err) {
        if (sharedController.signal.aborted) {
          throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
        }
        if (err instanceof Error && /missing or invalid|is empty|Invalid built-in/i.test(err.message)) {
          throw err;
        }
        lastError = didTimeout()
          ? new Error(`Timed out loading "${track.title}" (${Math.round(timeoutMs / 1000)}s without data). Please retry.`)
          : err instanceof Error
            ? err
            : new Error(`Network error loading "${track.title}".`);
        if (attempt >= maxRetries) {
          throw lastError;
        }
      } finally {
        cleanup();
      }
    }

    throw lastError ?? new Error(`Could not load "${track.title}".`);
  })();

  if (dedupeKey) {
    const entry: InFlightAssetEntry = {
      promise: fetchTask,
      controller: sharedController,
      subscribers: 1,
    };
    inFlightAssetLoads.set(dedupeKey, entry);
    void fetchTask.finally(() => {
      if (inFlightAssetLoads.get(dedupeKey) === entry) {
        inFlightAssetLoads.delete(dedupeKey);
      }
    });

    let released = false;
    const release = (aborted: boolean) => {
      if (released) return;
      released = true;
      entry.subscribers = Math.max(0, entry.subscribers - 1);
      if (aborted && entry.subscribers === 0) {
        sharedController.abort(new DOMException(`Cancelled loading "${track.title}".`, 'AbortError'));
      }
    };
    try {
      return await waitWithAbort(fetchTask, track.title, options.signal, () => release(true));
    } finally {
      release(false);
    }
  }

  return waitWithAbort(fetchTask, track.title, options.signal, () => {
    sharedController.abort(new DOMException(`Cancelled loading "${track.title}".`, 'AbortError'));
  });
}

/**
 * Fetches a verified built-in MP3/WAV asset and returns a browser File compatible
 * with AudioStudioEngine.decodeFileStandalone. Reuses memory and persistent Cache Storage.
 */
export async function fetchBuiltInTrackAsFile(
  track: BuiltInMusicTrack,
  fetchFn: FetchLike = fetch,
  options: FetchBuiltInTrackOptions = {},
): Promise<File> {
  const { file } = await loadBuiltInTrackAsset(track, fetchFn, options);
  return file;
}
