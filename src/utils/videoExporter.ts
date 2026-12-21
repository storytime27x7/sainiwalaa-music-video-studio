import type { FFmpeg as FFmpegType } from '@ffmpeg/ffmpeg';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import {
  FORMAT_SPECS,
  type AspectFormat,
  type ExportedVideoResult,
  type ExportProgress,
  type ExportQuality,
  type ExportResolution,
  type ExportTimingBreakdown,
  type RenderJobRecord,
  type StudioProject,
} from '../types/studio';
import {
  computeDeterministicAudioFrame,
  encodeAudioBufferToWav,
  extractTrimmedStereoPlanar,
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

export type ExportEnginePreference = 'auto' | 'webcodecs' | 'ffmpeg';
export type FfmpegSpeedPreset = 'ultrafast' | 'superfast' | 'veryfast';

export interface ExportOptions {
  project: StudioProject;
  audioBuffer: AudioBuffer;
  format: AspectFormat;
  resolution?: ExportResolution;
  fps: 24 | 30;
  quality?: ExportQuality;
  targetVideoKbps?: number;
  ffmpegPreset?: FfmpegSpeedPreset;
  lowMemoryMode?: boolean;
  preferredEngine?: ExportEnginePreference;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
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

export function buildExportPlan(
  format: AspectFormat,
  fps: 24 | 30,
  durationSeconds: number,
  lowMemoryModeOrRes: boolean | ExportResolution,
  quality: ExportQuality = 'balanced',
  overrides?: { targetVideoKbps?: number; ffmpegPreset?: FfmpegSpeedPreset },
): ExportPlan {
  const spec = FORMAT_SPECS[format];
  const isLegacyLowMem = lowMemoryModeOrRes === true;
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
      ramKbPerFrame: { '480p': 24, '720p': 34, '1080p': 58 },
    },
    balanced: {
      crfValue: '23',
      jpegQuality: 0.86,
      audioKbps: 192,
      videoKbpsByRes: { '480p': 800, '720p': 1400, '1080p': 2300 },
      ramKbPerFrame: { '480p': 28, '720p': 42, '1080p': 80 },
    },
    high: {
      crfValue: '18',
      jpegQuality: 0.94,
      audioKbps: 256,
      videoKbpsByRes: { '480p': 1400, '720p': 2600, '1080p': 4400 },
      ramKbPerFrame: { '480p': 38, '720p': 62, '1080p': 120 },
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
  const audioKbps = presetSpecs.audioKbps;
  const estimatedOutputBytes = Math.round(((estimatedVideoKbps + audioKbps) * 1000 / 8) * duration);

  const bytesPerFrame = presetSpecs.ramKbPerFrame[resolution] * 1024;
  const estimatedMemoryBytes = 160 * 1024 * 1024 + totalFrames * bytesPerFrame;

  const deviceMemoryGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4
      : 4;

  let memoryWarning: string | null = null;
  if (resolution === '1080p' && (estimatedMemoryBytes > 900 * 1024 * 1024 || (deviceMemoryGb <= 4 && duration > 180))) {
    memoryWarning = `Long 1080p export (~${formatBytes(estimatedMemoryBytes)} estimated browser RAM). Switch Resolution to 720p or 480p if your device slows down.`;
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

function createRenderSurface(width: number, height: number): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  encodeJpeg: (quality: number) => Promise<Uint8Array>;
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
}): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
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
  } = params;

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

  try {
    // Stage 1: Audio slicing & AAC encoding
    const audioStartMs = performance.now();
    onProgress({
      phase: 'preparing-audio',
      percent: 4,
      message: `Preparing & encoding AAC audio (${targetAudioRate / 1000} kHz)...`,
      elapsedSeconds: getElapsed(),
    });
    checkAbort();

    const stereo = extractTrimmedStereoPlanar(
      audioBuffer,
      trimStart,
      trimEnd,
      effectiveVolume,
      targetAudioRate,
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

    for (let frameIdx = 0; frameIdx < plan.totalFrames; frameIdx++) {
      checkAbort();
      if (fatalEncoderError) throw fatalEncoderError;

      // Controlled backpressure prevents unbounded GPU/RAM queue buildup on 5-min 1080p renders
      while (videoEncoder.encodeQueueSize >= 6) {
        checkAbort();
        if (fatalEncoderError) throw fatalEncoderError;
        await yieldToMain();
      }

      const { timestampUs, durationUs, timelineSec } = computeVideoFrameTiming(frameIdx, plan.fps);
      const absoluteAudioSec = trimStart + timelineSec;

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

      if (frameIdx % PROGRESS_STRIDE === PROGRESS_STRIDE - 1 || frameIdx === plan.totalFrames - 1) {
        const ratio = (frameIdx + 1) / plan.totalFrames;
        const elapsedStreamSec = (performance.now() - streamStartMs) / 1000;
        const etaSec =
          ratio >= 0.04
            ? Math.max(1, Math.round((elapsedStreamSec / ratio) * (1 - ratio)))
            : null;

        onProgress({
          phase: frameIdx < plan.totalFrames - 1 ? 'rendering-video' : 'encoding-mp4',
          percent: 15 + Math.round(ratio * 78),
          message: `Rendering & hardware encoding frame ${frameIdx + 1} of ${plan.totalFrames}...`,
          elapsedSeconds: getElapsed(),
          currentFrame: frameIdx + 1,
          totalFrames: plan.totalFrames,
          estimatedSecondsRemaining: etaSec,
        });
        await yieldToMain();
      }
    }

    checkAbort();
    onProgress({
      phase: 'encoding-mp4',
      percent: 94,
      message: 'Flushing H.264 video stream...',
      elapsedSeconds: getElapsed(),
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
    const effectiveFps = Math.round((plan.totalFrames / (totalExportMs / 1000)) * 10) / 10;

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

    onProgress({
      phase: 'ready',
      percent: 100,
      message: `MP4 ready (${formatBytes(mp4Blob.size)} · WebCodecs ${effectiveFps} fps)`,
      elapsedSeconds: getElapsed(),
    });

    return {
      blob: mp4Blob,
      url,
      fileName: `${baseName}_${plan.width}x${plan.height}.mp4`,
      width: plan.width,
      height: plan.height,
      fps: plan.fps,
      duration: plan.duration,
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
  }
}

/**
 * Fallback Pipeline: Optimized FFmpeg.wasm with Canvas Layer Caching, Reusable FFT Tables, & Pipelined MEMFS writes.
 */
async function exportWithFfmpegWasm(params: {
  project: StudioProject;
  audioBuffer: AudioBuffer;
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
}): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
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
  } = params;

  const getElapsed = () => Math.max(0, Math.round((performance.now() - exportStartMs) / 1000));
  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };

  // Stage 1: Preparing WAV audio
  const audioStartMs = performance.now();
  onProgress({
    phase: 'preparing-audio',
    percent: 3,
    message: 'Preparing trimmed audio track...',
    elapsedSeconds: getElapsed(),
  });
  checkAbort();

  const wavBytes = encodeAudioBufferToWav(audioBuffer, trimStart, trimEnd, effectiveVolume);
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

  try {
    checkAbort();

    const bgVideo = await prepareBackgroundVideo(project);
    const optimalBgImage = prepareOptimalBackgroundImage(bgImage, plan.width, plan.height);

    let cachedBgCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (canUseStaticBackgroundCache(project)) {
      const cacheSurface = createRenderSurface(plan.width, plan.height);
      renderBackgroundLayerToCanvas(cacheSurface.ctx, plan.width, plan.height, project, optimalBgImage);
      cachedBgCanvas = cacheSurface.canvas;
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

    for (let frameIdx = 0; frameIdx < plan.totalFrames; frameIdx++) {
      checkAbort();

      const timelineSec = frameIdx / plan.fps;
      const absoluteAudioSec = trimStart + timelineSec;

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

      if (pendingWrites.length >= WRITE_BATCH_SIZE || frameIdx === plan.totalFrames - 1) {
        await Promise.all(pendingWrites);
        pendingWrites = [];

        const ratio = (frameIdx + 1) / plan.totalFrames;
        const renderElapsed = (performance.now() - renderStartMs) / 1000;
        const etaSec =
          ratio >= 0.08
            ? Math.max(1, Math.round((renderElapsed / ratio) * (1 - ratio)))
            : null;

        onProgress({
          phase: 'rendering-video',
          percent: 10 + Math.round(ratio * 54),
          message: `Rendering video frame ${frameIdx + 1} of ${plan.totalFrames}...`,
          elapsedSeconds: getElapsed(),
          currentFrame: frameIdx + 1,
          totalFrames: plan.totalFrames,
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
      message: 'Encoding MP4 (H.264 + AAC)...',
      elapsedSeconds: getElapsed(),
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
    const effectiveFps = Math.round((plan.totalFrames / (totalExportMs / 1000)) * 10) / 10;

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

    onProgress({
      phase: 'ready',
      percent: 100,
      message: `MP4 ready for download (${formatBytes(mp4Blob.size)})`,
      elapsedSeconds: getElapsed(),
    });

    return {
      blob: mp4Blob,
      url,
      fileName: `${baseName}_${plan.width}x${plan.height}.mp4`,
      width: plan.width,
      height: plan.height,
      fps: plan.fps,
      duration: plan.duration,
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

export async function exportProjectToMp4(options: ExportOptions): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
    format,
    resolution,
    fps,
    quality = 'standard',
    targetVideoKbps,
    ffmpegPreset,
    lowMemoryMode = false,
    preferredEngine = 'auto',
    signal,
    onProgress,
  } = options;

  checkCodecAndCanvasSupport();

  const trimStart = project.audioMeta?.trimStart ?? 0;
  const trimEnd = project.audioMeta?.trimEnd ?? audioBuffer.duration;
  const volume = project.audioMeta?.volume ?? 0.9;
  const duration = Math.max(0.5, trimEnd - trimStart);

  if (duration > 600) {
    throw new Error(
      'Browser MP4 export supports up to 10 minutes per render. Please trim your song under 10 minutes.',
    );
  }

  const effectiveResOrFlag: boolean | ExportResolution =
    resolution ?? (lowMemoryMode ? true : '1080p');
  const plan = buildExportPlan(format, fps, duration, effectiveResOrFlag, quality, {
    targetVideoKbps: targetVideoKbps ?? project.exportSettings?.targetVideoKbps,
    ffmpegPreset: ffmpegPreset ?? project.exportSettings?.ffmpegPreset,
  });

  const exportStartMs = performance.now();
  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };
  checkAbort();

  // Persist honest browser render job record so refresh interruption is clearly reported
  const jobRecord: RenderJobRecord = {
    jobId: `render_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'render',
    projectId: project.id,
    projectName: project.name,
    status: 'running',
    percent: 1,
    message: `Exporting ${plan.width}×${plan.height} MP4 (${plan.fps} FPS)...`,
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

    let exported: ExportedVideoResult | null = null;
    if (webCodecsProbe.supported) {
      try {
        exported = await exportWithWebCodecs({
          project,
          audioBuffer,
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
          onProgress,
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
      throw new Error(webCodecsProbe.reason || 'WebCodecs H.264/AAC encoding is not supported in this browser.');
    }

    if (!exported) {
      exported = await exportWithFfmpegWasm({
        project,
        audioBuffer,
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
        onProgress,
      });
    }

    void saveActiveJob({
      ...jobRecord,
      status: 'completed',
      percent: 100,
      message: `MP4 ready (${formatBytes(exported.sizeBytes)})`,
      updatedAt: Date.now(),
    });

    return exported;
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    void saveActiveJob({
      ...jobRecord,
      status: isAbort ? 'cancelled' : 'failed',
      percent: 0,
      message: isAbort
        ? 'Export cancelled by user.'
        : err instanceof Error
          ? err.message
          : 'MP4 export failed.',
      updatedAt: Date.now(),
    });
    throw err;
  } finally {
    cleanupTempUrls();
  }
}
