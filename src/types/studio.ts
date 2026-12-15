export type PageId =
  | 'dashboard'
  | 'library'
  | 'mixer'
  | 'bundle'
  | 'studio'
  | 'projects'
  | 'templates'
  | 'youtube'
  | 'storage'
  | 'settings'
  | 'help'
  | 'privacy'
  | 'terms';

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
}

export interface TextOverlayConfig {
  title: string;
  artist: string;
  album: string;
  subtitle: string;
  customText: string;
  fontFamily: 'Outfit' | 'Plus Jakarta Sans' | 'JetBrains Mono' | 'Georgia';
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
  description: string;
  previewImage: string;
  visualizer: VisualizerConfig;
  effects: EffectsConfig;
  background: Partial<BackgroundConfig>;
  textStyle: Partial<TextOverlayConfig>;
}

export interface StudioProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  format: AspectFormat;
  fps: 24 | 30;
  activeTemplateId: string | null;
  audioMeta: AudioMeta | null;
  logo: LogoConfig;
  background: BackgroundConfig;
  visualizer: VisualizerConfig;
  effects: EffectsConfig;
  textOverlay: TextOverlayConfig;
  captions: CaptionCue[];
  tracks: TimelineTrack[];
}

export interface StudioSettings {
  defaultFormat: AspectFormat;
  defaultFps: 24 | 30;
  lowMemoryMode: boolean;
  autoSaveLocal: boolean;
  googleClientId: string;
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

export type SongCategory = 'Desh Bhakti' | 'Bhajan' | 'Love' | 'Other Music';

export const SONG_CATEGORIES: SongCategory[] = [
  'Desh Bhakti',
  'Bhajan',
  'Love',
  'Other Music',
];

export const MAX_LIBRARY_SONGS = 5;
export const MAX_BUNDLE_SONGS = 10;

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
    label: 'YouTube Shorts',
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
