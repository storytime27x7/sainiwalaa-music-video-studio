import type { StudioProject, YouTubeAuthState } from '../types/studio';
import {
  sanitizeHashtags,
  sanitizeMultilineText,
  sanitizeTags,
  sanitizeText,
} from './security';

export interface YouTubeUploadMetadata {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  categoryId: string;
  defaultLanguage?: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  madeForKids: boolean;
}

export interface YouTubeSubtitlePayload {
  content: string;
  format: 'srt' | 'vtt';
  language: string;
  name?: string;
}

export interface YouTubeUploadProgressInfo {
  percent: number;
  stage: string;
  bytesUploaded?: number;
  totalBytes?: number;
  speedBytesPerSec?: number;
  etaSeconds?: number | null;
}

export interface YouTubeUploadResult {
  videoId: string;
  videoUrl: string;
  channelId: string | null;
  channelTitle: string | null;
  thumbnailUploaded: boolean;
  thumbnailWarning?: string;
  captionUploaded: boolean;
  captionStatus: 'none' | 'uploaded' | 'failed' | 'permission-required';
  captionTrackId?: string;
  captionTrackName?: string;
  captionWarning?: string;
}

/** 4 MiB chunk size (exact multiple of YouTube's required 256 KiB alignment). */
export const DEFAULT_RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;
const YOUTUBE_MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024;

/**
 * Minimum required OAuth 2.0 scope for uploading videos via YouTube Data API v3.
 * Never request broader read/delete/manage scopes at sign-in.
 */
export const YOUTUBE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube.upload';

/**
 * Additional scope requested transparently ONLY when the user attaches and chooses
 * to upload SRT/VTT caption tracks via YouTube captions.insert API.
 */
export const YOUTUBE_CAPTIONS_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';

export const AUTHORIZED_PRODUCTION_ORIGIN = 'https://sainiwalaa-music-video-studio.web.app';
export const AUTHORIZED_LOCAL_ORIGIN = 'http://localhost:3000';

export const YOUTUBE_CATEGORIES = [
  { id: '10', label: 'Music' },
  { id: '24', label: 'Entertainment' },
  { id: '22', label: 'People & Blogs' },
  { id: '1', label: 'Film & Animation' },
  { id: '27', label: 'Education' },
  { id: '26', label: 'Howto & Style' },
  { id: '25', label: 'News & Politics' },
  { id: '29', label: 'Nonprofits & Activism' },
];

export const YOUTUBE_LANGUAGES = [
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'en', label: 'English' },
  { code: 'pa', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
  { code: 'gu', label: 'Gujarati (ગુજરાતી)' },
  { code: 'ur', label: 'Urdu (اردو)' },
  { code: 'es', label: 'Spanish' },
  { code: 'ar', label: 'Arabic' },
  { code: '', label: 'Not specified' },
];

let gsiScriptPromise: Promise<void> | null = null;

export class YouTubeApiError extends Error {
  status?: number;
  reason?: string;
  isAuthExpired: boolean;
  isQuotaError: boolean;
  isPermissionError: boolean;
  isNotFound: boolean;
  isSessionExpired: boolean;

  constructor(
    message: string,
    opts?: {
      status?: number;
      reason?: string;
      isAuthExpired?: boolean;
      isQuotaError?: boolean;
      isPermissionError?: boolean;
      isNotFound?: boolean;
      isSessionExpired?: boolean;
    },
  ) {
    super(message);
    this.name = 'YouTubeApiError';
    this.status = opts?.status;
    this.reason = opts?.reason;
    this.isAuthExpired = Boolean(opts?.isAuthExpired);
    this.isQuotaError = Boolean(opts?.isQuotaError);
    this.isPermissionError = Boolean(opts?.isPermissionError);
    this.isNotFound = Boolean(opts?.isNotFound);
    this.isSessionExpired = Boolean(opts?.isSessionExpired);
  }
}

export function validateGoogleClientId(raw: string): {
  valid: boolean;
  clientId: string;
  error?: string;
} {
  const clientId = raw.trim();
  if (!clientId) {
    return {
      valid: false,
      clientId: '',
      error:
        'Google OAuth Web Client ID is missing. Set VITE_GOOGLE_CLIENT_ID in .env or enter your public Web Client ID in Studio Settings.',
    };
  }
  if (/^GOCSPX-/i.test(clientId) || /client_secret/i.test(clientId)) {
    return {
      valid: false,
      clientId: '',
      error:
        'OAuth Client Secret detected. Never place GOOGLE_CLIENT_SECRET in browser code, Vite variables, or Studio Settings. Paste only the public Web Client ID ending in .apps.googleusercontent.com.',
    };
  }
  if (!/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/i.test(clientId)) {
    return {
      valid: false,
      clientId,
      error:
        'Invalid Google OAuth Web Client ID format. Expected a public Web Client ID ending with .apps.googleusercontent.com.',
    };
  }
  return { valid: true, clientId };
}

export function hasScope(grantedScope: string | undefined, requiredScope: string): boolean {
  if (!grantedScope || !requiredScope) return false;
  return grantedScope
    .split(/\s+/)
    .map((s) => s.trim())
    .includes(requiredScope);
}

export function hasCaptionsScope(grantedScope: string | undefined): boolean {
  return hasScope(grantedScope, YOUTUBE_CAPTIONS_SCOPE);
}

