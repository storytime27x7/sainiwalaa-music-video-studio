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
  concatenateBundlePcm,
  encodeAudioBufferToWav,
  encodeStereoPcmToWav,
  extractWaveformPeaks,
  mixMultiTrackPcm,
  type PcmStereoData,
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
import {
  addSongToLibraryList,
  LIBRARY_LIMIT_ERROR_MSG,
  removeSongFromLibraryList,
  updateSongInLibraryList,
} from '../src/utils/libraryStorage.ts';
import {
  MAX_LIBRARY_SONGS,
  SONG_CATEGORIES,
  type LibrarySong,
} from '../src/types/studio.ts';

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

test('audioAnalysis: mixes multi-track PCM with Fade In/Out and concatenates 10-song bundle', () => {
  const sampleRate = 8000;
  const makeTone = (freq: number, sec: number, amp = 0.5): PcmStereoData => {
    const n = Math.round(sampleRate * sec);
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
      l[i] = v;
      r[i] = v;
    }
    return { left: l, right: r, sampleRate, duration: sec };
  };

  const mainTrack = makeTone(440, 2.0, 0.5);
  const bgTrack = makeTone(220, 1.0, 0.3);

  const mixed = mixMultiTrackPcm(
    [
      {
        pcm: mainTrack,
        volume: 1.0,
        muted: false,
        startTime: 0,
        trimStart: 0,
        trimEnd: 2.0,
        fadeIn: 0.5,
        fadeOut: 0.5,
        loop: false,
      },
      {
        pcm: bgTrack,
        volume: 0.4,
        muted: false,
        startTime: 0,
        endTime: 2.0,
        trimStart: 0,
        trimEnd: 1.0,
        fadeIn: 0.2,
        fadeOut: 0.2,
        loop: true,
      },
    ],
    sampleRate,
  );
  assert.equal(mixed.duration, 2.0);
  // First sample should start at 0 because of Fade In
  assert.equal(Math.abs(mixed.left[0]), 0);
  // Mid-track window has strong mixed audio energy
  let midEnergy = 0;
  const midStart = Math.floor(sampleRate * 1.0);
  for (let i = 0; i < 100; i++) {
    midEnergy += Math.abs(mixed.left[midStart + i]);
  }
  assert.ok(midEnergy / 100 > 0.15);

  const mixWav = encodeStereoPcmToWav(mixed.left, mixed.right, sampleRate);
  assert.equal(String.fromCharCode(mixWav[0], mixWav[1], mixWav[2], mixWav[3]), 'RIFF');

  // 10-song bundle test (Gapless vs Crossfade)
  const tenSegments = Array.from({ length: 10 }, (_, i) => ({
    pcm: makeTone(220 + i * 20, 1.0, 0.4),
    trimStart: 0,
    trimEnd: 1.0,
    volume: 1.0,
    fadeIn: 0,
    fadeOut: 0,
  }));

  const gaplessBundle = concatenateBundlePcm(tenSegments, 0, sampleRate);
  assert.equal(gaplessBundle.duration, 10.0);

  const crossfadeBundle = concatenateBundlePcm(tenSegments, 0.25, sampleRate);
  assert.ok(crossfadeBundle.duration < 10.0 && crossfadeBundle.duration > 7.5);
});

