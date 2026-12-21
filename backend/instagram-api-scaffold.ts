/**
 * SAINIWALAA Music Video Studio — Official Meta Instagram Business API Backend Scaffold
 *
 * STATUS: CODE-ONLY BLUEPRINT (NOT DEPLOYED, NO SECRETS INCLUDED, NO BILLING ENABLED).
 *
 * Official Requirements:
 * - Meta Developer App configured with "Business Login for Instagram"
 * - Scopes: instagram_business_basic, instagram_business_content_publish
 * - Server-side environment variables ONLY (never expose in Vite/frontend):
 *     META_APP_ID
 *     META_APP_SECRET
 *     META_REDIRECT_URI
 *     TOKEN_ENCRYPTION_KEY (32-byte key for encrypting long-lived tokens at rest)
 *     PUBLIC_VIDEO_STORAGE_BUCKET (for temporary HTTPS MP4 staging URLs)
 *
 * Reels 3-Step Publishing Flow (Meta Graph API):
 *   1. POST /{ig-user-id}/media
 *        { media_type: 'REELS', video_url: 'https://...', caption, share_to_feed: true }
 *   2. Poll GET /{ig-container-id}?fields=status_code,status
 *        Wait for IN_PROGRESS -> FINISHED (handle ERROR / EXPIRED)
 *   3. POST /{ig-user-id}/media_publish
 *        { creation_id: igContainerId }
 *
 * Note: Verify live quota via GET /{ig-user-id}/content_publishing_limit
 * (Meta documentation lists 25 API-published posts per 24h rolling window).
 */

export interface InstagramServerEnv {
  META_APP_ID: string;
  META_APP_SECRET: string;
  META_REDIRECT_URI: string;
  GRAPH_API_VERSION?: string; // e.g., 'v21.0'
}

export interface CreateReelContainerInput {
  igUserId: string;
  accessToken: string;
  publicHttpsVideoUrl: string;
  caption: string;
  shareToFeed?: boolean;
}

export function buildInstagramOAuthUrl(env: InstagramServerEnv, csrfState: string): string {
  const params = new URLSearchParams({
    client_id: env.META_APP_ID,
    redirect_uri: env.META_REDIRECT_URI,
    response_type: 'code',
    scope: 'instagram_business_basic,instagram_business_content_publish',
    state: csrfState,
  });
  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

export async function createReelMediaContainer(
  env: InstagramServerEnv,
  input: CreateReelContainerInput,
): Promise<{ id: string }> {
  if (!/^https:\/\//i.test(input.publicHttpsVideoUrl)) {
    throw new Error('Meta Graph API requires a publicly reachable HTTPS video_url.');
  }
  const ver = env.GRAPH_API_VERSION || 'v21.0';
  const endpoint = `https://graph.instagram.com/${ver}/${encodeURIComponent(input.igUserId)}/media`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'REELS',
      video_url: input.publicHttpsVideoUrl,
      caption: input.caption,
      share_to_feed: input.shareToFeed ?? true,
      access_token: input.accessToken,
    }),
  });
  const data = (await res.json()) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Failed to create Reels container (${res.status}).`);
  }
  return { id: data.id };
}

export async function pollReelContainerStatus(
  env: InstagramServerEnv,
  containerId: string,
  accessToken: string,
): Promise<{ status_code: 'IN_PROGRESS' | 'FINISHED' | 'ERROR' | 'EXPIRED' | 'PUBLISHED'; status?: string }> {
  const ver = env.GRAPH_API_VERSION || 'v21.0';
  const endpoint = `https://graph.instagram.com/${ver}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error(`Failed to check Reels container status (${res.status}).`);
  }
  return res.json();
}

export async function publishReelContainer(
  env: InstagramServerEnv,
  igUserId: string,
  creationId: string,
  accessToken: string,
): Promise<{ id: string }> {
  const ver = env.GRAPH_API_VERSION || 'v21.0';
  const endpoint = `https://graph.instagram.com/${ver}/${encodeURIComponent(igUserId)}/media_publish`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      creation_id: creationId,
      access_token: accessToken,
    }),
  });
  const data = (await res.json()) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Failed to publish Reel (${res.status}).`);
  }
  return { id: data.id };
}
