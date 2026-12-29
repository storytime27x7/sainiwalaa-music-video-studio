import type { BgMusicConfig, SfxConfig } from '../types/studio';

export interface AudioAnalysisFrame {
  frequencyData: Uint8Array;
  timeDomainData: Uint8Array;
  rms: number;
  bass: number;
  mid: number;
  treble: number;
}

/**
 * Downsamples an AudioBuffer into normalized peak amplitudes (0..1) for waveform rendering.
 */
export function extractWaveformPeaks(
  channelData: Float32Array,
  bucketCount = 240,
): number[] {
  if (channelData.length === 0 || bucketCount <= 0) return [];
  const blockSize = Math.max(1, Math.floor(channelData.length / bucketCount));
  const peaks: number[] = new Array(bucketCount).fill(0);

  let globalMax = 0.0001;
  for (let i = 0; i < bucketCount; i++) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let maxVal = 0;
    const step = Math.max(1, Math.floor((end - start) / 64));
    for (let j = start; j < end; j += step) {
      const abs = Math.abs(channelData[j]);
      if (abs > maxVal) maxVal = abs;
    }
    peaks[i] = maxVal;
    if (maxVal > globalMax) globalMax = maxVal;
  }

  return peaks.map((p) => Number((p / globalMax).toFixed(4)));
}

// Cached FFT lookup tables & scratch buffers keyed by fftSize to avoid millions of Math.cos/Math.sin & TypedArray allocations during multi-minute renders
interface FftTableCache {
  hann: Float64Array;
  bitRev: Uint16Array;
  stageCos: Float64Array[];
  stageSin: Float64Array[];
  real: Float64Array;
  imag: Float64Array;
}

const fftCacheMap = new Map<number, FftTableCache>();