export function isTokenExpired(expiresAt: number | null, bufferMs = 15_000): boolean {
  if (!expiresAt || !Number.isFinite(expiresAt)) return true;
  return Date.now() + bufferMs >= expiresAt;
}

export function getRemainingTokenSeconds(expiresAt: number | null): number {
  if (!expiresAt || !Number.isFinite(expiresAt)) return 0;
  return Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
}

export function formatGoogleOAuthError(err: {
  error?: string;
  error_description?: string;
  type?: string;
  message?: string;
}): string {
  const code = (err.error || err.type || '').toLowerCase();
  const detail = err.error_description || err.message || '';

  if (code === 'access_denied') {
    return (
      'Google authorization was denied. If this OAuth app is unverified or in Testing mode, add your Google account under Test Users in Google Cloud Console (OAuth consent screen) and allow the requested YouTube permission.'
    );
  }
  if (code === 'popup_closed' || code === 'popup_closed_by_user') {
    return 'Google sign-in popup was closed before authorization completed. Click Connect YouTube Channel to try again.';
  }
  if (code === 'popup_failed_to_open') {
    return 'Browser blocked the Google sign-in popup window. Allow popups for this site and try again.';
  }
  if (code === 'invalid_client' || code === 'unauthorized_client' || /origin/i.test(detail)) {
    return `OAuth Web Client rejected this origin. Verify VITE_GOOGLE_CLIENT_ID matches "SAINIWALAA Music Video Studio Web Client" and Authorized JavaScript Origins includes ${AUTHORIZED_PRODUCTION_ORIGIN} and ${AUTHORIZED_LOCAL_ORIGIN}.`;
  }
  if (code === 'admin_policy_enforced') {
    return 'Google Workspace administrator policy blocked this OAuth app. Use an authorized Google account or request admin approval.';
  }
  return detail || (code ? `Google OAuth error (${code}).` : 'Google authorization failed.');
}

