export type PageId =
  | 'dashboard'
  | 'library'
  | 'mixer'
  | 'bundle'
  | 'studio'
  | 'shayari'
  | 'affiliate'
  | 'projects'
  | 'templates'
  | 'youtube'
  | 'instagram'
  | 'storage'
  | 'settings'
  | 'help'
  | 'privacy'
  | 'terms';

export type ProjectMode = 'music-video' | 'shayari-reel' | 'affiliate-reel';

export type CreatorUiMode = 'simple' | 'advanced';

export type AspectFormat = 'landscape' | 'shorts' | 'square';

export type VisualizerType =
  | 'equalizer'
  | 'waveform'
  | 'circular'
  | 'spectrum'
  | 'pulse'
  | 'rings';

export type LogoPlacement =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center';

export type BackgroundMode = 'image' | 'gradient' | 'solid' | 'video';

export type BackgroundFit = 'cover' | 'contain' | 'fill';

export type TextPosition = 'top' | 'center' | 'bottom';

export type TextAnimation = 'none' | 'fade' | 'slide' | 'pulse';

export type StudioFontFamily =
  | 'Outfit'
  | 'Plus Jakarta Sans'
  | 'JetBrains Mono'
  | 'Georgia'
  | 'Noto Sans Devanagari';

export type ColorGradePreset =
  | 'none'
  | 'warm'
  | 'cool'
  | 'cinematic'
  | 'golden'
  | 'moody';

export type ImageMotionType =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'pan-up'
  | 'pan-down'
  | 'ken-burns'
  | 'crossfade'
  | 'slide'
  | 'blur';

export type TemplateCategory =
  | 'All Templates'
  | 'Desh Bhakti / Patriotic'
  | 'Bhajan / Devotional'
  | 'Rajasthani Folk'
  | 'Hindi Songs'
  | 'Romantic'
  | 'Sad Songs'
  | 'Attitude'
  | 'Motivation'
  | 'Shayari'
  | 'Festival / Celebration'
  | 'Affiliate Product Promotion'
  | 'Business / Product Advertisement'
  | 'Minimal / Cinematic';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'All Templates',
  'Desh Bhakti / Patriotic',
  'Bhajan / Devotional',
  'Rajasthani Folk',
  'Hindi Songs',
  'Romantic',
  'Sad Songs',
  'Attitude',
  'Motivation',
  'Shayari',
  'Festival / Celebration',
  'Affiliate Product Promotion',
  'Business / Product Advertisement',
  'Minimal / Cinematic',
];

export type TemplateMotif =
  | 'none'
  | 'tricolor'
  | 'temple'
  | 'desert'
  | 'floral'
  | 'neon'
  | 'cinematic'
  | 'product'
  | 'shayari'
  | 'festival';

export interface AudioMeta {
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  sampleRate: number;
  channels: number;
  trimStart: number;
  trimEnd: number;
  volume: number;
  peaks: number[];
}

export interface LogoConfig {
  dataUrl: string | null;
  fileName: string | null;
  placement: LogoPlacement;
  size: number; // percentage of frame width (5 - 40)
  opacity: number; // 0 - 1
  margin: number; // px at 1080p scale
}

export interface WatermarkConfig {
  enabled: boolean;
  username: string;
  placement: LogoPlacement;
  opacity: number; // 0.1 - 1
  scale: number; // 0.6 - 1.6
}

export interface BackgroundConfig {
  mode: BackgroundMode;
  imageUrl: string | null;
  imageName: string | null;
  videoUrl: string | null;
  videoName: string | null;
  color1: string;
  color2: string;
  gradientAngle: number;
  fit: BackgroundFit;
  cropX: number; // -50 to 50
  cropY: number; // -50 to 50
  dimOverlay: number; // 0 - 0.85
}

export interface VisualizerConfig {
  enabled: boolean;
  type: VisualizerType;
  primaryColor: string;
  secondaryColor: string;
  sensitivity: number; // 0.5 - 2.5
  barCount: number; // 24 - 96
  positionY: number; // 15 - 88 (% of frame height)
  scale: number; // 0.5 - 1.8
}

export interface EffectsConfig {
  glow: boolean;
  particles: boolean;
  lightRays: boolean;
  musicBars: boolean;
  movingBg: boolean;
  smoothZoom: boolean;
  gradientAnimation: boolean;
  soundReactive: boolean;
  intensity: number; // 0.2 - 1.5
  // Advanced lighting, particles, image grading & motion (all optional for v1 backward compatibility)
  softGlow?: boolean;
  neonGlow?: boolean;
  goldenGlow?: boolean;
  bloom?: boolean;
  spotlight?: boolean;
  lensFlare?: boolean;
  volumetricLight?: boolean;
  bokeh?: boolean;
  lightLeaks?: boolean;
  dustParticles?: boolean;
  diyaGlow?: boolean;
  vignette?: number; // 0 - 0.9
  brightness?: number; // 0.5 - 1.6
  contrast?: number; // 0.6 - 1.6
  saturation?: number; // 0 - 2.0
  blur?: number; // 0 - 12 px
  colorGrade?: ColorGradePreset;
  fxColor?: string;
  fxSpeed?: number; // 0.3 - 2.5
  fxOpacity?: number; // 0.1 - 1.0
  imageMotion?: ImageMotionType;
  motionDuration?: number; // seconds per cycle (4 - 30)
}

