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

const YOUTUBE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';

let gsiScriptPromise: Promise<void> | null = null;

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
      reject(new Error('Failed to load Google Identity Services script. Check network access or content blockers.'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export async function connectYouTubeChannel(clientId: string): Promise<YouTubeAuthState> {
  const cleanClientId = clientId.trim();
  if (!cleanClientId) {
    throw new Error('Google OAuth Client ID is missing. Configure it in Settings or .env (VITE_GOOGLE_CLIENT_ID).');
  }

  await loadGoogleIdentityScript();

  const win = window as unknown as {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; expires_in?: number; error?: string; error_description?: string }) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  };

  if (!win.google?.accounts?.oauth2) {
    throw new Error('Google OAuth2 client could not be initialized.');
  }

  const tokenResp = await new Promise<{ access_token: string; expires_in: number }>((resolve, reject) => {
    const tokenClient = win.google!.accounts!.oauth2!.initTokenClient({
      client_id: cleanClientId,
      scope: YOUTUBE_UPLOAD_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Authorization was declined.'));
          return;
        }
        resolve({
          access_token: resp.access_token,
          expires_in: resp.expires_in || 3600,
        });
      },
      error_callback: (err) => {
        reject(new Error(err.message || `OAuth popup error: ${err.type}`));
      },
    });
    tokenClient.requestAccessToken({ prompt: 'consent' });
  });

  // Fetch authenticated channel title using readonly scope
  let channelTitle: string | null = 'Connected YouTube Channel';
  let channelId: string | null = null;
  try {
    const chRes = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      {
        headers: { Authorization: `Bearer ${tokenResp.access_token}` },
      },
    );
    if (chRes.ok) {
      const chJson = (await chRes.json()) as {
        items?: Array<{ id?: string; snippet?: { title?: string } }>;
      };
      const first = chJson.items?.[0];
      if (first) {
        channelTitle = first.snippet?.title || channelTitle;
        channelId = first.id || null;
      }
    }
  } catch {
    // Channel lookup is optional metadata; upload scope still works
  }

  return {
    accessToken: tokenResp.access_token,
    expiresAt: Date.now() + tokenResp.expires_in * 1000,
    channelTitle,
    channelId,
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
    // Token still dropped from in-memory state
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

export async function uploadVideoResumableToYouTube(params: {
  accessToken: string;
  videoFile: Blob;
  metadata: YouTubeUploadMetadata;
  thumbnailFile?: File | null;
  onProgress: (percent: number, stage: string) => void;
}): Promise<YouTubeUploadResult> {
  const { accessToken, videoFile, metadata, thumbnailFile, onProgress } = params;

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
    },
  );

  if (!initResp.ok) {
    const errText = await initResp.text();
    throw new Error(`YouTube rejected upload initialization (${initResp.status}): ${errText.slice(0, 220)}`);
  }

  const uploadUrl = initResp.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('YouTube API did not return a resumable upload session URL.');
  }

  onProgress(5, 'Uploading MP4 stream to YouTube...');

  const uploadedData = await new Promise<{ id?: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', 'video/mp4');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = 5 + Math.round((ev.loaded / ev.total) * 87);
        onProgress(Math.min(92, pct), `Uploading video (${Math.round((ev.loaded / ev.total) * 100)}%)...`);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText || '{}') as { id?: string });
        } catch {
          reject(new Error('Invalid JSON response after video upload.'));
        }
      } else {
        reject(new Error(`Video upload failed (${xhr.status}): ${xhr.responseText?.slice(0, 220) || 'Unknown error'}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error occurred during YouTube video upload.'));
    xhr.send(videoFile);
  });

  if (!uploadedData.id) {
    throw new Error('YouTube upload finished without returning a video ID.');
  }

  let thumbnailUploaded = false;
  let thumbnailWarning: string | undefined;

  if (thumbnailFile) {
    onProgress(94, 'Uploading custom thumbnail...');
    try {
      const thumbResp = await fetch(
        `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(uploadedData.id)}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': thumbnailFile.type || 'image/jpeg',
          },
          body: thumbnailFile,
        },
      );
      if (thumbResp.ok) {
        thumbnailUploaded = true;
      } else {
        thumbnailWarning = 'Video uploaded, but custom thumbnail requires a verified YouTube channel.';
      }
    } catch {
      thumbnailWarning = 'Video uploaded, but thumbnail upload failed.';
    }
  }

  onProgress(100, 'Upload complete!');
  return {
    videoId: uploadedData.id,
    videoUrl: `https://youtu.be/${uploadedData.id}`,
    thumbnailUploaded,
    thumbnailWarning,
  };
}