function getFftTables(fftSize: number): FftTableCache {
  const cached = fftCacheMap.get(fftSize);
  if (cached) return cached;

  const hann = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const bitRev = new Uint16Array(fftSize);
  let j = 0;
  for (let i = 0; i < fftSize; i++) {
    bitRev[i] = j;
    let m = fftSize >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  const stageCos: Float64Array[] = [];
  const stageSin: Float64Array[] = [];
  for (let size = 2; size <= fftSize; size <<= 1) {
    const half = size >> 1;
    const step = (-2 * Math.PI) / size;
    const c = new Float64Array(half);
    const s = new Float64Array(half);
    for (let k = 0; k < half; k++) {
      c[k] = Math.cos(step * k);
      s[k] = Math.sin(step * k);
    }
    stageCos.push(c);
    stageSin.push(s);
  }

  const entry: FftTableCache = {
    hann,
    bitRev,
    stageCos,
    stageSin,
    real: new Float64Array(fftSize),
    imag: new Float64Array(fftSize),
  };
  fftCacheMap.set(fftSize, entry);
  return entry;
}

/**
 * Fast Radix-2 Cooley-Tukey FFT over real PCM window for deterministic offline rendering.
 * Ensures exported MP4 visualizers match the audio frame-for-frame.
 */
export function computeDeterministicAudioFrame(
  leftChannel: Float32Array,
  rightChannel: Float32Array | null,
  sampleRate: number,
  timeSeconds: number,
  fftSize = 256,
  reusableOut?: AudioAnalysisFrame,
): AudioAnalysisFrame {
  const binCount = fftSize / 2;
  const frequencyData =
    reusableOut && reusableOut.frequencyData.length === binCount
      ? reusableOut.frequencyData
      : new Uint8Array(binCount);
  const timeDomainData =
    reusableOut && reusableOut.timeDomainData.length === binCount
      ? reusableOut.timeDomainData
      : new Uint8Array(binCount);

  const tables = getFftTables(fftSize);
  const { hann, bitRev, stageCos, stageSin, real, imag } = tables;
  imag.fill(0);

  const centerSample = Math.floor(timeSeconds * sampleRate);
  const startSample = centerSample - fftSize / 2;
  const len = leftChannel.length;

  let sumSq = 0;
  for (let i = 0; i < fftSize; i++) {
    const idx = startSample + i;
    let sample = 0;
    if (idx >= 0 && idx < len) {
      sample = rightChannel ? (leftChannel[idx] + rightChannel[idx]) * 0.5 : leftChannel[idx];
    }
    sumSq += sample * sample;
    real[bitRev[i]] = sample * hann[i];

    if (i < binCount) {
      const idx2 = startSample + i * 2;
      let tdSample = 0;
      if (idx2 >= 0 && idx2 < len) {
        tdSample = rightChannel
          ? (leftChannel[idx2] + rightChannel[idx2]) * 0.5
          : leftChannel[idx2];
      }
      const clampedTd = Math.round((tdSample * 0.5 + 0.5) * 255);
      timeDomainData[i] = clampedTd < 0 ? 0 : clampedTd > 255 ? 255 : clampedTd;
    }
  }

  // Butterfly stages using precomputed twiddle factors
  let stageIdx = 0;
  for (let size = 2; size <= fftSize; size <<= 1) {
    const half = size >> 1;
    const cosArr = stageCos[stageIdx];
    const sinArr = stageSin[stageIdx];
    stageIdx++;
    for (let i = 0; i < fftSize; i += size) {
      for (let k = 0; k < half; k++) {
        const wr = cosArr[k];
        const wi = sinArr[k];
        const idx1 = i + k;
        const idx2 = idx1 + half;
        const tr = wr * real[idx2] - wi * imag[idx2];
        const ti = wr * imag[idx2] + wi * real[idx2];
        real[idx2] = real[idx1] - tr;
        imag[idx2] = imag[idx1] - ti;
        real[idx1] += tr;
        imag[idx1] += ti;
      }
    }
  }

  let bassSum = 0;
  let midSum = 0;
  let trebleSum = 0;
  const bassEnd = Math.max(2, Math.floor(binCount * 0.12));
  const midEnd = Math.max(bassEnd + 2, Math.floor(binCount * 0.45));
  const invScale = 1 / (fftSize * 0.25);

  for (let i = 0; i < binCount; i++) {
    const mag = Math.hypot(real[i], imag[i]) * invScale;
    // Log-compressed dB-like mapping similar to Web Audio AnalyserNode
    const db = 20 * Math.log10(mag > 1e-5 ? mag : 1e-5);
    const rawNorm = (db + 68) / 62;
    const norm = rawNorm <= 0 ? 0 : rawNorm >= 1 ? 1 : rawNorm;
    frequencyData[i] = Math.round(norm * 255);

    if (i < bassEnd) bassSum += norm;
    else if (i < midEnd) midSum += norm;
    else trebleSum += norm;
  }

  const rms = Math.min(1, Math.sqrt(sumSq / fftSize) * 2.2);
  if (reusableOut) {
    reusableOut.rms = rms;
    reusableOut.bass = bassSum / bassEnd;
    reusableOut.mid = midSum / (midEnd - bassEnd);
    reusableOut.treble = trebleSum / Math.max(1, binCount - midEnd);
    return reusableOut;
  }
  return {
    frequencyData,
    timeDomainData,
    rms,
    bass: bassSum / bassEnd,
    mid: midSum / (midEnd - bassEnd),
    treble: trebleSum / Math.max(1, binCount - midEnd),
  };
}

export interface AudioSliceOptions {
  /** Smooth fade-out length applied at the end of the overall timeline or audio clip (seconds). */
  fadeOutSec?: number;
  /** Pad trailing silence so output duration matches exact selected short-form duration when audio is shorter. */
  padToDurationSec?: number;
  /** Start offset of this slice within the overall export timeline (seconds). */
  segmentStartSec?: number;
  /** Total export timeline duration (seconds), used so multi-segment exports fade only at the true end. */
  totalDurationSec?: number;
}

/**
 * Extracts a trimmed, gain-adjusted stereo planar Float32 slice for WebCodecs AudioData encoding.
 * Optionally applies a smooth cosine/linear fade-out and pads trailing silence when source audio is shorter than target duration.
 */
export function extractTrimmedStereoPlanar(
  audioBuffer: AudioBuffer,
  trimStartSec: number,
  trimEndSec: number,
  volume = 1,
  targetSampleRate?: number,
  options?: AudioSliceOptions,
): PcmStereoData {
  const srcRate = audioBuffer.sampleRate;
  const startSample = Math.max(0, Math.floor(trimStartSec * srcRate));
  const clampedEndSample = Math.min(audioBuffer.length, Math.max(startSample, Math.floor(trimEndSec * srcRate)));
  const rawFrameCount = Math.max(0, clampedEndSample - startSample);
  const targetFrameCount =
    options?.padToDurationSec && options.padToDurationSec > 0
      ? Math.max(1, Math.round(options.padToDurationSec * srcRate))
      : Math.max(1, rawFrameCount);
  const copyCount = Math.min(rawFrameCount, targetFrameCount);
  const safeVol = Math.max(0, Math.min(1.5, volume));

  const srcL = audioBuffer.getChannelData(0);
  const srcR = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : srcL;

  let left: Float32Array = new Float32Array(targetFrameCount);
  let right: Float32Array = new Float32Array(targetFrameCount);

  const fadeOutSec = Math.max(0, options?.fadeOutSec ?? 0);
  const fadeOutSamples = fadeOutSec > 0 ? Math.max(1, Math.round(fadeOutSec * srcRate)) : 0;
  const segStartSec = options?.segmentStartSec ?? 0;
  const totalDurSec = options?.totalDurationSec ?? (copyCount / srcRate + segStartSec);
  const totalAudioEndSample = Math.round(totalDurSec * srcRate);
  const segStartSample = Math.round(segStartSec * srcRate);
  // If audio ends before targetFrameCount (short song padded with silence), fade out at end of actual audio;
  // otherwise anchor to totalAudioEndSample so intermediate multi-segment slices never fade out mid-video.
  const fadeAnchorSample =
    copyCount < targetFrameCount
      ? segStartSample + copyCount
      : totalAudioEndSample;

  for (let i = 0; i < copyCount; i++) {
    let gain = safeVol;
    if (fadeOutSamples > 0) {
      const globalSample = segStartSample + i;
      const distToFadeEnd = fadeAnchorSample - globalSample;
      if (distToFadeEnd <= fadeOutSamples) {
        const t = Math.max(0, Math.min(1, distToFadeEnd / fadeOutSamples));
        // Smooth equal-power cosine curve avoids clicks and sounds natural
        gain *= Math.sin((t * Math.PI) / 2);
      }
    }
    const l = srcL[startSample + i] * gain;
    const r = srcR[startSample + i] * gain;
    left[i] = l < -1 ? -1 : l > 1 ? 1 : l;
    right[i] = r < -1 ? -1 : r > 1 ? 1 : r;
  }

  const outRate = targetSampleRate && targetSampleRate !== srcRate ? targetSampleRate : srcRate;
  if (outRate !== srcRate) {
    left = resampleLinear(left, srcRate, outRate);
    right = resampleLinear(right, srcRate, outRate);
  }

  return {
    left,
    right,
    sampleRate: outRate,
    duration: left.length / outRate,
  };
}

/**
 * Encodes a trimmed AudioBuffer slice into a 16-bit PCM WAV Blob in memory.
 * Optionally applies a smooth fade-out and pads trailing silence to match exact short-form video duration.
 */
export function encodeAudioBufferToWav(
  audioBuffer: AudioBuffer,
  trimStartSec: number,
  trimEndSec: number,
  volume = 1,
  options?: AudioSliceOptions,
): Uint8Array {
  const sampleRate = audioBuffer.sampleRate;
  const numChannels = Math.min(2, audioBuffer.numberOfChannels);
  const startSample = Math.max(0, Math.floor(trimStartSec * sampleRate));
  const clampedEndSample = Math.min(audioBuffer.length, Math.max(startSample, Math.floor(trimEndSec * sampleRate)));
  const rawFrameCount = Math.max(0, clampedEndSample - startSample);
  const frameCount =
    options?.padToDurationSec && options.padToDurationSec > 0
      ? Math.max(1, Math.round(options.padToDurationSec * sampleRate))
      : Math.max(1, rawFrameCount);
  const copyCount = Math.min(rawFrameCount, frameCount);

  const bytesPerSample = 2;
  const dataByteLength = frameCount * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  const fadeOutSec = Math.max(0, options?.fadeOutSec ?? 0);
  const fadeOutSamples = fadeOutSec > 0 ? Math.max(1, Math.round(fadeOutSec * sampleRate)) : 0;
  const segStartSec = options?.segmentStartSec ?? 0;
  const totalDurSec = options?.totalDurationSec ?? (copyCount / sampleRate + segStartSec);
  const totalAudioEndSample = Math.round(totalDurSec * sampleRate);
  const segStartSample = Math.round(segStartSec * sampleRate);
  const fadeAnchorSample =
    copyCount < frameCount
      ? segStartSample + copyCount
      : totalAudioEndSample;

  let offset = 44;
  const safeVol = Math.max(0, Math.min(1.5, volume));
  for (let i = 0; i < copyCount; i++) {
    let gain = safeVol;
    if (fadeOutSamples > 0) {
      const globalSample = segStartSample + i;
      const distToFadeEnd = fadeAnchorSample - globalSample;
      if (distToFadeEnd <= fadeOutSamples) {
        const t = Math.max(0, Math.min(1, distToFadeEnd / fadeOutSamples));
        gain *= Math.sin((t * Math.PI) / 2);
      }
    }
    for (let c = 0; c < numChannels; c++) {
      const raw = channels[c][startSample + i] * gain;
      const clamped = Math.max(-1, Math.min(1, raw));
      view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      offset += 2;
    }
  }
  // Remaining samples from copyCount..frameCount are already zeroed (clean silence)

  return new Uint8Array(buffer);
}

/**
 * Live Web Audio API engine managing playback, trimming bounds, volume, and AnalyserNode.
 */
export class AudioStudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private freqArray = new Uint8Array(128);
  private timeArray = new Uint8Array(128);

  private isPlayingState = false;
  private startCtxTime = 0;
  private offsetSeconds = 0; // absolute position in audioBuffer
  private trimStart = 0;
  private trimEnd = 0;
  private volume = 0.9;
  private onEndedCb: (() => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.volume;
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.freqArray = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeArray = new Uint8Array(this.analyser.frequencyBinCount);
    }
    return this.ctx;
  }

  async loadFile(file: File): Promise<AudioBuffer> {
    this.stop();
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    this.audioBuffer = decoded;
    this.trimStart = 0;
    this.trimEnd = decoded.duration;
    this.offsetSeconds = 0;
    return decoded;
  }

  getBuffer(): AudioBuffer | null {
    return this.audioBuffer;
  }

  getAudioContext(): AudioContext {
    return this.ensureContext();
  }

  async decodeFileStandalone(
    file: File,
    options?: { timeoutMs?: number; signal?: AbortSignal },
  ): Promise<AudioBuffer> {
    if (options?.signal?.aborted) {
      throw new DOMException(`Cancelled decoding "${file.name}".`, 'AbortError');
    }
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.analyser = null;
      this.gainNode = null;
    }
    const ctx = this.ensureContext();
    const rawBuffer = await file.arrayBuffer();
    if (rawBuffer.byteLength === 0) {
      throw new Error(`Audio file "${file.name}" is empty.`);
    }
    const timeoutMs = options?.timeoutMs ?? 25_000;

    const decoded = await new Promise<AudioBuffer>((resolve, reject) => {
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        fn();
      };
      const onAbort = () => {
        finish(() => reject(new DOMException(`Cancelled decoding "${file.name}".`, 'AbortError')));
      };
      const timer =
        timeoutMs > 0
          ? setTimeout(() => {
              finish(() =>
                reject(
                  new Error(
                    `Timed out decoding "${file.name}" (${Math.round(timeoutMs / 1000)}s). Try again or pick another track.`,
                  ),
                ),
              );
            }, timeoutMs)
          : null;

      if (options?.signal) {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      try {
        ctx.decodeAudioData(
          rawBuffer,
          (audioBuf) => finish(() => resolve(audioBuf)),
          (err) =>
            finish(() =>
              reject(
                new Error(
                  err instanceof Error && err.message
                    ? `Could not decode "${file.name}": ${err.message}`
                    : `Could not decode audio file "${file.name}".`,
                ),
              ),
            ),
        );
      } catch (err) {
        finish(() =>
          reject(
            err instanceof Error
              ? new Error(`Could not decode "${file.name}": ${err.message}`)
              : new Error(`Could not decode audio file "${file.name}".`),
          ),
        );
      }
    });

    if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration <= 0) {
      throw new Error(`Decoded audio for "${file.name}" has invalid duration.`);
    }
    return decoded;
  }

  setTrimBounds(start: number, end: number) {
    this.trimStart = Math.max(0, start);
    this.trimEnd = Math.max(this.trimStart + 0.25, end);
    if (this.offsetSeconds < this.trimStart || this.offsetSeconds > this.trimEnd) {
      this.offsetSeconds = this.trimStart;
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1.5, vol));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  onEnded(cb: (() => void) | null) {
    this.onEndedCb = cb;
  }

  async play(fromAbsoluteSec?: number) {
    if (!this.audioBuffer) return;
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.stopSourceOnly();

    const startAt =
      fromAbsoluteSec !== undefined
        ? Math.max(this.trimStart, Math.min(this.trimEnd - 0.05, fromAbsoluteSec))
        : Math.max(this.trimStart, Math.min(this.trimEnd - 0.05, this.offsetSeconds));

    const playDuration = Math.max(0.05, this.trimEnd - startAt);
    const src = ctx.createBufferSource();
    src.buffer = this.audioBuffer;
    src.connect(this.analyser!);

    src.onended = () => {
      if (this.source === src && this.isPlayingState) {
        this.isPlayingState = false;
        this.offsetSeconds = this.trimStart;
        this.source = null;
        this.onEndedCb?.();
      }
    };

    this.source = src;
    this.offsetSeconds = startAt;
    this.startCtxTime = ctx.currentTime;
    this.isPlayingState = true;
    src.start(0, startAt, playDuration);
  }

  pause() {
    if (!this.isPlayingState || !this.ctx) return;
    this.offsetSeconds = this.getCurrentAbsoluteTime();
    this.stopSourceOnly();
    this.isPlayingState = false;
  }

  stop() {
    this.stopSourceOnly();
    this.isPlayingState = false;
    this.offsetSeconds = this.trimStart;
  }

  seek(absoluteSec: number) {
    const clamped = Math.max(this.trimStart, Math.min(this.trimEnd, absoluteSec));
    this.offsetSeconds = clamped;
    if (this.isPlayingState) {
      void this.play(clamped);
    }
  }

  private stopSourceOnly() {
    if (this.source) {
      try {
        this.source.onended = null;
        this.source.stop();
        this.source.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.source = null;
    }
  }

  isPlaying(): boolean {
    return this.isPlayingState;
  }

  getCurrentAbsoluteTime(): number {
    if (!this.audioBuffer) return 0;
    if (!this.isPlayingState || !this.ctx) return this.offsetSeconds;
    const elapsed = this.ctx.currentTime - this.startCtxTime;
    return Math.min(this.trimEnd, this.offsetSeconds + elapsed);
  }

  getLiveAnalysisFrame(): AudioAnalysisFrame {
    if (this.analyser && this.isPlayingState) {
      this.analyser.getByteFrequencyData(this.freqArray);
      this.analyser.getByteTimeDomainData(this.timeArray);
      const len = this.freqArray.length;
      const bassEnd = Math.max(2, Math.floor(len * 0.12));
      const midEnd = Math.max(bassEnd + 2, Math.floor(len * 0.45));
      let bass = 0;
      let mid = 0;
      let treble = 0;
      let rmsSum = 0;
      for (let i = 0; i < len; i++) {
        const n = this.freqArray[i] / 255;
        if (i < bassEnd) bass += n;
        else if (i < midEnd) mid += n;
        else treble += n;
        const td = (this.timeArray[i] - 128) / 128;
        rmsSum += td * td;
      }
      return {
        frequencyData: this.freqArray,
        timeDomainData: this.timeArray,
        rms: Math.min(1, Math.sqrt(rmsSum / len) * 2.2),
        bass: bass / bassEnd,
        mid: mid / (midEnd - bassEnd),
        treble: treble / Math.max(1, len - midEnd),
      };
    }

    // If paused & an audioBuffer is loaded, compute static frame at current cursor
    if (this.audioBuffer) {
      const left = this.audioBuffer.getChannelData(0);
      const right =
        this.audioBuffer.numberOfChannels > 1 ? this.audioBuffer.getChannelData(1) : null;
      return computeDeterministicAudioFrame(
        left,
        right,
        this.audioBuffer.sampleRate,
        this.offsetSeconds,
      );
    }

    // Idle silent frame
    this.freqArray.fill(0);
    this.timeArray.fill(128);
    return {
      frequencyData: this.freqArray,
      timeDomainData: this.timeArray,
      rms: 0,
      bass: 0,
      mid: 0,
      treble: 0,
    };
  }

  clear() {
    this.stop();
    this.audioBuffer = null;
    this.trimStart = 0;
    this.trimEnd = 0;
    this.offsetSeconds = 0;
  }

  dispose() {
    this.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export interface PcmStereoData {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  duration: number;
}

export interface MixableTrackPcmInput {
  pcm: PcmStereoData;
  volume: number;
  muted: boolean;
  startTime: number; // placement offset in mix timeline (seconds)
  endTime?: number; // optional clip cutoff in mix timeline (seconds)
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  loop: boolean;
}

export function resampleLinear(
  input: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(input.length - 1, idx0 + 1);
    const frac = srcIdx - idx0;
    out[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
  }
  return out;
}

export function extractPcmFromAudioBuffer(
  buffer: AudioBuffer,
  targetSampleRate = buffer.sampleRate,
): PcmStereoData {
  const rawLeft = buffer.getChannelData(0);
  const rawRight = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : rawLeft;
  const left = resampleLinear(rawLeft, buffer.sampleRate, targetSampleRate);
  const right = resampleLinear(rawRight, buffer.sampleRate, targetSampleRate);
  return {
    left,
    right,
    sampleRate: targetSampleRate,
    duration: left.length / targetSampleRate,
  };
}

export function encodeStereoPcmToWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Uint8Array {
  const frameCount = Math.max(1, Math.min(left.length, right.length));
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataByteLength = frameCount * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }
  return new Uint8Array(buffer);
}

/**
 * Mixes multiple stereo PCM tracks with independent volume, mute, start/end, trim, fade-in/out, and looping.
 */
export function mixMultiTrackPcm(
  tracks: MixableTrackPcmInput[],
  sampleRate = 44100,
  maxDurationSec = Number.POSITIVE_INFINITY,
): PcmStereoData {
  const active = tracks.filter((t) => !t.muted && t.volume > 0 && t.pcm.left.length > 0);
  if (active.length === 0) {
    const empty = new Float32Array(sampleRate);
    return { left: empty, right: new Float32Array(sampleRate), sampleRate, duration: 1 };
  }

  let totalDurationSec = 1;
  for (const t of active) {
    const trimSpan = Math.max(0.1, Math.min(t.pcm.duration, t.trimEnd) - Math.max(0, t.trimStart));
    const clipEnd =
      t.endTime !== undefined && t.endTime > t.startTime
        ? t.endTime
        : t.startTime + trimSpan;
    totalDurationSec = Math.max(totalDurationSec, clipEnd);
  }
  if (Number.isFinite(maxDurationSec) && maxDurationSec > 0) {
    totalDurationSec = Math.min(maxDurationSec, totalDurationSec);
  }
  const totalSamples = Math.max(1, Math.ceil(totalDurationSec * sampleRate));
  const outLeft = new Float32Array(totalSamples);
  const outRight = new Float32Array(totalSamples);

  for (const t of active) {
    const srcLeft =
      t.pcm.sampleRate === sampleRate
        ? t.pcm.left
        : resampleLinear(t.pcm.left, t.pcm.sampleRate, sampleRate);
    const srcRight =
      t.pcm.sampleRate === sampleRate
        ? t.pcm.right
        : resampleLinear(t.pcm.right, t.pcm.sampleRate, sampleRate);

    const trimStartSample = Math.max(0, Math.floor(t.trimStart * sampleRate));
    const trimEndSample = Math.min(
      srcLeft.length,
      Math.max(trimStartSample + 1, Math.floor(t.trimEnd * sampleRate)),
    );
    const srcSpan = trimEndSample - trimStartSample;

    const destStartSample = Math.max(0, Math.floor(t.startTime * sampleRate));
    const clipDurationSec =
      t.endTime !== undefined && t.endTime > t.startTime
        ? t.endTime - t.startTime
        : srcSpan / sampleRate;
    const destEndSample = Math.min(
      totalSamples,
      destStartSample + Math.max(1, Math.floor(clipDurationSec * sampleRate)),
    );

    const fadeInSamples = Math.max(0, Math.floor(t.fadeIn * sampleRate));
    const fadeOutSamples = Math.max(0, Math.floor(t.fadeOut * sampleRate));
    const vol = Math.max(0, Math.min(1.5, t.volume));

    for (let d = destStartSample; d < destEndSample; d++) {
      const rel = d - destStartSample;
      if (!t.loop && rel >= srcSpan) break;
      const srcIdx = trimStartSample + (rel % srcSpan);

      let env = 1;
      if (fadeInSamples > 0 && rel < fadeInSamples) {
        env *= rel / fadeInSamples;
      }
      const rem = destEndSample - 1 - d;
      if (fadeOutSamples > 0 && rem < fadeOutSamples) {
        env *= Math.max(0, rem / fadeOutSamples);
      }

      const gain = vol * env;
      outLeft[d] += srcLeft[srcIdx] * gain;
      outRight[d] += srcRight[srcIdx] * gain;
    }
  }

  // Soft-clip limiter prevents harsh clipping while preserving loudness
  for (let i = 0; i < totalSamples; i++) {
    if (Math.abs(outLeft[i]) > 0.96) outLeft[i] = Math.tanh(outLeft[i]);
    if (Math.abs(outRight[i]) > 0.96) outRight[i] = Math.tanh(outRight[i]);
  }

  return {
    left: outLeft,
    right: outRight,
    sampleRate,
    duration: totalSamples / sampleRate,
  };
}

export interface BundlePcmSegmentInput {
  pcm: PcmStereoData;
  trimStart: number;
  trimEnd: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
}

/**
 * Pure PCM concatenator with optional equal-power crossfade or gapless playback.
 */
export function concatenateBundlePcm(
  segments: BundlePcmSegmentInput[],
  crossfadeSeconds = 0,
  sampleRate = 44100,
): PcmStereoData {
  if (segments.length === 0) {
    const empty = new Float32Array(sampleRate);
    return { left: empty, right: new Float32Array(sampleRate), sampleRate, duration: 1 };
  }

  const cfSamples = Math.max(0, Math.floor(crossfadeSeconds * sampleRate));

  const sliced = segments.map((seg) => {
    const l =
      seg.pcm.sampleRate === sampleRate
        ? seg.pcm.left
        : resampleLinear(seg.pcm.left, seg.pcm.sampleRate, sampleRate);
    const r =
      seg.pcm.sampleRate === sampleRate
        ? seg.pcm.right
        : resampleLinear(seg.pcm.right, seg.pcm.sampleRate, sampleRate);
    const s0 = Math.max(0, Math.floor(seg.trimStart * sampleRate));
    const s1 = Math.min(l.length, Math.max(s0 + 1, Math.floor(seg.trimEnd * sampleRate)));
    return { l, r, s0, s1, len: s1 - s0, seg };
  });

  let totalSamples = 0;
  for (let i = 0; i < sliced.length; i++) {
    const overlap = i === 0 ? 0 : Math.min(cfSamples, Math.floor(sliced[i - 1].len / 2), Math.floor(sliced[i].len / 2));
    totalSamples += sliced[i].len - overlap;
  }

  const outLeft = new Float32Array(Math.max(1, totalSamples));
  const outRight = new Float32Array(Math.max(1, totalSamples));

  let cursor = 0;
  for (let i = 0; i < sliced.length; i++) {
    const item = sliced[i];
    const overlap =
      i === 0
        ? 0
        : Math.min(cfSamples, Math.floor(sliced[i - 1].len / 2), Math.floor(item.len / 2));
    const startPos = Math.max(0, cursor - overlap);
    const fadeInS = Math.floor(item.seg.fadeIn * sampleRate);
    const fadeOutS = Math.floor(item.seg.fadeOut * sampleRate);
    const vol = Math.max(0, Math.min(1.5, item.seg.volume));
    const nextOverlap =
      i < sliced.length - 1
        ? Math.min(cfSamples, Math.floor(item.len / 2), Math.floor(sliced[i + 1].len / 2))
        : 0;

    for (let k = 0; k < item.len; k++) {
      let env = 1;
      if (overlap > 0 && k < overlap) {
        // Equal-power fade in on overlap
        env *= Math.sin(((k / overlap) * Math.PI) / 2);
      } else if (overlap === 0 && fadeInS > 0 && k < fadeInS) {
        env *= k / fadeInS;
      }
      const rem = item.len - 1 - k;
      if (nextOverlap > 0 && rem < nextOverlap) {
        // Equal-power fade out on overlap
        env *= Math.sin(((rem / nextOverlap) * Math.PI) / 2);
      } else if (nextOverlap === 0 && fadeOutS > 0 && rem < fadeOutS) {
        env *= Math.max(0, rem / fadeOutS);
      }

      const dest = startPos + k;
      if (dest < outLeft.length) {
        outLeft[dest] += item.l[item.s0 + k] * vol * env;
        outRight[dest] += item.r[item.s0 + k] * vol * env;
      }
    }
    cursor = startPos + item.len;
  }

  for (let i = 0; i < outLeft.length; i++) {
    if (Math.abs(outLeft[i]) > 0.96) outLeft[i] = Math.tanh(outLeft[i]);
    if (Math.abs(outRight[i]) > 0.96) outRight[i] = Math.tanh(outRight[i]);
  }

  return {
    left: outLeft,
    right: outRight,
    sampleRate,
    duration: outLeft.length / sampleRate,
  };
}

/**
 * Computes exact cumulative transition timestamps (seconds) between tracks in a bundle
 * so segmented video export can prefer splitting cleanly between songs instead of mid-song.
 */
export function computeBundleSongBoundaries(
  tracks: Array<{ duration: number }>,
  crossfadeSeconds = 0,
): number[] {
  if (tracks.length <= 1) return [];
  const cf = Math.max(0, crossfadeSeconds);
  const boundaries: number[] = [];
  let cursor = 0;
  for (let i = 0; i < tracks.length; i++) {
    const len = Math.max(0.1, tracks[i].duration);
    const overlap =
      i === 0 ? 0 : Math.min(cf, tracks[i - 1].duration / 2, len / 2);
    const start = Math.max(0, cursor - overlap);
    if (i > 0) {
      boundaries.push(Number((start + overlap * 0.5).toFixed(3)));
    }
    cursor = start + len;
  }
  return boundaries;
}

/**
 * Memory-efficient sequential browser decoder + bundle combiner.
 * Decodes one file at a time and releases its decoded AudioBuffer before reading the next.
 */
export async function processBundleFilesSequentially(params: {
  tracks: Array<{
    file: File;
    trimStart: number;
    trimEnd: number;
    volume: number;
    fadeIn: number;
    fadeOut: number;
  }>;
  introFile?: File | null;
  outroFile?: File | null;
  bgInstrumentalFile?: File | null;
  bgInstrumentalVolume?: number;
  crossfadeSeconds: number;
  onProgress?: (completed: number, total: number, label: string) => void;
}): Promise<{
  wavBlob: Blob;
  duration: number;
  songBoundaries: number[];
  fileNameSuffix: string;
}> {
  const {
    tracks,
    introFile,
    outroFile,
    bgInstrumentalFile,
    bgInstrumentalVolume = 0.25,
    crossfadeSeconds,
    onProgress,
  } = params;

  const targetRate = 44100;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: targetRate });

  const decodeSingleFile = async (file: File): Promise<PcmStereoData> => {
    if (!file || file.size <= 0) {
      throw new Error(`Audio file "${file?.name || 'unknown'}" is empty or missing.`);
    }
    try {
      const arr = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      if (!Number.isFinite(decoded.duration) || decoded.duration <= 0 || decoded.length <= 0) {
        throw new Error('Decoded audio has zero or invalid duration.');
      }
      return extractPcmFromAudioBuffer(decoded, targetRate);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'unsupported or corrupted audio data';
      throw new Error(`Audio decoding failed for "${file.name}": ${reason}. Try converting it to standard MP3 or WAV.`);
    }
  };

  try {
    const allSegments: BundlePcmSegmentInput[] = [];
    const totalSteps =
      tracks.length + (introFile ? 1 : 0) + (outroFile ? 1 : 0) + (bgInstrumentalFile ? 1 : 0);
    let step = 0;

    if (introFile) {
      onProgress?.(++step, totalSteps, `Decoding intro: ${introFile.name}`);
      const pcm = await decodeSingleFile(introFile);
      allSegments.push({
        pcm,
        trimStart: 0,
        trimEnd: pcm.duration,
        volume: 0.95,
        fadeIn: 0.3,
        fadeOut: 0.5,
      });
    }

    for (const tr of tracks) {
      onProgress?.(++step, totalSteps, `Processing track: ${tr.file.name}`);
      const pcm = await decodeSingleFile(tr.file);
      allSegments.push({
        pcm,
        trimStart: tr.trimStart,
        trimEnd: Math.min(pcm.duration, tr.trimEnd || pcm.duration),
        volume: tr.volume,
        fadeIn: tr.fadeIn,
        fadeOut: tr.fadeOut,
      });
    }

    if (outroFile) {
      onProgress?.(++step, totalSteps, `Decoding outro: ${outroFile.name}`);
      const pcm = await decodeSingleFile(outroFile);
      allSegments.push({
        pcm,
        trimStart: 0,
        trimEnd: pcm.duration,
        volume: 0.9,
        fadeIn: 0.4,
        fadeOut: 1.0,
      });
    }

    const songBoundaries = computeBundleSongBoundaries(
      allSegments.map((s) => ({ duration: Math.max(0.1, s.trimEnd - s.trimStart) })),
      crossfadeSeconds,
    );
    let combined = concatenateBundlePcm(allSegments, crossfadeSeconds, targetRate);
    // Release individual decoded song arrays immediately to lower peak browser RAM
    allSegments.length = 0;

    if (bgInstrumentalFile) {
      onProgress?.(++step, totalSteps, `Mixing background instrumental: ${bgInstrumentalFile.name}`);
      const bgPcm = await decodeSingleFile(bgInstrumentalFile);
      combined = mixMultiTrackPcm(
        [
          {
            pcm: combined,
            volume: 1,
            muted: false,
            startTime: 0,
            trimStart: 0,
            trimEnd: combined.duration,
            fadeIn: 0,
            fadeOut: 0,
            loop: false,
          },
          {
            pcm: bgPcm,
            volume: bgInstrumentalVolume,
            muted: false,
            startTime: 0,
            endTime: combined.duration,
            trimStart: 0,
            trimEnd: bgPcm.duration,
            fadeIn: 1.5,
            fadeOut: 2.0,
            loop: true,
          },
        ],
        targetRate,
      );
    }

    const wavBytes = encodeStereoPcmToWav(combined.left, combined.right, targetRate);
    const wavBlob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    return {
      wavBlob,
      duration: combined.duration,
      songBoundaries,
      fileNameSuffix: crossfadeSeconds > 0 ? 'crossfade_bundle.wav' : 'gapless_bundle.wav',
    };
  } finally {
    void ctx.close();
  }
}

