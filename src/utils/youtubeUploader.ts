import type { YouTubeAuthState } from '../types/studio';
import { sanitizeTags, sanitizeText, sanitizeMultilineText } from './security';

export interface YouTubeUploadMetadata {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  madeForKids: boolean;
}

export interface YouTubeUploadResult {
  videoId: string;
  videoUrl: string;
  thumbnailUploaded: boolean;
  thumbnailWarning?: string;
}

/**
 * Minimum required OAuth 2.0 scope for uploading videos via YouTube Data API v3.
 * Never request broader read/delete/manage scopes in client-side browser OAuth.
 */
export const YOUTUBE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube.upload';

export const AUTHORIZED_PRODUCTION_ORIGIN = 'https://sainiwalaa-music-video-studio.web.app';

let gsiScriptPromise: Promise<void> | null = null;

export class YouTubeApiError extends Error {
  status?: number;
  reason?: string;
  isAuthExpired: boolean;
  isQuotaError: boolean;
  isPermissionError: boolean;

  constructor(
    message: string,
    opts?: {
      status?: number;
      reason?: string;
      isAuthExpired?: boolean;
      isQuotaError?: boolean;
      isPermissionError?: boolean;
    },
  ) {
    super(message);
    this.name = 'YouTubeApiError';
    this.status = opts?.status;
    this.reason = opts?.reason;
    this.isAuthExpired = Boolean(opts?.isAuthExpired);
    this.isQuotaError = Boolean(opts?.isQuotaError);
    this.isPermissionError = Boolean(opts?.isPermissionError);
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
      'Google authorization was denied. If this OAuth app is unverified or in Testing mode, add your Google account under Test Users in Google Cloud Console (OAuth consent screen) and allow the youtube.upload permission.'
    );
  }
  if (code === 'popup_closed' || code === 'popup_closed_by_user') {
    return 'Google sign-in popup was closed before authorization completed. Click Connect YouTube Channel to try again.';
  }
  if (code === 'popup_failed_to_open') {
    return 'Browser blocked the Google sign-in popup window. Allow popups for this site and try again.';
  }
  if (code === 'invalid_client' || code === 'unauthorized_client' || /origin/i.test(detail)) {
    return `OAuth Web Client rejected this origin. Verify VITE_GOOGLE_CLIENT_ID matches "SAINIWALAA Music Video Studio Web Client" and Authorized JavaScript Origins includes ${AUTHORIZED_PRODUCTION_ORIGIN}.`;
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
    reason = parsed.error?.errors?.[0]?.reason || '';
    apiMessage = parsed.error?.message || parsed.error?.errors?.[0]?.message || '';
  } catch {
    apiMessage = bodyText.slice(0, 220);
  }

  const normalizedReason = reason.toLowerCase();

  if (
    status === 401 ||
    normalizedReason === 'autherror' ||
    normalizedReason === 'invalidcredentials'
  ) {
    return new YouTubeApiError(
      'Your Google OAuth session has expired or been revoked. Reconnect your YouTube channel and click Retry Upload.',
      { status, reason, isAuthExpired: true },
    );
  }

  if (
    status === 429 ||
    normalizedReason === 'quotaexceeded' ||
    normalizedReason === 'dailylimitexceeded' ||
    normalizedReason === 'ratelimitexceeded' ||
    normalizedReason === 'uploadlimitexceeded'
  ) {
    return new YouTubeApiError(
      'YouTube Data API v3 quota or daily upload limit has been reached. Try again after the daily quota resets or check Quotas in Google Cloud Console.',
      { status, reason, isQuotaError: true },
    );
  }

  if (status === 403 && normalizedReason === 'accessnotconfigured') {
    return new YouTubeApiError(
      'YouTube Data API v3 is not enabled for Google Cloud project 624065254021 (sainiwalaa-music-video-studio). Enable YouTube Data API v3 in Google Cloud Console and retry.',
      { status, reason, isPermissionError: true },
    );
  }

  if (status === 403 && normalizedReason === 'youtubesignuprequired') {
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
      'Missing YouTube upload permission (https://www.googleapis.com/auth/youtube.upload). Reconnect your account and approve upload permission, or ensure your account is added as a Test User if the OAuth consent screen is in Testing mode.',
      { status, reason, isPermissionError: true },
    );
  }

  if (status === 403) {
    return new YouTubeApiError(
      `YouTube API denied the request (403${reason ? `: ${reason}` : ''}). ${apiMessage || 'Check YouTube Data API v3 permissions, OAuth Testing-mode test users, and channel eligibility.'}`,
      { status, reason, isPermissionError: true },
    );
  }

  if (status === 400 || status === 413) {
    return new YouTubeApiError(
      `YouTube rejected the video metadata or MP4 payload (${status}): ${apiMessage || 'Verify video title, category, and MP4 format.'}`,
      { status, reason },
    );
  }

  return new YouTubeApiError(
    `YouTube API error (${status}): ${apiMessage || 'Unexpected response from YouTube upload service.'}`,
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

export async function connectYouTubeChannel(clientId: string): Promise<YouTubeAuthState> {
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

  const tokenResp = await new Promise<{ access_token: string; expires_in: number; scope: string }>(
    (resolve, reject) => {
      const tokenClient = win.google!.accounts!.oauth2!.initTokenClient({
        client_id: check.clientId,
        scope: YOUTUBE_UPLOAD_SCOPE,
        include_granted_scopes: false,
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
          resolve({
            access_token: resp.access_token,
            expires_in: resp.expires_in || 3600,
            scope: resp.scope || YOUTUBE_UPLOAD_SCOPE,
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
      tokenClient.requestAccessToken({ prompt: 'consent' });
    },
  );

  // Strictly uses minimum youtube.upload scope only — no readonly channel lookup.
  const now = Date.now();
  return {
    accessToken: tokenResp.access_token,
    expiresAt: now + tokenResp.expires_in * 1000,
    channelTitle: 'Authorized YouTube Channel (Upload Scope)',
    channelId: null,
    scope: tokenResp.scope,
    authorizedAt: now,
  };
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

export function sanitizeYouTubeMetadata(raw: {
  title: string;
  description: string;
  tagsInput: string;
  categoryId: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  madeForKids?: boolean;
}): YouTubeUploadMetadata {
  const title = sanitizeText(raw.title, 100);
  if (!title) {
    throw new Error('Video title is required before uploading to YouTube.');
  }
  const description = sanitizeMultilineText(raw.description, 5000);
  const tags = sanitizeTags(raw.tagsInput, 30);
  const categoryId = /^\d+$/.test(raw.categoryId) ? raw.categoryId : '10'; // 10 = Music
  const privacyStatus: 'private' | 'unlisted' | 'public' =
    raw.privacyStatus === 'public' || raw.privacyStatus === 'unlisted'
      ? raw.privacyStatus
      : 'private';

  return {
    title,
    description,
    tags,
    categoryId,
    privacyStatus,
    madeForKids: Boolean(raw.madeForKids),
  };
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('YouTube upload cancelled by user.', 'AbortError');
  }
}

async function queryResumableByteOffset(
  uploadUrl: string,
  totalBytes: number,
  signal?: AbortSignal,
): Promise<{ status: 'resume'; offset: number } | { status: 'complete'; videoId?: string } | { status: 'expired' }> {
  try {
    const resp = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Range': `bytes */${totalBytes}`,
      },
      signal,
    });
    if (resp.status === 308) {
      const range = resp.headers.get('Range');
      const match = range ? /bytes=0-(\d+)/i.exec(range) : null;
      const offset = match ? Number(match[1]) + 1 : 0;
      return { status: 'resume', offset: Math.min(totalBytes, Math.max(0, offset)) };
    }
    if (resp.ok) {
      const json = (await resp.json().catch(() => ({}))) as { id?: string };
      return { status: 'complete', videoId: json.id };
    }
    return { status: 'expired' };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return { status: 'expired' };
  }
}

export async function uploadVideoResumableToYouTube(params: {
  accessToken: string;
  expiresAt?: number | null;
  videoFile: Blob;
  metadata: YouTubeUploadMetadata;
  thumbnailFile?: File | null;
  signal?: AbortSignal;
  existingUploadUrl?: string | null;
  onSessionCreated?: (uploadUrl: string | null) => void;
  onProgress: (percent: number, stage: string) => void;
}): Promise<YouTubeUploadResult> {
  const {
    accessToken,
    expiresAt,
    videoFile,
    metadata,
    thumbnailFile,
    signal,
    existingUploadUrl,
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

  let uploadUrl: string | null = null;
  let resumeOffset = 0;
  let preCompletedId: string | undefined;

  if (existingUploadUrl) {
    onProgress(2, 'Checking previous resumable upload progress...');
    const probe = await queryResumableByteOffset(existingUploadUrl, videoFile.size, signal);
    if (probe.status === 'complete' && probe.videoId) {
      preCompletedId = probe.videoId;
      uploadUrl = existingUploadUrl;
    } else if (probe.status === 'resume') {
      uploadUrl = existingUploadUrl;
      resumeOffset = probe.offset;
    }
  }

  let uploadedId = preCompletedId;

  if (!uploadedId) {
    if (!uploadUrl) {
      onProgress(2, 'Initializing resumable YouTube upload session...');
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
            snippet: {
              title: metadata.title,
              description: metadata.description,
              tags: metadata.tags,
              categoryId: metadata.categoryId,
            },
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

    const payload = resumeOffset > 0 ? videoFile.slice(resumeOffset) : videoFile;
    const basePct = videoFile.size > 0 ? Math.round((resumeOffset / videoFile.size) * 87) : 0;
    onProgress(
      5 + basePct,
      resumeOffset > 0
        ? `Resuming MP4 upload from ${Math.round((resumeOffset / videoFile.size) * 100)}%...`
        : 'Uploading MP4 stream to YouTube...',
    );

    const uploadedData = await new Promise<{ id?: string }>((resolve, reject) => {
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

      xhr.open('PUT', uploadUrl!, true);
      xhr.setRequestHeader('Content-Type', 'video/mp4');
      if (resumeOffset > 0 && payload.size > 0) {
        xhr.setRequestHeader(
          'Content-Range',
          `bytes ${resumeOffset}-${videoFile.size - 1}/${videoFile.size}`,
        );
      }

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && videoFile.size > 0) {
          const totalLoaded = resumeOffset + ev.loaded;
          const ratio = Math.min(1, totalLoaded / videoFile.size);
          const pct = 5 + Math.round(ratio * 87);
          onProgress(
            Math.min(92, pct),
            `Uploading video (${Math.round(ratio * 100)}%)...`,
          );
        }
      };

      xhr.onabort = () => {
        cleanup();
        reject(new DOMException('YouTube upload cancelled by user.', 'AbortError'));
      };

      xhr.onload = () => {
        cleanup();
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText || '{}') as { id?: string });
          } catch {
            reject(new Error('Invalid JSON response after video upload.'));
          }
        } else {
          reject(parseYouTubeApiError(xhr.status, xhr.responseText || ''));
        }
      };

      xhr.onerror = () => {
        cleanup();
        reject(
          new Error(
            'Network interruption during YouTube upload. Click Retry Upload to resume from the last uploaded byte.',
          ),
        );
      };

      xhr.send(payload);
    });

    uploadedId = uploadedData.id;
  }

  if (!uploadedId) {
    throw new Error('YouTube upload finished without returning a video ID.');
  }

  onSessionCreated?.(null);

  let thumbnailUploaded = false;
  let thumbnailWarning: string | undefined;

  if (thumbnailFile) {
    throwIfAborted(signal);
    onProgress(94, 'Uploading custom thumbnail...');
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
            : `Video uploaded, but thumbnail upload failed (${thumbResp.status}): ${thumbErr.slice(0, 120)}`;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      thumbnailWarning = 'Video uploaded, but custom thumbnail upload failed due to a network error.';
    }
  }

  onProgress(100, 'Upload complete!');
  return {
    videoId: uploadedId,
    videoUrl: `https://youtu.be/${uploadedId}`,
    thumbnailUploaded,
    thumbnailWarning,
  };
}
