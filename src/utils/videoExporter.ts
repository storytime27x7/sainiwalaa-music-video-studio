import type { FFmpeg as FFmpegType } from '@ffmpeg/ffmpeg';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import {
  FORMAT_SPECS,
  type AspectFormat,
  type ExportedVideoResult,
  type ExportErrorKind,
  type ExportMergeStrategy,
  type ExportPresetId,
  type ExportProgress,
  type ExportQuality,
  type ExportResolution,
  type ExportSegmentResult,
  type ExportTimingBreakdown,
  type RenderJobRecord,
  type StudioProject,
} from '../types/studio';
import {
  computeDeterministicAudioFrame,
  encodeAudioBufferToWav,
  extractPcmFromAudioBuffer,
  extractTrimmedStereoPlanar,
  mixStudioExportAudioWav,
  mixStudioExportStereoPcm,
  type AudioAnalysisFrame,
} from './audioAnalysis';
import {
  canUseStaticBackgroundCache,
  renderBackgroundLayerToCanvas,
  renderStudioFrame,
  type RenderLayerCache,
  type RenderResources,
} from './canvasRenderer';
import { ALL_STUDIO_FONT_FAMILIES, ensureStudioFontsLoaded } from './fonts';
import { saveActiveJob } from './jobStorage';
import { loadCategorizedMedia } from './mediaStorage';
import { formatBytes, sanitizeText } from './security';
import { buildDesktopMergeHelpers } from './segmentStorage';
import {
  MAX_SHORT_FORM_DURATION_SEC,
  ensureShortFormHookConfig,
  resolveShortFormDuration,
} from './shortFormDuration';

export const MIN_DEFAULT_SEGMENT_SEC = 300; // 5 minutes
export const MAX_DEFAULT_SEGMENT_SEC = 480; // 8 minutes
export const MAX_SAFE_SEGMENT_SEC = 540; // 9 minutes (strictly under 10-min / 600s browser render limit)

export type ExportEnginePreference = 'auto' | 'webcodecs' | 'ffmpeg';
export type FfmpegSpeedPreset = 'ultrafast' | 'superfast' | 'veryfast';

export interface LongVideoExportPreset {
  id: ExportPresetId;
  label: string;
  shortLabel: string;
  description: string;
  resolution: ExportResolution;
  fps: 24 | 30;
  quality: 'small' | 'balanced' | 'high';
  targetVideoKbps: number;
  audioKbps: number;
  segmentDurationSec: number;
  bestFor: string;
}

export const LONG_VIDEO_EXPORT_PRESETS: LongVideoExportPreset[] = [
  {
    id: 'low-mem-480p',
    label: '480p Low Memory',
    shortLabel: '480p Eco',
    description: 'Smallest RAM & file size with 7-min segments for mobile or older laptops.',
    resolution: '480p',
    fps: 24,
    quality: 'small',
    targetVideoKbps: 420,
    audioKbps: 128,
    segmentDurationSec: 420,
    bestFor: 'Low-RAM devices & quick drafts',
  },
  {
    id: 'recommended-720p',
    label: '720p Recommended',
    shortLabel: '720p Best',
    description: 'Smooth YouTube HD balance with 6-min segments for long multi-song bundles.',
    resolution: '720p',
    fps: 24,
    quality: 'balanced',
    targetVideoKbps: 1200,
    audioKbps: 160,
    segmentDurationSec: 360,
    bestFor: 'Multi-song bundles & fast reliable exports',
  },
  {
    id: 'long-1080p',
    label: '1080p Long Video / Optimized',
    shortLabel: '1080p Opt',
    description: 'Full HD 1080p tuned bitrate with 5-min segments for 50–60+ min uploads.',
    resolution: '1080p',
    fps: 24,
    quality: 'balanced',
    targetVideoKbps: 1350,
    audioKbps: 160,
    segmentDurationSec: 300,
    bestFor: '15–60+ min Full HD YouTube jukeboxes',
  },
  {
    id: 'hq-1080p',
    label: '1080p High Quality',
    shortLabel: '1080p HQ',
    description: 'Maximum sharpness, 30 FPS & 256k AAC with 5-min segments (larger MP4 output).',
    resolution: '1080p',
    fps: 30,
    quality: 'high',
    targetVideoKbps: 4400,
    audioKbps: 256,
    segmentDurationSec: 300,
    bestFor: 'Short songs & high-RAM desktop PCs',
  },
];

export function getExportPresetById(id: ExportPresetId): LongVideoExportPreset {
  return (
    LONG_VIDEO_EXPORT_PRESETS.find((p) => p.id === id) ??
    LONG_VIDEO_EXPORT_PRESETS[1]
  );
}

export function getRecommendedPresetId(
  durationSeconds: number,
  deviceMemoryGb?: number,
): ExportPresetId {
  const ram =
    deviceMemoryGb ??
    (typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4
      : 4);
  if (durationSeconds >= 1800) {
    return ram <= 4 ? 'low-mem-480p' : 'recommended-720p';
  }
  if (durationSeconds > 600) {
    return ram >= 8 ? 'long-1080p' : 'recommended-720p';
  }
  return ram <= 2 ? 'low-mem-480p' : ram >= 8 ? 'hq-1080p' : 'recommended-720p';
}

export interface ExportSegmentSpec {
  index: number; // 0-based
  total: number;
  startFrame: number;
  endFrame: number; // exclusive
  frameCount: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface ClassifiedExportError {
  kind: ExportErrorKind;
  userMessage: string;
  suggestion: string;
}

export interface ExportOptions {
  project: StudioProject;
  audioBuffer: AudioBuffer;
  bgMusicBuffer?: AudioBuffer | null;
  sfxBuffer?: AudioBuffer | null;
  format: AspectFormat;
  resolution?: ExportResolution;
  fps: 24 | 30;
  quality?: ExportQuality;
  targetVideoKbps?: number;
  targetAudioKbps?: number;
  segmentDurationSec?: number;
  preferredSplitPointsSec?: number[];
  ffmpegPreset?: FfmpegSpeedPreset;
  lowMemoryMode?: boolean;
  preferredEngine?: ExportEnginePreference;
  resumeSegments?: ExportSegmentResult[];
  onSegmentComplete?: (segment: ExportSegmentResult) => void;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

export class SegmentRenderError extends Error {
  failedSegmentIndex: number;
  segmentStartSec: number;
  segmentEndSec: number;