export interface StudioExportAudioMixParams {
  mainPcm: PcmStereoData;
  mainTrimStart: number;
  mainTrimEnd: number;
  mainVolume: number;
  mainMuted?: boolean;
  bgMusic?: {
    pcm: PcmStereoData;
    config: BgMusicConfig;
  } | null;
  sfx?: {
    pcm: PcmStereoData;
    config: SfxConfig;
  } | null;
  sampleRate?: number;
  segmentStartSec?: number;
  segmentDurationSec?: number;
  totalDurationSec?: number;
  shortFormFadeOutSec?: number;
}

/**
 * Pure, memory-efficient multi-track segment mixer for live-preview parity and MP4 export.
 * Supports independent volumes/mutes, BG music trim/loop/fade-in/fade-out with continuous
 * phase across segmented exports, optional SFX placement, short-form EOF fade-out,
 * and soft-clip limiting so combined tracks never clip harsh peaks.
 */
export function mixStudioExportStereoPcm(
  params: StudioExportAudioMixParams,
): PcmStereoData {
  const {
    mainPcm,
    mainTrimStart,
    mainTrimEnd,
    mainVolume,
    mainMuted = false,
    bgMusic,
    sfx,
    sampleRate = 44100,
    segmentStartSec = 0,
    segmentDurationSec,
    totalDurationSec,
    shortFormFadeOutSec = 0,
  } = params;

  const naturalSpan = Math.max(0.5, mainTrimEnd - mainTrimStart);
  const segDur = Math.max(0.1, segmentDurationSec ?? naturalSpan);
  const totalDur = Math.max(segDur, totalDurationSec ?? segDur + segmentStartSec);
  const totalSamples = Math.max(1, Math.ceil(segDur * sampleRate));
  const outLeft = new Float32Array(totalSamples);
  const outRight = new Float32Array(totalSamples);

  // 1. Original song slice
  if (!mainMuted && mainVolume > 0 && mainPcm.left.length > 0) {
    const srcL =
      mainPcm.sampleRate === sampleRate
        ? mainPcm.left
        : resampleLinear(mainPcm.left, mainPcm.sampleRate, sampleRate);
    const srcR =
      mainPcm.sampleRate === sampleRate
        ? mainPcm.right
        : resampleLinear(mainPcm.right, mainPcm.sampleRate, sampleRate);
    const sStart = Math.max(0, Math.floor(mainTrimStart * sampleRate));
    const sEnd = Math.min(srcL.length, Math.max(sStart + 1, Math.floor(mainTrimEnd * sampleRate)));
    const avail = sEnd - sStart;
    const copyLen = Math.min(totalSamples, avail);
    const vol = Math.max(0, Math.min(1.5, mainVolume));
    for (let i = 0; i < copyLen; i++) {
      outLeft[i] += srcL[sStart + i] * vol;
      outRight[i] += srcR[sStart + i] * vol;
    }
  }

  // 2. Background Music slice (phase-continuous across segments!)
  if (
    bgMusic &&
    bgMusic.config.enabled &&
    !bgMusic.config.muted &&
    bgMusic.config.volume > 0 &&
    bgMusic.pcm.left.length > 0
  ) {
    const cfg = bgMusic.config;
    const bgL =
      bgMusic.pcm.sampleRate === sampleRate
        ? bgMusic.pcm.left
        : resampleLinear(bgMusic.pcm.left, bgMusic.pcm.sampleRate, sampleRate);
    const bgR =
      bgMusic.pcm.sampleRate === sampleRate
        ? bgMusic.pcm.right
        : resampleLinear(bgMusic.pcm.right, bgMusic.pcm.sampleRate, sampleRate);
    const bgTrimStart = Math.max(0, Math.floor(cfg.trimStart * sampleRate));
    const rawBgTrimEnd = cfg.trimEnd > cfg.trimStart ? cfg.trimEnd : bgMusic.pcm.duration;
    const bgTrimEnd = Math.min(bgL.length, Math.max(bgTrimStart + 1, Math.floor(rawBgTrimEnd * sampleRate)));
    const bgSpan = bgTrimEnd - bgTrimStart;
    const vol = Math.max(0, Math.min(1.5, cfg.volume));
    const fadeInSec = Math.max(0, cfg.fadeIn);
    const fadeOutSec = Math.max(0, cfg.fadeOut);
    const segStartSample = Math.max(0, Math.floor(segmentStartSec * sampleRate));

    // Short 25ms equal-power loop-seam micro-crossfade (capped at 10% of clip span)
    // eliminates clicks/pops at every repeated loop boundary without altering pitch, speed,
    // Main Song volume, or total export duration.
    const xfadeSamples = cfg.loop
      ? Math.min(Math.floor(0.025 * sampleRate), Math.floor(bgSpan * 0.1))
      : 0;
    const effectiveLoopSpan = xfadeSamples > 0 ? bgSpan - xfadeSamples : bgSpan;
    const xfadeStartPos = effectiveLoopSpan - xfadeSamples;

    for (let i = 0; i < totalSamples; i++) {
      const globalSample = segStartSample + i;
      const globalTime = globalSample / sampleRate;
      if (!cfg.loop && globalSample >= bgSpan) break;

      let sampleL: number;
      let sampleR: number;
      if (xfadeSamples > 0 && globalSample >= xfadeSamples) {
        const relAfterFirstHead = globalSample - xfadeSamples;
        const posInCycle = relAfterFirstHead % effectiveLoopSpan;
        const rawIdx = bgTrimStart + xfadeSamples + posInCycle;
        if (posInCycle >= xfadeStartPos) {
          const k = posInCycle - xfadeStartPos;
          const t = (k + 0.5) / xfadeSamples;
          const fadeOutGain = Math.cos(t * Math.PI * 0.5);
          const fadeInGain = Math.sin(t * Math.PI * 0.5);
          const headIdx = bgTrimStart + k;
          sampleL = bgL[rawIdx] * fadeOutGain + bgL[headIdx] * fadeInGain;
          sampleR = bgR[rawIdx] * fadeOutGain + bgR[headIdx] * fadeInGain;
        } else {
          sampleL = bgL[rawIdx];
          sampleR = bgR[rawIdx];
        }
      } else {
        const srcIdx = bgTrimStart + (globalSample % bgSpan);
        sampleL = bgL[srcIdx];
        sampleR = bgR[srcIdx];
      }

      let env = 1;
      if (fadeInSec > 0 && globalTime < fadeInSec) {
        env *= Math.max(0, globalTime / fadeInSec);
      }
      const remTime = totalDur - globalTime;
      if (fadeOutSec > 0 && remTime < fadeOutSec) {
        env *= Math.max(0, remTime / fadeOutSec);
      }
      if (!cfg.loop && fadeOutSec > 0) {
        const bgClipRem = (bgSpan - globalSample) / sampleRate;
        if (bgClipRem < fadeOutSec) {
          env *= Math.max(0, bgClipRem / fadeOutSec);
        }
      }
      const gain = vol * env;
      outLeft[i] += sampleL * gain;
      outRight[i] += sampleR * gain;
    }
  }

  // 3. Optional Sound Effects layer placed at cfg.startTime on the global timeline
  if (
    sfx &&
    sfx.config.enabled &&
    !sfx.config.muted &&
    sfx.config.volume > 0 &&
    sfx.pcm.left.length > 0
  ) {
    const cfg = sfx.config;
    const sfxL =
      sfx.pcm.sampleRate === sampleRate
        ? sfx.pcm.left
        : resampleLinear(sfx.pcm.left, sfx.pcm.sampleRate, sampleRate);
    const sfxR =
      sfx.pcm.sampleRate === sampleRate
        ? sfx.pcm.right
        : resampleLinear(sfx.pcm.right, sfx.pcm.sampleRate, sampleRate);
    const sfxStartGlobal = Math.max(0, Math.floor(cfg.startTime * sampleRate));
    const segStartSample = Math.max(0, Math.floor(segmentStartSec * sampleRate));
    const vol = Math.max(0, Math.min(1.5, cfg.volume));
    for (let i = 0; i < totalSamples; i++) {
      const globalSample = segStartSample + i;
      const rel = globalSample - sfxStartGlobal;
      if (rel < 0) continue;
      if (rel >= sfxL.length) break;
      outLeft[i] += sfxL[rel] * vol;
      outRight[i] += sfxR[rel] * vol;
    }
  }

  // 4. Optional short-form master fade-out at global EOF (only affects final seconds)
  if (shortFormFadeOutSec > 0) {
    for (let i = 0; i < totalSamples; i++) {
      const globalTime = segmentStartSec + i / sampleRate;
      const rem = totalDur - globalTime;
      if (rem < shortFormFadeOutSec) {
        const gain = Math.max(0, Math.min(1, rem / shortFormFadeOutSec));
        outLeft[i] *= gain;
        outRight[i] *= gain;
      }
    }
  }

  // 5. Soft-clip limiter prevents harsh clipping / digital distortion
  for (let i = 0; i < totalSamples; i++) {
    if (Math.abs(outLeft[i]) > 0.96) outLeft[i] = Math.tanh(outLeft[i]);
    if (Math.abs(outRight[i]) > 0.96) outRight[i] = Math.tanh(outRight[i]);
  }

  return {
    left: outLeft,
    right: outRight,
    sampleRate,
    duration: totalSamples / sampleRate,
  };
}

