import type { FFmpeg as FFmpegType } from '@ffmpeg/ffmpeg';
import {
  FORMAT_SPECS,
  type AspectFormat,
  type ExportedVideoResult,
  type ExportProgress,
  type ExportQuality,
  type ExportResolution,
  type StudioProject,
} from '../types/studio';
import {
  computeDeterministicAudioFrame,
  encodeAudioBufferToWav,
} from './audioAnalysis';
import {
  canUseStaticBackgroundCache,
  renderBackgroundLayerToCanvas,
  renderStudioFrame,
  type RenderResources,
} from './canvasRenderer';
import { formatBytes, sanitizeText } from './security';

export interface ExportOptions {
  project: StudioProject;
  audioBuffer: AudioBuffer;
  format: AspectFormat;
  resolution?: ExportResolution;
  fps: 24 | 30;
  quality?: ExportQuality;
  lowMemoryMode?: boolean;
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
  estimatedVideoKbps: number;
  estimatedOutputBytes: number;
  estimatedMemoryBytes: number;
  memoryWarning: string | null;
}

export function getExportCapabilities(): {
  offscreenCanvas: boolean;
  hardwareAccelerationLikely: boolean;
  webAssembly: boolean;
} {
  const offscreenCanvas = typeof OffscreenCanvas !== 'undefined';
  const hardwareAccelerationLikely =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency >= 2;
  const webAssembly = typeof WebAssembly !== 'undefined';
  return { offscreenCanvas, hardwareAccelerationLikely, webAssembly };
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

  const estimatedVideoKbps = presetSpecs.videoKbpsByRes[resolution];
  const audioKbps = presetSpecs.audioKbps;
  // Total output bytes = ((video + audio kbps) * 1000 / 8) * duration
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
    estimatedVideoKbps,
    estimatedOutputBytes,
    estimatedMemoryBytes,
    memoryWarning,
  };
}

function loadImageElement(url: string): Promise<HTMLImageElement | null> {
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

async function getOrLoadFfmpeg(
  checkAbort: () => void,
  onProgressMsg: (msg: string) => void,
): Promise<FFmpegType> {
  if (sharedFfmpeg && sharedFfmpegLoaded) {
    return sharedFfmpeg;
  }

  onProgressMsg('Loading FFmpeg.wasm video encoder...');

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

export async function exportProjectToMp4(options: ExportOptions): Promise<ExportedVideoResult> {
  const {
    project,
    audioBuffer,
    format,
    resolution,
    fps,
    quality = 'standard',
    lowMemoryMode = false,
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
  const plan = buildExportPlan(format, fps, duration, effectiveResOrFlag, quality);

  const exportStartMs = performance.now();
  const getElapsed = () => Math.max(0, Math.round((performance.now() - exportStartMs) / 1000));

  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };

  // Stage 1: Preparing audio
  onProgress({
    phase: 'preparing-audio',
    percent: 2,
    message: 'Preparing trimmed audio track...',
    elapsedSeconds: getElapsed(),
  });
  checkAbort();

  const audioTrack = project.tracks.find((t) => t.id === 'audio');
  const effectiveVolume = audioTrack && !audioTrack.enabled ? 0 : volume;
  const wavBytes = encodeAudioBufferToWav(audioBuffer, trimStart, trimEnd, effectiveVolume);

  // Stage 2: Preparing visuals & reusable FFmpeg instance
  onProgress({
    phase: 'preparing-visuals',
    percent: 6,
    message: isFfmpegCached()
      ? 'Preparing visuals & cached video encoder...'
      : 'Loading video encoder & preparing visuals...',
    elapsedSeconds: getElapsed(),
  });
  checkAbort();

  const [ffmpeg, bgImage, logoImage] = await Promise.all([
    getOrLoadFfmpeg(checkAbort, (msg) =>
      onProgress({
        phase: 'preparing-visuals',
        percent: 7,
        message: msg,
        elapsedSeconds: getElapsed(),
      }),
    ),
    project.background.mode === 'image' && project.background.imageUrl
      ? loadImageElement(project.background.imageUrl)
      : Promise.resolve(null),
    project.logo.dataUrl
      ? loadImageElement(project.logo.dataUrl)
      : Promise.resolve(null),
  ]);

  const createdFiles: string[] = [];
  let abortedDuringExec = false;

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
      message: `Encoding MP4 (${Math.round(clamped * 100)}%)...`,
      elapsedSeconds: getElapsed(),
      estimatedSecondsRemaining: eta,
    });
  };

  let encodeStartMs = performance.now();

  try {
    checkAbort();

    let bgVideo: HTMLVideoElement | null = null;
    if (project.background.mode === 'video' && project.background.videoUrl) {
      bgVideo = document.createElement('video');
      bgVideo.src = project.background.videoUrl;
      bgVideo.muted = true;
      bgVideo.playsInline = true;
      await new Promise<void>((resolve) => {
        if (!bgVideo) return resolve();
        bgVideo.onloadeddata = () => resolve();
        bgVideo.onerror = () => resolve();
        setTimeout(resolve, 2500);
      });
    }

    // Pre-render static background cache once so every frame blits in <1ms
    let cachedBgCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (canUseStaticBackgroundCache(project)) {
      const cacheSurface = createRenderSurface(plan.width, plan.height);
      renderBackgroundLayerToCanvas(cacheSurface.ctx, plan.width, plan.height, project, bgImage);
      cachedBgCanvas = cacheSurface.canvas;
    }

    const resources: RenderResources = {
      bgImage,
      bgVideo,
      logoImage,
      cachedBgCanvas,
    };

    await ffmpeg.writeFile('audio.wav', wavBytes);
    createdFiles.push('audio.wav');

    const surface = createRenderSurface(plan.width, plan.height);
    const jpegQuality = plan.jpegQuality;
    const crfValue = plan.crfValue;

    const leftChannel = audioBuffer.getChannelData(0);
    const rightChannel =
      audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const sampleRate = audioBuffer.sampleRate;

    // Stage 3: Rendering video frames with pipelined MEMFS writes
    const renderStartMs = performance.now();
    const WRITE_BATCH_SIZE = 6;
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
        await new Promise((r) => setTimeout(r, 0));
      }
    }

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
      'ultrafast',
      '-crf',
      crfValue,
      ...(plan.quality === 'small'
        ? [
            '-maxrate',
            `${Math.round(plan.estimatedVideoKbps * 1.4)}k`,
            '-bufsize',
            `${Math.round(plan.estimatedVideoKbps * 2)}k`,
          ]
        : []),
      '-tune',
      'stillimage',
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
        `MP4 encoding failed (code ${exitCode}). Try switching Resolution to 720p or Standard quality.`,
      );
    }

    checkAbort();

    // Stage 5: Finalizing file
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

    const safeCopy = new Uint8Array(mp4Bytes.byteLength);
    safeCopy.set(mp4Bytes);
    const mp4Blob = new Blob([safeCopy.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(mp4Blob);
    const baseName =
      sanitizeText(project.name, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'sainiwalaa_music_video';

    const totalSeconds = Math.max(1, Math.round((performance.now() - exportStartMs) / 100) / 10);

    // Stage 6: Download ready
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
    };
  } catch (err) {
    // If cancelled mid-exec, terminate the worker so it stops encoding immediately and re-inits cleanly next time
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

    // Parallel batch cleanup of MEMFS files when worker is alive
    if (sharedFfmpegLoaded && sharedFfmpeg === ffmpeg) {
      const DELETE_BATCH = 24;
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