export interface TextOverlayConfig {
  title: string;
  artist: string;
  album: string;
  subtitle: string;
  customText: string;
  fontFamily: StudioFontFamily;
  color: string;
  accentColor: string;
  size: number; // scale 0.6 - 1.8
  position: TextPosition;
  animation: TextAnimation;
}

export interface CaptionCue {
  id: string;
  startTime: number; // seconds relative to trimmed timeline
  endTime: number;
  text: string;
}

export type ShayariAnimation =
  | 'fade'
  | 'slide-up'
  | 'typewriter'
  | 'blur-in'
  | 'zoom-fade';

export interface ShayariSlide {
  id: string;
  text: string;
  author?: string;
  startTime: number;
  endTime: number;
  animation: ShayariAnimation;
  fontFamily: StudioFontFamily;
  fontSize: number; // scale 0.7 - 1.8
  fontWeight: 400 | 500 | 600 | 700;
  color: string;
  accentColor: string;
  align: 'left' | 'center' | 'right';
  shadow: boolean;
  stroke: boolean;
  gradientText: boolean;
  panelEnabled: boolean;
  panelOpacity: number; // 0.15 - 0.9
}

export interface ShayariReelConfig {
  slides: ShayariSlide[];
  defaultFontFamily: StudioFontFamily;
  defaultColor: string;
  defaultAccentColor: string;
  defaultAnimation: ShayariAnimation;
  showSafeZoneGuides: boolean;
  authorTag: string;
}

export type ProductSlideMotion =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'slide'
  | 'crossfade';

export interface AffiliateProductPhoto {
  id: string;
  fileName: string;
  mediaKey: string | null;
  previewUrl: string | null;
  duration: number; // seconds
  motion: ProductSlideMotion;
}

export interface AffiliateReelConfig {
  photos: AffiliateProductPhoto[];
  productName: string;
  price: string;
  mrp: string;
  discountBadge: string;
  offerText: string;
  ctaText: string; // e.g. COMMENT FOR ORDER
  ctaEnabled: boolean;
  ctaKeywords: string[]; // e.g. ['YES', 'PP', 'ORDER', 'LINK']
  ctaAnimation: 'pulse' | 'slide' | 'glow';
  title: string;
  caption: string;
  tags: string;
  hashtags: string;
  affiliateLink: string;
  includeDisclosure: boolean;
  disclosureText: string;
  showSafeZoneGuides: boolean;
  badgeColor: string;
  accentColor: string;
}

export interface ProjectExportSettings {
  resolution: ExportResolution;
  quality: 'small' | 'balanced' | 'high';
  targetVideoKbps?: number;
  ffmpegPreset?: 'ultrafast' | 'superfast' | 'veryfast';
  useWorker?: boolean;
}

export type TrackId =
  | 'audio'
  | 'background'
  | 'logo'
  | 'text'
  | 'lyrics'
  | 'visualizer'
  | 'effects';

export interface TimelineTrack {
  id: TrackId;
  label: string;
  enabled: boolean;
  startTime: number;
  endTime: number;
  color: string;
}

export interface VideoTemplate {
  id: string;
  name: string;
  category: 'STATIC' | 'ANIMATED';
  templateCategory?: TemplateCategory;
  recommendedUse?: string;
  platforms?: Array<'youtube' | 'instagram'>;
  aspectHint?: AspectFormat;
  themeColors?: [string, string, string];
  motif?: TemplateMotif;
  description: string;
  previewImage: string;
  visualizer: VisualizerConfig;
  effects: EffectsConfig;
  background: Partial<BackgroundConfig>;
  textStyle: Partial<TextOverlayConfig>;
}

export interface StudioProject {
  id: string;
  schemaVersion?: number;
  mode?: ProjectMode;
  name: string;
  createdAt: string;
  updatedAt: string;
  format: AspectFormat;
  fps: 24 | 30;
  activeTemplateId: string | null;
  audioMeta: AudioMeta | null;
  logo: LogoConfig;
  watermark?: WatermarkConfig;
  background: BackgroundConfig;
  visualizer: VisualizerConfig;
  effects: EffectsConfig;
  textOverlay: TextOverlayConfig;
  captions: CaptionCue[];
  tracks: TimelineTrack[];
  shayariConfig?: ShayariReelConfig;
  affiliateConfig?: AffiliateReelConfig;
  exportSettings?: ProjectExportSettings;
}

export interface StudioSettings {
  defaultFormat: AspectFormat;
  defaultFps: 24 | 30;
  lowMemoryMode: boolean;
  autoSaveLocal: boolean;
  googleClientId: string;
  creatorUiMode?: CreatorUiMode;
  defaultUsername?: string;
  instagramBackendUrl?: string;
}

export type ExportResolution = '480p' | '720p' | '1080p';

export type ExportQuality = 'small' | 'balanced' | 'high' | 'standard';