export function mixStudioExportAudioWav(params: StudioExportAudioMixParams): Uint8Array {
  const sr = params.sampleRate ?? 44100;
  const mixed = mixStudioExportStereoPcm({ ...params, sampleRate: sr });
  return encodeStereoPcmToWav(mixed.left, mixed.right, sr);
}

export const BGM_QUICK_VOLUME_PRESETS = [0, 0.1, 0.2, 0.3, 0.5, 0.75, 1.0] as const;

export const RECOMMENDED_MIX_VOLUMES = {
  main: 1.0,
  bgm: 0.2,
} as const;

export type BgmStatusKind = 'active' | 'muted' | 'none';

export interface BgmStatusInfo {
  status: BgmStatusKind;
  label: 'BGM Active' | 'BGM Muted' | 'No BGM Added';
  trackName: string | null;
  volumePercent: number;
  includedInExport: boolean;
}

/**
 * Single source of truth for BGM status across toolbar, mixer drawer, export summary, and MP4 export.
 */
export function getBgmStatusInfo(
  bgConfig?: BgMusicConfig | null,
  hasBgBuffer = true,
  bgTrackEnabled = true,
): BgmStatusInfo {
  if (!bgConfig || !hasBgBuffer) {
    return {
      status: 'none',
      label: 'No BGM Added',
      trackName: null,
      volumePercent: 0,
      includedInExport: false,
    };
  }
  const volumePercent = Math.round(Math.max(0, Math.min(1.5, bgConfig.volume)) * 100);
  if (!bgConfig.enabled || !bgTrackEnabled || bgConfig.muted || bgConfig.volume <= 0) {
    return {
      status: 'muted',
      label: 'BGM Muted',
      trackName: bgConfig.fileName,
      volumePercent,
      includedInExport: false,
    };
  }
  return {
    status: 'active',
    label: 'BGM Active',
    trackName: bgConfig.fileName,
    volumePercent,
    includedInExport: true,
  };
}