  constructor(
    message: string,
    failedSegmentIndex: number,
    segmentStartSec: number,
    segmentEndSec: number,
    cause?: unknown,
  ) {
    super(message);
    this.name = 'SegmentRenderError';
    this.failedSegmentIndex = failedSegmentIndex;
    this.segmentStartSec = segmentStartSec;
    this.segmentEndSec = segmentEndSec;
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

export interface ExportPlan {
  width: number;
  height: number;
  fps: 24 | 30;
  resolution: ExportResolution;
  quality: 'small' | 'balanced' | 'high';
  duration: number;
  totalFrames: number;
  crfValue: string;
  jpegQuality: number;
  audioKbps: number;
  ffmpegPreset: FfmpegSpeedPreset;
  estimatedVideoKbps: number;
  estimatedOutputBytes: number;
  estimatedMemoryBytes: number;
  segmentDurationSec: number;
  minSegmentSec: number;
  maxSegmentSec: number;
  allSegmentsUnderTenMin: boolean;
  totalSegments: number;
  segments: ExportSegmentSpec[];
  recommendedPresetId: ExportPresetId;
  canAutoMergeInBrowser: boolean;
  mergeStrategy: ExportMergeStrategy;
  estimatedMergePeakBytes: number;
  ramEstimateNote: string;
  memoryWarning: string | null;
}

export interface WebCodecsSelection {
  supported: boolean;
  videoCodec?: string;
  hardwareAcceleration?: HardwareAcceleration;
  audioCodec?: string;
  audioSampleRate?: number;
  reason?: string;
}

export function getExportCapabilities(): {
  offscreenCanvas: boolean;
  hardwareAccelerationLikely: boolean;
  webAssembly: boolean;
  webCodecsVideo: boolean;
  webCodecsAudio: boolean;
} {
  const offscreenCanvas = typeof OffscreenCanvas !== 'undefined';
  const hardwareAccelerationLikely =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency >= 2;
  const webAssembly = typeof WebAssembly !== 'undefined';
  const webCodecsVideo =
    typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
  const webCodecsAudio =
    typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined';
  return {
    offscreenCanvas,
    hardwareAccelerationLikely,
    webAssembly,
    webCodecsVideo,
    webCodecsAudio,
  };
}

/**
 * Computes exact integer microsecond timestamp and gapless duration for a video frame.
 */
export function computeVideoFrameTiming(
  frameIndex: number,
  fps: number,
): { timestampUs: number; durationUs: number; timelineSec: number } {
  const timestampUs = Math.round((frameIndex * 1_000_000) / fps);
  const nextTimestampUs = Math.round(((frameIndex + 1) * 1_000_000) / fps);
  return {
    timestampUs,
    durationUs: Math.max(1, nextTimestampUs - timestampUs),
    timelineSec: frameIndex / fps,
  };
}

/**
 * Computes microsecond timestamp for sequential planar audio chunks.
 */
export function computeAudioChunkTimestampUs(
  sampleOffset: number,
  sampleRate: number,
): number {
  return Math.round((sampleOffset * 1_000_000) / sampleRate);
}

/**
 * Safely creates an MP4 Blob without duplicating multi-megabyte buffers when backing ArrayBuffer is exact.
 */
export function createMp4BlobFromBytes(bytes: Uint8Array): Blob {
  if (
    typeof SharedArrayBuffer === 'undefined' ||
    !(bytes.buffer instanceof SharedArrayBuffer)
  ) {
    if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
      return new Blob([bytes.buffer as ArrayBuffer], { type: 'video/mp4' });
    }
    return new Blob([bytes as unknown as BlobPart], { type: 'video/mp4' });
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'video/mp4' });
}

/**
 * Triggers a non-blocking browser file download for an exported MP4 object URL.
 */
export function triggerMp4Download(url: string, fileName: string): number {
  if (typeof document === 'undefined' || !url) return 0;
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return Math.max(0, Math.round((end - start) * 10) / 10);
}

export function revokeObjectUrlSafely(url: string | null | undefined): boolean {
  if (!url || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return false;
  }
  try {
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Defers revoking an exported MP4 Blob URL so browser-managed downloads initiated
 * right before SPA navigation have plenty of time to start safely.
 */
export function scheduleBlobUrlRevoke(
  url: string | null | undefined,
  delayMs = 60_000,
): ReturnType<typeof setTimeout> | null {
  if (!url || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return null;
  }
  return setTimeout(() => {
    revokeObjectUrlSafely(url);
  }, Math.max(1000, delayMs));
}

// Fast main-thread yield via MessageChannel (avoids 4ms Chrome setTimeout clamping)
function yieldToMain(): Promise<void> {
  if (typeof MessageChannel !== 'undefined') {
    return new Promise((resolve) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => {
        ch.port1.close();
        ch.port2.close();
        resolve();
      };
      ch.port2.postMessage(null);
    });
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export interface WebCodecsGlobals {
  VideoEncoder?: typeof VideoEncoder;
  AudioEncoder?: typeof AudioEncoder;
  hasFrameConstructors?: boolean;
}

/**
 * Probes WebCodecs H.264 + AAC availability across hardware-first profiles and proper AVC levels.
 */
export async function selectWebCodecsConfig(
  width: number,
  height: number,
  fps: number,
  videoBitrateKbps: number,
  audioSampleRate: number,
  audioBitrateKbps: number,
  globals?: WebCodecsGlobals,
): Promise<WebCodecsSelection> {
  const VideoEnc = globals?.VideoEncoder ?? (typeof VideoEncoder !== 'undefined' ? VideoEncoder : undefined);
  const AudioEnc = globals?.AudioEncoder ?? (typeof AudioEncoder !== 'undefined' ? AudioEncoder : undefined);
  const hasFrames =
    globals?.hasFrameConstructors ??
    (typeof VideoFrame !== 'undefined' && typeof AudioData !== 'undefined');

  if (!VideoEnc || !AudioEnc || !hasFrames) {
    return { supported: false, reason: 'WebCodecs API unavailable in this browser' };
  }

  if (width % 2 !== 0 || height % 2 !== 0) {
    return { supported: false, reason: 'Dimensions must be even for H.264 YUV420 encoding' };
  }

  const pixelCount = width * height;
  // Level 3.1 (0x1f) caps at 1280x720; 1080p requires Level 4.0/4.2 (0x28 / 0x2a)
  const h264Candidates =
    pixelCount > 1280 * 720
      ? ['avc1.64002a', 'avc1.4d002a', 'avc1.420028', 'avc1.640028']
      : ['avc1.64001f', 'avc1.4d001f', 'avc1.42001f', 'avc1.64002a', 'avc1.4d002a'];

  const accelModes: HardwareAcceleration[] = [
    'prefer-hardware',
    'no-preference',
    'prefer-software',
  ];

  let chosenVideoCodec: string | undefined;
  let chosenAccel: HardwareAcceleration | undefined;

  for (const accel of accelModes) {
    for (const codec of h264Candidates) {
      try {
        const res = await VideoEnc.isConfigSupported({
          codec,
          width,
          height,
          bitrate: videoBitrateKbps * 1000,
          framerate: fps,
          hardwareAcceleration: accel,
          latencyMode: 'quality',
        });
        if (res?.supported) {
          chosenVideoCodec = codec;
          chosenAccel = accel;
          break;
        }
      } catch {
        // try next candidate
      }
    }
    if (chosenVideoCodec) break;
  }

  if (!chosenVideoCodec || !chosenAccel) {
    return {
      supported: false,
      reason: 'Browser does not support WebCodecs H.264 (AVC) encoding',
    };
  }

  const preferredRate = audioSampleRate === 48000 ? 48000 : 44100;
  const rateCandidates = Array.from(new Set([preferredRate, 48000, 44100]));
  let chosenAudioRate: number | undefined;

  for (const rate of rateCandidates) {
    try {
      const res = await AudioEnc.isConfigSupported({
        codec: 'mp4a.40.2',
        numberOfChannels: 2,
        sampleRate: rate,
        bitrate: audioBitrateKbps * 1000,
      });
      if (res?.supported) {
        chosenAudioRate = rate;
        break;
      }
    } catch {
      // try next sample rate
    }
  }

  if (!chosenAudioRate) {
    return {
      supported: false,
      reason: 'Browser does not support WebCodecs AAC (mp4a.40.2) encoding',
    };
  }

  return {
    supported: true,
    videoCodec: chosenVideoCodec,
    hardwareAcceleration: chosenAccel,
    audioCodec: 'mp4a.40.2',
    audioSampleRate: chosenAudioRate,
  };
}

// Reusable FFmpeg.wasm singleton & cached core URLs so repeated exports skip ~31MB WASM reload
let sharedFfmpeg: FFmpegType | null = null;
let sharedCoreUrls: { coreURL: string; wasmURL: string } | null = null;
let sharedFfmpegLoaded = false;

export function resetFfmpegInstance(): void {
  if (sharedFfmpeg) {
    try {
      sharedFfmpeg.terminate();
    } catch {
      // ignore termination errors
    }
    sharedFfmpeg = null;
  }
  sharedFfmpegLoaded = false;
}

export function isFfmpegCached(): boolean {
  return sharedFfmpegLoaded && sharedFfmpeg !== null;
}

function containsAsciiBox(bytes: Uint8Array, boxName: string): boolean {
  const limit = bytes.byteLength - 4;
  const b0 = boxName.charCodeAt(0);
  const b1 = boxName.charCodeAt(1);
  const b2 = boxName.charCodeAt(2);
  const b3 = boxName.charCodeAt(3);
  for (let i = 0; i <= limit; i++) {
    if (bytes[i] === b0 && bytes[i + 1] === b1 && bytes[i + 2] === b2 && bytes[i + 3] === b3) {
      return true;
    }
  }
  return false;
}

export function validateMp4Bytes(bytes: Uint8Array): { valid: boolean; reason?: string } {
  if (!bytes || bytes.byteLength < 32) {
    return { valid: false, reason: 'Generated MP4 output is empty or truncated.' };
  }
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp';
  if (!ftyp) {
    return { valid: false, reason: 'Output file failed MP4 ISO BMFF (ftyp) header validation.' };
  }
  return { valid: true };
}

export function validatePlayableMp4Bytes(bytes: Uint8Array): { valid: boolean; reason?: string } {
  const base = validateMp4Bytes(bytes);
  if (!base.valid) return base;
  if (!containsAsciiBox(bytes, 'moov') || !containsAsciiBox(bytes, 'mdat')) {
    return {
      valid: false,
      reason: 'Generated MP4 is missing required video/audio container atoms (moov/mdat).',
    };
  }
  return { valid: true };
}

export function normalizeExportQuality(q: ExportQuality = 'balanced'): 'small' | 'balanced' | 'high' {
  if (q === 'small') return 'small';
  if (q === 'high') return 'high';
  return 'balanced';
}

export function getDefaultSegmentDurationSec(
  resolution: ExportResolution,
  deviceMemoryGb?: number,
): number {
  const ram =
    deviceMemoryGb ??
    (typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4
      : 4);
  // Default segment duration: 5–8 minutes (300–480s), strictly under the 10-minute browser limit.
  if (resolution === '480p') return ram <= 2 ? 300 : 420;
  if (resolution === '720p') return ram <= 4 ? 300 : 360;
  return 300;
}

/**
 * Splits any video duration into contiguous, gapless, frame-aligned rendering segments.
 * Every segment is strictly capped under 10 minutes (MAX_SAFE_SEGMENT_SEC = 540s).
 * When song/scene transition timestamps are supplied, splits snap to nearby boundaries
 * to avoid cutting songs or important transitions mid-fade.
 */
export function buildExportSegments(
  durationSeconds: number,
  fps: 24 | 30,
  segmentDurationSec: number,
  options?: {
    preferredSplitPointsSec?: number[];
    minSegmentSec?: number;
    maxSegmentSec?: number;
  },
): ExportSegmentSpec[] {
  const safeDuration = Math.max(0.5, durationSeconds);
  const totalFrames = Math.max(1, Math.round(safeDuration * fps));
  const safeSegSec = Math.max(30, Math.min(MAX_SAFE_SEGMENT_SEC, Math.round(segmentDurationSec)));
  const maxSegSec = Math.max(
    safeSegSec,
    Math.min(MAX_SAFE_SEGMENT_SEC, Math.round(options?.maxSegmentSec ?? Math.max(safeSegSec, Math.min(MAX_SAFE_SEGMENT_SEC, safeSegSec + 120)))),
  );
  const minSegSec = Math.max(
    30,
    Math.min(safeSegSec, Math.round(options?.minSegmentSec ?? Math.max(30, safeSegSec - 90))),
  );
  const segFrames = Math.max(fps, safeSegSec * fps);
  const maxSegFrames = Math.max(segFrames, maxSegSec * fps);

  if (totalFrames <= segFrames) {
    return [
      {
        index: 0,
        total: 1,
        startFrame: 0,
        endFrame: totalFrames,
        frameCount: totalFrames,
        startSec: 0,
        endSec: totalFrames / fps,
        durationSec: totalFrames / fps,
      },
    ];
  }

  const splitPoints = (options?.preferredSplitPointsSec ?? [])
    .filter((t) => Number.isFinite(t) && t > 1 && t < safeDuration - 1)
    .sort((a, b) => a - b);

  const raw: Array<{ startFrame: number; endFrame: number }> = [];
  let startFrame = 0;

  while (startFrame < totalFrames) {
    const remainingFrames = totalFrames - startFrame;
    if (remainingFrames <= segFrames) {
      raw.push({ startFrame, endFrame: totalFrames });
      break;
    }

    const startSec = startFrame / fps;
    const targetSec = (startFrame + segFrames) / fps;
    const winStartSec = Math.max(startSec + minSegSec, targetSec - 90);
    const winEndSec = Math.min(
      safeDuration - 5,
      Math.min(startSec + maxSegSec, targetSec + 120),
    );

    let chosenEndFrame = Math.min(totalFrames, startFrame + segFrames);

    if (splitPoints.length > 0 && winEndSec > winStartSec) {
      let bestPoint: number | null = null;
      let bestDist = Infinity;
      for (const pt of splitPoints) {
        if (pt < winStartSec) continue;
        if (pt > winEndSec) break;
        const dist = Math.abs(pt - targetSec);
        if (dist < bestDist) {
          bestDist = dist;
          bestPoint = pt;
        }
      }
      if (bestPoint !== null) {
        const snapped = Math.round(bestPoint * fps);
        const clamped = Math.min(
          totalFrames,
          Math.min(startFrame + maxSegFrames, Math.max(startFrame + fps, snapped)),
        );
        chosenEndFrame = clamped;
      }
    }

    // Avoid creating a tiny orphan final segment (< 20s) if absorbing it stays strictly <= MAX_SAFE_SEGMENT_SEC
    const tailAfterCut = totalFrames - chosenEndFrame;
    if (
      tailAfterCut > 0 &&
      tailAfterCut <= 20 * fps &&
      totalFrames - startFrame <= MAX_SAFE_SEGMENT_SEC * fps
    ) {
      chosenEndFrame = totalFrames;
    }

    raw.push({ startFrame, endFrame: chosenEndFrame });
    startFrame = chosenEndFrame;
  }

  const total = raw.length;
  return raw.map((item, idx) => {
    const startSec = item.startFrame / fps;
    const endSec = item.endFrame / fps;
    return {
      index: idx,
      total,
      startFrame: item.startFrame,
      endFrame: item.endFrame,
      frameCount: item.endFrame - item.startFrame,
      startSec,
      endSec,
      durationSec: endSec - startSec,
    };
  });
}

export function generateSegmentFileName(
  baseName: string,
  width: number,
  height: number,
  index: number,
  total: number,
): string {
  const pad = String(Math.max(2, String(total).length));
  const partStr = String(index + 1).padStart(Number(pad), '0');
  const totalStr = String(total).padStart(Number(pad), '0');
  return `${baseName}_part_${partStr}_of_${totalStr}_${width}x${height}.mp4`;
}

export function buildConcatListFile(fileNames: string[]): string {
  return fileNames
    .map((name) => `file '${name.replace(/'/g, "'\\''")}'`)
    .join('\n');
}

export function classifyExportError(err: unknown): ClassifiedExportError {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown export error');
  const lower = raw.toLowerCase();

  if (
    err instanceof RangeError ||
    /out of memory|oom|allocation failed|array buffer|could not allocate|not enough memory|memory/i.test(lower)
  ) {
    return {
      kind: 'insufficient-memory',
      userMessage: 'Insufficient browser memory for this export configuration.',
      suggestion:
        'Try "480p Low Memory" or "720p Recommended", close extra browser tabs, or resume from the failed segment.',
    };
  }
  if (/concat|merge|combine segments|merged mp4/i.test(lower)) {
    return {
      kind: 'segment-merge',
      userMessage: 'Could not merge all segments into a single MP4 inside the browser.',
      suggestion:
        'Your rendered segments are safe and can be downloaded individually as numbered MP4 parts.',
    };
  }
  if (/audio decod|decodeaudio|audio buffer|corrupt audio|invalid audio|audio track/i.test(lower)) {
    return {
      kind: 'audio-decode',
      userMessage: 'Audio decoding failed for one or more tracks.',
      suggestion:
        'Verify the song file is a valid MP3 or WAV and re-export.',
    };
  }
  if (/unsupported|not supported|unavailable in this browser|avc|mp4a|mime|codec/i.test(lower)) {
    return {
      kind: 'unsupported-format',
      userMessage: 'This browser or media format does not support the selected encoder settings.',
      suggestion:
        'Switch to 720p Recommended or update to the latest Chrome/Edge desktop browser.',
    };
  }
  if (/videoencoder|videoframe|encoding failed|encode error|libx264|muxer|ftyp|moov|mdat/i.test(lower)) {
    return {
      kind: 'video-encode',
      userMessage: 'Video encoding failed while rendering a segment.',
      suggestion:
        'Use Resume Failed Segment or switch to 720p Recommended / 24 FPS.',
    };
  }
  return {
    kind: 'unknown',
    userMessage: raw || 'MP4 export failed.',
    suggestion: 'Try retrying or switching to 720p Recommended for better stability.',
  };
}

export function buildExportPlan(
  format: AspectFormat,
  fps: 24 | 30,
  durationSeconds: number,
  lowMemoryModeOrRes: boolean | ExportResolution,
  quality: ExportQuality = 'balanced',
  overrides?: {
    targetVideoKbps?: number;
    targetAudioKbps?: number;
    segmentDurationSec?: number;
    preferredSplitPointsSec?: number[];
    ffmpegPreset?: FfmpegSpeedPreset;
    deviceMemoryGb?: number;
  },
): ExportPlan {
  const spec = FORMAT_SPECS[format];
  const isLegacyLowMem = lowMemoryModeOrRes === true;
  // Never silently lower an explicitly selected resolution ('480p' | '720p' | '1080p').
  const resolution: ExportResolution = isLegacyLowMem
    ? '720p'
    : lowMemoryModeOrRes === false
      ? '1080p'
      : lowMemoryModeOrRes;

  const width =
    resolution === '480p'
      ? spec.sdWidth
      : resolution === '720p'
        ? spec.lowMemWidth
        : spec.width;
  const height =
    resolution === '480p'
      ? spec.sdHeight
      : resolution === '720p'
        ? spec.lowMemHeight
        : spec.height;

  const effectiveFps: 24 | 30 = isLegacyLowMem ? 24 : fps;
  const normalizedQuality = normalizeExportQuality(quality);
  const duration = Math.max(0.5, durationSeconds);
  const totalFrames = Math.max(1, Math.round(duration * effectiveFps));

  const presetSpecs = {
    small: {
      crfValue: '28',
      jpegQuality: 0.78,
      audioKbps: 128,
      videoKbpsByRes: { '480p': 420, '720p': 680, '1080p': 1050 },
    },
    balanced: {
      crfValue: '23',
      jpegQuality: 0.86,
      audioKbps: 192,
      videoKbpsByRes: { '480p': 800, '720p': 1200, '1080p': 2300 },
    },
    high: {
      crfValue: '18',
      jpegQuality: 0.94,
      audioKbps: 256,
      videoKbpsByRes: { '480p': 1400, '720p': 2600, '1080p': 4400 },
    },
  }[normalizedQuality];

  const requestedBitrate = overrides?.targetVideoKbps;
  const estimatedVideoKbps =
    requestedBitrate && Number.isFinite(requestedBitrate)
      ? Math.max(300, Math.min(12000, Math.round(requestedBitrate)))
      : presetSpecs.videoKbpsByRes[resolution];
  const ffmpegPreset: FfmpegSpeedPreset =
    overrides?.ffmpegPreset === 'superfast' || overrides?.ffmpegPreset === 'veryfast'
      ? overrides.ffmpegPreset
      : 'ultrafast';
  const audioKbps =
    overrides?.targetAudioKbps && Number.isFinite(overrides.targetAudioKbps)
      ? Math.max(96, Math.min(320, Math.round(overrides.targetAudioKbps)))
      : presetSpecs.audioKbps;

  const deviceMemoryGb =
    overrides?.deviceMemoryGb ??
    (typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4
      : 4);

  const segmentDurationSec =
    overrides?.segmentDurationSec && Number.isFinite(overrides.segmentDurationSec)
      ? Math.max(30, Math.min(MAX_SAFE_SEGMENT_SEC, Math.round(overrides.segmentDurationSec)))
      : getDefaultSegmentDurationSec(resolution, deviceMemoryGb);

  const segments = buildExportSegments(duration, effectiveFps, segmentDurationSec, {
    preferredSplitPointsSec: overrides?.preferredSplitPointsSec,
  });
  const totalSegments = segments.length;
  const segDurations = segments.map((s) => s.durationSec);
  const minSegmentSec = Math.min(...segDurations);
  const maxSegmentSec = Math.max(...segDurations);
  const allSegmentsUnderTenMin = segDurations.every((d) => d < 600);
  const activeSegmentSec = maxSegmentSec;

  const estimatedOutputBytes = Math.round(((estimatedVideoKbps + audioKbps) * 1000 / 8) * duration);

  // Realistic peak working-set RAM model for streaming segmented WebCodecs encoding:
  // encoder baseline + active canvas surfaces + bounded 6-frame encode queue + single-segment audio slice + single-segment MP4 buffer
  const runtimeBaselineBytes = 110 * 1024 * 1024;
  const rgbaFrameBytes = width * height * 4;
  const canvasSurfacesBytes = rgbaFrameBytes * 3;
  const encodeQueueBytes = rgbaFrameBytes * 6;
  const segmentAudioPcmBytes = Math.round(activeSegmentSec * 48000 * 2 * 4);
  const segmentOutputBytes = Math.round(
    (((estimatedVideoKbps + audioKbps) * 1000) / 8) * activeSegmentSec * 1.15,
  );
  const estimatedMemoryBytes =
    runtimeBaselineBytes +
    canvasSurfacesBytes +
    encodeQueueBytes +
    segmentAudioPcmBytes +
    segmentOutputBytes;

  // Browser single-file concat merge limit (FFmpeg.wasm MEMFS holds segment bytes + output bytes briefly)
  const safeMergeBytes =
    deviceMemoryGb <= 4 ? 420 * 1024 * 1024 : 750 * 1024 * 1024;
  const estimatedMergePeakBytes =
    totalSegments <= 1
      ? estimatedMemoryBytes
      : Math.round(estimatedOutputBytes * 1.35 + 128 * 1024 * 1024);
  const canAutoMergeInBrowser =
    totalSegments <= 1 || estimatedOutputBytes <= safeMergeBytes;
  const mergeStrategy: ExportMergeStrategy =
    totalSegments <= 1
      ? 'single-segment'
      : canAutoMergeInBrowser
        ? 'browser-ffmpeg-copy'
        : 'segmented-desktop-merge';

  const recommendedPresetId = getRecommendedPresetId(duration, deviceMemoryGb);
  const ramEstimateNote =
    'Estimated peak RAM per active segment (streaming encoder). Actual usage depends on GPU drivers, open tabs, and OS.';

  let memoryWarning: string | null = null;
  if (duration > 3600) {
    memoryWarning = `Very long export (${Math.round(duration / 60)} min). Rendering uses ${totalSegments} memory-safe segments (each under 10 min). ${
      canAutoMergeInBrowser
        ? 'Segments will auto-merge into one MP4 when finished.'
        : `Combined MP4 (~${formatBytes(estimatedOutputBytes)}) exceeds safe single-file browser merge RAM (~${formatBytes(safeMergeBytes)}), so numbered parts + lossless FFmpeg merge scripts will be provided.`
    }`;
  } else if (totalSegments > 1 && !canAutoMergeInBrowser) {
    memoryWarning = `Combined MP4 (~${formatBytes(estimatedOutputBytes)}) exceeds safe single-file browser merge limit (~${formatBytes(safeMergeBytes)}). Render will preserve your selected ${resolution} quality and provide ${totalSegments} numbered MP4 parts + lossless FFmpeg merge scripts — or choose "1080p Long Video / Optimized" / "720p Recommended" for single-file browser merge.`;
  } else if (resolution === '1080p' && quality === 'high' && duration > 600) {
    memoryWarning = `Long 1080p HQ export (${totalSegments} segments, ~${formatBytes(estimatedOutputBytes)} total). Consider "1080p Long Video / Optimized" or "720p Recommended" for faster encoding and smaller files.`;
  }

  return {
    width,
    height,
    fps: effectiveFps,
    resolution,
    quality: normalizedQuality,
    duration,
    totalFrames,
    crfValue: presetSpecs.crfValue,
    jpegQuality: presetSpecs.jpegQuality,
    audioKbps,
    ffmpegPreset,
    estimatedVideoKbps,
    estimatedOutputBytes,
    estimatedMemoryBytes,
    segmentDurationSec,
    minSegmentSec,
    maxSegmentSec,
    allSegmentsUnderTenMin,
    totalSegments,
    segments,
    recommendedPresetId,
    canAutoMergeInBrowser,
    mergeStrategy,
    estimatedMergePeakBytes,
    ramEstimateNote,
    memoryWarning,
  };
}

function loadImageElement(url: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function seekVideoTo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const dur = video.duration;
    const target = Number.isFinite(dur) && dur > 0 ? timeSec % dur : 0;
    if (Math.abs(video.currentTime - target) < 0.015) {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done, { once: true });
    video.currentTime = target;
    setTimeout(done, 150);
  });
}

function checkCodecAndCanvasSupport(): void {
  if (
    typeof document === 'undefined' ||
    typeof WebAssembly === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL?.createObjectURL !== 'function'
  ) {
    throw new Error('This browser does not support WebAssembly, Blob URLs, or HTML5 Canvas rendering required for MP4 export.');
  }
  const testCanvas = document.createElement('canvas');
  if (!testCanvas.getContext('2d')) {
    throw new Error('2D Canvas context could not be initialized.');
  }
}

function releaseCanvasSurface(canvas: HTMLCanvasElement | OffscreenCanvas | null): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // ignore release errors in restricted environments
  }
}

function createRenderSurface(width: number, height: number): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  encodeJpeg: (quality: number) => Promise<Uint8Array>;
  release: () => void;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    const offscreen = new OffscreenCanvas(width, height);
    const ctx = offscreen.getContext('2d', { alpha: false });
    if (ctx) {
      return {
        canvas: offscreen,
        ctx,
        encodeJpeg: async (q: number) => {
          const blob = await offscreen.convertToBlob({ type: 'image/jpeg', quality: q });
          return new Uint8Array(await blob.arrayBuffer());
        },
        release: () => releaseCanvasSurface(offscreen),
      };
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not acquire 2D Canvas rendering context.');
  }
  return {
    canvas,
    ctx,
    encodeJpeg: async (q: number) => {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode canvas frame.'))),
          'image/jpeg',
          q,
        );
      });
      return new Uint8Array(await blob.arrayBuffer());
    },
    release: () => releaseCanvasSurface(canvas),
  };
}