export function parseYouTubeApiError(status: number, bodyText: string): YouTubeApiError {
  let reason = '';
  let apiMessage = '';
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: {
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };
    reason = sanitizeText(parsed.error?.errors?.[0]?.reason || '', 64);
    apiMessage = sanitizeText(parsed.error?.message || parsed.error?.errors?.[0]?.message || '', 220);
  } catch {
    apiMessage = sanitizeText(bodyText, 220);
  }

  // Strip any accidental bearer/token strings from surfaced error text
  apiMessage = apiMessage.replace(/ya29\.[a-zA-Z0-9_-]+/g, '[redacted]');

  const normalizedReason = reason.toLowerCase();

  if (
    status === 401 ||
    normalizedReason === 'autherror' ||
    normalizedReason === 'invalidcredentials'
  ) {
    return new YouTubeApiError(
      'Your Google OAuth session has expired or is invalid. Reconnect your YouTube channel and click Retry Upload.',
      { status, reason, isAuthExpired: true },
    );
  }

  if (
    status === 429 ||
    normalizedReason === 'quotaexceeded' ||
    normalizedReason === 'dailylimitexceeded' ||
    normalizedReason === 'ratelimitexceeded' ||
    normalizedReason === 'uploadlimitexceeded' ||
    normalizedReason === 'toomanyrequests'
  ) {
    return new YouTubeApiError(
      `YouTube Data API v3 rate or quota limit reached (${status}${reason ? `: ${reason}` : ''}). Wait briefly or check daily quota in Google Cloud Console before retrying.`,
      { status, reason, isQuotaError: true },
    );
  }

  if (status === 403 && normalizedReason === 'accessnotconfigured') {
    return new YouTubeApiError(
      'YouTube Data API v3 is not enabled for Google Cloud project 624065254021 (sainiwalaa-music-video-studio). Enable YouTube Data API v3 in Google Cloud Console and retry.',
      { status, reason, isPermissionError: true },
    );
  }

  if (
    status === 403 &&
    (normalizedReason === 'youtubesignuprequired' || normalizedReason === 'youtubechannelnotfound')
  ) {
    return new YouTubeApiError(
      'This Google account does not have an active YouTube channel yet. Create a YouTube channel on the signed-in account and reconnect.',
      { status, reason, isPermissionError: true },
    );
  }

  if (
    status === 403 &&
    (normalizedReason === 'insufficientpermissions' ||
      normalizedReason === 'forbidden' ||
      /scope|permission/i.test(apiMessage))
  ) {
    return new YouTubeApiError(
      'Missing required YouTube OAuth permission. Reconnect your Google account and approve the requested permission, or ensure your account is added as a Test User if the OAuth consent screen is in Testing mode.',
      { status, reason, isPermissionError: true },
    );
  }

  if (status === 403) {
    return new YouTubeApiError(
      `YouTube API denied the request (403${reason ? `: ${reason}` : ''}). ${apiMessage || 'Check YouTube Data API v3 permissions, OAuth Testing-mode test users, and channel eligibility.'}`,
      { status, reason, isPermissionError: true },
    );
  }

  if (status === 404 || normalizedReason === 'notfound' || normalizedReason === 'videonotfound') {
    return new YouTubeApiError(
      `YouTube upload session or video resource was not found (404${reason ? `: ${reason}` : ''}). ${apiMessage || 'Click Retry Upload to initialize a fresh resumable upload session.'}`,
      { status, reason, isNotFound: true, isSessionExpired: true },
    );
  }

  if (status === 410) {
    return new YouTubeApiError(
      'The previous resumable upload session expired (410 Gone). Click Retry Upload to start a new session.',
      { status, reason, isSessionExpired: true },
    );
  }

  if (status === 415 || normalizedReason === 'unsupportedmediatype') {
    return new YouTubeApiError(
      `Unsupported media format (${status}${reason ? `: ${reason}` : ''}). Upload a standard H.264/AAC MP4 video or .srt/.vtt subtitle track.`,
      { status, reason },
    );
  }

  if (status === 400 || status === 413) {
    return new YouTubeApiError(
      `YouTube rejected the metadata or payload (${status}${reason ? `: ${reason}` : ''}): ${apiMessage || 'Verify video title, language, category, subtitle format, and MP4 file.'}`,
      { status, reason },
    );
  }

  return new YouTubeApiError(
    `YouTube API error (${status}${reason ? `: ${reason}` : ''}): ${apiMessage || 'Unexpected response from YouTube service.'}`,
    { status, reason },
  );
}

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }
  const win = window as unknown as { google?: { accounts?: { oauth2?: unknown } } };
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(
        new Error(
          'Failed to load Google Identity Services script (accounts.google.com/gsi/client). Check internet connectivity or content blockers.',
        ),
      );
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export async function connectYouTubeChannel(
  clientId: string,
  opts?: {
    prompt?: string;
    includeCaptionsScope?: boolean;
  },
): Promise<YouTubeAuthState> {
  const check = validateGoogleClientId(clientId);
  if (!check.valid) {
    throw new Error(check.error);
  }

  await loadGoogleIdentityScript();

  const win = window as unknown as {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            include_granted_scopes?: boolean;
            callback: (resp: {
              access_token?: string;
              expires_in?: number;
              scope?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  };

  if (!win.google?.accounts?.oauth2) {
    throw new Error('Google OAuth 2.0 client could not be initialized.');
  }

  const requestedScope = opts?.includeCaptionsScope
    ? `${YOUTUBE_UPLOAD_SCOPE} ${YOUTUBE_CAPTIONS_SCOPE}`
    : YOUTUBE_UPLOAD_SCOPE;

  const tokenResp = await new Promise<{ access_token: string; expires_in: number; scope: string }>(
    (resolve, reject) => {
      const tokenClient = win.google!.accounts!.oauth2!.initTokenClient({
        client_id: check.clientId,
        scope: requestedScope,
        include_granted_scopes: Boolean(opts?.includeCaptionsScope),
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(
              new Error(
                formatGoogleOAuthError({
                  error: resp.error,
                  error_description: resp.error_description,
                }),
              ),
            );
            return;
          }
          const granted = resp.scope || requestedScope;
          if (!hasScope(granted, YOUTUBE_UPLOAD_SCOPE)) {
            reject(
              new Error(
                'YouTube upload permission was not granted. Please check the YouTube upload box on the Google consent screen.',
              ),
            );
            return;
          }
          resolve({
            access_token: resp.access_token,
            expires_in: resp.expires_in || 3600,
            scope: granted,
          });
        },
        error_callback: (err) => {
          reject(
            new Error(
              formatGoogleOAuthError({
                type: err.type,
                message: err.message,
              }),
            ),
          );
        },
      });
      // Use select_account consent so each user/visitor can pick their own Google/YouTube account
      tokenClient.requestAccessToken({
        prompt: opts?.prompt ?? 'select_account consent',
      });
    },
  );

  const now = Date.now();
  const captionsReady = hasCaptionsScope(tokenResp.scope);
  const channelSummary = await fetchAuthorizedChannelSummary(tokenResp.access_token, tokenResp.scope);
  return {
    accessToken: tokenResp.access_token,
    expiresAt: now + tokenResp.expires_in * 1000,
    channelTitle:
      channelSummary?.channelTitle ||
      (captionsReady
        ? 'Authorized YouTube Account (Upload + Captions)'
        : 'Authorized YouTube Account (Upload Scope)'),
    channelId: channelSummary?.channelId ?? null,
    scope: tokenResp.scope,
    authorizedAt: now,
  };
}

/**
 * Fetches channel title & ID using channels.list?mine=true ONLY when youtube.force-ssl
 * (captions scope) is already granted, keeping default login strictly minimum-scope (youtube.upload).
 */
export async function fetchAuthorizedChannelSummary(
  accessToken: string,
  grantedScope?: string,
): Promise<{ channelId: string | null; channelTitle: string | null } | null> {
  if (!accessToken || !hasCaptionsScope(grantedScope)) {
    return null;
  }
  try {
    const resp = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json().catch(() => ({}))) as {
      items?: Array<{ id?: string; snippet?: { title?: string } }>;
    };
    const first = data.items?.[0];
    if (!first) return null;
    return {
      channelId: first.id ?? null,
      channelTitle: first.snippet?.title ? sanitizeText(first.snippet.title, 120) : null,
    };
  } catch {
    return null;
  }
}

export function disconnectYouTubeChannel(accessToken: string | null): void {
  if (!accessToken || typeof window === 'undefined') return;
  const win = window as unknown as {
    google?: { accounts?: { oauth2?: { revoke: (token: string, cb?: () => void) => void } } };
  };
  try {
    win.google?.accounts?.oauth2?.revoke(accessToken);
  } catch {
    // Access token is still dropped from in-memory state immediately
  }
}