/**
 * Exact instantaneous Background Music gain matching the export fade envelope.
 * Prevents seek jumps inside the fade-in or fade-out windows.
 */
export function computeBgFadeGain(
  timelineSec: number,
  totalDurationSec: number,
  fadeInSec: number,
  fadeOutSec: number,
  targetVol: number,
): number {
  const vol = Math.max(0, Math.min(1.5, targetVol));
  if (vol <= 0 || totalDurationSec <= 0) return 0;
  const t = Math.max(0, Math.min(totalDurationSec, timelineSec));
  const safeIn = Math.max(0, fadeInSec);
  const safeOut = Math.max(0, fadeOutSec);
  let env = 1;
  if (safeIn > 0 && t < safeIn) {
    env *= Math.max(0, Math.min(1, t / safeIn));
  }
  const rem = totalDurationSec - t;
  if (safeOut > 0 && rem < safeOut) {
    env *= Math.max(0, Math.min(1, rem / safeOut));
  }
  return vol * env;
}

/**
 * Returns chronological gain automation breakpoints starting at `timelineSec`
 * and ending at `totalDurationSec`, safe for WebAudio scheduling without jumps.
 */
export function computeBgGainSchedule(
  timelineSec: number,
  totalDurationSec: number,
  fadeInSec: number,
  fadeOutSec: number,
  targetVol: number,
): Array<{ timeSec: number; gain: number }> {
  const total = Math.max(0, totalDurationSec);
  const start = Math.max(0, Math.min(total, timelineSec));
  const safeIn = Math.max(0, fadeInSec);
  const safeOut = Math.max(0, fadeOutSec);
  const fadeOutStart = Math.max(0, total - safeOut);

  const times = new Set<number>([start]);
  if (safeIn > start && safeIn < total) times.add(safeIn);
  if (fadeOutStart > start && fadeOutStart < total) times.add(fadeOutStart);
  if (total > start) times.add(total);

  return Array.from(times)
    .sort((a, b) => a - b)
    .map((t) => ({
      timeSec: t,
      gain: computeBgFadeGain(t, total, safeIn, safeOut, targetVol),
    }));
}

