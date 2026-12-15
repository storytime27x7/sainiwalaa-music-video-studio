const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAG_RE = /<\/?[^>]+(>|$)/g;

export const FILE_LIMITS = {
  AUDIO_MAX_BYTES: 150 * 1024 * 1024, // 150 MB
  IMAGE_MAX_BYTES: 20 * 1024 * 1024, // 20 MB
  VIDEO_BG_MAX_BYTES: 120 * 1024 * 1024, // 120 MB
  SRT_MAX_BYTES: 2 * 1024 * 1024, // 2 MB
  PROJECT_JSON_MAX_BYTES: 10 * 1024 * 1024, // 10 MB
  YOUTUBE_MP4_MAX_BYTES: 2 * 1024 * 1024 * 1024, // 2 GB browser upload practical limit
};

export function sanitizeText(input: string, maxLength = 200): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAG_RE, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultilineText(input: string, maxLength = 5000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAG_RE, '')
    .replace(/\r\n/g, '\n')
    .slice(0, maxLength);
}

export function sanitizeTags(raw: string, maxTags = 30): string[] {
  if (typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(',')) {
    const clean = sanitizeText(part, 40).replace(/[#<>]/g, '');
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      tags.push(clean);
      if (tags.length >= maxTags) break;
    }
  }
  return tags;
}

export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('blob:')) return true;
  if (trimmed.startsWith('data:image/png;base64,')) return true;
  if (trimmed.startsWith('data:image/jpeg;base64,')) return true;
  if (trimmed.startsWith('data:image/webp;base64,')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAudioFile(file: { name: string; type: string; size: number }): FileValidationResult {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const allowedExt = ['mp3', 'wav', 'wave'];
  const allowedMime = [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/wave',
    'audio/x-wav',
    'audio/vnd.wave',
  ];
  if (!allowedExt.includes(ext) && !allowedMime.includes(file.type.toLowerCase())) {
    return { valid: false, error: 'Unsupported audio format. Please upload an MP3 or WAV file.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected audio file is empty.' };
  }
  if (file.size > FILE_LIMITS.AUDIO_MAX_BYTES) {
    return { valid: false, error: 'Audio file exceeds the 150 MB browser memory limit.' };
  }
  return { valid: true };
}

export function validateImageFile(file: { name: string; type: string; size: number }): FileValidationResult {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const allowedExt = ['png', 'jpg', 'jpeg', 'webp'];
  const allowedMime = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedExt.includes(ext) && !allowedMime.includes(file.type.toLowerCase())) {
    return { valid: false, error: 'Unsupported image format. Use PNG, JPG, or WebP.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Image file is empty.' };
  }
  if (file.size > FILE_LIMITS.IMAGE_MAX_BYTES) {
    return { valid: false, error: 'Image exceeds the 20 MB limit.' };
  }
  return { valid: true };
}

export function validateVideoBgFile(file: { name: string; type: string; size: number }): FileValidationResult {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const allowedExt = ['mp4', 'webm', 'mov'];
  const allowedMime = ['video/mp4', 'video/webm', 'video/quicktime'];
  if (!allowedExt.includes(ext) && !allowedMime.includes(file.type.toLowerCase())) {
    return { valid: false, error: 'Unsupported background video format. Use MP4 or WebM.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Video file is empty.' };
  }
  if (file.size > FILE_LIMITS.VIDEO_BG_MAX_BYTES) {
    return { valid: false, error: 'Background video exceeds the 120 MB browser limit.' };
  }
  return { valid: true };
}

export function validateExportMp4File(file: { name: string; type: string; size: number }): FileValidationResult {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (ext !== 'mp4' && file.type.toLowerCase() !== 'video/mp4') {
    return { valid: false, error: 'Only MP4 video files can be uploaded to YouTube from this studio.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Video file is empty.' };
  }
  if (file.size > FILE_LIMITS.YOUTUBE_MP4_MAX_BYTES) {
    return { valid: false, error: 'Video file exceeds 2 GB browser upload limit.' };
  }
  return { valid: true };
}

export function sanitizeHashtags(raw: string, maxHashtags = 15): string[] {
  if (typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const hashtags: string[] = [];
  for (const token of raw.split(/[\s,]+/)) {
    const cleaned = sanitizeText(token, 40)
      .replace(/^#+/, '')
      .replace(/[^a-zA-Z0-9_\u0900-\u097F]/g, '');
    if (cleaned) {
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        hashtags.push(`#${cleaned}`);
        if (hashtags.length >= maxHashtags) break;
      }
    }
  }
  return hashtags;
}

export function validateSubtitleFile(file: { name: string; type: string; size: number }): FileValidationResult {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const allowedExt = ['srt', 'vtt'];
  const mime = file.type.toLowerCase();
  const allowedMime = ['text/vtt', 'text/plain', 'application/x-subrip', 'text/srt', ''];
  if (!allowedExt.includes(ext) && (!mime || !allowedMime.includes(mime))) {
    return { valid: false, error: 'Unsupported subtitle file. Please upload a .srt or .vtt file.' };
  }
  if (!allowedExt.includes(ext)) {
    return { valid: false, error: 'Subtitle file must have a .srt or .vtt extension.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected subtitle file is empty.' };
  }
  if (file.size > FILE_LIMITS.SRT_MAX_BYTES) {
    return { valid: false, error: 'Subtitle file exceeds the 2 MB limit.' };
  }
  return { valid: true };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value.toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
}