export function buildYouTubeDescriptionWithHashtags(
  description: string,
  hashtags: string[],
): string {
  const cleanDesc = sanitizeMultilineText(description, 5000).trim();
  if (!hashtags || hashtags.length === 0) return cleanDesc;

  const existingLower = cleanDesc.toLowerCase();
  const missing = hashtags.filter((tag) => !existingLower.includes(tag.toLowerCase()));
  if (missing.length === 0) return cleanDesc;

  const footer = missing.join(' ');
  const combined = cleanDesc ? `${cleanDesc}\n\n${footer}` : footer;
  return combined.slice(0, 5000);
}

export function sanitizeYouTubeMetadata(raw: {
  title: string;
  description: string;
  tagsInput: string;
  hashtagsInput?: string;
  categoryId: string;
  defaultLanguage?: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  madeForKids?: boolean;
}): YouTubeUploadMetadata {
  const title = sanitizeText(raw.title, 100);
  if (!title) {
    throw new Error('Video title is required before uploading to YouTube.');
  }
  const hashtags = sanitizeHashtags(raw.hashtagsInput ?? '', 15);
  const description = buildYouTubeDescriptionWithHashtags(raw.description, hashtags);
  const rawTags = sanitizeTags(raw.tagsInput, 30);
  // YouTube Data API v3 rejects videos.insert if total combined tag length exceeds 500 characters
  const tags: string[] = [];
  let totalTagChars = 0;
  for (const tag of rawTags) {
    const addedLen = tag.length + (tags.length > 0 ? 1 : 0);
    if (totalTagChars + addedLen > 480) break;
    tags.push(tag);
    totalTagChars += addedLen;
  }
  const categoryId = /^\d+$/.test(raw.categoryId) ? raw.categoryId : '10'; // 10 = Music
  const defaultLanguage = raw.defaultLanguage
    ? sanitizeText(raw.defaultLanguage, 12).replace(/[^a-zA-Z-]/g, '')
    : '';
  const privacyStatus: 'private' | 'unlisted' | 'public' =
    raw.privacyStatus === 'public' || raw.privacyStatus === 'unlisted'
      ? raw.privacyStatus
      : 'private';

  return {
    title,
    description,
    tags,
    hashtags,
    categoryId,
    defaultLanguage: defaultLanguage || undefined,
    privacyStatus,
    madeForKids: Boolean(raw.madeForKids),
  };
}

/**
 * Generates editable YouTube title, description, tags, and hashtags from the active studio project.
 * Suggestions are returned for review/editing and are never auto-published.
 */
export function generateYouTubeMetadataSuggestions(input: {
  project: StudioProject;
  currentTitle?: string;
  categoryId?: string;
  language?: string;
}): {
  title: string;
  description: string;
  tagsInput: string;
  hashtagsInput: string;
} {
  const { project, currentTitle, categoryId = '10', language = 'hi' } = input;
  const baseTitle = sanitizeText(
    currentTitle || project.textOverlay.title || project.name || 'Music Video',
    72,
  );
  const artist = sanitizeText(project.textOverlay.artist || 'Independent Artist', 50);
  const album = sanitizeText(project.textOverlay.album || '', 60);
  const subtitleLabel = sanitizeText(project.textOverlay.subtitle || '', 60);

  const isShorts = project.format === 'shorts';
  const suggestedTitle = sanitizeText(
    `${baseTitle}${artist && !baseTitle.toLowerCase().includes(artist.toLowerCase()) ? ` - ${artist}` : ''}${isShorts ? ' #Shorts' : ' | Official Music Video'}`,
    100,
  );

  const lines: string[] = [
    `${baseTitle}${artist ? ` — ${artist}` : ''}`,
    subtitleLabel || 'Official Studio Music Video',
  ];
  if (album) lines.push(`Album / Session: ${album}`);
  lines.push('');

  // Include brief non-timestamped lyric preview when lyrics exist (kept separate from SRT/VTT caption tracks)
  if (project.captions && project.captions.length > 0) {
    const previewLines = project.captions
      .slice(0, 2)
      .map((c) => sanitizeText(c.text.replace(/\n+/g, ' / '), 90))
      .filter(Boolean);
    if (previewLines.length > 0) {
      lines.push('Lyrics Preview:');
      lines.push(...previewLines);
      lines.push('');
    }
  }

  lines.push('Audio Visualizer & Video produced with SAINIWALAA Music Video Studio.');
  const suggestedDescription = sanitizeMultilineText(lines.join('\n'), 4700);

  const lowerAll = `${baseTitle} ${artist} ${album} ${subtitleLabel}`.toLowerCase();
  const tagCandidates: string[] = [
    baseTitle,
    artist,
    `${baseTitle} song`,
    `${baseTitle} music video`,
    'music video',
    'official audio',
    'audio visualizer',
    'sainiwalaa studio',
  ];
  if (album) tagCandidates.push(album);
  if (language === 'hi') tagCandidates.push('hindi song', 'hindi music');
  if (language === 'pa') tagCandidates.push('punjabi song');
  if (categoryId === '10') tagCandidates.push('new music', 'music release');
  if (isShorts) tagCandidates.push('youtube shorts', 'music shorts');
  if (/bhajan|aarti|mantra|devotional|shiva|ram|krishna/i.test(lowerAll)) {
    tagCandidates.push('bhajan', 'devotional song');
  }
  if (/desh|bharat|india|tiranga|vande|patriotic/i.test(lowerAll)) {
    tagCandidates.push('desh bhakti song', 'patriotic song');
  }

  const cleanTags = sanitizeTags(tagCandidates.join(', '), 18);

  const toCamelTag = (s: string) =>
    s
      .replace(/[^a-zA-Z0-9\s\u0900-\u097F]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('');

  const hashtagCandidates = [
    toCamelTag(baseTitle),
    toCamelTag(artist),
    'MusicVideo',
    'OfficialAudio',
    isShorts ? 'Shorts' : 'AudioVisualizer',
    language === 'hi' ? 'HindiMusic' : '',
    'SAINIWALAA',
  ].filter(Boolean);

  const cleanHashtags = sanitizeHashtags(hashtagCandidates.join(' '), 8);

  return {
    title: suggestedTitle,
    description: suggestedDescription,
    tagsInput: cleanTags.join(', '),
    hashtagsInput: cleanHashtags.join(' '),
  };
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('YouTube upload cancelled by user.', 'AbortError');
  }
}