/**
 * Lightweight companion WebAudio player that keeps Background Music and optional SFX
 * strictly synced with the main AudioStudioEngine timeline during live preview.
 */
export class CompanionAudioPlayer {
  private ctx: AudioContext | null = null;
  private bgBuffer: AudioBuffer | null = null;
  private sfxBuffer: AudioBuffer | null = null;
  private bgSource: AudioBufferSourceNode | null = null;
  private bgGain: GainNode | null = null;
  private retiringBgNodes: Array<{
    src: AudioBufferSourceNode;
    gain: GainNode;
    timer: ReturnType<typeof setTimeout> | null;
  }> = [];
  private bgFadeContext: {
    timelineStartSec: number;
    ctxStartTime: number;
    effectiveFadeTotal: number;
    fadeIn: number;
    fadeOut: number;
  } | null = null;
  private sfxSource: AudioBufferSourceNode | null = null;
  private sfxGain: GainNode | null = null;

  attachContext(ctx: AudioContext) {
    this.ctx = ctx;
  }

  /**
   * Swaps or clears the active BGM AudioBuffer.
   * When `crossfadeMs > 0` and a BGM source is actively playing, smoothly fades out
   * the outgoing track over a short window while guaranteeing zero lingering duplicate nodes.
   * Passing `null` or omitting `crossfadeMs` stops and disconnects immediately.
   */
  setBgBuffer(buffer: AudioBuffer | null, options?: { crossfadeMs?: number }) {
    const crossfadeMs = buffer && options?.crossfadeMs ? Math.max(0, Math.min(250, options.crossfadeMs)) : 0;
    if (crossfadeMs > 0 && this.bgSource && this.bgGain && this.ctx) {
      this.retireActiveBgSmoothly(crossfadeMs);
    } else {
      this.stopBg();
    }
    this.bgBuffer = buffer;
  }

