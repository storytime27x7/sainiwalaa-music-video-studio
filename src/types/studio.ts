export type PageId =
  | 'dashboard'
  | 'studio'
  | 'projects'
  | 'templates'
  | 'youtube'
  | 'settings'
  | 'help';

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

export type ExportResolution = '720p' | '1080p';

export type ExportQuality = 'standard' | 'high';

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
}

export interface YouTubeAuthState {
  accessToken: string | null;
  expiresAt: number | null;
  channelTitle: string | null;
  channelId: string | null;
}

export const FORMAT_SPECS: Record<
  AspectFormat,
  { label: string; width: number; height: number; lowMemWidth: number; lowMemHeight: number; ratioLabel: string }
> = {
  landscape: {
    label: 'YouTube Landscape',
    width: 1920,
    height: 1080,
    lowMemWidth: 1280,
    lowMemHeight: 720,
    ratioLabel: '16:9',
  },
  shorts: {
    label: 'YouTube Shorts',
    width: 1080,
    height: 1920,
    lowMemWidth: 720,
    lowMemHeight: 1280,
    ratioLabel: '9:16',
  },
  square: {
    label: 'Square',
    width: 1080,
    height: 1080,
    lowMemWidth: 720,
    lowMemHeight: 720,
    ratioLabel: '1:1',
  },
};