export function parseResumableRangeHeader(
  rangeHeader: string | null | undefined,
  totalBytes: number,
): number {
  if (!rangeHeader || totalBytes <= 0) return 0;
  const match = /bytes=0-(\d+)/i.exec(rangeHeader);
  if (!match) return 0;
  const parsedEnd = Number(match[1]);
  if (!Number.isFinite(parsedEnd) || parsedEnd < 0) return 0;
  return Math.min(totalBytes, Math.max(0, parsedEnd + 1));
}

export async function validateVideoBlobForYouTube(videoFile: Blob): Promise<void> {
  if (!videoFile || videoFile.size <= 0) {
    throw new YouTubeApiError('The selected MP4 video file is empty.', { status: 400 });
  }
  if (videoFile.size > YOUTUBE_MAX_UPLOAD_BYTES) {
    throw new YouTubeApiError('Video file exceeds the 2 GB browser upload limit.', { status: 413 });
  }
  const mime = (videoFile.type || '').toLowerCase();
  if (mime && mime !== 'video/mp4' && mime !== 'application/octet-stream') {
    throw new YouTubeApiError(
      `Unsupported video format (${mime}). Only standard MP4 (video/mp4) files are supported.`,
      { status: 415 },
    );
  }
  const headLen = Math.min(64, videoFile.size);
  if (headLen >= 8) {
    const bytes = new Uint8Array(await videoFile.slice(0, headLen).arrayBuffer());
    const hasFtyp =
      (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) ||
      String.fromCharCode(...bytes.slice(0, Math.min(32, bytes.length))).includes('ftyp');
    if (!hasFtyp) {
      throw new YouTubeApiError(
        'Unsupported video format: the selected file does not contain a valid MP4 header (missing ftyp box). Export an MP4 from Video Studio or choose a valid .mp4 file.',
        { status: 415 },
      );
    }
  }
}

async function queryResumableByteOffset(
  uploadUrl: string,
  totalBytes: number,
  accessToken: string,
  signal?: AbortSignal,
): Promise<
  | { status: 'resume'; offset: number }
  | { status: 'complete'; videoId?: string; channelId?: string | null; channelTitle?: string | null }
  | { status: 'auth_expired' }
  | { status: 'expired' }
> {
  try {
    const resp = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Range': `bytes */${totalBytes}`,
      },
      signal,
    });
    if (resp.status === 308) {
      const range = resp.headers.get('Range');
      const offset = parseResumableRangeHeader(range, totalBytes);
      return { status: 'resume', offset };
    }
    if (resp.ok) {
      const json = (await resp.json().catch(() => ({}))) as {
        id?: string;
        snippet?: { channelId?: string; channelTitle?: string };
      };
      return {
        status: 'complete',
        videoId: json.id,
        channelId: json.snippet?.channelId ?? null,
        channelTitle: json.snippet?.channelTitle ?? null,
      };
    }
    if (resp.status === 401) {
      return { status: 'auth_expired' };
    }
    return { status: 'expired' };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return { status: 'expired' };
  }
}

/**
 * Uploads an SRT or VTT subtitle track via YouTube Data API v3 captions.insert.
 * Requires https://www.googleapis.com/auth/youtube.force-ssl scope.
 */