export type ExportStage =
  | 'idle'
  | 'preparing-audio'
  | 'preparing-visuals'
  | 'rendering-video'
  | 'encoding-mp4'
  | 'finalizing'
  | 'ready'
  | 'error'
  | 'cancelled';

export interface ExportProgress {
  phase: ExportStage;
  percent: number;
  message: string;
  elapsedSeconds: number;
  currentFrame?: number;
  totalFrames?: number;
  estimatedSecondsRemaining?: number | null;
}

export interface ExportTimingBreakdown {
  engine: 'webcodecs' | 'ffmpeg-wasm';
  hardwareAccelerated: boolean;
  audioProcessingMs: number;
  frameRenderMs: number;
  videoEncodeMs: number;
  finalizeMs: number;
  totalExportMs: number;
  effectiveFps: number;
  outputBitrateKbps?: number;
  usedWorker?: boolean;
}

export interface ExportedVideoResult {
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  sizeBytes: number;
  codecValidated: boolean;
  renderTimeSeconds: number;
  timing?: ExportTimingBreakdown;
}

export type JobStatus = 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface RenderJobRecord {
  jobId: string;
  type: 'render' | 'youtube-upload' | 'instagram-publish';
  projectId: string;
  projectName: string;
  status: JobStatus;
  percent: number;
  message: string;
  startedAt: number;
  updatedAt: number;
  igContainerId?: string;
  resumableRef?: string;
}

export type SaveStateStatus = 'idle' | 'saving' | 'saved' | 'failed' | 'quota-exceeded';

export interface YouTubeAuthState {
  accessToken: string | null;
  expiresAt: number | null;
  channelTitle: string | null;
  channelId: string | null;
  scope?: string;
  authorizedAt?: number;
}

export interface YouTubeUploadHistoryItem {
  id: string;
  title: string;
  videoId: string;
  videoUrl: string;
  channelTitle?: string | null;
  channelId?: string | null;
  privacyStatus: 'private' | 'unlisted' | 'public';
  categoryId: string;
  language?: string;
  madeForKids: boolean;
  captionUploaded?: boolean;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
}

export interface InstagramAccountState {
  connected: boolean;
  username: string | null;
  igUserId: string | null;
  accountType: 'BUSINESS' | 'CREATOR' | null;
  manualUsernameFallback: string;
  connectedAt?: string;
  backendConfigured: boolean;
}

export type SongCategory = 'Desh Bhakti' | 'Bhajan' | 'Love' | 'Other Music';

export const SONG_CATEGORIES: SongCategory[] = [
  'Desh Bhakti',
  'Bhajan',
  'Love',
  'Other Music',
];

export const MAX_LIBRARY_SONGS = 5;
export const MAX_BUNDLE_SONGS = 10;
export const MAX_AFFILIATE_PHOTOS = 5;

export interface LibrarySong {
  id: string;
  name: string;
  singer: string;
  category: SongCategory;
  duration: number;
  fileSize: number;
  fileName: string;
  mimeType: string;
  fingerprint: string;
  uploadedAt: string;
  mediaKey: string;
}

export type MixTrackRole =
  | 'main'
  | 'background'
  | 'instrumental'
  | 'ambient'
  | 'intro'
  | 'outro'
  | 'voiceover';

export type AudioOwnershipType =
  | 'original'
  | 'user-recording'
  | 'licensed'
  | 'royalty-free'
  | 'unverified';

export interface AudioMixTrack {
  id: string;
  role: MixTrackRole;
  label: string;
  fileName: string | null;
  fileSize: number;
  duration: number;
  volume: number;
  muted: boolean;
  startTime: number;
  endTime: number;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  loop: boolean;
  ownershipType: AudioOwnershipType;
  licenseNote: string;
  mediaKey: string | null;
}

export interface BundleTrackItem {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  fingerprint: string;
  file: File;
}

export interface MusicBundleConfig {
  name: string;
  category: SongCategory;
  description: string;
  coverImageUrl: string | null;
  coverFileName: string | null;
  crossfadeSeconds: number;
  bgInstrumentalVolume: number;
}

export const FORMAT_SPECS: Record<
  AspectFormat,
  {
    label: string;
    width: number;
    height: number;
    lowMemWidth: number;
    lowMemHeight: number;
    sdWidth: number;
    sdHeight: number;
    ratioLabel: string;
  }
> = {
  landscape: {
    label: 'YouTube Landscape',
    width: 1920,
    height: 1080,
    lowMemWidth: 1280,
    lowMemHeight: 720,
    sdWidth: 854,
    sdHeight: 480,
    ratioLabel: '16:9',
  },
  shorts: {
    label: 'YouTube Shorts / Reels',
    width: 1080,
    height: 1920,
    lowMemWidth: 720,
    lowMemHeight: 1280,
    sdWidth: 480,
    sdHeight: 854,
    ratioLabel: '9:16',
  },
  square: {
    label: 'Square',
    width: 1080,
    height: 1080,
    lowMemWidth: 720,
    lowMemHeight: 720,
    sdWidth: 480,
    sdHeight: 480,
    ratioLabel: '1:1',
  },
};
