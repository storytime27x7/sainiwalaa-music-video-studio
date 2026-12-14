import {
  FORMAT_SPECS,
  type AspectFormat,
  type ExportedVideoResult,
  type ExportProgress,
  type StudioProject,
} from '../types/studio';
import {
  computeDeterministicAudioFrame,
  encodeAudioBufferToWav,
} from './audioAnalysis';
import { renderStudioFrame, type RenderResources } from './canvasRenderer';
import { formatBytes, sanitizeText } from './security';

export interface ExportOptions {
  project: StudioProject;
  audioBuffer: AudioBuffer;
  format: AspectFormat;
  fps: 24 | 30;
  lowMemoryMode: boolean;
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

export interface ExportPlan {
  width: number;
  height: number;
  fps: 24 | 30;
  duration: number;
  totalFrames: number;
  estimatedMemoryBytes: number;
  memoryWarning: string | null;
}

export function validateMp4Bytes(bytes: Uint8Array): { valid: boolean; reason?: string } {
  if (!bytes || bytes.byteLength < 32) {
    return { valid: false, reason: 'Generated MP4 output is empty or truncated.' };
  }
  // Standard ISO BMFF MP4 starts with box size (4 bytes) followed by 'ftyp' at bytes 4..7
  const ftyp =
    String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp';
  if (!ftyp) {
    return { valid: false, reason: 'Output file failed MP4 ISO BMFF (ftyp) header validation.' };
  }
  return { valid: true };
}

export function buildExportPlan(
  format: AspectFormat,
  fps: 24 | 30,
  durationSeconds: number,
  lowMemoryMode: boolean,
): ExportPlan {
  const spec = FORMAT_SPECS[format];
  const width = lowMemoryMode ? spec.lowMemWidth : spec.width;
  const height = lowMemoryMode ? spec.lowMemHeight : spec.height;
  const effectiveFps: 24 | 30 = lowMemoryMode ? 24 : fps;
  const duration = Math.max(0.5, durationSeconds);
  const totalFrames = Math.max(1, Math.ceil(duration * effectiveFps));

  // Approximate MEMFS JPEG buffer + FFmpeg heap (~90KB/frame at 1080p, ~45KB/frame at 720p) + 180MB WASM base
  const bytesPerFrame = lowMemoryMode ? 48 * 1024 : 95 * 1024;
  const estimatedMemoryBytes = 180 * 1024 * 1024 + totalFrames * bytesPerFrame;

  const deviceMemoryGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as unknown as { deviceMemory?: number }).deviceMemory) || 4
      : 4;

  let memoryWarning: string | null = null;
  if (!lowMemoryMode && (estimatedMemoryBytes > 900 * 1024 * 1024 || (deviceMemoryGb <= 4 && duration > 180))) {
    memoryWarning = `Long export (~${formatBytes(estimatedMemoryBytes)} estimated browser RAM). Enable Low-Memory Fallback (720p / 24 FPS) if your browser slows down.`;
  }

  return {
    width,
    height,
    fps: effectiveFps,
    duration,
    totalFrames,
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
  if (typeof document === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('This browser does not support WebAssembly or HTML5 Canvas rendering.');
  }
  const testCanvas = document.createElement('canvas');
  if (!testCanvas.getContext('2d')) {
    throw new Error('2D Canvas context could not be initialized.');
  }
}

