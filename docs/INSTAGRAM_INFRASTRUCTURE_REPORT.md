# Instagram Business API Infrastructure & Requirements Report

**Project**: SAINIWALAA Music Video Studio  
**Status**: Frontend UI + server-side code blueprint prepared. **NOT deployed; NO billing, Cloud Functions, Firestore, or Cloud Storage enabled.**

## Why Direct Instagram Publishing Cannot Run Purely in the Browser
Meta's official Instagram API requires:
1. A confidential **Meta App Secret** to exchange authorization codes for long-lived tokens.
2. **Temporary public HTTPS video hosting** (`video_url`) so Meta's servers can fetch the MP4 during container creation (`POST /{ig-user-id}/media`). Raw browser `Blob` / `localhost` URLs cannot be fetched by Meta.
3. Server-side encrypted token storage & token refresh.

## Official Meta Prerequisites
- **Instagram Professional Account** (Business or Creator).
- **Meta Developer App** with **Business Login for Instagram**.
- **Required Scopes**:
  - `instagram_business_basic`
  - `instagram_business_content_publish`
- **Meta App Review & Business Verification** (required for external public users beyond test accounts).
- **Publishing Limits**: Verify live quota via `GET /{ig-user-id}/content_publishing_limit` (Meta documentation references 25 API-published posts per rolling 24-hour window).
- **Reels Video Specs**: MP4 (H.264 video + AAC audio), 9:16 portrait recommended, 5–90 seconds duration.

## Optional Backend Infrastructure Options (Requires Explicit Approval)
If you choose to enable direct publishing later:
- **Firebase Cloud Functions / Cloud Run** (requires Blaze pay-as-you-go plan).
- **Cloud Storage / S3** with short-lived signed URLs + auto-deletion lifecycle rule (e.g. delete temp MP4 after 24h).
- **Secret Manager / Env Vars** for `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, and encryption key.

Until then, the **Manual Reels Workflow** (`@username` watermark + direct 9:16 MP4 download + caption/hashtag/link copy helper) works 100% locally with zero backend cost.