/**
 * Downscales overly large background images (e.g., 4K/8K photos) once before rendering so animated zoom/pan blits stay fast.
 */
function prepareOptimalBackgroundImage(
  bgImage: HTMLImageElement | null,
  targetW: number,
  targetH: number,
): HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null {
  if (!bgImage || !bgImage.complete || bgImage.naturalWidth <= 0) return bgImage;
  const maxW = Math.round(targetW * 1.25);
  const maxH = Math.round(targetH * 1.25);
  if (bgImage.naturalWidth <= maxW && bgImage.naturalHeight <= maxH) {
    return bgImage;
  }
  const scale = Math.max(maxW / bgImage.naturalWidth, maxH / bgImage.naturalHeight);
  const outW = Math.max(2, Math.round(bgImage.naturalWidth * scale));
  const outH = Math.max(2, Math.round(bgImage.naturalHeight * scale));
  const surf = createRenderSurface(outW, outH);
  surf.ctx.drawImage(bgImage, 0, 0, outW, outH);
  return surf.canvas;
}

async function prepareBackgroundVideo(project: StudioProject): Promise<HTMLVideoElement | null> {
  if (project.background.mode !== 'video' || !project.background.videoUrl) return null;
  const bgVideo = document.createElement('video');
  bgVideo.src = project.background.videoUrl;
  bgVideo.muted = true;
  bgVideo.playsInline = true;
  await new Promise<void>((resolve) => {
    bgVideo.onloadeddata = () => resolve();
    bgVideo.onerror = () => resolve();
    setTimeout(resolve, 2500);
  });
  return bgVideo;
}

