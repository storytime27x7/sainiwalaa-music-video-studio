import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeMultilineText,
  sanitizeTags,
  sanitizeText,
  validateAudioFile,
  validateExportMp4File,
  validateImageFile,
  isSafeMediaUrl,
} from '../src/utils/security.ts';
import {
  findActiveCaption,
  parseLrcOrTimedLyrics,
  parseSrtContent,
  serializeToSrt,
} from '../src/utils/srt.ts';
import {
  computeDeterministicAudioFrame,
  encodeAudioBufferToWav,
  extractWaveformPeaks,
} from '../src/utils/audioAnalysis.ts';
import {
  createDefaultTracks,
  createNewProject,
  exportProjectToJson,
  importProjectFromJson,
} from '../src/utils/projectStorage.ts';
import {
  buildExportPlan,
  isFfmpegCached,
  validateMp4Bytes,
  validatePlayableMp4Bytes,
} from '../src/utils/videoExporter.ts';
import { canUseStaticBackgroundCache } from '../src/utils/canvasRenderer.ts';
import { sanitizeYouTubeMetadata } from '../src/utils/youtubeUploader.ts';

test('security: sanitizes HTML tags, control chars, and tags list', () => {
  assert.equal(sanitizeText('  <b>My Song</b>\u0007  '), 'My Song');
  assert.equal(sanitizeMultilineText('Line 1\r\n<script>alert(1)</script>Line 2'), 'Line 1\nalert(1)Line 2');
  assert.deepEqual(sanitizeTags('music, Music, #pop, <b>rock</b>, indie'), ['music', 'pop', 'rock', 'indie']);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('/src/assets/images/test.jpg'), true);
});

test('security: validates audio, image, and MP4 upload files', () => {
  assert.equal(validateAudioFile({ name: 'master.mp3', type: 'audio/mpeg', size: 1024 * 1024 }).valid, true);
  assert.equal(validateAudioFile({ name: 'master.wav', type: 'audio/wav', size: 2048 }).valid, true);
  assert.equal(validateAudioFile({ name: 'script.exe', type: 'application/octet-stream', size: 2048 }).valid, false);
  assert.equal(validateImageFile({ name: 'logo.png', type: 'image/png', size: 4096 }).valid, true);
  assert.equal(validateImageFile({ name: 'logo.svg', type: 'image/svg+xml', size: 4096 }).valid, false);
  assert.equal(validateExportMp4File({ name: 'video.mp4', type: 'video/mp4', size: 500000 }).valid, true);
  assert.equal(validateExportMp4File({ name: 'video.avi', type: 'video/x-msvideo', size: 500000 }).valid, false);
});

test('srt: parses SRT and LRC captions, serializes back, and finds active cue', () => {
  const sampleSrt = `1
00:00:01,500 --> 00:00:04,200
First studio line

2
00:00:05,000 --> 00:00:08,750
Second golden line`;

  const cues = parseSrtContent(sampleSrt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startTime, 1.5);
  assert.equal(cues[1].endTime, 8.75);
  assert.equal(findActiveCaption(cues, 2.5)?.text, 'First studio line');
  assert.equal(findActiveCaption(cues, 4.6), null);

  const roundTrip = parseSrtContent(serializeToSrt(cues));
  assert.equal(roundTrip.length, 2);
  assert.equal(roundTrip[1].text, 'Second golden line');

  const lrc = parseLrcOrTimedLyrics('[00:02.50] Intro beat\n[00:06.00] Chorus drop');
  assert.equal(lrc.length, 2);
  assert.equal(lrc[0].startTime, 2.5);
  assert.ok(lrc[0].endTime < 6);
});

test('audioAnalysis: extracts waveform peaks, computes FFT energy, and encodes valid WAV', () => {
  const sampleRate = 44100;
  const length = sampleRate * 2;
  const pcm = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    pcm[i] = 0.6 * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
  }

  const peaks = extractWaveformPeaks(pcm, 50);
  assert.equal(peaks.length, 50);
  assert.ok(peaks.every((p) => p >= 0 && p <= 1));

  const frame = computeDeterministicAudioFrame(pcm, null, sampleRate, 1.0, 256);
  assert.equal(frame.frequencyData.length, 128);
  assert.ok(frame.rms > 0.2);
  assert.ok(frame.bass > 0);

  const mockBuffer = {
    sampleRate,
    length,
    numberOfChannels: 1,
    duration: 2,
    getChannelData: () => pcm,
  } as unknown as AudioBuffer;

  const wav = encodeAudioBufferToWav(mockBuffer, 0.5, 1.5, 1.0);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  assert.ok(wav.byteLength > 44);
});