export async function uploadCaptionTrackToYouTube(params: {
  accessToken: string;
  grantedScope?: string;
  videoId: string;
  subtitle: YouTubeSubtitlePayload;
  signal?: AbortSignal;
}): Promise<{ id: string }> {
  const { accessToken, grantedScope, videoId, subtitle, signal } = params;
  throwIfAborted(signal);

  if (!accessToken) {
    throw new YouTubeApiError(
      'Missing OAuth access token for subtitle upload.',
      { status: 401, isAuthExpired: true },
    );
  }
  if (grantedScope && !hasCaptionsScope(grantedScope)) {
    throw new YouTubeApiError(
      'Captions permission (youtube.force-ssl) was not granted yet. Click Authorize Captions Permission to upload SRT/VTT subtitles.',
      { status: 403, reason: 'insufficientPermissions', isPermissionError: true },
    );
  }

  const trackName = sanitizeText(
    subtitle.name || (subtitle.format === 'vtt' ? 'Subtitles (VTT)' : 'Subtitles (SRT)'),
    60,
  );
  const language = sanitizeText(subtitle.language || 'en', 12) || 'en';
  const contentType = subtitle.format === 'vtt' ? 'text/vtt' : 'application/x-subrip';
  const bodyBlob = new Blob([subtitle.content], { type: contentType });

  const initResp = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/captions?uploadType=resumable&part=snippet',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(bodyBlob.size),
        'X-Upload-Content-Type': contentType,
      },
      body: JSON.stringify({
        snippet: {
          videoId,
          language,
          name: trackName,
          isDraft: false,
        },
      }),
      signal,
    },
  );

  if (!initResp.ok) {
    const errText = await initResp.text();
    throw parseYouTubeApiError(initResp.status, errText);
  }

  const uploadUrl = initResp.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('YouTube Captions API did not return a resumable session URL.');
  }

  const putResp = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': contentType,
    },
    body: bodyBlob,
    signal,
  });

  if (!putResp.ok) {
    const errText = await putResp.text();
    throw parseYouTubeApiError(putResp.status, errText);
  }

  const json = (await putResp.json().catch(() => ({}))) as { id?: string };
  if (!json.id) {
    throw new Error('YouTube did not return a confirmed caption track ID.');
  }
  return { id: json.id };
}

type VideoInsertResponse = {
  id?: string;
  snippet?: { channelId?: string; channelTitle?: string };
};

type ChunkPutResult =
  | { kind: 'incomplete'; nextOffset: number }
  | { kind: 'complete'; data: VideoInsertResponse };

function uploadResumableChunkWithXhr(params: {
  uploadUrl: string;
  chunkBlob: Blob;
  chunkStart: number;
  chunkEnd: number;
  totalBytes: number;
  signal?: AbortSignal;
  onChunkProgress: (loadedInChunk: number) => void;
}): Promise<ChunkPutResult> {
  const { uploadUrl, chunkBlob, chunkStart, chunkEnd, totalBytes, signal, onChunkProgress } = params;

  return new Promise<ChunkPutResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abortListener = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('YouTube upload cancelled by user.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', abortListener, { once: true });
    }

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener('abort', abortListener);
      }
    };

    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', 'video/mp4');
    if (chunkStart > 0 || chunkEnd < totalBytes - 1) {
      xhr.setRequestHeader('Content-Range', `bytes ${chunkStart}-${chunkEnd}/${totalBytes}`);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onChunkProgress(Math.min(chunkBlob.size, Math.max(0, ev.loaded)));
      }
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DOMException('YouTube upload cancelled by user.', 'AbortError'));
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status === 308) {
        const rangeHeader =
          typeof xhr.getResponseHeader === 'function' ? xhr.getResponseHeader('Range') : null;
        const parsedOffset = parseResumableRangeHeader(rangeHeader, totalBytes);
        const nextOffset = parsedOffset > chunkStart ? parsedOffset : Math.min(totalBytes, chunkEnd + 1);
        resolve({ kind: 'incomplete', nextOffset });
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve({
            kind: 'complete',
            data: JSON.parse(xhr.responseText || '{}') as VideoInsertResponse,
          });
        } catch {
          reject(new Error('Invalid JSON response after video upload.'));
        }
        return;
      }
      reject(parseYouTubeApiError(xhr.status, xhr.responseText || ''));
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new Error(
          'Network interruption during YouTube upload. Click Retry Upload to resume from the last uploaded byte.',
        ),
      );
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(
        new Error(
          'YouTube upload request timed out. Click Retry Upload to resume from the last uploaded byte.',
        ),
      );
    };

    xhr.send(chunkBlob);
  });
}

