import {
  MAX_LIBRARY_SONGS,
  SONG_CATEGORIES,
  type LibrarySong,
  type SongCategory,
  type YouTubeUploadHistoryItem,
} from '../types/studio';
import { sanitizeText } from './security';

const LIBRARY_STORAGE_KEY = 'sainiwalaa_music_library_v1';
const YOUTUBE_HISTORY_KEY = 'sainiwalaa_youtube_history_v1';

export const LIBRARY_LIMIT_ERROR_MSG =
  'आपकी Music Library में 5 गाने पूरे हो चुके हैं। नया गाना जोड़ने के लिए पहले कोई पुराना गाना Remove या Delete करें।';

export function isValidSongCategory(cat: string): cat is SongCategory {
  return (SONG_CATEGORIES as string[]).includes(cat);
}

export function loadMusicLibrary(): LibrarySong[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string')
      .slice(0, MAX_LIBRARY_SONGS);
  } catch {
    return [];
  }
}

export function saveMusicLibrary(songs: LibrarySong[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      LIBRARY_STORAGE_KEY,
      JSON.stringify(songs.slice(0, MAX_LIBRARY_SONGS)),
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function canAddSongToLibrary(
  existingSongs: LibrarySong[],
  fingerprint: string,
): { allowed: boolean; reason?: string } {
  if (existingSongs.length >= MAX_LIBRARY_SONGS) {
    return { allowed: false, reason: LIBRARY_LIMIT_ERROR_MSG };
  }
  const dup = existingSongs.find((s) => s.fingerprint === fingerprint);
  if (dup) {
    return {
      allowed: false,
      reason: `Duplicate upload blocked: "${dup.name}" (${dup.fileName}) already exists in your Music Library.`,
    };
  }
  return { allowed: true };
}

export function addSongToLibraryList(
  existingSongs: LibrarySong[],
  newSong: Omit<LibrarySong, 'name' | 'singer' | 'category'> & {
    name: string;
    singer: string;
    category: SongCategory;
  },
): { songs: LibrarySong[]; error?: string } {
  const guard = canAddSongToLibrary(existingSongs, newSong.fingerprint);
  if (!guard.allowed) {
    return { songs: existingSongs, error: guard.reason };
  }
  const sanitized: LibrarySong = {
    ...newSong,
    name: sanitizeText(newSong.name, 100) || newSong.fileName,
    singer: sanitizeText(newSong.singer, 80) || 'Independent Artist',
    category: isValidSongCategory(newSong.category) ? newSong.category : 'Other Music',
  };
  return { songs: [sanitized, ...existingSongs] };
}

export function updateSongInLibraryList(
  existingSongs: LibrarySong[],
  songId: string,
  updates: { name: string; singer: string; category: SongCategory },
): LibrarySong[] {
  return existingSongs.map((s) =>
    s.id === songId
      ? {
          ...s,
          name: sanitizeText(updates.name, 100) || s.name,
          singer: sanitizeText(updates.singer, 80) || 'Independent Artist',
          category: isValidSongCategory(updates.category) ? updates.category : s.category,
        }
      : s,
  );
}

export function removeSongFromLibraryList(
  existingSongs: LibrarySong[],
  songId: string,
): { songs: LibrarySong[]; removed: LibrarySong | null } {
  const target = existingSongs.find((s) => s.id === songId) ?? null;
  return {
    songs: existingSongs.filter((s) => s.id !== songId),
    removed: target,
  };
}

function sanitizeHistoryItem(raw: YouTubeUploadHistoryItem): YouTubeUploadHistoryItem {
  const safeVideoId = sanitizeText(raw.videoId, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  const rawUrl = sanitizeText(raw.videoUrl, 200);
  let safeVideoUrl = safeVideoId ? `https://youtu.be/${safeVideoId}` : 'https://www.youtube.com';
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'youtu.be' || parsed.hostname.endsWith('.youtube.com') || parsed.hostname === 'youtube.com')
    ) {
      safeVideoUrl = parsed.toString();
    }
  } catch {
    // fallback to safe https://youtu.be/<id>
  }

  return {
    id: sanitizeText(raw.id, 80) || `yt_${Date.now()}`,
    title: sanitizeText(raw.title, 120) || 'Untitled Video',
    videoId: safeVideoId,
    videoUrl: safeVideoUrl,
    channelTitle: raw.channelTitle ? sanitizeText(raw.channelTitle, 120) : null,
    channelId: raw.channelId ? sanitizeText(raw.channelId, 80) : null,
    privacyStatus:
      raw.privacyStatus === 'public' || raw.privacyStatus === 'unlisted'
        ? raw.privacyStatus
        : 'private',
    categoryId: /^\d+$/.test(String(raw.categoryId)) ? String(raw.categoryId) : '10',
    language: raw.language ? sanitizeText(raw.language, 16) : undefined,
    madeForKids: Boolean(raw.madeForKids),
    captionUploaded: Boolean(raw.captionUploaded),
    fileName: sanitizeText(raw.fileName, 160) || 'video.mp4',
    fileSize: Number.isFinite(raw.fileSize) && raw.fileSize >= 0 ? raw.fileSize : 0,
    uploadedAt: sanitizeText(raw.uploadedAt, 64) || new Date().toISOString(),
  };
}

export function loadYouTubeHistory(): YouTubeUploadHistoryItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(YOUTUBE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.videoId === 'string' && typeof x.videoUrl === 'string')
      .map((x) => sanitizeHistoryItem(x as YouTubeUploadHistoryItem));
  } catch {
    return [];
  }
}

export function appendYouTubeHistoryItem(
  item: YouTubeUploadHistoryItem,
): YouTubeUploadHistoryItem[] {
  const safeItem = sanitizeHistoryItem(item);
  const existing = loadYouTubeHistory();
  const next = [safeItem, ...existing].slice(0, 30);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(YOUTUBE_HISTORY_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function updateYouTubeHistoryItemCaptionStatus(
  videoId: string,
  captionUploaded: boolean,
): YouTubeUploadHistoryItem[] {
  const existing = loadYouTubeHistory();
  const next = existing.map((item) =>
    item.videoId === videoId ? { ...item, captionUploaded } : item,
  );
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(YOUTUBE_HISTORY_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function clearYouTubeHistory(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(YOUTUBE_HISTORY_KEY);
    }
  } catch {
    // ignore
  }
}