function createReusableAnalysisFrame(fftSize = 256): AudioAnalysisFrame {
  const bins = fftSize / 2;
  return {
    frequencyData: new Uint8Array(bins),
    timeDomainData: new Uint8Array(bins),
    rms: 0,
    bass: 0,
    mid: 0,
    treble: 0,
  };
}

async function getOrLoadFfmpeg(
  checkAbort: () => void,
  onProgressMsg: (msg: string) => void,
): Promise<FFmpegType> {
  if (sharedFfmpeg && sharedFfmpegLoaded) {
    return sharedFfmpeg;
  }

  onProgressMsg('Loading FFmpeg.wasm fallback encoder...');

  const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('@ffmpeg/util'),
  ]);

  checkAbort();

  const coreCdnBases = [
    'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
    'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
  ];

  if (!sharedCoreUrls) {
    let lastErr: unknown = null;
    for (const baseURL of coreCdnBases) {
      try {
        checkAbort();
        const [coreURL, wasmURL] = await Promise.all([
          toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
          toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
        ]);
        sharedCoreUrls = { coreURL, wasmURL };
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!sharedCoreUrls) {
      throw new Error(
        `Unable to download FFmpeg.wasm encoder (${lastErr instanceof Error ? lastErr.message : 'network blocked'}). Check your internet connection.`,
      );
    }
  }

  const ffmpeg = new FFmpeg();
  await ffmpeg.load({
    coreURL: sharedCoreUrls.coreURL,
    wasmURL: sharedCoreUrls.wasmURL,
  });

  sharedFfmpeg = ffmpeg;
  sharedFfmpegLoaded = true;
  return ffmpeg;
}

/**
 * Primary Hardware-Accelerated Pipeline: WebCodecs (VideoEncoder H.264 + AudioEncoder AAC + mp4-muxer).
 * Eliminates per-frame JPEG encoding, MEMFS file I/O, and single-threaded WASM H.264 decoding/encoding.
 */
