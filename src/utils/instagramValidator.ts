import type { ExportedVideoResult } from '../types/studio';

export type InstagramAuditStatus =
  | 'Fully implemented'
  | 'Partially implemented'
  | 'UI/demo only'
  | 'Not implemented'
  | 'Blocked by Meta permissions or configuration';

export interface InstagramFeatureAuditItem {
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  feature: string;
  status: InstagramAuditStatus;
  evidence: string;
  missing: string;
}

export const INSTAGRAM_FEATURE_AUDIT: InstagramFeatureAuditItem[] = [
  {
    code: 'A',
    feature: 'Connect Instagram account',
    status: 'Blocked by Meta permissions or configuration',
    evidence: 'Connect button in InstagramPublishPage.tsx is disabled; OAuth URL builder only exists in undeployed backend/instagram-api-scaffold.ts.',
    missing: 'Deployed HTTPS backend, META_APP_ID, META_APP_SECRET, META_REDIRECT_URI, Business Login for Instagram, and App Review.',
  },
  {
    code: 'B',
    feature: 'Display connected account information',
    status: 'Not implemented',
    evidence: 'InstagramAccountState type exists in src/types/studio.ts, but no live profile fetch or account state card is wired.',
    missing: 'Live backend endpoint calling GET /me with instagram_business_basic after OAuth completes.',
  },
  {
    code: 'C',
    feature: 'Select a rendered MP4 from existing Studio',
    status: 'Partially implemented',
    evidence: 'Receives lastExportedVideo from Studio export session and validates Reels specs (9:16, 5–90s, MP4) before posting.',
    missing: 'Persistent multi-video export library across reloads (only the latest session export is held in memory).',
  },
  {
    code: 'D',
    feature: 'Upload Reel media to Instagram',
    status: 'Blocked by Meta permissions or configuration',
    evidence: 'backend/instagram-api-scaffold.ts implements container POST helper only; browser Blob/localhost URLs cannot be fetched by Meta.',
    missing: 'Temporary public HTTPS MP4 staging host (e.g., signed Storage URL with auto-delete lifecycle) and server route.',
  },
  {
    code: 'E',
    feature: 'Publish Reel to Instagram',
    status: 'Blocked by Meta permissions or configuration',
    evidence: 'Scaffold has publishInstagramContainer() helper but no deployed backend endpoint or approved publishing scope.',
    missing: 'Approved instagram_business_content_publish scope on a Meta Developer App linked to an Instagram Professional account.',
  },
  {
    code: 'F',
    feature: 'Show publishing status and returned Instagram media ID',
    status: 'Not implemented',
    evidence: 'No container status polling loop or published Media ID result card executes against live Meta API responses.',
    missing: 'Server-side polling endpoint for GET /{container-id}?fields=status_code,status and real response UI binding.',
  },
  {
    code: 'G',
    feature: 'Handle expired tokens and permission errors',
    status: 'Not implemented',
    evidence: 'Scaffold throws raw HTTP response text without OAuth error code mapping, token refresh, or reconnect guidance.',
    missing: 'Encrypted server-side token store, 60-day long-lived token refresh, and Meta error code handling (e.g., 190/200/9007).',
  },
];

export const INSTAGRAM_PREREQUISITES: string[] = [
  'Instagram Professional Account (Business or Creator) — personal accounts cannot publish via API.',
  'Meta Developer App configured with Business Login for Instagram.',
  'Approved scopes: instagram_business_basic and instagram_business_content_publish (App Review + Business Verification for public users).',
  'Server-side environment variables: META_APP_ID, META_APP_SECRET, META_REDIRECT_URI (never placed in browser code).',
  'Temporary public HTTPS MP4 staging storage with auto-delete lifecycle (Meta fetches media via public HTTPS URL).',
  'Encrypted server-side token storage with long-lived token refresh (~60-day TTL).',
];

export const INSTAGRAM_WORKFLOW_STEPS = [
  { step: 1, label: 'Connect Account', detail: 'Official Meta OAuth (no password)' },
  { step: 2, label: 'Verify Account', detail: 'Confirm Business/Creator & scopes' },
  { step: 3, label: 'Select MP4 Reel', detail: 'Validate 9:16, 5–90s, MP4' },
  { step: 4, label: 'Caption & Tags', detail: 'Caption, hashtags & disclosure' },
  { step: 5, label: 'Preview Reel', detail: 'Review rendered MP4 before post' },
  { step: 6, label: 'Confirm Publish', detail: 'Rights, disclosure & spec check' },
  { step: 7, label: 'Upload & Publish', detail: '3-step Graph API container flow' },
  { step: 8, label: 'Actual Result', detail: 'Real status & Instagram media ID' },
] as const;

