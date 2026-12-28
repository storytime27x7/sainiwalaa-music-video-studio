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

export interface FetchBuiltInTrackOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  retries?: number;
  skipCache?: boolean;
  onProgress?: (loadedBytes: number, totalBytes: number) => void;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const AUDIO_EXT_RE = /\.(mp3|wav|m4a)$/i;
const builtInFileCache = new Map<string, File>();

export function clearBuiltInFileCache(): void {
  builtInFileCache.clear();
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
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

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

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort(new DOMException(`Timed out after ${timeoutMs}ms`, 'TimeoutError'));
        }, timeoutMs)
      : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timer !== null) clearTimeout(timer);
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
 * Loads /music/manifest.json, validates entries, and verifies file reachability with bounded
 * concurrency so opening the library never starves browser connections during Add to Video.
 */
export async function loadBuiltInMusicManifest(
  fetchFn: FetchLike = fetch,
): Promise<BuiltInMusicManifestResult> {
  const { signal, cleanup, didTimeout } = createCombinedSignal(10_000);
  try {
    const res = await fetchFn(BUILT_IN_MUSIC_MANIFEST_URL, {
      cache: 'no-store',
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
    const candidates = normalizeBuiltInManifest(raw);
    if (candidates.length === 0) {
      return {
        playable: [],
        missing: [],
        manifestFound: true,
      };
    }

    const playable: BuiltInMusicTrack[] = [];
    const missing: MissingBuiltInMusicTrack[] = [];

    const checks = await mapWithConcurrency(
      candidates,
      BUILT_IN_VERIFY_CONCURRENCY,
      async (track) => ({
        track,
        status: await verifyBuiltInTrackAvailability(track, fetchFn),
      }),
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
}

async function readResponseBlobWithProgress(
  res: Response,
  onProgress?: (loadedBytes: number, totalBytes: number) => void,
): Promise<Blob> {
  const mime = res.headers.get('content-type') || 'audio/mpeg';
  const totalBytes = Number.parseInt(res.headers.get('content-length') || '0', 10) || 0;

  if (!onProgress || !res.body || typeof res.body.getReader !== 'function') {
    const blob = await res.blob();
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

/**
 * Fetches a verified built-in MP3/WAV asset and returns a browser File compatible
 * with AudioStudioEngine.decodeFileStandalone and IndexedDB persistence.
 * Enforces timeout, abort signal, bounded retry, streaming progress, and LRU File caching.
 */
export async function fetchBuiltInTrackAsFile(
  track: BuiltInMusicTrack,
  fetchFn: FetchLike = fetch,
  options: FetchBuiltInTrackOptions = {},
): Promise<File> {
  if (!isSafeBuiltInMusicPath(track.filePath)) {
    throw new Error(`Invalid built-in track path: ${track.filePath}`);
  }

  const useCache = fetchFn === fetch && !options.skipCache;
  if (useCache) {
    const cached = builtInFileCache.get(track.filePath);
    if (cached && cached.size > 0) {
      options.onProgress?.(cached.size, cached.size);
      return cached;
    }
  }

  const timeoutMs = options.timeoutMs ?? BUILT_IN_FETCH_TIMEOUT_MS;
  const maxRetries = Math.max(0, options.retries ?? BUILT_IN_MAX_FETCH_RETRIES);
  const requestUrl = getRequestUrl(track.filePath, fetchFn);

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
    }
    const { signal, cleanup, didTimeout } = createCombinedSignal(timeoutMs, options.signal);
    try {
      const res = await fetchFn(requestUrl, {
        cache: fetchFn === fetch ? 'default' : 'no-store',
        signal,
      });
      if (!isPlausibleAudioResponse(res)) {
        throw new Error(
          `Audio file "${track.filePath}" is missing or invalid (HTTP ${res.status}).`,
        );
      }
      const blob = await readResponseBlobWithProgress(res, options.onProgress);
      if (blob.size === 0) {
        throw new Error(`Audio file "${track.filePath}" is empty.`);
      }
      const fileName = track.filePath.split('/').pop() || `${track.id}.mp3`;
      const mimeType = track.mimeType || inferAudioMimeType(fileName) || blob.type || 'audio/mpeg';
      const file = new File([blob], fileName, { type: mimeType });
      if (useCache) {
        rememberCachedFile(track.filePath, file);
      }
      return file;
    } catch (err) {
      // Never retry caller-initiated cancellations or deterministic HTTP/empty errors
      if (options.signal?.aborted) {
        throw new DOMException(`Cancelled loading "${track.title}".`, 'AbortError');
      }
      if (err instanceof Error && /missing or invalid|is empty|Invalid built-in/i.test(err.message)) {
        throw err;
      }
      lastError = didTimeout()
        ? new Error(`Timed out downloading "${track.title}" (${Math.round(timeoutMs / 1000)}s). Please retry.`)
        : err instanceof Error
          ? err
          : new Error(`Network error downloading "${track.title}".`);
      if (attempt >= maxRetries) {
        throw lastError;
      }
    } finally {
      cleanup();
    }
  }

  throw lastError ?? new Error(`Could not download "${track.title}".`);
}