async function exportWithWebCodecs(params: {
  project: StudioProject;
  audioBuffer: AudioBuffer;
  bgMusicBuffer?: AudioBuffer | null;
  sfxBuffer?: AudioBuffer | null;
  plan: ExportPlan;
  codecConfig: WebCodecsSelection;
  trimStart: number;
  trimEnd: number;
  effectiveVolume: number;
  bgImage: HTMLImageElement | null;
  logoImage: HTMLImageElement | null;
  productImages: Array<HTMLImageElement | null>;
  slideImages?: Array<HTMLImageElement | null>;
  exportStartMs: number;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
  segmentSpec?: ExportSegmentSpec;
  fileNameOverride?: string;
  audioFadeOutSec?: number;
  padShortAudio?: boolean;
}): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
    bgMusicBuffer = null,
    sfxBuffer = null,
    plan,
    codecConfig,
    trimStart,
    trimEnd,
    effectiveVolume,
    bgImage,
    logoImage,
    productImages,
    slideImages,
    exportStartMs,
    signal,
    onProgress,
    segmentSpec,
    fileNameOverride,
    audioFadeOutSec = 0,
    padShortAudio = false,
  } = params;

  const segIndex = segmentSpec?.index ?? 0;
  const segTotal = segmentSpec?.total ?? 1;
  const segFrameCount = segmentSpec?.frameCount ?? plan.totalFrames;
  const timelineOffsetSec = segmentSpec?.startSec ?? 0;
  const segTrimStart = segmentSpec ? trimStart + segmentSpec.startSec : trimStart;
  const segTrimEnd = segmentSpec ? Math.min(trimEnd, trimStart + segmentSpec.endSec) : trimEnd;
  const segDuration = segmentSpec?.durationSec ?? plan.duration;
  const segLabel = segTotal > 1 ? `Segment ${segIndex + 1}/${segTotal}: ` : '';

  const getElapsed = () => Math.max(0, Math.round((performance.now() - exportStartMs) / 1000));
  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };

  const targetAudioRate = codecConfig.audioSampleRate ?? 44100;
  const hwAccel = codecConfig.hardwareAcceleration === 'prefer-hardware';

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: plan.width,
      height: plan.height,
      frameRate: plan.fps,
    },
    audio: {
      codec: 'aac',
      numberOfChannels: 2,
      sampleRate: targetAudioRate,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let fatalEncoderError: Error | null = null;
  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let activeSurface: { release: () => void } | null = null;
  let cachedBgCanvasRef: HTMLCanvasElement | OffscreenCanvas | null = null;

  try {
    // Stage 1: Audio slicing & AAC encoding
    const audioStartMs = performance.now();
    onProgress({
      phase: 'preparing-audio',
      percent: 4,
      message: `${segLabel}Preparing & encoding AAC audio (${targetAudioRate / 1000} kHz)...`,
      elapsedSeconds: getElapsed(),
      currentSegment: segIndex + 1,
      totalSegments: segTotal,
      segmentPercent: 4,
    });
    checkAbort();

    const bgTrackOn = project.tracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
    const hasBgMix = Boolean(
      bgMusicBuffer &&
        bgTrackOn &&
        project.bgMusicConfig?.enabled &&
        !project.bgMusicConfig.muted &&
        project.bgMusicConfig.volume > 0,
    );
    const hasSfxMix = Boolean(
      sfxBuffer &&
        project.sfxConfig?.enabled &&
        !project.sfxConfig.muted &&
        project.sfxConfig.volume > 0,
    );
    const mainMuted = Boolean(project.mainAudioMuted);

    const stereo =
      hasBgMix || hasSfxMix || mainMuted
        ? mixStudioExportStereoPcm({
            mainPcm: extractPcmFromAudioBuffer(audioBuffer, targetAudioRate),
            mainTrimStart: segTrimStart,
            mainTrimEnd: segTrimEnd,
            mainVolume: effectiveVolume,
            mainMuted,
            bgMusic:
              hasBgMix && bgMusicBuffer && project.bgMusicConfig
                ? {
                    pcm: extractPcmFromAudioBuffer(bgMusicBuffer, targetAudioRate),
                    config: project.bgMusicConfig,
                  }
                : null,
            sfx:
              hasSfxMix && sfxBuffer && project.sfxConfig
                ? {
                    pcm: extractPcmFromAudioBuffer(sfxBuffer, targetAudioRate),
                    config: project.sfxConfig,
                  }
                : null,
            sampleRate: targetAudioRate,
            segmentStartSec: timelineOffsetSec,
            segmentDurationSec: segDuration,
            totalDurationSec: plan.duration,
            shortFormFadeOutSec: audioFadeOutSec,
          })
        : extractTrimmedStereoPlanar(
            audioBuffer,
            segTrimStart,
            segTrimEnd,
            effectiveVolume,
            targetAudioRate,
            padShortAudio || audioFadeOutSec > 0
              ? {
                  fadeOutSec: audioFadeOutSec,
                  padToDurationSec: padShortAudio ? segDuration : undefined,
                  segmentStartSec: timelineOffsetSec,
                  totalDurationSec: plan.duration,
                }
              : undefined,
          );

    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        fatalEncoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    audioEncoder.configure({
      codec: codecConfig.audioCodec ?? 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate: targetAudioRate,
      bitrate: plan.audioKbps * 1000,
    });

    const AUDIO_CHUNK_FRAMES = 16384;
    const totalAudioFrames = stereo.left.length;
    for (let offset = 0; offset < totalAudioFrames; offset += AUDIO_CHUNK_FRAMES) {
      checkAbort();
      if (fatalEncoderError) throw fatalEncoderError;

      const chunkFrames = Math.min(AUDIO_CHUNK_FRAMES, totalAudioFrames - offset);
      const planar = new Float32Array(chunkFrames * 2);
      planar.set(stereo.left.subarray(offset, offset + chunkFrames), 0);
      planar.set(stereo.right.subarray(offset, offset + chunkFrames), chunkFrames);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: targetAudioRate,
        numberOfFrames: chunkFrames,
        numberOfChannels: 2,
        timestamp: computeAudioChunkTimestampUs(offset, targetAudioRate),
        data: planar,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }

      if (audioEncoder.encodeQueueSize > 8) {
        await yieldToMain();
      }
    }

    await audioEncoder.flush();
    audioEncoder.close();
    audioEncoder = null;
    if (fatalEncoderError) throw fatalEncoderError;
    const audioProcessingMs = Math.round(performance.now() - audioStartMs);

    // Stage 2: Visuals & H.264 VideoEncoder setup
    checkAbort();
    onProgress({
      phase: 'preparing-visuals',
      percent: 12,
      message: hwAccel
        ? 'Initializing Hardware H.264 encoder & canvas cache...'
        : 'Initializing WebCodecs H.264 encoder & canvas cache...',
      elapsedSeconds: getElapsed(),
    });

    const bgVideo = await prepareBackgroundVideo(project);
    const optimalBgImage = prepareOptimalBackgroundImage(bgImage, plan.width, plan.height);
    let cachedBgCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (canUseStaticBackgroundCache(project)) {
      const cacheSurface = createRenderSurface(plan.width, plan.height);
      renderBackgroundLayerToCanvas(cacheSurface.ctx, plan.width, plan.height, project, optimalBgImage);
      cachedBgCanvas = cacheSurface.canvas;
      cachedBgCanvasRef = cacheSurface.canvas;
    }

    const layerCache: RenderLayerCache = {};
    const resources: RenderResources = {
      bgImage: optimalBgImage,
      bgVideo,
      logoImage,
      productImages,
      slideImages,
      cachedBgCanvas,
      cache: layerCache,
      preferFastShadows: true,
      isExporting: true,
    };

    const surface = createRenderSurface(plan.width, plan.height);
    activeSurface = surface;
    const analysisReusable = createReusableAnalysisFrame(256);
    const leftChannel = audioBuffer.getChannelData(0);
    const rightChannel = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const sampleRate = audioBuffer.sampleRate;

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        fatalEncoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    videoEncoder.configure({
      codec: codecConfig.videoCodec ?? 'avc1.64002a',
      width: plan.width,
      height: plan.height,
      bitrate: plan.estimatedVideoKbps * 1000,
      framerate: plan.fps,
      hardwareAcceleration: codecConfig.hardwareAcceleration ?? 'prefer-hardware',
      latencyMode: 'quality',
    });

    // Stage 3 + 4: Streaming Canvas -> VideoFrame -> H.264 VideoEncoder (zero JPEG / MEMFS overhead)
    const streamStartMs = performance.now();
    let frameRenderMsAcc = 0;
    const keyframeInterval = plan.fps * 2;
    const PROGRESS_STRIDE = 15;

    for (let frameIdx = 0; frameIdx < segFrameCount; frameIdx++) {
      checkAbort();
      if (fatalEncoderError) throw fatalEncoderError;

      // Controlled backpressure prevents unbounded GPU/RAM queue buildup on long 1080p renders
      while (videoEncoder.encodeQueueSize >= 6) {
        checkAbort();
        if (fatalEncoderError) throw fatalEncoderError;
        await yieldToMain();
      }

      const { timestampUs, durationUs, timelineSec: localTimelineSec } = computeVideoFrameTiming(frameIdx, plan.fps);
      const timelineSec = timelineOffsetSec + localTimelineSec;
      const absoluteAudioSec = segTrimStart + localTimelineSec;

      if (bgVideo && bgVideo.readyState >= 2) {
        await seekVideoTo(bgVideo, timelineSec);
      }

      const tRender0 = performance.now();
      const analysis = computeDeterministicAudioFrame(
        leftChannel,
        rightChannel,
        sampleRate,
        absoluteAudioSec,
        256,
        analysisReusable,
      );

      renderStudioFrame(
        surface.ctx,
        plan.width,
        plan.height,
        project,
        analysis,
        timelineSec,
        resources,
      );

      const videoFrame = new VideoFrame(surface.canvas, {
        timestamp: timestampUs,
        duration: durationUs,
      });
      frameRenderMsAcc += performance.now() - tRender0;

      try {
        videoEncoder.encode(videoFrame, {
          keyFrame: frameIdx === 0 || frameIdx % keyframeInterval === 0,
        });
      } finally {
        videoFrame.close();
      }

      if (frameIdx % PROGRESS_STRIDE === PROGRESS_STRIDE - 1 || frameIdx === segFrameCount - 1) {
        const ratio = (frameIdx + 1) / segFrameCount;
        const elapsedStreamSec = (performance.now() - streamStartMs) / 1000;
        const etaSec =
          ratio >= 0.04
            ? Math.max(1, Math.round((elapsedStreamSec / ratio) * (1 - ratio)))
            : null;
        const segPct = 15 + Math.round(ratio * 78);

        onProgress({
          phase: frameIdx < segFrameCount - 1 ? 'rendering-video' : 'encoding-mp4',
          percent: segPct,
          message: `${segLabel}Rendering & encoding frame ${frameIdx + 1} of ${segFrameCount}...`,
          elapsedSeconds: getElapsed(),
          currentFrame: (segmentSpec?.startFrame ?? 0) + frameIdx + 1,
          totalFrames: plan.totalFrames,
          currentSegment: segIndex + 1,
          totalSegments: segTotal,
          segmentPercent: segPct,
          estimatedSecondsRemaining: etaSec,
        });
        await yieldToMain();
      }
    }

    checkAbort();
    onProgress({
      phase: 'encoding-mp4',
      percent: 94,
      message: `${segLabel}Flushing H.264 video stream...`,
      elapsedSeconds: getElapsed(),
      currentSegment: segIndex + 1,
      totalSegments: segTotal,
      segmentPercent: 94,
    });

    await videoEncoder.flush();
    videoEncoder.close();
    videoEncoder = null;
    if (fatalEncoderError) throw fatalEncoderError;

    const totalStreamMs = performance.now() - streamStartMs;
    const frameRenderMs = Math.round(frameRenderMsAcc);
    const videoEncodeMs = Math.max(0, Math.round(totalStreamMs - frameRenderMsAcc));

    // Stage 5: Finalizing MP4 faststart container
    const finalizeStartMs = performance.now();
    onProgress({
      phase: 'finalizing',
      percent: 97,
      message: 'Finalizing & validating MP4 container...',
      elapsedSeconds: getElapsed(),
    });

    muxer.finalize();
    const mp4Bytes = new Uint8Array(target.buffer);

    const validation = validatePlayableMp4Bytes(mp4Bytes);
    if (!validation.valid) {
      throw new Error(validation.reason || 'Generated MP4 failed validation.');
    }

    const mp4Blob = createMp4BlobFromBytes(mp4Bytes);
    const url = URL.createObjectURL(mp4Blob);
    const baseName =
      sanitizeText(project.name, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'sainiwalaa_music_video';
    const finalizeMs = Math.round(performance.now() - finalizeStartMs);

    const totalExportMs = Math.max(1, Math.round(performance.now() - exportStartMs));
    const totalSeconds = Math.max(0.1, Math.round(totalExportMs / 100) / 10);
    const effectiveFps = Math.round((segFrameCount / (totalExportMs / 1000)) * 10) / 10;

    const timing: ExportTimingBreakdown = {
      engine: 'webcodecs',
      hardwareAccelerated: hwAccel,
      audioProcessingMs,
      frameRenderMs,
      videoEncodeMs,
      finalizeMs,
      totalExportMs,
      effectiveFps,
    };

    if (segTotal <= 1) {
      onProgress({
        phase: 'ready',
        percent: 100,
        message: `MP4 ready (${formatBytes(mp4Blob.size)} · WebCodecs ${effectiveFps} fps)`,
        elapsedSeconds: getElapsed(),
      });
    }

    return {
      blob: mp4Blob,
      url,
      fileName: fileNameOverride ?? `${baseName}_${plan.width}x${plan.height}.mp4`,
      width: plan.width,
      height: plan.height,
      fps: plan.fps,
      duration: segDuration,
      sizeBytes: mp4Blob.size,
      codecValidated: true,
      renderTimeSeconds: totalSeconds,
      timing,
    };
  } finally {
    if (audioEncoder && audioEncoder.state !== 'closed') {
      try {
        audioEncoder.close();
      } catch {
        // ignore close error
      }
    }
    if (videoEncoder && videoEncoder.state !== 'closed') {
      try {
        videoEncoder.close();
      } catch {
        // ignore close error
      }
    }
    activeSurface?.release();
    releaseCanvasSurface(cachedBgCanvasRef);
    activeSurface = null;
    cachedBgCanvasRef = null;
  }
}

/**
 * Fallback Pipeline: Optimized FFmpeg.wasm with Canvas Layer Caching, Reusable FFT Tables, & Pipelined MEMFS writes.
 */