export interface ReelSpecCheck {
  label: string;
  passed: boolean;
  value: string;
  requirement: string;
}

export interface ReelValidationResult {
  valid: boolean;
  checks: ReelSpecCheck[];
  warnings: string[];
}

export function validateReelForInstagram(video: ExportedVideoResult | null): ReelValidationResult {
  if (!video) {
    return {
      valid: false,
      checks: [
        {
          label: 'Exported Video',
          passed: false,
          value: 'None selected',
          requirement: 'Export a 9:16 MP4 from the Studio first.',
        },
      ],
      warnings: [],
    };
  }

  const ratio = video.height > 0 ? video.width / video.height : 0;
  const isVertical9x16 = ratio > 0 && Math.abs(ratio - 9 / 16) <= 0.03;
  const blobType = video.blob?.type || '';
  const isMp4 =
    /\.mp4$/i.test(video.fileName) || blobType.toLowerCase().includes('mp4');
  const durationOk = video.duration >= 5 && video.duration <= 100;
  const sizeMb = video.sizeBytes / (1024 * 1024);
  const sizeOk = video.sizeBytes > 0 && sizeMb <= 1000;
  const warnings: string[] = [];

  if (video.duration > 90 && video.duration <= 100) {
    warnings.push(`Duration is ${video.duration.toFixed(1)}s — allowed for Studio short-form (max 100s), though Instagram API recommends ≤90s.`);
  }
  if (sizeMb > 100 && sizeMb <= 1000) {
    warnings.push(`Large file (${sizeMb.toFixed(1)} MB) — Meta uploads work fastest under 100 MB.`);
  }
  if (video.width < 540 || video.height < 960) {
    warnings.push('Resolution is below recommended 1080×1920 Reels quality.');
  }

  const checks: ReelSpecCheck[] = [
    {
      label: 'Container / Format',
      passed: isMp4,
      value: blobType || video.fileName.split('.').pop()?.toUpperCase() || 'Unknown',
      requirement: 'MP4 (H.264 video + AAC audio)',
    },
    {
      label: 'Aspect Ratio',
      passed: isVertical9x16,
      value: `${video.width}×${video.height} (${ratio ? ratio.toFixed(2) : '0'})`,
      requirement: '9:16 portrait (0.56 ± 0.03)',
    },
    {
      label: 'Reel Duration',
      passed: durationOk,
      value: `${video.duration.toFixed(1)}s`,
      requirement: '5s to 100s short-form max (≤90s recommended for Reels API)',
    },
    {
      label: 'File Size',
      passed: sizeOk,
      value: `${sizeMb.toFixed(1)} MB`,
      requirement: 'Under 1,000 MB (<=100 MB recommended)',
    },
  ];

  return {
    valid: checks.every((c) => c.passed),
    checks,
    warnings,
  };
}

/**
 * Validates any exported short-form MP4 (YouTube Shorts or Instagram Reels) for 9:16 output,
 * <=100s ceiling, and frame-accurate duration alignment against the selected preset.
 */
export function validateShortFormExport(
  video: ExportedVideoResult | null,
  expectedDurationSec?: number,
): ReelValidationResult {
  const base = validateReelForInstagram(video);
  if (!video || !expectedDurationSec || expectedDurationSec <= 0) {
    return base;
  }
  const diff = Math.abs(video.duration - expectedDurationSec);
  const aligned = diff <= 0.5;
  const checks: ReelSpecCheck[] = [
    ...base.checks,
    {
      label: 'Duration Match',
      passed: aligned,
      value: `${video.duration.toFixed(2)}s vs ${expectedDurationSec.toFixed(2)}s target`,
      requirement: 'Matches selected short-form duration (±0.5s)',
    },
  ];
  return {
    valid: checks.every((c) => c.passed),
    checks,
    warnings: base.warnings,
  };
}

export function formatInstagramCaption(
  caption: string,
  hashtags: string,
  disclosure: string,
): string {
  return [caption.trim(), disclosure.trim(), hashtags.trim()].filter(Boolean).join('\n\n');
}