export async function exportProjectToMp4(options: ExportOptions): Promise<ExportedVideoResult> {
  const { project, audioBuffer, format, fps, lowMemoryMode, signal, onProgress } = options;

  checkCodecAndCanvasSupport();

  const trimStart = project.audioMeta?.trimStart ?? 0;
  const trimEnd = project.audioMeta?.trimEnd ?? audioBuffer.duration;
  const volume = project.audioMeta?.volume ?? 0.9;
  const duration = Math.max(0.5, trimEnd - trimStart);

  if (duration > 600) {
    throw new Error('Browser MP4 export is limited to 10 minutes per render to avoid browser tab memory exhaustion. Trim your track under 10 minutes or enable Low-Memory mode.');
  }

  const plan = buildExportPlan(format, fps, duration, lowMemoryMode);

  const checkAbort = () => {
    if (signal.aborted) {
      throw new DOMException('Export cancelled by user.', 'AbortError');
    }
  };

  onProgress({
    phase: 'preparing',
    percent: 2,
    message: 'Encoding trimmed PCM audio track...',
  });
  checkAbort();

  const wavBytes = encodeAudioBufferToWav(audioBuffer, trimStart, trimEnd, volume);

  onProgress({
    phase: 'loading-ffmpeg',
    percent: 6,
    message: 'Loading FFmpeg.wasm single-thread H.264 encoder...',
  });
  checkAbort();

  // Lazy load FFmpeg only when export starts
  const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('@ffmpeg/util'),
  ]);

  const ffmpeg = new FFmpeg();
  const createdFiles: string[] = [];

  ffmpeg.on('progress', ({ progress }) => {
    if (signal.aborted) return;
    const clamped = Math.max(0, Math.min(1, progress || 0));
    onProgress({
      phase: 'encoding',
      percent: 68 + Math.round(clamped * 28),
      message: `Muxing H.264 video & AAC audio (${Math.round(clamped * 100)}%)...`,
    });
  });

  const coreCdnBases = [
    'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
    'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
  ];

  let loaded = false;
  let lastLoadError: unknown = null;
  for (const baseURL of coreCdnBases) {
    try {
      checkAbort();
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      loaded = true;
      break;
    } catch (err) {
      lastLoadError = err;
    }
  }

  if (!loaded) {
    throw new Error(
      `Unable to load FFmpeg.wasm WebAssembly encoder (${lastLoadError instanceof Error ? lastLoadError.message : 'network blocked'}). Verify internet access to load @ffmpeg/core.`,
    );
  }

  try {
    checkAbort();

    // Load visual resources once
    const bgImage =
      project.background.mode === 'image' && project.background.imageUrl
        ? await loadImageElement(project.background.imageUrl)
        : null;
    const logoImage = project.logo.dataUrl
      ? await loadImageElement(project.logo.dataUrl)
      : null;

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

    const resources: RenderResources = { bgImage, bgVideo, logoImage };

    // Write trimmed WAV file to FFmpeg virtual filesystem
    await ffmpeg.writeFile('audio.wav', wavBytes);
    createdFiles.push('audio.wav');

    // Render deterministic frames to offscreen canvas
    const canvas = document.createElement('canvas');
    canvas.width = plan.width;
    canvas.height = plan.height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not acquire 2D Canvas rendering context.');
    }

    const leftChannel = audioBuffer.getChannelData(0);
    const rightChannel =
      audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const sampleRate = audioBuffer.sampleRate;

    const renderStartMs = performance.now();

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
        ctx,
        plan.width,
        plan.height,
        project,
        analysis,
        timelineSec,
        resources,
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode canvas frame.'))),
          'image/jpeg',
          0.92,
        );
      });

      const frameName = `f_${String(frameIdx).padStart(6, '0')}.jpg`;
      const frameBytes = new Uint8Array(await blob.arrayBuffer());
      await ffmpeg.writeFile(frameName, frameBytes);
      createdFiles.push(frameName);

      if (frameIdx % 4 === 0 || frameIdx === plan.totalFrames - 1) {
        const ratio = (frameIdx + 1) / plan.totalFrames;
        const elapsedSec = (performance.now() - renderStartMs) / 1000;
        const etaSec = ratio > 0.03 ? Math.max(1, Math.round((elapsedSec / ratio) * (1 - ratio) + 6)) : null;

        onProgress({
          phase: 'rendering',
          percent: 10 + Math.round(ratio * 58),
          message: `Rendering frame ${frameIdx + 1} of ${plan.totalFrames}...`,
          currentFrame: frameIdx + 1,
          totalFrames: plan.totalFrames,
          estimatedSecondsRemaining: etaSec,
        });
        // Yield to keep browser UI responsive
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    checkAbort();

    onProgress({
      phase: 'encoding',
      percent: 69,
      message: 'Encoding H.264 MP4 + AAC audio via FFmpeg.wasm...',
    });

    const exitCode = await ffmpeg.exec([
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
      '-tune',
      'stillimage',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      'output.mp4',
    ]);

    if (exitCode !== 0) {
      throw new Error(`FFmpeg encoding exited with error code ${exitCode}. Try enabling Low-Memory Fallback.`);
    }

    checkAbort();

    onProgress({
      phase: 'validating',
      percent: 97,
      message: 'Validating generated MP4 container & streams...',
    });

    const rawOut = await ffmpeg.readFile('output.mp4');
    createdFiles.push('output.mp4');
    const mp4Bytes = rawOut instanceof Uint8Array ? rawOut : new Uint8Array();

    const validation = validateMp4Bytes(mp4Bytes);
    if (!validation.valid) {
      throw new Error(validation.reason || 'Generated MP4 failed validation.');
    }

    const safeCopy = new Uint8Array(mp4Bytes.byteLength);
    safeCopy.set(mp4Bytes);
    const mp4Blob = new Blob([safeCopy.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(mp4Blob);
    const baseName = sanitizeText(project.name, 60).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'sainiwalaa_music_video';

    onProgress({
      phase: 'complete',
      percent: 100,
      message: `MP4 ready (${formatBytes(mp4Blob.size)})`,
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
    };
  } finally {
    // Release MEMFS & worker resources
    for (const file of createdFiles) {
      try {
        await ffmpeg.deleteFile(file);
      } catch {
        // ignore cleanup errors
      }
    }
    try {
      ffmpeg.terminate();
    } catch {
      // ignore
    }
  }
}