export async function uploadVideoResumableToYouTube(params: {
  accessToken: string;
  expiresAt?: number | null;
  grantedScope?: string;
  videoFile: Blob;
  metadata: YouTubeUploadMetadata;
  thumbnailFile?: File | null;
  subtitle?: YouTubeSubtitlePayload | null;
  signal?: AbortSignal;
  existingUploadUrl?: string | null;
  chunkSizeBytes?: number;
  onSessionCreated?: (uploadUrl: string | null) => void;
  onProgress: (percent: number, stage: string, info?: YouTubeUploadProgressInfo) => void;
}): Promise<YouTubeUploadResult> {
  const {
    accessToken,
    expiresAt,
    grantedScope,
    videoFile,
    metadata,
    thumbnailFile,
    subtitle,
    signal,
    existingUploadUrl,
    chunkSizeBytes = DEFAULT_RESUMABLE_CHUNK_BYTES,
    onSessionCreated,
    onProgress,
  } = params;

  throwIfAborted(signal);

  if (!accessToken || (expiresAt != null && isTokenExpired(expiresAt, 5_000))) {
    throw new YouTubeApiError(
      'Your Google OAuth authorization has expired. Please reconnect your YouTube channel and retry.',
      { status: 401, isAuthExpired: true },
    );
  }

  await validateVideoBlobForYouTube(videoFile);
  throwIfAborted(signal);

  const effectiveChunkSize =
    chunkSizeBytes >= 262_144
      ? Math.floor(chunkSizeBytes / 262_144) * 262_144
      : Math.max(1024, chunkSizeBytes);

  let uploadUrl: string | null = null;
  let resumeOffset = 0;
  let preCompletedId: string | undefined;
  let confirmedChannelId: string | null = null;
  let confirmedChannelTitle: string | null = null;

  if (existingUploadUrl) {
    onProgress(2, 'Checking previous resumable upload progress...', {
      percent: 2,
      stage: 'Checking previous resumable upload progress...',
      bytesUploaded: 0,
      totalBytes: videoFile.size,
    });
    const probe = await queryResumableByteOffset(existingUploadUrl, videoFile.size, accessToken, signal);
    if (probe.status === 'auth_expired') {
      throw new YouTubeApiError(
        'Your Google OAuth session expired during retry. Reconnect your account and click Retry Upload.',
        { status: 401, isAuthExpired: true },
      );
    }
    if (probe.status === 'complete' && probe.videoId) {
      preCompletedId = probe.videoId;
      confirmedChannelId = probe.channelId ?? null;
      confirmedChannelTitle = probe.channelTitle ?? null;
      uploadUrl = existingUploadUrl;
    } else if (probe.status === 'resume') {
      uploadUrl = existingUploadUrl;
      resumeOffset = probe.offset;
    } else {
      onSessionCreated?.(null);
    }
  }

  let uploadedId = preCompletedId;

  if (!uploadedId) {
    if (!uploadUrl) {
      onProgress(2, 'Initializing resumable YouTube upload session...', {
        percent: 2,
        stage: 'Initializing resumable YouTube upload session...',
        bytesUploaded: 0,
        totalBytes: videoFile.size,
      });

      const snippetPayload: Record<string, unknown> = {
        title: metadata.title,
        description: metadata.description,
        tags: metadata.tags,
        categoryId: metadata.categoryId,
      };
      if (metadata.defaultLanguage) {
        snippetPayload.defaultLanguage = metadata.defaultLanguage;
        snippetPayload.defaultAudioLanguage = metadata.defaultLanguage;
      }

      const initResp = await fetch(
        'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json; charset=UTF-8',
            'X-Upload-Content-Length': String(videoFile.size),
            'X-Upload-Content-Type': 'video/mp4',
          },
          body: JSON.stringify({
            snippet: snippetPayload,
            status: {
              privacyStatus: metadata.privacyStatus,
              selfDeclaredMadeForKids: metadata.madeForKids,
            },
          }),
          signal,
        },
      );

      if (!initResp.ok) {
        const errText = await initResp.text();
        throw parseYouTubeApiError(initResp.status, errText);
      }

      uploadUrl = initResp.headers.get('Location');
      if (!uploadUrl) {
        throw new Error('YouTube API did not return a resumable upload session URL.');
      }
      onSessionCreated?.(uploadUrl);
    }

    throwIfAborted(signal);

    let offset = Math.min(videoFile.size, Math.max(0, resumeOffset));
    const startPct = videoFile.size > 0 ? Math.min(90, 5 + Math.round((offset / videoFile.size) * 85)) : 5;
    const startStage =
      offset > 0
        ? `Resuming MP4 upload from ${Math.round((offset / videoFile.size) * 100)}%...`
        : 'Uploading MP4 stream to YouTube...';
    onProgress(startPct, startStage, {
      percent: startPct,
      stage: startStage,
      bytesUploaded: offset,
      totalBytes: videoFile.size,
    });

    let lastTickTime = Date.now();
    let lastReportedBytes = offset;
    let smoothedSpeed = 0;
    let transientRetries = 0;

    while (!uploadedId && offset < videoFile.size) {
      throwIfAborted(signal);
      const chunkEnd = Math.min(videoFile.size - 1, offset + effectiveChunkSize - 1);
      const chunkBlob =
        offset === 0 && chunkEnd === videoFile.size - 1
          ? videoFile
          : videoFile.slice(offset, chunkEnd + 1);

      try {
        const chunkRes = await uploadResumableChunkWithXhr({
          uploadUrl,
          chunkBlob,
          chunkStart: offset,
          chunkEnd,
          totalBytes: videoFile.size,
          signal,
          onChunkProgress: (loadedInChunk) => {
            if (videoFile.size <= 0) return;
            const now = Date.now();
            const totalLoaded = Math.min(videoFile.size, offset + loadedInChunk);
            const dtSec = Math.max(0.05, (now - lastTickTime) / 1000);
            const deltaBytes = Math.max(0, totalLoaded - lastReportedBytes);
            const instantSpeed = deltaBytes / dtSec;
            smoothedSpeed =
              smoothedSpeed > 0 ? smoothedSpeed * 0.7 + instantSpeed * 0.3 : instantSpeed;
            lastTickTime = now;
            lastReportedBytes = totalLoaded;

            const ratio = Math.min(1, totalLoaded / videoFile.size);
            const pct = Math.min(90, 5 + Math.round(ratio * 85));
            const remainingBytes = Math.max(0, videoFile.size - totalLoaded);
            const etaSeconds =
              smoothedSpeed > 1024 ? Math.max(1, Math.round(remainingBytes / smoothedSpeed)) : null;
            const stageMsg = `Uploading video (${Math.round(ratio * 100)}%)...`;

            onProgress(pct, stageMsg, {
              percent: pct,
              stage: stageMsg,
              bytesUploaded: totalLoaded,
              totalBytes: videoFile.size,
              speedBytesPerSec: smoothedSpeed,
              etaSeconds,
            });
          },
        });

        transientRetries = 0;

        if (chunkRes.kind === 'complete') {
          uploadedId = chunkRes.data.id;
          confirmedChannelId = chunkRes.data.snippet?.channelId ?? null;
          confirmedChannelTitle = chunkRes.data.snippet?.channelTitle ?? null;
          break;
        }

        if (chunkRes.nextOffset <= offset) {
          throw new Error('YouTube upload stalled with zero byte progression.');
        }
        offset = chunkRes.nextOffset;
        lastReportedBytes = Math.max(lastReportedBytes, offset);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        if (err instanceof YouTubeApiError && (err.isSessionExpired || err.isNotFound)) {
          onSessionCreated?.(null);
          throw err;
        }
        const retryable5xx =
          err instanceof YouTubeApiError && err.status != null && err.status >= 500 && err.status < 600;
        if (retryable5xx && transientRetries < 1) {
          transientRetries += 1;
          const probe = await queryResumableByteOffset(uploadUrl, videoFile.size, accessToken, signal);
          if (probe.status === 'complete' && probe.videoId) {
            uploadedId = probe.videoId;
            confirmedChannelId = probe.channelId ?? null;
            confirmedChannelTitle = probe.channelTitle ?? null;
            break;
          }
          if (probe.status === 'resume') {
            offset = probe.offset;
            continue;
          }
          if (probe.status === 'auth_expired') {
            throw new YouTubeApiError(
              'Your Google OAuth session expired during upload. Reconnect your YouTube channel and retry.',
              { status: 401, isAuthExpired: true },
            );
          }
        }
        throw err;
      }
    }
  }

  if (!uploadedId) {
    throw new Error('YouTube upload finished without returning a confirmed video ID.');
  }

  onSessionCreated?.(null);

  let thumbnailUploaded = false;
  let thumbnailWarning: string | undefined;

  if (thumbnailFile) {
    throwIfAborted(signal);
    onProgress(92, 'Uploading custom thumbnail...', {
      percent: 92,
      stage: 'Uploading custom thumbnail...',
      bytesUploaded: videoFile.size,
      totalBytes: videoFile.size,
    });
    try {
      const thumbResp = await fetch(
        `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(uploadedId)}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': thumbnailFile.type || 'image/jpeg',
          },
          body: thumbnailFile,
          signal,
        },
      );
      if (thumbResp.ok) {
        thumbnailUploaded = true;
      } else {
        const thumbErr = await thumbResp.text();
        thumbnailWarning =
          thumbResp.status === 403
            ? 'Video uploaded, but custom thumbnail requires a verified YouTube channel.'
            : `Video uploaded, but thumbnail upload failed (${thumbResp.status}): ${sanitizeText(thumbErr, 120)}`;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      thumbnailWarning = 'Video uploaded, but custom thumbnail upload failed due to a network error.';
    }
  }

  let captionUploaded = false;
  let captionStatus: YouTubeUploadResult['captionStatus'] = 'none';
  let captionTrackId: string | undefined;
  let captionTrackName: string | undefined;
  let captionWarning: string | undefined;

  if (subtitle) {
    throwIfAborted(signal);
    if (grantedScope && !hasCaptionsScope(grantedScope)) {
      captionStatus = 'permission-required';
      captionWarning =
        'Video uploaded, but subtitle track was NOT uploaded because YouTube Captions permission (youtube.force-ssl) has not been granted yet. Click Authorize & Upload Subtitles below.';
    } else {
      onProgress(96, 'Uploading SRT/VTT caption track...', {
        percent: 96,
        stage: 'Uploading SRT/VTT caption track...',
        bytesUploaded: videoFile.size,
        totalBytes: videoFile.size,
      });
      try {
        const captionRes = await uploadCaptionTrackToYouTube({
          accessToken,
          grantedScope,
          videoId: uploadedId,
          subtitle,
          signal,
        });
        captionUploaded = true;
        captionStatus = 'uploaded';
        captionTrackId = captionRes.id;
        captionTrackName = subtitle.name || (subtitle.format === 'vtt' ? 'Subtitles (VTT)' : 'Subtitles (SRT)');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        captionStatus =
          err instanceof YouTubeApiError && err.isPermissionError
            ? 'permission-required'
            : 'failed';
        captionWarning =
          err instanceof Error
            ? `Video uploaded, but subtitle upload did not succeed: ${err.message}`
            : 'Video uploaded, but subtitle track upload failed.';
      }
    }
  }

  onProgress(100, 'Upload confirmed by YouTube!', {
    percent: 100,
    stage: 'Upload confirmed by YouTube!',
    bytesUploaded: videoFile.size,
    totalBytes: videoFile.size,
  });

  return {
    videoId: uploadedId,
    videoUrl: `https://youtu.be/${uploadedId}`,
    channelId: confirmedChannelId,
    channelTitle: confirmedChannelTitle,
    thumbnailUploaded,
    thumbnailWarning,
    captionUploaded,
    captionStatus,
    captionTrackId,
    captionTrackName,
    captionWarning,
  };
}