  setSfxBuffer(buffer: AudioBuffer | null) {
    this.stopSfx();
    this.sfxBuffer = buffer;
  }

  getBgBuffer(): AudioBuffer | null {
    return this.bgBuffer;
  }

  isBgReady(): boolean {
    return Boolean(this.bgBuffer && Number.isFinite(this.bgBuffer.duration) && this.bgBuffer.duration > 0);
  }

  isBgActive(): boolean {
    return Boolean(this.bgSource && this.bgGain);
  }

  getRetiringBgCount(): number {
    return this.retiringBgNodes.length;
  }

  getBgBufferDuration(): number {
    return this.bgBuffer && Number.isFinite(this.bgBuffer.duration) ? this.bgBuffer.duration : 0;
  }

  getSfxBuffer(): AudioBuffer | null {
    return this.sfxBuffer;
  }

  /**
   * Updates BGM volume/mute/enabled immediately without restarting playback
   * and without canceling an active fade-in or fade-out envelope.
   */
  updateBgVolume(volume: number, muted: boolean, enabled: boolean) {
    if (!this.bgGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const safeVol = Number.isFinite(volume) ? volume : 0;
    const targetVol = enabled && !muted ? Math.max(0, Math.min(1.5, safeVol)) : 0;
    const fadeCtx = this.bgFadeContext;

    try {
      this.bgGain.gain.cancelScheduledValues(now);
    } catch {
      // ignore
    }

    if (fadeCtx && fadeCtx.effectiveFadeTotal > 0 && (fadeCtx.fadeIn > 0 || fadeCtx.fadeOut > 0)) {
      const elapsed = Math.max(0, now - fadeCtx.ctxStartTime);
      const currentTimelineSec = Math.min(
        fadeCtx.effectiveFadeTotal,
        fadeCtx.timelineStartSec + elapsed,
      );
      const currentGain = computeBgFadeGain(
        currentTimelineSec,
        fadeCtx.effectiveFadeTotal,
        fadeCtx.fadeIn,
        fadeCtx.fadeOut,
        targetVol,
      );
      const rampSec = 0.025;
      try {
        this.bgGain.gain.setValueAtTime(this.bgGain.gain.value, now);
        this.bgGain.gain.linearRampToValueAtTime(currentGain, now + rampSec);
      } catch {
        this.bgGain.gain.setTargetAtTime(currentGain, now, 0.02);
      }
      const resumeTimelineSec = Math.min(
        fadeCtx.effectiveFadeTotal,
        currentTimelineSec + rampSec,
      );
      const schedule = computeBgGainSchedule(
        resumeTimelineSec,
        fadeCtx.effectiveFadeTotal,
        fadeCtx.fadeIn,
        fadeCtx.fadeOut,
        targetVol,
      );
      for (let s = 1; s < schedule.length; s++) {
        const offsetFromNow = Math.max(rampSec + 0.005, schedule[s].timeSec - currentTimelineSec);
        try {
          this.bgGain.gain.linearRampToValueAtTime(schedule[s].gain, now + offsetFromNow);
        } catch {
          // ignore scheduling edge case
        }
      }
      return;
    }

    this.bgGain.gain.setTargetAtTime(targetVol, now, 0.03);
  }

  updateSfxVolume(volume: number, muted: boolean, enabled: boolean) {
    if (!this.sfxGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = enabled && !muted ? Math.max(0, Math.min(1.5, volume)) : 0;
    try {
      this.sfxGain.gain.cancelScheduledValues(now);
    } catch {
      // ignore
    }
    this.sfxGain.gain.setTargetAtTime(target, now, 0.03);
  }

  startSynced(params: {
    timelineSec: number;
    totalDurationSec: number;
    bgConfig?: BgMusicConfig | null;
    sfxConfig?: SfxConfig | null;
    crossfadeInMs?: number;
  }) {
    const keepRetiring = Boolean(params.crossfadeInMs && params.crossfadeInMs > 0);
    if (keepRetiring) {
      this.stopBgActiveOnly();
      this.stopSfx();
    } else {
      this.stopAll();
    }
    const ctx = this.ctx;
    if (!ctx) return;
    const { timelineSec, totalDurationSec, bgConfig, sfxConfig } = params;

    if (this.bgBuffer && bgConfig?.enabled) {
      const trimStart = Math.max(0, Math.min(this.bgBuffer.duration - 0.1, bgConfig.trimStart));
      const trimEnd = Math.max(
        trimStart + 0.1,
        Math.min(this.bgBuffer.duration, bgConfig.trimEnd > trimStart ? bgConfig.trimEnd : this.bgBuffer.duration),
      );
      const span = trimEnd - trimStart;
      const offsetInClip = bgConfig.loop ? timelineSec % span : timelineSec;
      if (bgConfig.loop || offsetInClip < span) {
        const src = ctx.createBufferSource();
        src.buffer = this.bgBuffer;
        src.loop = bgConfig.loop;
        if (bgConfig.loop) {
          src.loopStart = trimStart;
          src.loopEnd = trimEnd;
        }
        const gain = ctx.createGain();
        // Create node even when muted or 0% so live unmute / volume slider drag takes effect immediately
        const targetVol = bgConfig.muted ? 0 : Math.max(0, Math.min(1.5, bgConfig.volume));
        const now = ctx.currentTime;
        const fadeIn = Math.max(0, bgConfig.fadeIn);
        const fadeOut = Math.max(0, bgConfig.fadeOut);
        const effectiveFadeTotal = bgConfig.loop
          ? totalDurationSec
          : Math.min(totalDurationSec, span);
        const schedule = computeBgGainSchedule(
          timelineSec,
          effectiveFadeTotal,
          fadeIn,
          fadeOut,
          targetVol,
        );
        const crossfadeInSec = params.crossfadeInMs ? Math.max(0, Math.min(0.25, params.crossfadeInMs / 1000)) : 0;
        if (crossfadeInSec > 0 && schedule[0].gain > 0) {
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(schedule[0].gain, now + crossfadeInSec);
        } else {
          gain.gain.setValueAtTime(schedule[0].gain, now);
        }
        for (let s = 1; s < schedule.length; s++) {
          const offsetSec = Math.max(crossfadeInSec + 0.005, schedule[s].timeSec - timelineSec);
          gain.gain.linearRampToValueAtTime(schedule[s].gain, now + offsetSec);
        }
        const remaining = Math.max(0, totalDurationSec - timelineSec);

        src.connect(gain);
        gain.connect(ctx.destination);
        const playDur = bgConfig.loop ? Math.max(0.1, remaining) : Math.min(Math.max(0.05, span - offsetInClip), Math.max(0.1, remaining));
        try {
          src.start(now, trimStart + offsetInClip, playDur);
          this.bgSource = src;
          this.bgGain = gain;
          this.bgFadeContext = {
            timelineStartSec: timelineSec,
            ctxStartTime: now,
            effectiveFadeTotal,
            fadeIn,
            fadeOut,
          };
        } catch {
          try {
            src.disconnect();
            gain.disconnect();
          } catch {
            // ignore
          }
        }
      }
    }

    if (this.sfxBuffer && sfxConfig?.enabled && !sfxConfig.muted && sfxConfig.volume > 0) {
      const startAt = Math.max(0, sfxConfig.startTime);
      const sfxEnd = startAt + this.sfxBuffer.duration;
      if (timelineSec < sfxEnd) {
        const src = ctx.createBufferSource();
        src.buffer = this.sfxBuffer;
        const gain = ctx.createGain();
        gain.gain.value = Math.max(0, Math.min(1.5, sfxConfig.volume));
        src.connect(gain);
        gain.connect(ctx.destination);
        const now = ctx.currentTime;
        try {
          if (timelineSec < startAt) {
            src.start(now + (startAt - timelineSec), 0);
          } else {
            const offset = timelineSec - startAt;
            src.start(now, offset);
          }
        } catch {
          // ignore scheduling edge cases
        }
        this.sfxSource = src;
        this.sfxGain = gain;
      }
    }
  }

  private retireActiveBgSmoothly(crossfadeMs: number) {
    // Immediately clean up any previously retiring nodes so duplicates can never accumulate
    this.clearRetiringBgNodes();
    const src = this.bgSource;
    const gain = this.bgGain;
    const ctx = this.ctx;
    this.bgSource = null;
    this.bgGain = null;
    this.bgFadeContext = null;
    if (!src || !gain || !ctx) {
      if (src) {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }
      if (gain) {
        try {
          gain.disconnect();
        } catch {
          // ignore
        }
      }
      return;
    }

    const fadeSec = Math.max(0.02, crossfadeMs / 1000);
    const now = ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + fadeSec);
    } catch {
      // ignore
    }

    const entry: {
      src: AudioBufferSourceNode;
      gain: GainNode;
      timer: ReturnType<typeof setTimeout> | null;
    } = { src, gain, timer: null };

    entry.timer = setTimeout(() => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
      try {
        gain.disconnect();
      } catch {
        // ignore
      }
      this.retiringBgNodes = this.retiringBgNodes.filter((n) => n !== entry);
    }, Math.ceil(crossfadeMs) + 35);