async function exportWithFfmpegWasm(params: {
  project: StudioProject;
  audioBuffer: AudioBuffer;
  bgMusicBuffer?: AudioBuffer | null;
  sfxBuffer?: AudioBuffer | null;
  plan: ExportPlan;
  trimStart: number;
  trimEnd: number;
  effectiveVolume: number;
  bgImage: HTMLImageElement | null;
  logoImage: HTMLImageElement | null;
  productImages: Array<HTMLImageElement | null>;
  slideImages?: Array<HTMLImageElement | null>;
  exportStartMs: number;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
  segmentSpec?: ExportSegmentSpec;
  fileNameOverride?: string;
  audioFadeOutSec?: number;
  padShortAudio?: boolean;
}): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
    bgMusicBuffer = null,
    sfxBuffer = null,
    plan,
    trimStart,
    trimEnd,
    effectiveVolume,
    bgImage,
    logoImage,
    productImages,
    slideImages,
    exportStartMs,
    signal,
    onProgress,
    segmentSpec,
    fileNameOverride,
    audioFadeOutSec = 0,
    padShortAudio = false,
  } = params;

  const segIndex = segmentSpec?.index ?? 0;
  const segTotal = segmentSpec?.total ?? 1;
  const segFrameCount = segmentSpec?.frameCount ?? plan.totalFrames;
  const timelineOffsetSec = segmentSpec?.startSec ?? 0;
  const segTrimStart = segmentSpec ? trimStart + segmentSpec.startSec : trimStart;
  const segTrimEnd = segmentSpec ? Math.min(trimEnd, trimStart + segmentSpec.endSec) : trimEnd;
  const segDuration = segmentSpec?.durationSec ?? plan.duration;
  const segLabel = segTotal > 1 ? `Segment ${segIndex + 1}/${segTotal}: ` : '';

  const getElapsed = () => Math.max(0, Math.round((performance.now() - exportStartMs) / 1000));
  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };

  // Stage 1: Preparing WAV audio (only active segment slice)
  const audioStartMs = performance.now();
  onProgress({
    phase: 'preparing-audio',
    percent: 3,
    message: `${segLabel}Preparing trimmed audio track...`,
    elapsedSeconds: getElapsed(),
    currentSegment: segIndex + 1,
    totalSegments: segTotal,
    segmentPercent: 3,
  });
  checkAbort();

  const bgTrackOnFfmpeg = project.tracks.find((t) => t.id === 'bgMusic')?.enabled ?? true;
  const hasBgMixFfmpeg = Boolean(
    bgMusicBuffer &&
      bgTrackOnFfmpeg &&
      project.bgMusicConfig?.enabled &&
      !project.bgMusicConfig.muted &&
      project.bgMusicConfig.volume > 0,
  );
  const hasSfxMixFfmpeg = Boolean(
    sfxBuffer &&
      project.sfxConfig?.enabled &&
      !project.sfxConfig.muted &&
      project.sfxConfig.volume > 0,
  );
  const mainMutedFfmpeg = Boolean(project.mainAudioMuted);

  const wavBytes =
    hasBgMixFfmpeg || hasSfxMixFfmpeg || mainMutedFfmpeg
      ? mixStudioExportAudioWav({
          mainPcm: extractPcmFromAudioBuffer(audioBuffer, 44100),
          mainTrimStart: segTrimStart,
          mainTrimEnd: segTrimEnd,
          mainVolume: effectiveVolume,
          mainMuted: mainMutedFfmpeg,
          bgMusic:
            hasBgMixFfmpeg && bgMusicBuffer && project.bgMusicConfig
              ? {
                  pcm: extractPcmFromAudioBuffer(bgMusicBuffer, 44100),
                  config: project.bgMusicConfig,
                }
              : null,
          sfx:
            hasSfxMixFfmpeg && sfxBuffer && project.sfxConfig
              ? {
                  pcm: extractPcmFromAudioBuffer(sfxBuffer, 44100),
                  config: project.sfxConfig,
                }
              : null,
          sampleRate: 44100,
          segmentStartSec: timelineOffsetSec,
          segmentDurationSec: segDuration,
          totalDurationSec: plan.duration,
          shortFormFadeOutSec: audioFadeOutSec,
        })
      : encodeAudioBufferToWav(
          audioBuffer,
          segTrimStart,
          segTrimEnd,
          effectiveVolume,
          padShortAudio || audioFadeOutSec > 0
            ? {
                fadeOutSec: audioFadeOutSec,
                padToDurationSec: padShortAudio ? segDuration : undefined,
                segmentStartSec: timelineOffsetSec,
                totalDurationSec: plan.duration,
              }
            : undefined,
        );
  const audioProcessingMs = Math.round(performance.now() - audioStartMs);

  // Stage 2: Load FFmpeg & prepare visuals
  onProgress({
    phase: 'preparing-visuals',
    percent: 6,
    message: isFfmpegCached()
      ? 'Preparing visuals & cached FFmpeg encoder...'
      : 'Loading FFmpeg.wasm fallback encoder & visuals...',
    elapsedSeconds: getElapsed(),
  });
  checkAbort();

  const ffmpeg = await getOrLoadFfmpeg(checkAbort, (msg) =>
    onProgress({
      phase: 'preparing-visuals',
      percent: 7,
      message: msg,
      elapsedSeconds: getElapsed(),
    }),
  );

  const createdFiles: string[] = [];
  let abortedDuringExec = false;
  let encodeStartMs = performance.now();

  const progressHandler = ({ progress }: { progress: number }) => {
    if (signal.aborted) return;
    const clamped = Math.max(0, Math.min(1, progress || 0));
    const encodeElapsed = (performance.now() - encodeStartMs) / 1000;
    const eta =
      clamped >= 0.08
        ? Math.max(1, Math.round((encodeElapsed / clamped) * (1 - clamped)))
        : null;

    onProgress({
      phase: 'encoding-mp4',
      percent: 65 + Math.round(clamped * 30),
      message: `Encoding MP4 via FFmpeg (${Math.round(clamped * 100)}%)...`,
      elapsedSeconds: getElapsed(),
      estimatedSecondsRemaining: eta,
    });
  };

  let activeSurface: { release: () => void } | null = null;
  let cachedBgCanvasRef: HTMLCanvasElement | OffscreenCanvas | null = null;
  try {
    checkAbort();

    const bgVideo = await prepareBackgroundVideo(project);
    const optimalBgImage = prepareOptimalBackgroundImage(bgImage, plan.width, plan.height);

    let cachedBgCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (canUseStaticBackgroundCache(project)) {
      const cacheSurface = createRenderSurface(plan.width, plan.height);
      renderBackgroundLayerToCanvas(cacheSurface.ctx, plan.width, plan.height, project, optimalBgImage);
      cachedBgCanvas = cacheSurface.canvas;
      cachedBgCanvasRef = cacheSurface.canvas;
    }

    const resources: RenderResources = {
      bgImage: optimalBgImage,
      bgVideo,
      logoImage,
      productImages,
      slideImages,
      cachedBgCanvas,
      cache: {},
      preferFastShadows: true,
      isExporting: true,
    };

    await ffmpeg.writeFile('audio.wav', wavBytes);
    createdFiles.push('audio.wav');

    const surface = createRenderSurface(plan.width, plan.height);
    activeSurface = surface;
    const analysisReusable = createReusableAnalysisFrame(256);
    const jpegQuality = plan.jpegQuality;
    const crfValue = plan.crfValue;

    const leftChannel = audioBuffer.getChannelData(0);
    const rightChannel = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const sampleRate = audioBuffer.sampleRate;

    // Stage 3: Optimized frame rendering + pipelined MEMFS writes
    const renderStartMs = performance.now();
    const WRITE_BATCH_SIZE = 12;
    let pendingWrites: Promise<unknown>[] = [];

    for (let frameIdx = 0; frameIdx < segFrameCount; frameIdx++) {
      checkAbort();

      const localTimelineSec = frameIdx / plan.fps;
      const timelineSec = timelineOffsetSec + localTimelineSec;
      const absoluteAudioSec = segTrimStart + localTimelineSec;

      if (bgVideo && bgVideo.readyState >= 2) {
        await seekVideoTo(bgVideo, timelineSec);
      }

      const analysis = computeDeterministicAudioFrame(
        leftChannel,
        rightChannel,
        sampleRate,
        absoluteAudioSec,
        256,
        analysisReusable,
      );

      renderStudioFrame(
        surface.ctx,
        plan.width,
        plan.height,
        project,
        analysis,
        timelineSec,
        resources,
      );

      const frameBytes = await surface.encodeJpeg(jpegQuality);
      const frameName = `f_${String(frameIdx).padStart(6, '0')}.jpg`;
      createdFiles.push(frameName);
      pendingWrites.push(ffmpeg.writeFile(frameName, frameBytes));

      if (pendingWrites.length >= WRITE_BATCH_SIZE || frameIdx === segFrameCount - 1) {
        await Promise.all(pendingWrites);
        pendingWrites = [];

        const ratio = (frameIdx + 1) / segFrameCount;
        const renderElapsed = (performance.now() - renderStartMs) / 1000;
        const etaSec =
          ratio >= 0.08
            ? Math.max(1, Math.round((renderElapsed / ratio) * (1 - ratio)))
            : null;
        const segPct = 10 + Math.round(ratio * 54);

        onProgress({
          phase: 'rendering-video',
          percent: segPct,
          message: `${segLabel}Rendering video frame ${frameIdx + 1} of ${segFrameCount}...`,
          elapsedSeconds: getElapsed(),
          currentFrame: (segmentSpec?.startFrame ?? 0) + frameIdx + 1,
          totalFrames: plan.totalFrames,
          currentSegment: segIndex + 1,
          totalSegments: segTotal,
          segmentPercent: segPct,
          estimatedSecondsRemaining: etaSec,
        });
        await yieldToMain();
      }
    }

    const frameRenderMs = Math.round(performance.now() - renderStartMs);
    checkAbort();

    // Stage 4: Encoding MP4
    encodeStartMs = performance.now();
    onProgress({
      phase: 'encoding-mp4',
      percent: 65,
      message: `${segLabel}Encoding MP4 (H.264 + AAC)...`,
      elapsedSeconds: getElapsed(),
      currentSegment: segIndex + 1,
      totalSegments: segTotal,
      segmentPercent: 65,
    });

    ffmpeg.on('progress', progressHandler);
    abortedDuringExec = true;

    const ffmpegArgs = [
      '-framerate',
      String(plan.fps),
      '-i',
      'f_%06d.jpg',
      '-i',
      'audio.wav',
      '-c:v',
      'libx264',
      '-preset',
      plan.ffmpegPreset,
      '-crf',
      crfValue,
      '-g',
      String(plan.fps * 2),
      ...(plan.quality === 'small'
        ? [
            '-maxrate',
            `${Math.round(plan.estimatedVideoKbps * 1.4)}k`,
            '-bufsize',
            `${Math.round(plan.estimatedVideoKbps * 2)}k`,
          ]
        : []),
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      `${plan.audioKbps}k`,
      '-t',
      segDuration.toFixed(3),
      '-shortest',
      '-movflags',
      '+faststart',
      'output.mp4',
    ];

    const exitCode = await ffmpeg.exec(ffmpegArgs);
    abortedDuringExec = false;

    if (exitCode !== 0) {
      throw new Error(
        `MP4 encoding failed (code ${exitCode}). Try switching Resolution to 720p or Balanced quality.`,
      );
    }

    const videoEncodeMs = Math.round(performance.now() - encodeStartMs);
    checkAbort();

    // Stage 5: Finalizing file
    const finalizeStartMs = performance.now();
    onProgress({
      phase: 'finalizing',
      percent: 96,
      message: 'Finalizing & validating MP4 file...',
      elapsedSeconds: getElapsed(),
    });

    const rawOut = await ffmpeg.readFile('output.mp4');
    createdFiles.push('output.mp4');
    const mp4Bytes = rawOut instanceof Uint8Array ? rawOut : new Uint8Array();

    const validation = validatePlayableMp4Bytes(mp4Bytes);
    if (!validation.valid) {
      throw new Error(validation.reason || 'Generated MP4 failed validation.');
    }

    const mp4Blob = createMp4BlobFromBytes(mp4Bytes);
    const url = URL.createObjectURL(mp4Blob);
    const baseName =
      sanitizeText(project.name, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'sainiwalaa_music_video';
    const finalizeMs = Math.round(performance.now() - finalizeStartMs);

    const totalExportMs = Math.max(1, Math.round(performance.now() - exportStartMs));
    const totalSeconds = Math.max(0.1, Math.round(totalExportMs / 100) / 10);
    const effectiveFps = Math.round((segFrameCount / (totalExportMs / 1000)) * 10) / 10;

    const timing: ExportTimingBreakdown = {
      engine: 'ffmpeg-wasm',
      hardwareAccelerated: false,
      audioProcessingMs,
      frameRenderMs,
      videoEncodeMs,
      finalizeMs,
      totalExportMs,
      effectiveFps,
    };

    if (segTotal <= 1) {
      onProgress({
        phase: 'ready',
        percent: 100,
        message: `MP4 ready for download (${formatBytes(mp4Blob.size)})`,
        elapsedSeconds: getElapsed(),
      });
    }

    return {
      blob: mp4Blob,
      url,
      fileName: fileNameOverride ?? `${baseName}_${plan.width}x${plan.height}.mp4`,
      width: plan.width,
      height: plan.height,
      fps: plan.fps,
      duration: segDuration,
      sizeBytes: mp4Blob.size,
      codecValidated: true,
      renderTimeSeconds: totalSeconds,
      timing,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError' && abortedDuringExec) {
      resetFfmpegInstance();
    } else if (!(err instanceof DOMException && err.name === 'AbortError')) {
      resetFfmpegInstance();
    }
    throw err;
  } finally {
    try {
      ffmpeg.off('progress', progressHandler);
    } catch {
      // ignore if terminated
    }

    if (sharedFfmpegLoaded && sharedFfmpeg === ffmpeg) {
      const DELETE_BATCH = 32;
      for (let i = 0; i < createdFiles.length; i += DELETE_BATCH) {
        const slice = createdFiles.slice(i, i + DELETE_BATCH);
        await Promise.all(
          slice.map((f) =>
            ffmpeg.deleteFile(f).catch(() => {
              // ignore individual delete errors
            }),
          ),
        );
      }
    }
    activeSurface?.release();
    releaseCanvasSurface(cachedBgCanvasRef);
    activeSurface = null;
    cachedBgCanvasRef = null;
  }
}