test('musicLibrary: enforces 5-song limit, blocks duplicates, updates categories, and frees slot on delete', () => {
  assert.deepEqual(SONG_CATEGORIES, ['Desh Bhakti', 'Bhajan', 'Love', 'Other Music']);
  let list: LibrarySong[] = [];

  for (let i = 1; i <= MAX_LIBRARY_SONGS; i++) {
    const res = addSongToLibraryList(list, {
      id: `song_${i}`,
      name: `Track ${i}`,
      singer: `Singer ${i}`,
      category: SONG_CATEGORIES[(i - 1) % 4],
      duration: 60 + i,
      fileSize: 1024 * 1024 * i,
      fileName: `track_${i}.mp3`,
      mimeType: 'audio/mpeg',
      fingerprint: `fp_${i}`,
      uploadedAt: new Date().toISOString(),
      mediaKey: `library:song_${i}`,
    });
    assert.equal(res.error, undefined);
    list = res.songs;
  }
  assert.equal(list.length, 5);

  // 6th song blocked with exact Hindi message
  const sixth = addSongToLibraryList(list, {
    id: 'song_6',
    name: 'Track 6',
    singer: 'Singer 6',
    category: 'Love',
    duration: 90,
    fileSize: 2048,
    fileName: 'track_6.mp3',
    mimeType: 'audio/mpeg',
    fingerprint: 'fp_6',
    uploadedAt: new Date().toISOString(),
    mediaKey: 'library:song_6',
  });
  assert.equal(sixth.songs.length, 5);
  assert.equal(sixth.error, LIBRARY_LIMIT_ERROR_MSG);

  // Update song details & category
  list = updateSongInLibraryList(list, 'song_1', {
    name: 'Desh Bhakti Master',
    singer: 'SAINIWALAA',
    category: 'Desh Bhakti',
  });
  assert.equal(list.find((s) => s.id === 'song_1')?.name, 'Desh Bhakti Master');

  // Remove/delete 1 song -> duplicate check & adding 6th succeeds
  const afterRemove = removeSongFromLibraryList(list, 'song_2');
  assert.equal(afterRemove.songs.length, 4);
  assert.equal(afterRemove.removed?.id, 'song_2');

  // Duplicate check on remaining fingerprint blocked
  const dupAttempt = addSongToLibraryList(afterRemove.songs, {
    id: 'song_dup',
    name: 'Dup',
    singer: 'Singer',
    category: 'Bhajan',
    duration: 50,
    fileSize: 1024,
    fileName: 'track_1.mp3',
    mimeType: 'audio/mpeg',
    fingerprint: 'fp_1',
    uploadedAt: new Date().toISOString(),
    mediaKey: 'library:song_dup',
  });
  assert.ok(dupAttempt.error?.includes('Duplicate'));

  // Adding a genuinely new song after deleting 1 works cleanly
  const replacement = addSongToLibraryList(afterRemove.songs, {
    id: 'song_6',
    name: 'New Song After Delete',
    singer: 'SAINIWALAA',
    category: 'Bhajan',
    duration: 90,
    fileSize: 2048,
    fileName: 'track_6.mp3',
    mimeType: 'audio/mpeg',
    fingerprint: 'fp_6',
    uploadedAt: new Date().toISOString(),
    mediaKey: 'library:song_6',
  });
  assert.equal(replacement.error, undefined);
  assert.equal(replacement.songs.length, 5);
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

test('videoExporter: validates MP4 ftyp/moov/mdat atoms, 480p/720p/1080p presets, and size estimates', () => {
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

  const small480Plan = buildExportPlan('landscape', 30, 60, '480p', 'small');
  assert.equal(small480Plan.width, 854);
  assert.equal(small480Plan.height, 480);
  assert.equal(small480Plan.quality, 'small');
  assert.equal(small480Plan.audioKbps, 128);

  const balanced720Plan = buildExportPlan('landscape', 30, 60, '720p', 'balanced');
  assert.equal(balanced720Plan.width, 1280);
  assert.equal(balanced720Plan.height, 720);
  assert.equal(balanced720Plan.quality, 'balanced');
  assert.equal(balanced720Plan.audioKbps, 192);

  const hd1080Plan = buildExportPlan('landscape', 30, 60, '1080p', 'high');
  assert.equal(hd1080Plan.width, 1920);
  assert.equal(hd1080Plan.height, 1080);
  assert.equal(hd1080Plan.fps, 30);
  assert.equal(hd1080Plan.quality, 'high');
  assert.equal(hd1080Plan.audioKbps, 256);
  assert.equal(hd1080Plan.totalFrames, 1800);

  assert.ok(small480Plan.estimatedOutputBytes < balanced720Plan.estimatedOutputBytes);
  assert.ok(balanced720Plan.estimatedOutputBytes < hd1080Plan.estimatedOutputBytes);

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

test('youtubeUploader: enforces title, madeForKids, and defaults privacy to private', () => {
  const meta = sanitizeYouTubeMetadata({
    title: '  <b>Midnight Track</b> ',
    description: 'Studio mix',
    tagsInput: 'music, visualizer',
    categoryId: '10',
    privacyStatus: 'private',
    madeForKids: false,
  });
  assert.equal(meta.title, 'Midnight Track');
  assert.equal(meta.privacyStatus, 'private');
  assert.equal(meta.madeForKids, false);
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