    this.retiringBgNodes.push(entry);
  }

  private clearRetiringBgNodes() {
    for (const node of this.retiringBgNodes) {
      if (node.timer !== null) {
        clearTimeout(node.timer);
      }
      try {
        node.src.stop();
        node.src.disconnect();
      } catch {
        // ignore
      }
      try {
        node.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.retiringBgNodes = [];
  }

  private stopBgActiveOnly() {
    this.bgFadeContext = null;
    if (this.bgSource) {
      try {
        this.bgSource.stop();
        this.bgSource.disconnect();
      } catch {
        // ignore
      }
      this.bgSource = null;
    }
    if (this.bgGain) {
      try {
        this.bgGain.disconnect();
      } catch {
        // ignore
      }
      this.bgGain = null;
    }
  }

  private stopBg() {
    this.clearRetiringBgNodes();
    this.stopBgActiveOnly();
  }

  private stopSfx() {
    if (this.sfxSource) {
      try {
        this.sfxSource.stop();
        this.sfxSource.disconnect();
      } catch {
        // ignore
      }
      this.sfxSource = null;
    }
    if (this.sfxGain) {
      try {
        this.sfxGain.disconnect();
      } catch {
        // ignore
      }
      this.sfxGain = null;
    }
  }

  stopAll() {
    this.stopBg();
    this.stopSfx();
  }
}