test('projectStorage: exports and imports project JSON safely without blob URLs or oversized inline data', () => {
  const project = createNewProject('Test Song');
  project.background.videoUrl = 'blob:https://example.com/123';
  project.logo.dataUrl = `data:image/png;base64,${'A'.repeat(70000)}`;
  const json = exportProjectToJson(project);
  const imported = importProjectFromJson(json);

  assert.equal(imported.name, 'Test Song');
  assert.equal(imported.background.videoUrl, null);
  assert.equal(imported.logo.dataUrl, null);
  assert.equal(imported.audioMeta, null);

  const shortTracks = createDefaultTracks(2.5);
  assert.equal(shortTracks.length, 7);
  assert.equal(shortTracks[0].endTime, 2.5);

  assert.throws(() => importProjectFromJson('{bad json'));
});

test('videoExporter: validates MP4 ftyp header, export plans, and background cache eligibility', () => {
  const validMp4 = new Uint8Array(64);
  validMp4[4] = 'f'.charCodeAt(0);
  validMp4[5] = 't'.charCodeAt(0);
  validMp4[6] = 'y'.charCodeAt(0);
  validMp4[7] = 'p'.charCodeAt(0);
  assert.equal(validateMp4Bytes(validMp4).valid, true);

  const badMp4 = new Uint8Array(64);
  assert.equal(validateMp4Bytes(badMp4).valid, false);
  assert.equal(validateMp4Bytes(new Uint8Array(8)).valid, false);
  assert.equal(validatePlayableMp4Bytes(validMp4).valid, false);

  const playableMp4 = new Uint8Array(64);
  playableMp4.set(validMp4.slice(0, 8), 0);
  playableMp4.set([109, 111, 111, 118], 16); // 'moov'
  playableMp4.set([109, 100, 97, 116], 32); // 'mdat'
  assert.equal(validatePlayableMp4Bytes(playableMp4).valid, true);

  const hdPlan = buildExportPlan('landscape', 30, 60, '1080p', 'high');
  assert.equal(hdPlan.width, 1920);
  assert.equal(hdPlan.height, 1080);
  assert.equal(hdPlan.fps, 30);
  assert.equal(hdPlan.quality, 'high');
  assert.equal(hdPlan.totalFrames, 1800);

  const p720Plan = buildExportPlan('landscape', 30, 60, '720p', 'standard');
  assert.equal(p720Plan.width, 1280);
  assert.equal(p720Plan.height, 720);
  assert.equal(p720Plan.fps, 30);

  const lowMemPlan = buildExportPlan('shorts', 30, 60, true);
  assert.equal(lowMemPlan.width, 720);
  assert.equal(lowMemPlan.height, 1280);
  assert.equal(lowMemPlan.fps, 24);

  assert.equal(isFfmpegCached(), false);

  const staticProj = createNewProject('Cache Test');
  staticProj.background.mode = 'solid';
  staticProj.effects.movingBg = false;
  staticProj.effects.smoothZoom = false;
  staticProj.effects.gradientAnimation = false;
  assert.equal(canUseStaticBackgroundCache(staticProj), true);

  staticProj.effects.smoothZoom = true;
  assert.equal(canUseStaticBackgroundCache(staticProj), false);
});

test('youtubeUploader: enforces title and defaults privacy to private', () => {
  const meta = sanitizeYouTubeMetadata({
    title: '  <b>Midnight Track</b> ',
    description: 'Studio mix',
    tagsInput: 'music, visualizer',
    categoryId: '10',
    privacyStatus: 'private',
  });
  assert.equal(meta.title, 'Midnight Track');
  assert.equal(meta.privacyStatus, 'private');
  assert.throws(() =>
    sanitizeYouTubeMetadata({
      title: '   ',
      description: '',
      tagsInput: '',
      categoryId: '10',
      privacyStatus: 'private',
    }),
  );
});