async function loadAffiliateProductImages(
  project: StudioProject,
): Promise<{ images: Array<HTMLImageElement | null>; tempUrls: string[] }> {
  const photos = project.mode === 'affiliate-reel' ? project.affiliateConfig?.photos ?? [] : [];
  const tempUrls: string[] = [];
  const images: Array<HTMLImageElement | null> = [];
  for (const photo of photos) {
    let url = photo.previewUrl;
    if (!url && photo.mediaKey) {
      const stored = await loadCategorizedMedia(photo.mediaKey);
      if (stored?.blob) {
        url = URL.createObjectURL(stored.blob);
        tempUrls.push(url);
      }
    }
    images.push(url ? await loadImageElement(url) : null);
  }
  return { images, tempUrls };
}

async function loadSlideMediaImages(
  project: StudioProject,
): Promise<{ images: Array<HTMLImageElement | null>; tempUrls: string[] }> {
  const slides = project.slideShowConfig?.enabled ? project.slideShowConfig.slides ?? [] : [];
  const tempUrls: string[] = [];
  const images: Array<HTMLImageElement | null> = [];
  for (const slide of slides) {
    if (slide.mediaType === 'placeholder' || slide.mediaType === 'video') {
      images.push(null);
      continue;
    }
    let url = slide.previewUrl;
    if (!url && slide.mediaKey) {
      const stored = await loadCategorizedMedia(slide.mediaKey);
      if (stored?.blob) {
        url = URL.createObjectURL(stored.blob);
        tempUrls.push(url);
      }
    }
    images.push(url ? await loadImageElement(url) : null);
  }
  return { images, tempUrls };
}

async function mergeSegmentsWithFfmpeg(params: {
  segments: ExportSegmentResult[];
  outputFileName: string;
  exportStartMs: number;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}): Promise<{ blob: Blob; sizeBytes: number; mergeMs: number }> {
  const { segments, outputFileName, exportStartMs, signal, onProgress } = params;
  const mergeStartMs = performance.now();
  const getElapsed = () => Math.max(0, Math.round((performance.now() - exportStartMs) / 1000));
  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };

  onProgress({
    phase: 'merging-segments',
    percent: 93,
    message: `Preparing FFmpeg stream-copy merger for ${segments.length} segments...`,
    elapsedSeconds: getElapsed(),
    totalSegments: segments.length,
    currentSegment: segments.length,
  });

  const ffmpeg = await getOrLoadFfmpeg(checkAbort, (msg) =>
    onProgress({
      phase: 'merging-segments',
      percent: 93,
      message: msg,
      elapsedSeconds: getElapsed(),
      totalSegments: segments.length,
    }),
  );

  const createdFiles: string[] = [];
  const segNames: string[] = [];
  const outName = 'merged_bundle.mp4';
  const listName = 'concat_list.txt';

  try {
    for (let i = 0; i < segments.length; i++) {
      checkAbort();
      const segName = `seg_${String(i).padStart(3, '0')}.mp4`;
      segNames.push(segName);
      createdFiles.push(segName);
      const bytes = new Uint8Array(await segments[i].blob.arrayBuffer());
      await ffmpeg.writeFile(segName, bytes);
      onProgress({
        phase: 'merging-segments',
        percent: 93 + Math.round(((i + 1) / segments.length) * 3),
        message: `Loading segment ${i + 1} of ${segments.length} into merger...`,
        elapsedSeconds: getElapsed(),
        currentSegment: i + 1,
        totalSegments: segments.length,
      });
      await yieldToMain();
    }

    const listText = buildConcatListFile(segNames);
    const listBytes = new TextEncoder().encode(listText);
    await ffmpeg.writeFile(listName, listBytes);
    createdFiles.push(listName);

    onProgress({
      phase: 'merging-segments',
      percent: 97,
      message: `Merging ${segments.length} segments into one MP4 (lossless stream copy)...`,
      elapsedSeconds: getElapsed(),
      currentSegment: segments.length,
      totalSegments: segments.length,
    });

    const exitCode = await ffmpeg.exec([
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listName,
      '-c',
      'copy',
      '-fflags',
      '+genpts',
      '-avoid_negative_ts',
      'make_zero',
      '-movflags',
      '+faststart',
      outName,
    ]);
    createdFiles.push(outName);

    if (exitCode !== 0) {
      throw new Error(`Segment merge failed with exit code ${exitCode} (${outputFileName}).`);
    }

    checkAbort();
    const rawOut = await ffmpeg.readFile(outName);
    const mergedBytes = rawOut instanceof Uint8Array ? rawOut : new Uint8Array();
    const validation = validatePlayableMp4Bytes(mergedBytes);
    if (!validation.valid) {
      throw new Error(`Merged MP4 failed validation: ${validation.reason || 'missing container atoms'}.`);
    }

    const mergedBlob = createMp4BlobFromBytes(mergedBytes);
    return {
      blob: mergedBlob,
      sizeBytes: mergedBlob.size,
      mergeMs: Math.round(performance.now() - mergeStartMs),
    };
  } catch (err) {
    if (!(err instanceof DOMException && err.name === 'AbortError')) {
      resetFfmpegInstance();
    }
    throw err;
  } finally {
    if (sharedFfmpegLoaded && sharedFfmpeg === ffmpeg) {
      for (const f of createdFiles) {
        await ffmpeg.deleteFile(f).catch(() => {
          // ignore cleanup errors
        });
      }
    }
  }
}

export async function exportProjectToMp4(options: ExportOptions): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
    bgMusicBuffer = null,
    sfxBuffer = null,
    format,
    resolution,
    fps,
    quality = 'standard',
    targetVideoKbps,
    targetAudioKbps,
    segmentDurationSec,
    preferredSplitPointsSec,
    ffmpegPreset,
    lowMemoryMode = false,
    preferredEngine = 'auto',
    resumeSegments = [],
    onSegmentComplete,
    signal,
    onProgress,
  } = options;

  checkCodecAndCanvasSupport();

  if (
    !audioBuffer ||
    !Number.isFinite(audioBuffer.duration) ||
    audioBuffer.duration < 0.5 ||
    !audioBuffer.length ||
    audioBuffer.numberOfChannels <= 0
  ) {
    throw new Error('Invalid or corrupted audio buffer. Please reload a valid MP3 or WAV file before exporting.');
  }

  const resolvedDuration = resolveShortFormDuration(project, audioBuffer.duration, format);
  const trimStart = resolvedDuration.audioTrimStart;
  const trimEnd = resolvedDuration.isShortForm
    ? Math.min(resolvedDuration.audioTrimEnd, trimStart + MAX_SHORT_FORM_DURATION_SEC)
    : resolvedDuration.audioTrimEnd;
  const volume = project.audioMeta?.volume ?? 0.9;
  const duration = resolvedDuration.isShortForm
    ? Math.min(MAX_SHORT_FORM_DURATION_SEC, Math.max(0.5, resolvedDuration.effectiveDurationSec))
    : Math.max(0.5, resolvedDuration.effectiveDurationSec);
  if (!Number.isFinite(duration) || trimEnd <= trimStart) {
    throw new Error('Invalid audio trim range. Reset trim start/end and try exporting again.');
  }

  // Ensure every short-form Reel / Short MP4 bakes in its visible 2–3s Hook Intro
  // while leaving long-form YouTube videos, jukeboxes & bundles untouched.
  const exportProject: StudioProject = resolvedDuration.isShortForm
    ? {
        ...project,
        shortFormDurationSec: project.shortFormDurationSec ?? 90,
        hookConfig: ensureShortFormHookConfig(project, duration),
      }
    : project;

  // Long-form videos retain unrestricted segmented rendering (10–60+ min).
  // Short-form Reels & YouTube Shorts strictly sync to the selected preset (15–100s max).
  const effectiveResOrFlag: boolean | ExportResolution =
    resolution ?? (lowMemoryMode ? true : '1080p');
  const plan = buildExportPlan(format, fps, duration, effectiveResOrFlag, quality, {
    targetVideoKbps: targetVideoKbps ?? project.exportSettings?.targetVideoKbps,
    targetAudioKbps,
    segmentDurationSec: segmentDurationSec ?? project.exportSettings?.segmentDurationSec,
    preferredSplitPointsSec: resolvedDuration.isShortForm
      ? undefined
      : (preferredSplitPointsSec ?? project.audioMeta?.songBoundaries),
    ffmpegPreset: ffmpegPreset ?? project.exportSettings?.ffmpegPreset,
  });

  if (resolvedDuration.isShortForm && plan.duration > MAX_SHORT_FORM_DURATION_SEC + 0.05) {
    throw new Error(
      `Short-form export duration (${plan.duration.toFixed(1)}s) exceeded the ${MAX_SHORT_FORM_DURATION_SEC}s maximum limit.`,
    );
  }

  const exportStartMs = performance.now();
  const getElapsed = () => Math.max(0, Math.round((performance.now() - exportStartMs) / 1000));
  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };
  checkAbort();

  const baseName =
    sanitizeText(project.name, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'sainiwalaa_music_video';
  const finalFileName = `${baseName}_${plan.width}x${plan.height}.mp4`;

  // Persist honest browser render job record so refresh interruption is clearly reported
  const jobRecord: RenderJobRecord = {
    jobId: `render_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'render',
    projectId: project.id,
    projectName: project.name,
    status: 'running',
    percent: 1,
    message:
      plan.totalSegments > 1
        ? `Exporting ${plan.width}×${plan.height} MP4 in ${plan.totalSegments} segments...`
        : `Exporting ${plan.width}×${plan.height} MP4 (${plan.fps} FPS)...`,
    startedAt: Date.now(),
    updatedAt: Date.now(),
  };
  void saveActiveJob(jobRecord);

  const fontFamilies = [
    ...ALL_STUDIO_FONT_FAMILIES,
    project.textOverlay.fontFamily,
    ...(project.shayariConfig?.slides.map((s) => s.fontFamily) ?? []),
    ...(project.slideShowConfig?.slides.flatMap((s) => s.textLayers.map((t) => t.fontFamily)) ?? []),
    ...(project.hookConfig?.fontFamily ? [project.hookConfig.fontFamily] : []),
  ];

  const audioTrack = project.tracks.find((t) => t.id === 'audio');
  const effectiveVolume = audioTrack && !audioTrack.enabled ? 0 : volume;

  const [bgImage, logoImage, productRes, slideRes, , webCodecsProbe] = await Promise.all([
    project.background.mode === 'image' && project.background.imageUrl
      ? loadImageElement(project.background.imageUrl)
      : Promise.resolve(null),
    project.logo.dataUrl
      ? loadImageElement(project.logo.dataUrl)
      : Promise.resolve(null),
    loadAffiliateProductImages(project),
    loadSlideMediaImages(project),
    ensureStudioFontsLoaded(fontFamilies),
    preferredEngine === 'ffmpeg'
      ? Promise.resolve<WebCodecsSelection>({
          supported: false,
          reason: 'FFmpeg.wasm explicitly requested',
        })
      : selectWebCodecsConfig(
          plan.width,
          plan.height,
          plan.fps,
          plan.estimatedVideoKbps,
          audioBuffer.sampleRate,
          plan.audioKbps,
        ),
  ]);

  const cleanupTempUrls = () => {
    for (const u of [...productRes.tempUrls, ...slideRes.tempUrls]) {
      revokeObjectUrlSafely(u);
    }
  };

  try {
    checkAbort();

    const renderSingleSegment = async (
      segmentSpec: ExportSegmentSpec,
      fileNameOverride: string,
      segmentOnProgress: (p: ExportProgress) => void,
    ): Promise<ExportedVideoResult> => {
      if (webCodecsProbe.supported) {
        try {
          return await exportWithWebCodecs({
            project: exportProject,
            audioBuffer,
            bgMusicBuffer,
            sfxBuffer,
            plan,
            codecConfig: webCodecsProbe,
            trimStart,
            trimEnd,
            effectiveVolume,
            bgImage,
            logoImage,
            productImages: productRes.images,
            slideImages: slideRes.images,
            exportStartMs,
            signal,
            onProgress: segmentOnProgress,
            segmentSpec,
            fileNameOverride,
            audioFadeOutSec: resolvedDuration.audioFadeOutSec,
            padShortAudio: resolvedDuration.isShortForm,
          });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            throw err;
          }
          if (preferredEngine === 'webcodecs') {
            throw err;
          }
          // Auto fallback to FFmpeg.wasm if WebCodecs fails at runtime (e.g., GPU driver quirk)
        }
      } else if (preferredEngine === 'webcodecs') {
        throw new Error(
          webCodecsProbe.reason || 'WebCodecs H.264/AAC encoding is not supported in this browser.',
        );
      }

      return await exportWithFfmpegWasm({
        project: exportProject,
        audioBuffer,
        bgMusicBuffer,
        sfxBuffer,
        plan,
        trimStart,
        trimEnd,
        effectiveVolume,
        bgImage,
        logoImage,
        productImages: productRes.images,
        slideImages: slideRes.images,
        exportStartMs,
        signal,
        onProgress: segmentOnProgress,
        segmentSpec,
        fileNameOverride,
        audioFadeOutSec: resolvedDuration.audioFadeOutSec,
        padShortAudio: resolvedDuration.isShortForm,
      });
    };

    // Fast path: short/single-segment export (zero merge overhead)
    if (plan.totalSegments <= 1) {
      const exported = await renderSingleSegment(plan.segments[0], finalFileName, onProgress);
      const enriched: ExportedVideoResult = {
        ...exported,
        mergedSingleFile: true,
        mergeStrategy: 'single-segment',
        totalSegments: 1,
        peakEstimatedRamBytes: plan.estimatedMemoryBytes,
      };
      void saveActiveJob({
        ...jobRecord,
        status: 'completed',
        percent: 100,
        message: `MP4 ready (${formatBytes(enriched.sizeBytes)})`,
        updatedAt: Date.now(),
      });
      return enriched;
    }

    // Multi-segment path for long variable-length bundles (10, 20, 50+ songs / 53:45 / 60+ min)
    const resumeByIndex = new Map<number, ExportSegmentResult>();
    for (const seg of resumeSegments) {
      if (seg.total === plan.totalSegments && seg.sizeBytes > 0) {
        resumeByIndex.set(seg.index, seg);
      }
    }

    const completedSegments: ExportSegmentResult[] = [];
    let accAudioMs = 0;
    let accRenderMs = 0;
    let accEncodeMs = 0;
    let accFinalizeMs = 0;
    let usedHwAccel = false;
    let usedEngine: 'webcodecs' | 'ffmpeg-wasm' = 'webcodecs';

    const RENDER_OVERALL_SPAN = 92; // 0..92% rendering segments, 93..99% merging

    for (let i = 0; i < plan.segments.length; i++) {
      checkAbort();
      const segSpec = plan.segments[i];
      const existing = resumeByIndex.get(i);

      if (existing) {
        completedSegments.push(existing);
        usedEngine = existing.engine;
        const pct = Math.round(((i + 1) / plan.totalSegments) * RENDER_OVERALL_SPAN);
        onProgress({
          phase: 'rendering-video',
          percent: pct,
          message: `Skipped completed segment ${i + 1} of ${plan.totalSegments} (${formatBytes(existing.sizeBytes)})`,
          elapsedSeconds: getElapsed(),
          currentSegment: i + 1,
          totalSegments: plan.totalSegments,
          segmentPercent: 100,
          segmentStartSec: segSpec.startSec,
          segmentEndSec: segSpec.endSec,
        });
        continue;
      }

      const segFileName = generateSegmentFileName(
        baseName,
        plan.width,
        plan.height,
        i,
        plan.totalSegments,
      );

      const segProgressStart = (i / plan.totalSegments) * RENDER_OVERALL_SPAN;
      const segProgressSpan = RENDER_OVERALL_SPAN / plan.totalSegments;

      let segResult: ExportedVideoResult;
      try {
        segResult = await renderSingleSegment(segSpec, segFileName, (p) => {
          const localRatio = Math.max(0, Math.min(1, p.percent / 100));
          onProgress({
            ...p,
            percent: Math.min(92, Math.max(1, Math.round(segProgressStart + localRatio * segProgressSpan))),
            currentSegment: i + 1,
            totalSegments: plan.totalSegments,
            segmentPercent: p.percent,
            segmentStartSec: segSpec.startSec,
            segmentEndSec: segSpec.endSec,
          });
        });
      } catch (segErr) {
        if (segErr instanceof DOMException && segErr.name === 'AbortError') {
          throw segErr;
        }
        const msg = segErr instanceof Error ? segErr.message : String(segErr ?? 'Segment render failed');
        throw new SegmentRenderError(msg, i, segSpec.startSec, segSpec.endSec, segErr);
      }

      const segEntry: ExportSegmentResult = {
        index: i,
        total: plan.totalSegments,
        startSec: segSpec.startSec,
        endSec: segSpec.endSec,
        durationSec: segSpec.durationSec,
        blob: segResult.blob,
        url: segResult.url,
        fileName: segFileName,
        sizeBytes: segResult.sizeBytes,
        engine: segResult.timing?.engine ?? 'webcodecs',
      };

      completedSegments.push(segEntry);
      onSegmentComplete?.(segEntry);

      if (segResult.timing) {
        accAudioMs += segResult.timing.audioProcessingMs;
        accRenderMs += segResult.timing.frameRenderMs;
        accEncodeMs += segResult.timing.videoEncodeMs;
        accFinalizeMs += segResult.timing.finalizeMs;
        usedHwAccel = usedHwAccel || segResult.timing.hardwareAccelerated;
        usedEngine = segResult.timing.engine;
      }

      // Give GC a clean tick between segments to reclaim encoder/canvas memory
      await yieldToMain();
    }

    const totalEncodedBytes = completedSegments.reduce((sum, s) => sum + s.sizeBytes, 0);
    const deviceMemoryGb =
      typeof navigator !== 'undefined' && 'deviceMemory' in navigator
        ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4
        : 4;
    const safeMergeBytes =
      deviceMemoryGb <= 4 ? 420 * 1024 * 1024 : 750 * 1024 * 1024;

    let mergedSingleFile = false;
    let mergeFallbackReason: string | undefined;
    let finalBlob = completedSegments[0].blob;
    let finalUrl = completedSegments[0].url;
    let finalSizeBytes = totalEncodedBytes;
    let mergeMs = 0;

    if (totalEncodedBytes <= safeMergeBytes) {
      try {
        const merged = await mergeSegmentsWithFfmpeg({
          segments: completedSegments,
          outputFileName: finalFileName,
          exportStartMs,
          signal,
          onProgress,
        });
        finalBlob = merged.blob;
        finalUrl = URL.createObjectURL(merged.blob);
        finalSizeBytes = merged.sizeBytes;
        mergeMs = merged.mergeMs;
        mergedSingleFile = true;
      } catch (mergeErr) {
        if (mergeErr instanceof DOMException && mergeErr.name === 'AbortError') {
          throw mergeErr;
        }
        const classified = classifyExportError(mergeErr);
        mergeFallbackReason = `${classified.userMessage} (${mergeErr instanceof Error ? mergeErr.message : 'browser merge limit'}). All ${completedSegments.length} numbered MP4 parts plus lossless FFmpeg merge scripts are ready safely.`;
      }
    } else {
      mergeFallbackReason = `Combined MP4 (${formatBytes(totalEncodedBytes)}) exceeds safe browser single-file merge limit (~${formatBytes(safeMergeBytes)}). All ${completedSegments.length} numbered MP4 parts plus lossless FFmpeg merge scripts are ready without losing progress or lowering ${plan.resolution} quality.`;
    }

    const mergeStrategy: ExportMergeStrategy = mergedSingleFile
      ? 'browser-ffmpeg-copy'
      : 'segmented-desktop-merge';
    const desktopHelpers = mergedSingleFile
      ? null
      : buildDesktopMergeHelpers(
          completedSegments.map((s) => s.fileName),
          finalFileName,
        );

    const totalExportMs = Math.max(1, Math.round(performance.now() - exportStartMs));
    const totalSeconds = Math.max(0.1, Math.round(totalExportMs / 100) / 10);
    const effectiveFps = Math.round((plan.totalFrames / (totalExportMs / 1000)) * 10) / 10;

    const timing: ExportTimingBreakdown = {
      engine: usedEngine,
      hardwareAccelerated: usedHwAccel,
      audioProcessingMs: accAudioMs,
      frameRenderMs: accRenderMs,
      videoEncodeMs: accEncodeMs,
      finalizeMs: accFinalizeMs,
      mergeMs,
      totalExportMs,
      effectiveFps,
    };

    onProgress({
      phase: 'ready',
      percent: 100,
      message: mergedSingleFile
        ? `Combined MP4 ready (${formatBytes(finalSizeBytes)} · ${completedSegments.length} segments merged)`
        : `${completedSegments.length} MP4 segments ready (${formatBytes(totalEncodedBytes)} total · use lossless merge script to combine)`,
      elapsedSeconds: getElapsed(),
      currentSegment: completedSegments.length,
      totalSegments: completedSegments.length,
      segmentPercent: 100,
    });

    const result: ExportedVideoResult = {
      blob: finalBlob,
      url: finalUrl,
      fileName: mergedSingleFile ? finalFileName : completedSegments[0].fileName,
      width: plan.width,
      height: plan.height,
      fps: plan.fps,
      duration: plan.duration,
      sizeBytes: finalSizeBytes,
      codecValidated: true,
      renderTimeSeconds: totalSeconds,
      timing,
      segments: completedSegments,
      mergedSingleFile,
      mergeStrategy,
      mergeFallbackReason,
      concatListText: desktopHelpers?.concatListText,
      desktopMergeCommand: desktopHelpers?.ffmpegCommand,
      peakEstimatedRamBytes: plan.estimatedMemoryBytes,
      totalSegments: completedSegments.length,
    };

    void saveActiveJob({
      ...jobRecord,
      status: 'completed',
      percent: 100,
      message: mergedSingleFile
        ? `Combined MP4 ready (${formatBytes(finalSizeBytes)})`
        : `${completedSegments.length} MP4 segments ready (${formatBytes(totalEncodedBytes)})`,
      updatedAt: Date.now(),
    });

    return result;
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    const classified = classifyExportError(err);
    void saveActiveJob({
      ...jobRecord,
      status: isAbort ? 'cancelled' : 'failed',
      percent: 0,
      message: isAbort ? 'Export cancelled by user.' : classified.userMessage,
      updatedAt: Date.now(),
    });
    throw err;
  } finally {
    cleanupTempUrls();
  }
}
