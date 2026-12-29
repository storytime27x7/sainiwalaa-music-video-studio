import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BUILT_IN_MUSIC_CACHE_NAME,
  BUILT_IN_VERIFY_CONCURRENCY,
  clearBuiltInFileCache,
  clearBuiltInRuntimeCaches,
  encodeBuiltInMusicUrl,
  fetchBuiltInTrackAsFile,
  filterBuiltInTracks,
  getCachedBuiltInTrackBlob,
  isSafeBuiltInMusicPath,
  loadBuiltInMusicManifest,
  loadBuiltInTrackAsset,
  normalizeBuiltInManifest,
  pruneStaleBuiltInMusicCaches,
  sortBuiltInTracks,
  type CacheStorageLike,
} from '../src/utils/builtInMusicLibrary.ts';
import {
  AFFILIATE_CATEGORY_IDENTITIES,
  buildGroundedAffiliateDraft,
  computeVerifiedDiscount,
  getAffiliateCategoryIdentity,
  isValidHttpsAffiliateUrl,
  toApprovedYouTubeAiMetadata,
} from '../src/utils/aiAffiliateAssistant.ts';
import {
  MAX_PRODUCT_POST_PHOTOS,
  PRODUCT_POST_CANVAS_SIZE,
  PRODUCT_POST_TEMPLATES,
  buildProductPostSeoDraft,
  computeProductPricing,
  toProductPostAiMetadata,
  type ProductMarketplace,
  type ProductPostInput,
} from '../src/utils/productPostDesigner.ts';
import {
  sanitizeHashtags,
  sanitizeMultilineText,
  sanitizeTags,
  sanitizeText,
  validateAudioFile,
  validateExportMp4File,
  validateImageFile,
  validateSubtitleFile,
  isSafeMediaUrl,
} from '../src/utils/security.ts';
import {
  EASING_OPTIONS,
  createDefaultLayers,
  deleteLayer,
  duplicateLayer,
  evaluateEasing,
  getLayerTimingState,
  moveLayer,
  reorderLayers,
} from '../src/utils/easing.ts';
import {
  BGM_QUICK_VOLUME_PRESETS,
  CompanionAudioPlayer,
  RECOMMENDED_MIX_VOLUMES,
  computeBgFadeGain,
  computeBgGainSchedule,
  getBgmStatusInfo,
  mixStudioExportAudioWav,
  mixStudioExportStereoPcm,
} from '../src/utils/audioAnalysis.ts';
import {
  CARTOON_DANCE_STYLES,
  CARTOON_EXPRESSIONS,
  CARTOON_PLACEMENT_PRESETS,
  CARTOON_PROMO_MOTIONS,
  CARTOON_PROMO_OVERLAYS,
  computeCartoonDancePose,
  createDefaultCartoonDanceConfig,
  isCartoonDanceActiveAtTime,
  renderCartoonDanceOverlay,
} from '../src/utils/cartoonDanceRenderer.ts';
import {
  VIDEO_EFFECT_INTENSITY_SCALE,
  VIDEO_EFFECT_PRESETS,
  computeVideoEffectCameraAdjust,
  createDefaultVideoEffectPresetsConfig,
} from '../src/utils/videoEffectPresets.ts';
import {
  createDefaultAffiliateConfig,
  syncDynamicTimelineTracks,
} from '../src/utils/projectStorage.ts';
import {
  COMMERCIAL_PROMO_COPY_PRESETS,
  HOOK_CATEGORY_LIST,
  HOOK_CATEGORY_PROFILES,
  computeHookCameraTransform,
  createDefaultHookConfig,
  getHookPhaseState,
  inferHookCategoryFromTemplate,
  normalizeHookConfig,
} from '../src/utils/hookEngine.ts';
import {
  ADVANCED_2026_EFFECT_LIST,
  hasAny2026Effect,
} from '../src/utils/canvasEffects2026.ts';
import { HOT_SLIDE_TEMPLATES } from '../src/data/hotTemplates.ts';
import {
  AFFILIATE_BUSINESS_TEMPLATES,
  AFFILIATE_CTA_PRESETS,
  AFFILIATE_ICON_CATEGORIES,
  AFFILIATE_ICON_LIBRARY,
  applyAffiliateTemplatePreservingDetails,
  createDefaultAffiliateScenes,
  getAffiliateTemplateById,
} from '../src/data/affiliateTemplates.ts';
import {
  computeAffiliateLayout,
  isAffiliateLightTemplate,
  resolveActiveAffiliatePhoto,
  resolveActiveAffiliateScene,
  resolveAffiliateHookStyle,
} from '../src/utils/affiliateRenderer.ts';
import {
  CATEGORY_DESIGN_IDENTITIES,
  DESIGN_LANGUAGE_PRESETS,
  EFFECT_LEVEL_PROFILES,
  computeSafeLogoRect,
  fitMultilineTextInBox,
  getContrastInk,
  resolveAffiliateEffectsForLevel,
  resolveCategoryDesignIdentity,
  resolveEffectiveEffectLevel,
  resolveTemplateDesignLanguage,
} from '../src/utils/cinematicEngine.ts';
import {
  INSTAGRAM_FEATURE_AUDIT,
  INSTAGRAM_PREREQUISITES,
  INSTAGRAM_WORKFLOW_STEPS,
  formatInstagramCaption,
  validateReelForInstagram,
  validateShortFormExport,
} from '../src/utils/instagramValidator.ts';
import {
  DEFAULT_SHORT_FORM_DURATION_SEC,
  MAX_SHORT_FORM_DURATION_SEC,
  SHORT_FORM_DURATION_PRESETS,
  applyShortFormDurationToProject,
  clampShortFormDurationSec,
  computeShortFormFadeOutSec,
  computeShortFormHookSec,
  distributeAffiliateScenes,
  distributeHotSlides,
  distributeShayariSlides,
  ensureShortFormHookConfig,
  isShortFormProject,
  normalizeShortFormPreset,
  resolveShortFormDuration,
} from '../src/utils/shortFormDuration.ts';
import { ALL_STUDIO_FONT_FAMILIES } from '../src/utils/fonts.ts';
import { HOT_TEMPLATE_CATEGORIES, MAX_SLIDE_ITEMS } from '../src/types/studio.ts';
import {
  applyEditingPlanToProject,
  buildLocalEditingPlan,
  buildLocalMusicMetadataDraft,
  buildLocalSeoFallback,
  detectMusicGenre,
  detectMusicLanguage,
  extractSongFilenameHints,
  findDuplicateYouTubeUpload,
  formatAiMetadataForCopy,
  isValidAiBackendUrl,
  requestAiMusicMetadata,
  requestGeminiMusicAnalysis,
  requestGeminiSeoResearch,
  stripLegacyPlaceholderValue,
} from '../src/utils/aiMusicAssistant.ts';
import {
  ALLOWED_TEMPLATE_IDS,
  checkAndConsumeGeminiDailyQuota,
  checkGeminiServerStatus,
  extractUrlCitationsFromInteraction,
  generateMusicAnalysisWithGemini,
  normalizeGeminiError,
  transcribeAudioWithGemini,
  validateEditingPlan,
} from '../backend/gemini-music-assistant.ts';
import {
  buildMusicAssistantSystemPrompt,
  checkAndConsumeServerDailyQuota,
  estimateOpenAiRequestCost,
  readOpenAiServerConfig,
  sanitizePayloadForOpenAi,
  transcribeAudioWithWhisperScaffold,
} from '../backend/openai-music-assistant.ts';
import {
  SLIDE_TRANSITION_OPTIONS,
  TEXT_SLIDE_ANIMATION_OPTIONS,
  computeSlideMotion,
} from '../src/utils/slideAnimations.ts';
import {
  applyBeatSyncTiming,
  autoBuildSlideshowFromFiles,
  createSlideShowFromTemplate,
  deleteSlide,
  duplicateSlide,
  getSlideShowTotalDuration,
  reorderSlides,
  sanitizeSlideShowForStorage,
} from '../src/utils/slideUtils.ts';
import { findActiveSlide } from '../src/utils/slideRenderer.ts';
import {
  findActiveCaption,
  parseLrcOrTimedLyrics,
  parseSrtContent,
  parseVttTimestamp,
  serializeToSrt,
  validateSubtitleFormat,
} from '../src/utils/srt.ts';
import {
  computeBundleSongBoundaries,
  computeDeterministicAudioFrame,
  concatenateBundlePcm,
  encodeAudioBufferToWav,
  encodeStereoPcmToWav,
  extractTrimmedStereoPlanar,
  extractWaveformPeaks,
  mixMultiTrackPcm,
  type AudioAnalysisFrame,
  type PcmStereoData,
} from '../src/utils/audioAnalysis.ts';
import {
  CURRENT_SCHEMA_VERSION,
  createAffiliateProject,
  createDefaultTracks,
  createNewProject,
  createShayariProject,
  exportProjectToJson,
  importProjectFromJson,
  normalizeProject,
  saveProjectsToStorage,
  loadProjectsFromStorage,
} from '../src/utils/projectStorage.ts';
import {
  COLOR_GRADE_OPTIONS,
  COLOR_PALETTE_PRESETS,
  INSTAGRAM_TEMPLATE_CATEGORIES,
  MAX_BUNDLE_SONGS,
  TEMPLATE_CATEGORIES,
} from '../src/types/studio.ts';
import { STUDIO_TEMPLATES } from '../src/data/templates.ts';
import { INSTAGRAM_2026_TEMPLATES } from '../src/data/instagramTemplates.ts';
import {
  buildImageFilterString,
  computeImageMotionTransform,
  findActiveShayariSlide,
} from '../src/utils/canvasEffects.ts';
import { computeCameraShakeOffset } from '../src/utils/canvasInstagramStyles.ts';
import { markInterruptedRenderJobsList } from '../src/utils/jobStorage.ts';
import {
  LONG_VIDEO_EXPORT_PRESETS,
  MAX_SAFE_SEGMENT_SEC,
  SegmentRenderError,
  buildConcatListFile,
  buildExportPlan,
  buildExportSegments,
  classifyExportError,
  computeAudioChunkTimestampUs,
  computeVideoFrameTiming,
  createMp4BlobFromBytes,
  exportProjectToMp4,
  generateSegmentFileName,
  getExportCapabilities,
  getRecommendedPresetId,
  isFfmpegCached,
  revokeObjectUrlSafely,
  scheduleBlobUrlRevoke,
  selectWebCodecsConfig,
  validateMp4Bytes,
  validatePlayableMp4Bytes,
} from '../src/utils/videoExporter.ts';
import { buildDesktopMergeHelpers } from '../src/utils/segmentStorage.ts';
import { canUseStaticBackgroundCache } from '../src/utils/canvasRenderer.ts';
import {
  buildYouTubeDescriptionWithHashtags,
  DEFAULT_RESUMABLE_CHUNK_BYTES,
  fetchAuthorizedChannelSummary,
  formatGoogleOAuthError,
  generateYouTubeMetadataSuggestions,
  getRemainingTokenSeconds,
  hasCaptionsScope,
  hasScope,
  isTokenExpired,
  parseResumableRangeHeader,
  parseYouTubeApiError,
  sanitizeYouTubeMetadata,
  uploadCaptionTrackToYouTube,
  uploadVideoResumableToYouTube,
  validateGoogleClientId,
  validateVideoBlobForYouTube,
  YOUTUBE_CAPTIONS_SCOPE,
  YOUTUBE_UPLOAD_SCOPE,
} from '../src/utils/youtubeUploader.ts';
import {
  addSongToLibraryList,
  appendYouTubeHistoryItem,
  clearYouTubeHistory,
  LIBRARY_LIMIT_ERROR_MSG,
  loadYouTubeHistory,
  removeSongFromLibraryList,
  updateSongInLibraryList,
  updateYouTubeHistoryItemCaptionStatus,
} from '../src/utils/libraryStorage.ts';
import {
  getUrlPathForPage,
  loadLastRoute,
  resolvePageFromLocation,
  resolveProjectIdFromLocation,
  saveLastRoute,
} from '../src/utils/navigation.ts';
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

test('youtubeUploader: enforces minimum scope, client ID validation, expiry, error handling, and private default', () => {
  assert.equal(YOUTUBE_UPLOAD_SCOPE, 'https://www.googleapis.com/auth/youtube.upload');

  // Client ID validation & secret blocking
  assert.equal(
    validateGoogleClientId('624065254021-abc123def.apps.googleusercontent.com').valid,
    true,
  );
  assert.equal(validateGoogleClientId('').valid, false);
  const secretAttempt = validateGoogleClientId('GOCSPX-secretValue12345');
  assert.equal(secretAttempt.valid, false);
  assert.ok(secretAttempt.error?.includes('Client Secret'));

  // Token expiry helpers
  assert.equal(isTokenExpired(null), true);
  assert.equal(isTokenExpired(Date.now() - 1000), true);
  assert.equal(isTokenExpired(Date.now() + 120_000), false);
  assert.ok(getRemainingTokenSeconds(Date.now() + 65_000) >= 60);

  // Error classification (expired auth, quota, disabled API, testing-mode access_denied)
  const err401 = parseYouTubeApiError(401, JSON.stringify({ error: { errors: [{ reason: 'authError' }] } }));
  assert.equal(err401.isAuthExpired, true);

  const errQuota = parseYouTubeApiError(
    403,
    JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }),
  );
  assert.equal(errQuota.isQuotaError, true);

  const errApiDisabled = parseYouTubeApiError(
    403,
    JSON.stringify({ error: { errors: [{ reason: 'accessNotConfigured' }] } }),
  );
  assert.equal(errApiDisabled.isPermissionError, true);

  assert.ok(formatGoogleOAuthError({ error: 'access_denied' }).includes('Test Users'));
  assert.ok(formatGoogleOAuthError({ type: 'popup_failed_to_open' }).includes('popup'));

  // Metadata sanitization & Private default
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

test('videoExporter: selects WebCodecs hardware-first codecs and falls back when unsupported', async () => {
  const mockVideoEncoder = {
    isConfigSupported: async (cfg: VideoEncoderConfig) => ({
      supported: cfg.codec === 'avc1.64002a' && cfg.hardwareAcceleration === 'prefer-hardware',
      config: cfg,
    }),
  } as unknown as typeof VideoEncoder;

  const mockAudioEncoder = {
    isConfigSupported: async (cfg: AudioEncoderConfig) => ({
      supported: cfg.codec === 'mp4a.40.2' && cfg.sampleRate === 48000,
      config: cfg,
    }),
  } as unknown as typeof AudioEncoder;

  const hdSelection = await selectWebCodecsConfig(1920, 1080, 30, 2300, 48000, 192, {
    VideoEncoder: mockVideoEncoder,
    AudioEncoder: mockAudioEncoder,
    hasFrameConstructors: true,
  });
  assert.equal(hdSelection.supported, true);
  assert.equal(hdSelection.videoCodec, 'avc1.64002a');
  assert.equal(hdSelection.hardwareAcceleration, 'prefer-hardware');
  assert.equal(hdSelection.audioCodec, 'mp4a.40.2');
  assert.equal(hdSelection.audioSampleRate, 48000);

  // Software fallback when prefer-hardware is rejected
  const swVideoEncoder = {
    isConfigSupported: async (cfg: VideoEncoderConfig) => ({
      supported: cfg.codec === 'avc1.42001f' && cfg.hardwareAcceleration === 'prefer-software',
      config: cfg,
    }),
  } as unknown as typeof VideoEncoder;

  const sdSelection = await selectWebCodecsConfig(854, 480, 24, 420, 44100, 128, {
    VideoEncoder: swVideoEncoder,
    AudioEncoder: mockAudioEncoder,
    hasFrameConstructors: true,
  });
  assert.equal(sdSelection.supported, true);
  assert.equal(sdSelection.hardwareAcceleration, 'prefer-software');
  assert.equal(sdSelection.videoCodec, 'avc1.42001f');
  assert.equal(sdSelection.audioSampleRate, 48000);

  // Unsupported WebCodecs cleanly triggers fallback path
  const unsupportedSelection = await selectWebCodecsConfig(1920, 1080, 30, 2300, 44100, 192, {
    VideoEncoder: { isConfigSupported: async () => ({ supported: false }) } as unknown as typeof VideoEncoder,
    AudioEncoder: mockAudioEncoder,
    hasFrameConstructors: true,
  });
  assert.equal(unsupportedSelection.supported, false);

  const missingSelection = await selectWebCodecsConfig(1920, 1080, 30, 2300, 44100, 192, {
    VideoEncoder: undefined,
    AudioEncoder: undefined,
    hasFrameConstructors: false,
  });
  assert.equal(missingSelection.supported, false);
});

test('videoExporter: maintains gapless A/V timestamp synchronization at 24fps and 30fps', () => {
  // 24fps over 10 seconds = 240 frames -> sum of integer durations equals exact 10,000,000 us
  let total24Us = 0;
  for (let i = 0; i < 240; i++) {
    const t = computeVideoFrameTiming(i, 24);
    assert.equal(t.timestampUs, total24Us);
    total24Us += t.durationUs;
  }
  assert.equal(total24Us, 10_000_000);

  // 30fps over 5 minutes = 9000 frames -> exact 300,000,000 us with zero drift
  let total30Us = 0;
  for (let i = 0; i < 9000; i++) {
    const t = computeVideoFrameTiming(i, 30);
    assert.equal(t.timestampUs, total30Us);
    total30Us += t.durationUs;
  }
  assert.equal(total30Us, 300_000_000);

  assert.equal(computeAudioChunkTimestampUs(44100, 44100), 1_000_000);
  assert.equal(computeAudioChunkTimestampUs(48000 * 5, 48000), 5_000_000);
});

test('audioAnalysis: reuses FFT scratch buffers and resamples trimmed stereo planar audio', () => {
  const sampleRate = 48000;
  const pcm = new Float32Array(sampleRate);
  for (let i = 0; i < pcm.length; i++) {
    pcm[i] = 0.5 * Math.sin((2 * Math.PI * 330 * i) / sampleRate);
  }
  const reusable: AudioAnalysisFrame = {
    frequencyData: new Uint8Array(128),
    timeDomainData: new Uint8Array(128),
    rms: 0,
    bass: 0,
    mid: 0,
    treble: 0,
  };
  const out = computeDeterministicAudioFrame(pcm, null, sampleRate, 0.5, 256, reusable);
  assert.equal(out, reusable);
  assert.ok(out.rms > 0.2);

  const mockBuffer = {
    sampleRate,
    length: pcm.length,
    numberOfChannels: 1,
    duration: 1.0,
    getChannelData: () => pcm,
  } as unknown as AudioBuffer;

  const resampled = extractTrimmedStereoPlanar(mockBuffer, 0.25, 0.75, 0.8, 44100);
  assert.equal(resampled.sampleRate, 44100);
  assert.ok(Math.abs(resampled.left.length - 22050) <= 2);
  assert.equal(resampled.left.length, resampled.right.length);
});

test('videoExporter: handles Blob creation, memory warning for long 1080p, cancellation, and URL cleanup', async () => {
  const bytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50]);
  const blob = createMp4BlobFromBytes(bytes);
  assert.equal(blob.size, bytes.byteLength);
  assert.equal(blob.type, 'video/mp4');

  const short1080 = buildExportPlan('landscape', 30, 300, '1080p', 'balanced');
  assert.equal(short1080.totalFrames, 9000);
  assert.ok(short1080.estimatedMemoryBytes < 450 * 1024 * 1024);

  const long1080Hq = buildExportPlan('landscape', 30, 2700, '1080p', 'high', { deviceMemoryGb: 4 });
  assert.equal(long1080Hq.totalFrames, 81000);
  assert.ok(long1080Hq.memoryWarning !== null);
  assert.equal(long1080Hq.canAutoMergeInBrowser, false);

  const caps = getExportCapabilities();
  assert.equal(typeof caps.webCodecsVideo, 'boolean');
  assert.equal(typeof caps.webCodecsAudio, 'boolean');

  assert.equal(revokeObjectUrlSafely(null), false);

  // Verify pre-aborted export throws AbortError cleanly without rendering
  const origDoc = globalThis.document;
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({ getContext: () => ({}) }),
  };
  try {
    const controller = new AbortController();
    controller.abort();
    const proj = createNewProject('Abort Test');
    const pcm = new Float32Array(44100);
    const buf = {
      sampleRate: 44100,
      length: pcm.length,
      numberOfChannels: 1,
      duration: 1,
      getChannelData: () => pcm,
    } as unknown as AudioBuffer;

    await assert.rejects(
      () =>
        exportProjectToMp4({
          project: proj,
          audioBuffer: buf,
          format: 'landscape',
          resolution: '480p',
          fps: 24,
          quality: 'small',
          signal: controller.signal,
          onProgress: () => undefined,
        }),
      (err: unknown) => err instanceof DOMException && err.name === 'AbortError',
    );
  } finally {
    (globalThis as unknown as { document: unknown }).document = origDoc;
  }
});

test('security & srt: sanitizes hashtags and validates SRT/VTT subtitle files strictly', () => {
  assert.deepEqual(
    sanitizeHashtags('#MusicVideo, musicvideo #Official_Audio <b>Hindi</b> #A@B'),
    ['#MusicVideo', '#Official_Audio', '#Hindi', '#AB'],
  );

  assert.equal(validateSubtitleFile({ name: 'lyrics.srt', type: 'application/x-subrip', size: 1024 }).valid, true);
  assert.equal(validateSubtitleFile({ name: 'lyrics.vtt', type: 'text/vtt', size: 1024 }).valid, true);
  assert.equal(validateSubtitleFile({ name: 'lyrics.txt', type: 'text/plain', size: 1024 }).valid, false);
  assert.equal(validateSubtitleFile({ name: 'empty.srt', type: 'text/plain', size: 0 }).valid, false);

  assert.equal(parseVttTimestamp('01:02.500'), 62.5);
  assert.equal(parseVttTimestamp('01:02:03.250'), 3723.25);
  assert.equal(parseVttTimestamp('bad'), null);

  const validSrt = '1\n00:00:00,500 --> 00:00:03,000\nLine one';
  assert.equal(validateSubtitleFormat(validSrt, 'srt').valid, true);
  assert.equal(validateSubtitleFormat(validSrt, 'srt').cueCount, 1);

  const validVtt = 'WEBVTT\n\n00:00.500 --> 00:03.000\nHello studio';
  assert.equal(validateSubtitleFormat(validVtt, 'vtt').valid, true);
  assert.equal(validateSubtitleFormat(validVtt, 'vtt').cueCount, 1);

  // Mismatched headers/formats must fail validation
  assert.equal(validateSubtitleFormat(validVtt, 'srt').valid, false);
  assert.equal(validateSubtitleFormat(validSrt, 'vtt').valid, false);
  assert.equal(validateSubtitleFormat('   ', 'srt').valid, false);
});

test('youtubeUploader: generates editable metadata suggestions, keeps captions separate, and appends hashtags cleanly', () => {
  const proj = createNewProject('Mera Bharat');
  proj.format = 'shorts';
  proj.textOverlay.title = 'Mera Bharat';
  proj.textOverlay.artist = 'SAINIWALAA';
  proj.textOverlay.album = 'Desh Bhakti Vol 1';
  proj.captions = [
    { id: 'c1', startTime: 1, endTime: 4, text: 'Vande Mataram' },
    { id: 'c2', startTime: 5, endTime: 8, text: 'Desh mere' },
  ];

  const suggested = generateYouTubeMetadataSuggestions({
    project: proj,
    categoryId: '10',
    language: 'hi',
  });
  assert.ok(suggested.title.includes('#Shorts'));
  assert.ok(suggested.description.includes('Lyrics Preview:'));
  assert.ok(suggested.description.includes('Vande Mataram'));
  assert.equal(suggested.description.includes('00:00:01,000'), false);
  assert.ok(suggested.tagsInput.includes('hindi song'));
  assert.ok(suggested.hashtagsInput.includes('#Shorts'));

  const withHashtags = buildYouTubeDescriptionWithHashtags('Base description #Shorts', ['#Shorts', '#MusicVideo']);
  assert.ok(withHashtags.endsWith('#MusicVideo'));
  assert.equal((withHashtags.match(/#Shorts/g) || []).length, 1);

  const sanitized = sanitizeYouTubeMetadata({
    title: 'Mera Bharat',
    description: 'Studio video',
    tagsInput: 'music, bhajan',
    hashtagsInput: '#MeraBharat #Bhajan',
    categoryId: '10',
    defaultLanguage: 'hi',
    privacyStatus: 'private',
    madeForKids: false,
  });
  assert.equal(sanitized.defaultLanguage, 'hi');
  assert.deepEqual(sanitized.hashtags, ['#MeraBharat', '#Bhajan']);
  assert.ok(sanitized.description.includes('#MeraBharat #Bhajan'));

  assert.equal(hasScope(YOUTUBE_UPLOAD_SCOPE, YOUTUBE_UPLOAD_SCOPE), true);
  assert.equal(hasCaptionsScope(YOUTUBE_UPLOAD_SCOPE), false);
  assert.equal(hasCaptionsScope(`${YOUTUBE_UPLOAD_SCOPE} ${YOUTUBE_CAPTIONS_SCOPE}`), true);
});

test('libraryStorage: persists YouTube upload history without storing OAuth tokens', () => {
  const store = new Map<string, string>();
  const origStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  try {
    clearYouTubeHistory();
    const dirtyInput = {
      id: 'yt_1',
      title: '<b>Track One</b>',
      videoId: 'abc123XYZ',
      videoUrl: 'javascript:alert(1)',
      channelTitle: 'SAINIWALAA Official',
      channelId: 'UC123',
      privacyStatus: 'private' as const,
      categoryId: '10',
      language: 'hi',
      madeForKids: false,
      captionUploaded: true,
      fileName: 'track.mp4',
      fileSize: 2048,
      uploadedAt: '2026-12-15T00:00:00.000Z',
      accessToken: 'ya29.should_never_persist',
    };

    const items = appendYouTubeHistoryItem(dirtyInput);
    assert.equal(items.length, 1);
    assert.equal(items[0].title, 'Track One');
    assert.equal(items[0].videoUrl, 'https://youtu.be/abc123XYZ');
    assert.equal(items[0].channelTitle, 'SAINIWALAA Official');
    assert.equal(items[0].captionUploaded, true);
    assert.equal('accessToken' in items[0], false);

    const loaded = loadYouTubeHistory();
    assert.equal(loaded.length, 1);
    const rawStored = store.get('sainiwalaa_youtube_history_v1') || '';
    assert.equal(rawStored.includes('ya29.should_never_persist'), false);
  } finally {
    (globalThis as unknown as { localStorage?: Storage }).localStorage = origStorage;
  }
});

test('youtubeUploader: handles expired tokens, cancellation, and truthful caption scope checks', async () => {
  const mp4Blob = new Blob([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], {
    type: 'video/mp4',
  });
  const baseMeta = sanitizeYouTubeMetadata({
    title: 'Test Upload',
    description: 'Studio',
    tagsInput: 'music',
    categoryId: '10',
    privacyStatus: 'private',
  });

  // Expired access token fails immediately with YouTubeApiError(isAuthExpired)
  await assert.rejects(
    () =>
      uploadVideoResumableToYouTube({
        accessToken: 'ya29.expired',
        expiresAt: Date.now() - 10_000,
        videoFile: mp4Blob,
        metadata: baseMeta,
        onProgress: () => undefined,
      }),
    (err: unknown) =>
      typeof err === 'object' &&
      err !== null &&
      'isAuthExpired' in err &&
      Boolean((err as { isAuthExpired: boolean }).isAuthExpired),
  );

  // Pre-aborted upload throws AbortError cleanly
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      uploadVideoResumableToYouTube({
        accessToken: 'ya29.valid',
        expiresAt: Date.now() + 600_000,
        videoFile: mp4Blob,
        metadata: baseMeta,
        signal: controller.signal,
        onProgress: () => undefined,
      }),
    (err: unknown) => err instanceof DOMException && err.name === 'AbortError',
  );

  // Missing captions scope refuses fake success on caption upload helper
  await assert.rejects(
    () =>
      uploadCaptionTrackToYouTube({
        accessToken: 'ya29.valid',
        grantedScope: YOUTUBE_UPLOAD_SCOPE,
        videoId: 'vid123',
        subtitle: { content: '1\n00:00:00,000 --> 00:00:02,000\nHi', format: 'srt', language: 'en' },
      }),
    (err: unknown) =>
      typeof err === 'object' &&
      err !== null &&
      'isPermissionError' in err &&
      Boolean((err as { isPermissionError: boolean }).isPermissionError),
  );

  // Video upload succeeds without faking caption upload when youtube.force-ssl is absent
  const origFetch = globalThis.fetch;
  const origXhr = (globalThis as unknown as { XMLHttpRequest?: unknown }).XMLHttpRequest;

  globalThis.fetch = (async () =>
    new Response(null, {
      status: 200,
      headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=mock' },
    })) as typeof fetch;

  class MockXhr {
    upload: { onprogress?: (ev: ProgressEvent) => void } = {};
    onabort?: () => void;
    onload?: () => void;
    onerror?: () => void;
    ontimeout?: () => void;
    status = 200;
    responseText = JSON.stringify({
      id: 'ytVideo999',
      snippet: { channelId: 'UC999', channelTitle: 'Test Channel' },
    });
    open() {}
    setRequestHeader() {}
    abort() {
      this.onabort?.();
    }
    send(body: Blob) {
      this.upload.onprogress?.({ lengthComputable: true, loaded: body.size } as ProgressEvent);
      this.onload?.();
    }
  }
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = MockXhr;

  try {
    const res = await uploadVideoResumableToYouTube({
      accessToken: 'ya29.valid',
      expiresAt: Date.now() + 600_000,
      grantedScope: YOUTUBE_UPLOAD_SCOPE,
      videoFile: mp4Blob,
      metadata: baseMeta,
      subtitle: { content: '1\n00:00:00,000 --> 00:00:02,000\nHi', format: 'srt', language: 'en' },
      onProgress: () => undefined,
    });
    assert.equal(res.videoId, 'ytVideo999');
    assert.equal(res.channelTitle, 'Test Channel');
    assert.equal(res.captionUploaded, false);
    assert.equal(res.captionStatus, 'permission-required');
  } finally {
    globalThis.fetch = origFetch;
    (globalThis as unknown as { XMLHttpRequest?: unknown }).XMLHttpRequest = origXhr;
  }
});

test('navigation: resolves Privacy Policy and Terms of Service routes cleanly', () => {
  assert.equal(resolvePageFromLocation('/privacy'), 'privacy');
  assert.equal(resolvePageFromLocation('/privacy-policy/'), 'privacy');
  assert.equal(resolvePageFromLocation('/', '#privacy'), 'privacy');
  assert.equal(resolvePageFromLocation('/', '', '?page=privacy'), 'privacy');

  assert.equal(resolvePageFromLocation('/terms'), 'terms');
  assert.equal(resolvePageFromLocation('/terms-of-service'), 'terms');
  assert.equal(resolvePageFromLocation('/', '#terms'), 'terms');
  assert.equal(resolvePageFromLocation('/', '', '?page=terms'), 'terms');

  assert.equal(resolvePageFromLocation('/'), 'dashboard');
  assert.equal(getUrlPathForPage('privacy'), '/privacy-policy');
  assert.equal(getUrlPathForPage('terms'), '/terms-of-service');
  assert.equal(getUrlPathForPage('studio'), '/?page=studio');
  assert.equal(getUrlPathForPage('affiliate', 'proj_42'), '/?page=affiliate&project=proj_42');
  assert.equal(resolveProjectIdFromLocation('?page=affiliate&project=proj_42'), 'proj_42');
});

test('youtubeUploader: validates MP4 headers, Range headers, 480-char tag caps, and 404/410/415/429 errors', async () => {
  assert.equal(DEFAULT_RESUMABLE_CHUNK_BYTES, 4 * 1024 * 1024);
  assert.equal(parseResumableRangeHeader('bytes=0-0', 2048), 1);
  assert.equal(parseResumableRangeHeader('bytes=0-262143', 1_000_000), 262_144);
  assert.equal(parseResumableRangeHeader('bytes=0-9999', 500), 500);
  assert.equal(parseResumableRangeHeader(null, 500), 0);

  await assert.rejects(() => validateVideoBlobForYouTube(new Blob([], { type: 'video/mp4' })), {
    status: 400,
  });
  await assert.rejects(
    () => validateVideoBlobForYouTube(new Blob([new Uint8Array(16)], { type: 'video/webm' })),
    { status: 415 },
  );
  await assert.rejects(
    () =>
      validateVideoBlobForYouTube(
        new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])], { type: 'video/mp4' }),
      ),
    { status: 415 },
  );

  const validBytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109]);
  await validateVideoBlobForYouTube(new Blob([validBytes], { type: 'video/mp4' }));

  const err404 = parseYouTubeApiError(
    404,
    JSON.stringify({ error: { errors: [{ reason: 'videoNotFound' }], message: 'ya29.leakCheck missing' } }),
  );
  assert.equal(err404.isNotFound, true);
  assert.equal(err404.isSessionExpired, true);
  assert.equal(err404.message.includes('ya29.leakCheck'), false);

  const err410 = parseYouTubeApiError(410, 'Gone');
  assert.equal(err410.isSessionExpired, true);

  const err429 = parseYouTubeApiError(429, JSON.stringify({ error: { errors: [{ reason: 'tooManyRequests' }] } }));
  assert.equal(err429.isQuotaError, true);

  const errSignup = parseYouTubeApiError(
    403,
    JSON.stringify({ error: { errors: [{ reason: 'youtubeSignupRequired' }] } }),
  );
  assert.equal(errSignup.isPermissionError, true);

  const manyTags = Array.from({ length: 30 }, (_, i) => `longkeywordtagnumber${i}_sainiwalaa`).join(', ');
  const capped = sanitizeYouTubeMetadata({
    title: 'Tag Budget Check',
    description: 'Desc',
    tagsInput: manyTags,
    categoryId: '10',
    privacyStatus: 'private',
  });
  assert.ok(capped.tags.join(',').length <= 480);
});

test('youtubeUploader: executes chunked 308 upload, resumes from Range offset, and uploads confirmed captions', async () => {
  const bytes = new Uint8Array(2400);
  bytes.set([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109], 0);
  const mp4Blob = new Blob([bytes], { type: 'video/mp4' });
  const meta = sanitizeYouTubeMetadata({
    title: 'Chunked Studio Song',
    description: 'Master export',
    tagsInput: 'music, hindi',
    hashtagsInput: '#MusicVideo',
    categoryId: '10',
    defaultLanguage: 'hi',
    privacyStatus: 'unlisted',
    madeForKids: false,
  });

  const origFetch = globalThis.fetch;
  const origXhr = (globalThis as unknown as { XMLHttpRequest?: unknown }).XMLHttpRequest;
  const putContentRanges: Array<string | null> = [];
  let captionUploadCalled = false;
  let initPayloadText = '';

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/upload/youtube/v3/videos')) {
      initPayloadText = typeof init?.body === 'string' ? init.body : '';
      return new Response(null, {
        status: 200,
        headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=chunkSession1' },
      });
    }
    if (url.includes('/upload/youtube/v3/captions') && init?.method === 'POST') {
      return new Response(null, {
        status: 200,
        headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/captions?upload_id=capSession1' },
      });
    }
    if (url.includes('capSession1') && init?.method === 'PUT') {
      captionUploadCalled = true;
      return new Response(JSON.stringify({ id: 'capTrack_777' }), { status: 200 });
    }
    if (url.includes('/youtube/v3/channels')) {
      return new Response(
        JSON.stringify({ items: [{ id: 'UC_SAINI', snippet: { title: 'SAINIWALAA Channel' } }] }),
        { status: 200 },
      );
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  let putCallCount = 0;
  class ChunkedMockXhr {
    upload: { onprogress?: (ev: ProgressEvent) => void } = {};
    onload?: () => void;
    onerror?: () => void;
    onabort?: () => void;
    ontimeout?: () => void;
    status = 200;
    responseText = '';
    private headers = new Map<string, string>();
    private respRange: string | null = null;
    open() {}
    setRequestHeader(k: string, v: string) {
      this.headers.set(k, v);
    }
    getResponseHeader(name: string) {
      return name.toLowerCase() === 'range' ? this.respRange : null;
    }
    abort() {
      this.onabort?.();
    }
    send(body: Blob) {
      putCallCount += 1;
      putContentRanges.push(this.headers.get('Content-Range') ?? null);
      this.upload.onprogress?.({ lengthComputable: true, loaded: body.size } as ProgressEvent);
      if (putCallCount < 3) {
        this.status = 308;
        const endByte = putCallCount * 1024 - 1;
        this.respRange = `bytes=0-${endByte}`;
      } else {
        this.status = 200;
        this.responseText = JSON.stringify({
          id: 'vid_chunked_88',
          snippet: { channelId: 'UC_SAINI', channelTitle: 'SAINIWALAA Channel' },
        });
      }
      this.onload?.();
    }
  }
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = ChunkedMockXhr;

  try {
    // 1. Minimum scope must not query channels.list; captions scope enables channel summary fetch
    assert.equal(await fetchAuthorizedChannelSummary('ya29.ok', YOUTUBE_UPLOAD_SCOPE), null);
    const ch = await fetchAuthorizedChannelSummary(
      'ya29.ok',
      `${YOUTUBE_UPLOAD_SCOPE} ${YOUTUBE_CAPTIONS_SCOPE}`,
    );
    assert.equal(ch?.channelTitle, 'SAINIWALAA Channel');

    // 2. Chunked 3-part upload + caption upload
    const sessions: Array<string | null> = [];
    const progressPoints: number[] = [];
    const res = await uploadVideoResumableToYouTube({
      accessToken: 'ya29.ok',
      expiresAt: Date.now() + 600_000,
      grantedScope: `${YOUTUBE_UPLOAD_SCOPE} ${YOUTUBE_CAPTIONS_SCOPE}`,
      videoFile: mp4Blob,
      metadata: meta,
      subtitle: {
        content: '1\n00:00:00,500 --> 00:00:02,500\nNamaste Studio',
        format: 'srt',
        language: 'hi',
        name: 'Official Hindi Lyrics',
      },
      chunkSizeBytes: 1024,
      onSessionCreated: (url) => sessions.push(url),
      onProgress: (pct) => progressPoints.push(pct),
    });

    assert.equal(putCallCount, 3);
    assert.deepEqual(putContentRanges, [
      'bytes 0-1023/2400',
      'bytes 1024-2047/2400',
      'bytes 2048-2399/2400',
    ]);
    assert.ok(initPayloadText.includes('"privacyStatus":"unlisted"'));
    assert.ok(initPayloadText.includes('"selfDeclaredMadeForKids":false'));
    assert.ok(sessions.includes('https://www.googleapis.com/upload/youtube/v3/videos?upload_id=chunkSession1'));
    assert.equal(sessions[sessions.length - 1], null);
    assert.equal(res.videoId, 'vid_chunked_88');
    assert.equal(captionUploadCalled, true);
    assert.equal(res.captionUploaded, true);
    assert.equal(res.captionStatus, 'uploaded');
    assert.equal(res.captionTrackId, 'capTrack_777');
    assert.equal(res.captionTrackName, 'Official Hindi Lyrics');
    assert.equal(progressPoints[progressPoints.length - 1], 100);
  } finally {
    globalThis.fetch = origFetch;
    (globalThis as unknown as { XMLHttpRequest?: unknown }).XMLHttpRequest = origXhr;
  }
});

test('youtubeUploader & libraryStorage: resumes from interrupted offset probe and updates caption status in history', async () => {
  const bytes = new Uint8Array(2048);
  bytes.set([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109], 0);
  const mp4Blob = new Blob([bytes], { type: 'video/mp4' });
  const meta = sanitizeYouTubeMetadata({
    title: 'Resume Test',
    description: 'Studio',
    tagsInput: 'music',
    categoryId: '10',
    privacyStatus: 'private',
  });

  const origFetch = globalThis.fetch;
  const origXhr = (globalThis as unknown as { XMLHttpRequest?: unknown }).XMLHttpRequest;
  const origStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  const rangesSent: Array<string | null> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const hdrs = (init?.headers || {}) as Record<string, string>;
    if (url.includes('resume_id_42') && init?.method === 'PUT' && hdrs['Content-Range'] === 'bytes */2048') {
      return new Response(null, {
        status: 308,
        headers: { Range: 'bytes=0-1023' },
      });
    }
    return new Response('Unexpected', { status: 500 });
  }) as typeof fetch;

  class ResumeXhr {
    upload: { onprogress?: (ev: ProgressEvent) => void } = {};
    onload?: () => void;
    status = 200;
    responseText = JSON.stringify({ id: 'resumed_vid_42' });
    private contentRange: string | null = null;
    open() {}
    setRequestHeader(k: string, v: string) {
      if (k === 'Content-Range') this.contentRange = v;
    }
    send() {
      rangesSent.push(this.contentRange);
      this.onload?.();
    }
  }
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = ResumeXhr;

  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  try {
    const res = await uploadVideoResumableToYouTube({
      accessToken: 'ya29.ok',
      expiresAt: Date.now() + 600_000,
      grantedScope: YOUTUBE_UPLOAD_SCOPE,
      videoFile: mp4Blob,
      metadata: meta,
      existingUploadUrl: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=resume_id_42',
      chunkSizeBytes: 1024,
      onProgress: () => undefined,
    });
    assert.equal(res.videoId, 'resumed_vid_42');
    assert.deepEqual(rangesSent, ['bytes 1024-2047/2048']);

    clearYouTubeHistory();
    appendYouTubeHistoryItem({
      id: 'yt_hist_42',
      title: 'Resume Test',
      videoId: 'resumed_vid_42',
      videoUrl: 'https://youtu.be/resumed_vid_42',
      channelTitle: null,
      channelId: null,
      privacyStatus: 'private',
      categoryId: '10',
      madeForKids: false,
      captionUploaded: false,
      fileName: 'resume.mp4',
      fileSize: 2048,
      uploadedAt: '2026-12-15T01:00:00.000Z',
    });
    const afterRetry = updateYouTubeHistoryItemCaptionStatus('resumed_vid_42', true);
    assert.equal(afterRetry[0].captionUploaded, true);
  } finally {
    globalThis.fetch = origFetch;
    (globalThis as unknown as { XMLHttpRequest?: unknown }).XMLHttpRequest = origXhr;
    (globalThis as unknown as { localStorage?: Storage }).localStorage = origStorage;
  }
});

test('Creator Studio v2: project creation, v1->v2 migration, HTTPS link & transient previewUrl sanitization', () => {
  const shayari = createShayariProject('Dil Ki Baat');
  assert.equal(shayari.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(shayari.mode, 'shayari-reel');
  assert.equal(shayari.format, 'shorts');
  assert.ok(shayari.shayariConfig && shayari.shayariConfig.slides.length >= 2);
  assert.equal(shayari.shayariConfig.defaultFontFamily, 'Noto Sans Devanagari');

  const affiliate = createAffiliateProject('Festive Deal');
  assert.equal(affiliate.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(affiliate.mode, 'affiliate-reel');
  assert.equal(affiliate.format, 'shorts');
  assert.ok(affiliate.affiliateConfig);
  assert.deepEqual(affiliate.affiliateConfig.ctaKeywords, ['YES', 'PP', 'ORDER', 'LINK']);

  // v1 -> v2 migration preserves legacy fields and fills defaults
  const legacyV1 = {
    id: 'legacy_v1_1',
    name: 'Old Project',
    format: 'landscape' as const,
    textOverlay: { title: 'My Legacy Song' } as unknown as ReturnType<typeof createNewProject>['textOverlay'],
  };
  const migrated = normalizeProject(legacyV1);
  assert.equal(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(migrated.mode, 'music-video');
  assert.equal(migrated.textOverlay.title, 'My Legacy Song');
  assert.ok(migrated.watermark);
  assert.ok(migrated.exportSettings);
  assert.equal(migrated.effects.colorGrade, 'none');

  // Verify HTTPS affiliate link sanitization & transient blob previewUrl stripping in localStorage save
  const origStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  try {
    const withUnsafeLink = {
      ...affiliate,
      affiliateConfig: {
        ...affiliate.affiliateConfig!,
        affiliateLink: 'http://insecure.example.com/item',
        photos: [
          {
            id: 'ph1',
            mediaKey: 'product:ph1',
            fileName: 'item.jpg',
            previewUrl: 'blob:http://localhost:3000/temp-preview',
            duration: 2.5,
            motion: 'zoom-in' as const,
          },
        ],
      },
    };
    const resHttp = saveProjectsToStorage([withUnsafeLink]);
    assert.equal(resHttp.ok, true);
    let loaded = loadProjectsFromStorage();
    assert.equal(loaded[0].affiliateConfig?.affiliateLink, '');
    assert.equal(loaded[0].affiliateConfig?.photos[0].previewUrl, null);

    const withJsLink = {
      ...withUnsafeLink,
      affiliateConfig: {
        ...withUnsafeLink.affiliateConfig,
        affiliateLink: 'javascript:alert(1)',
      },
    };
    saveProjectsToStorage([withJsLink]);
    loaded = loadProjectsFromStorage();
    assert.equal(loaded[0].affiliateConfig?.affiliateLink, '');

    const withHttpsLink = {
      ...withUnsafeLink,
      affiliateConfig: {
        ...withUnsafeLink.affiliateConfig,
        affiliateLink: 'https://example.com/product/123',
      },
    };
    saveProjectsToStorage([withHttpsLink]);
    loaded = loadProjectsFromStorage();
    assert.equal(loaded[0].affiliateConfig?.affiliateLink, 'https://example.com/product/123');
  } finally {
    (globalThis as unknown as { localStorage?: Storage }).localStorage = origStorage;
  }
});

test('Template gallery preserves original 7 IDs, 14 categories, and >=30 editable templates', () => {
  assert.equal(TEMPLATE_CATEGORIES.length, 14);
  assert.equal(TEMPLATE_CATEGORIES[0], 'All Templates');
  assert.ok(STUDIO_TEMPLATES.length >= 30);

  const ids = new Set(STUDIO_TEMPLATES.map((t) => t.id));
  assert.equal(ids.size, STUDIO_TEMPLATES.length, 'template IDs must be unique');

  const originalSeven = [
    'static-album-cover',
    'static-minimal-poster',
    'static-lyrics-backdrop',
    'anim-stage-rays',
    'anim-circular-spectrum',
    'anim-moving-gradient',
    'anim-pulse-console',
  ];
  for (const id of originalSeven) {
    assert.ok(ids.has(id), `original template ID missing: ${id}`);
  }

  for (const tpl of STUDIO_TEMPLATES) {
    assert.ok(tpl.templateCategory && TEMPLATE_CATEGORIES.includes(tpl.templateCategory));
    assert.ok(tpl.visualizer && typeof tpl.visualizer.type === 'string');
    assert.ok(tpl.effects && typeof tpl.effects.intensity === 'number');
  }
});

test('canvasEffects: filter builder, image motion transforms, and Shayari slide lookup', () => {
  const baseFx = createNewProject().effects;
  assert.equal(buildImageFilterString({ ...baseFx, brightness: 1, contrast: 1, saturation: 1, blur: 0, colorGrade: 'none' }), 'none');

  const graded = buildImageFilterString({
    ...baseFx,
    brightness: 1.15,
    contrast: 1.2,
    saturation: 0.9,
    blur: 2.5,
    colorGrade: 'golden',
  });
  assert.match(graded, /brightness\(1\.15\)/);
  assert.match(graded, /contrast\(1\.20\)/);
  assert.match(graded, /saturate\(0\.90\)/);
  assert.match(graded, /blur\(2\.5px\)/);
  assert.match(graded, /sepia\(0\.28\)/);

  const still = computeImageMotionTransform({ ...baseFx, imageMotion: 'none', smoothZoom: false, soundReactive: false }, 2, 1);
  assert.equal(still.zoom, 1);
  assert.equal(still.panX, 0);
  assert.equal(still.panY, 0);

  const zoomIn = computeImageMotionTransform({ ...baseFx, imageMotion: 'zoom-in', motionDuration: 10, fxSpeed: 1, soundReactive: false }, 5, 1);
  assert.ok(zoomIn.zoom > 1.05);

  const panLeft = computeImageMotionTransform({ ...baseFx, imageMotion: 'pan-left', motionDuration: 10, fxSpeed: 1, soundReactive: false }, 0, 1);
  assert.ok(panLeft.panX > 0);

  const kenBurns = computeImageMotionTransform({ ...baseFx, imageMotion: 'ken-burns', motionDuration: 10, fxSpeed: 1, soundReactive: false }, 3, 1);
  assert.ok(kenBurns.zoom > 1);
  assert.ok(Math.abs(kenBurns.panX) > 0 || Math.abs(kenBurns.panY) > 0);

  const shayariSlides = createShayariProject().shayariConfig!.slides;
  assert.equal(findActiveShayariSlide(shayariSlides, 1)?.id, shayariSlides[0].id);
  assert.equal(findActiveShayariSlide(shayariSlides, 7)?.id, shayariSlides[1].id);
  assert.equal(findActiveShayariSlide(shayariSlides, 999)?.id, shayariSlides[0].id);
  assert.equal(findActiveShayariSlide([], 1), null);
});

test('jobStorage: marks only running render jobs as interrupted with honest recovery message', () => {
  const { updated, interrupted } = markInterruptedRenderJobsList([
    {
      jobId: 'job_render_run',
      projectId: 'p1',
      projectName: 'Shayari 1',
      type: 'render',
      status: 'running',
      percent: 42,
      message: 'Encoding...',
      startedAt: 1000,
      updatedAt: 2000,
    },
    {
      jobId: 'job_render_done',
      projectId: 'p2',
      projectName: 'Done Video',
      type: 'render',
      status: 'completed',
      percent: 100,
      message: 'Completed',
      startedAt: 1000,
      updatedAt: 3000,
    },
    {
      jobId: 'job_render_cancel',
      projectId: 'p3',
      projectName: 'Cancelled Video',
      type: 'render',
      status: 'cancelled',
      percent: 15,
      message: 'Cancelled',
      startedAt: 1000,
      updatedAt: 3000,
    },
    {
      jobId: 'job_upload_run',
      projectId: 'p4',
      projectName: 'YT Upload',
      type: 'youtube-upload',
      status: 'running',
      percent: 60,
      message: 'Uploading',
      startedAt: 1000,
      updatedAt: 3000,
    },
  ]);

  assert.equal(interrupted.length, 1);
  assert.equal(interrupted[0].jobId, 'job_render_run');
  assert.equal(interrupted[0].status, 'interrupted');
  assert.match(interrupted[0].message, /Interrupted — Ready to Re-run/);
  assert.equal(updated.find((j) => j.jobId === 'job_render_done')?.status, 'completed');
  assert.equal(updated.find((j) => j.jobId === 'job_render_cancel')?.status, 'cancelled');
  assert.equal(updated.find((j) => j.jobId === 'job_upload_run')?.status, 'running');
});

test('videoExporter & canvasRenderer: targetVideoKbps clamping, ffmpegPreset, and static bg cache invalidation', () => {
  const lowClamped = buildExportPlan('shorts', 30, 10, '1080p', 'balanced', {
    targetVideoKbps: 50,
    ffmpegPreset: 'superfast',
  });
  assert.equal(lowClamped.estimatedVideoKbps, 300);
  assert.equal(lowClamped.ffmpegPreset, 'superfast');

  const highClamped = buildExportPlan('landscape', 30, 10, '1080p', 'high', {
    targetVideoKbps: 50000,
    ffmpegPreset: 'veryfast',
  });
  assert.equal(highClamped.estimatedVideoKbps, 12000);
  assert.equal(highClamped.ffmpegPreset, 'veryfast');

  const defaultPreset = buildExportPlan('landscape', 30, 10, '720p', 'balanced');
  assert.equal(defaultPreset.ffmpegPreset, 'ultrafast');

  const staticProj = createNewProject();
  staticProj.background.mode = 'image';
  staticProj.effects = {
    ...staticProj.effects,
    movingBg: false,
    smoothZoom: false,
    imageMotion: 'none',
    gradientAnimation: false,
    soundReactive: false,
    colorGrade: 'none',
    brightness: 1,
    contrast: 1,
    saturation: 1,
    blur: 0,
  };
  assert.equal(canUseStaticBackgroundCache(staticProj), true);
  assert.equal(
    canUseStaticBackgroundCache({ ...staticProj, effects: { ...staticProj.effects, imageMotion: 'zoom-in' } }),
    false,
  );
  assert.equal(
    canUseStaticBackgroundCache({ ...staticProj, effects: { ...staticProj.effects, colorGrade: 'cinematic' } }),
    false,
  );
  assert.equal(
    canUseStaticBackgroundCache({ ...staticProj, effects: { ...staticProj.effects, brightness: 1.2 } }),
    false,
  );
});

test('Instagram Reels 2026: 42 unique templates, zero ID collision with 40 existing templates, 14 categories, Hindi & English copy', () => {
  assert.equal(INSTAGRAM_TEMPLATE_CATEGORIES.length, 14);
  assert.equal(INSTAGRAM_TEMPLATE_CATEGORIES[0], 'All Instagram');
  assert.ok(INSTAGRAM_2026_TEMPLATES.length >= 20);
  assert.equal(STUDIO_TEMPLATES.length, 40, 'all 40 existing studio templates must remain intact');

  const existingIds = new Set(STUDIO_TEMPLATES.map((t) => t.id));
  const igIds = new Set<string>();
  for (const tpl of INSTAGRAM_2026_TEMPLATES) {
    assert.ok(!igIds.has(tpl.id), `duplicate Instagram template ID: ${tpl.id}`);
    assert.ok(!existingIds.has(tpl.id), `Instagram template ID collides with existing template: ${tpl.id}`);
    igIds.add(tpl.id);
    assert.equal(tpl.aspectHint, 'shorts');
    assert.ok(tpl.instagramStyleId.length > 0);
    assert.equal(tpl.colorPalette.length, 3);
    assert.ok(tpl.igCategories.length >= 1);
    assert.ok(tpl.sampleHindiText || tpl.sampleEnglishText, `missing sample text for ${tpl.id}`);
  }

  // Every non-All category must have at least 1 template
  for (const cat of INSTAGRAM_TEMPLATE_CATEGORIES.slice(1)) {
    const count = INSTAGRAM_2026_TEMPLATES.filter((t) =>
      t.igCategories.includes(cat as Exclude<typeof cat, 'All Instagram'>),
    ).length;
    assert.ok(count >= 1, `Instagram category has zero templates: ${cat}`);
  }

  // All 12 core visual styles present
  const styleIds = new Set(INSTAGRAM_2026_TEMPLATES.map((t) => t.instagramStyleId));
  const requiredCoreStyles = [
    'neon-cyber-pulse',
    'luxury-gold-motion',
    'cinematic-teal-orange',
    'aurora-dreams',
    'dark-red-bass',
    'glassmorphism-motion',
    'chrome-3d-motion',
    'retro-film-glow',
    'dreamy-pastel',
    'electric-green-energy',
    'cosmic-galaxy',
    'minimal-typography',
  ] as const;
  for (const st of requiredCoreStyles) {
    assert.ok(styleIds.has(st), `missing core 2026 style: ${st}`);
  }

  // Hindi Devanagari sample text present in Indian categories
  const hindiTemplates = INSTAGRAM_2026_TEMPLATES.filter((t) => t.sampleHindiText);
  assert.ok(hindiTemplates.length >= 20);
});

test('Instagram Reels 2026: color grades, hue/temp/shadows/highlights filters, 3D parallax, camera shake & cache invalidation', () => {
  assert.ok(COLOR_GRADE_OPTIONS.length >= 10);
  assert.ok(COLOR_PALETTE_PRESETS.length >= 8);

  const baseFx = createNewProject().effects;
  for (const g of ['cinematic', 'vibrant', 'moody', 'warm', 'cool', 'vintage', 'dreamy', 'royal-gold', 'neon-night', 'golden'] as const) {
    const f = buildImageFilterString({ ...baseFx, colorGrade: g });
    assert.notEqual(f, 'none', `color grade ${g} should produce filter string`);
  }

  const fineTuned = buildImageFilterString({
    ...baseFx,
    hueShift: 45,
    temperature: 50,
    shadows: 40,
    highlights: -20,
    colorGrade: 'none',
  });
  assert.match(fineTuned, /hue-rotate\(45deg\)/);
  assert.match(fineTuned, /sepia\(/);
  assert.match(fineTuned, /brightness\(/);

  // 3D parallax modifies zoom/pan beyond static
  const noP = computeImageMotionTransform({ ...baseFx, imageMotion: 'none', smoothZoom: false, soundReactive: false, parallax3d: false }, 2, 1);
  const withP = computeImageMotionTransform({ ...baseFx, imageMotion: 'none', smoothZoom: false, soundReactive: false, parallax3d: true, parallaxIntensity: 0.7 }, 2, 1);
  assert.ok(withP.zoom > noP.zoom);
  assert.ok(Math.abs(withP.panX) > 0 || Math.abs(withP.panY) > 0);

  // Camera shake bounded and zero when disabled
  const shakeOff = computeCameraShakeOffset({ ...baseFx, cameraShake: false }, 1.2, 1);
  assert.equal(shakeOff.x, 0);
  assert.equal(shakeOff.y, 0);
  const shakeOn = computeCameraShakeOffset({ ...baseFx, cameraShake: true, cameraShakeIntensity: 0.5, soundReactive: false }, 1.2, 1);
  assert.ok(Math.abs(shakeOn.x) <= 10 && Math.abs(shakeOn.y) <= 10);

  // Static background cache invalidated when Instagram style or camera shake is active
  const staticProj = createNewProject();
  staticProj.background.mode = 'solid';
  staticProj.effects = {
    ...staticProj.effects,
    movingBg: false,
    smoothZoom: false,
    gradientAnimation: false,
    cameraShake: false,
    parallax3d: false,
  };
  assert.equal(canUseStaticBackgroundCache(staticProj), true);
  assert.equal(canUseStaticBackgroundCache({ ...staticProj, instagramStyleId: 'aurora-dreams' }), false);
  assert.equal(canUseStaticBackgroundCache({ ...staticProj, effects: { ...staticProj.effects, cameraShake: true } }), false);
});

test('easing & layers: all 6 curves, timing fade envelope, reorder/lock/duplicate/delete', () => {
  assert.equal(EASING_OPTIONS.length, 6);
  for (const opt of EASING_OPTIONS) {
    assert.equal(evaluateEasing(opt.id, 0), 0, `${opt.id} at 0 should be 0`);
    assert.equal(Math.round(evaluateEasing(opt.id, 1) * 100) / 100, 1, `${opt.id} at 1 should be 1`);
    const mid = evaluateEasing(opt.id, 0.5);
    assert.ok(Number.isFinite(mid) && mid > 0 && mid <= 1.2, `${opt.id} mid valid`);
  }

  const layers = createDefaultLayers(30);
  assert.equal(layers.length, 9);
  assert.equal(layers[0].kind, 'background');
  assert.equal(layers[0].locked, true);

  // Cannot reorder or delete locked background layer
  assert.deepEqual(reorderLayers(layers, 0, 3).map((l) => l.id), layers.map((l) => l.id));
  assert.equal(deleteLayer(layers, layers[0].id).length, layers.length);

  // Can reorder unlocked visualizer layer above text
  const visIdx = layers.findIndex((l) => l.kind === 'visualizer');
  const txtIdx = layers.findIndex((l) => l.kind === 'text');
  const reordered = reorderLayers(layers, visIdx, txtIdx);
  assert.equal(reordered[txtIdx].kind, 'visualizer');
  assert.equal(reordered.every((l, i) => l.order === i), true);

  // Move up/down, duplicate, delete
  const movedUp = moveLayer(layers, 'layer-effects', 'up');
  assert.ok(movedUp.findIndex((l) => l.id === 'layer-effects') > layers.findIndex((l) => l.id === 'layer-effects'));
  const duped = duplicateLayer(layers, 'layer-text');
  assert.equal(duped.length, layers.length + 1);
  const removed = deleteLayer(duped, duped.find((l) => l.name.endsWith('Copy'))!.id);
  assert.equal(removed.length, layers.length);

  // Timing state checks
  const timedLayer = { ...layers[6], startTime: 2, endTime: 10, animationDuration: 1, easing: 'ease-out' as const };
  assert.equal(getLayerTimingState(timedLayer, 1.5).active, false);
  assert.equal(getLayerTimingState(timedLayer, 10.5).active, false);
  assert.equal(getLayerTimingState(timedLayer, 5).alpha, 1);
  assert.ok(getLayerTimingState(timedLayer, 2.2).alpha > 0 && getLayerTimingState(timedLayer, 2.2).alpha < 1);
  assert.equal(getLayerTimingState({ ...timedLayer, visible: false }, 5).active, false);
});

test('hookEngine: 9 categories, 4 phases (0-2-4-7-10s), zero-jump settle after 10s, all 42 IG templates mapped', () => {
  assert.equal(HOOK_CATEGORY_LIST.length, 9);
  const expectedCats = ['bhajan', 'desh-bhakti', 'rajasthani', 'hindi-songs', 'romantic', 'sad', 'attitude', 'shayari', 'product'];
  for (const cat of expectedCats) {
    assert.ok(HOOK_CATEGORY_LIST.some((c) => c.id === cat), `missing category ${cat}`);
  }

  const hook = createDefaultHookConfig('bhajan', true);
  assert.equal(hook.durationSec, 10);
  assert.deepEqual(hook.markers, [2, 4, 7, 10]);

  assert.equal(getHookPhaseState(hook, 0.5).phase, 'stop-scroll');
  assert.equal(getHookPhaseState(hook, 2.5).phase, 'surprise-reveal');
  assert.equal(getHookPhaseState(hook, 5.2).phase, 'content-intro');
  assert.equal(getHookPhaseState(hook, 8.5).phase, 'transition');
  assert.equal(getHookPhaseState(hook, 10.0).phase, 'complete');
  assert.equal(getHookPhaseState(hook, 12.0).active, false);

  // Camera transform settles to exact identity after 10s (no jump cut)
  const settled = computeHookCameraTransform(hook, 10.2, 1);
  assert.equal(settled.zoom, 1);
  assert.equal(settled.panX, 0);
  assert.equal(settled.panY, 0);
  assert.equal(settled.rotate, 0);

  // All 42 IG templates infer a valid HookCategoryStyle
  assert.equal(INSTAGRAM_2026_TEMPLATES.length, 42);
  for (const tpl of INSTAGRAM_2026_TEMPLATES) {
    const inferred = inferHookCategoryFromTemplate(tpl.id, tpl.instagramStyleId, tpl.igCategories.join(' '));
    assert.ok(expectedCats.includes(inferred), `invalid inferred hook cat for ${tpl.id}`);
  }

  // Normalization clamps out-of-range values safely
  const norm = normalizeHookConfig({ enabled: true, durationSec: 12, markers: [9, 2, 15, 25] as [number, number, number, number], fontSize: 99 });
  assert.ok(norm);
  assert.equal(norm.fontSize, 1.6);
  assert.ok(norm.markers[0] < norm.markers[1] && norm.markers[1] < norm.markers[2] && norm.markers[2] < norm.markers[3]);
});

test('canvasEffects2026 & regression: 20 unique FX, cache invalidation, legacy project migration, 40+42 templates preserved', () => {
  assert.equal(ADVANCED_2026_EFFECT_LIST.length, 20);
  const uniqueKeys = new Set(ADVANCED_2026_EFFECT_LIST.map((f) => f.key));
  assert.equal(uniqueKeys.size, 20);

  const proj = createNewProject('Hook FX Test');
  proj.background.mode = 'solid';
  proj.effects = {
    ...proj.effects,
    movingBg: false,
    smoothZoom: false,
    gradientAnimation: false,
    cameraShake: false,
    parallax3d: false,
  };
  assert.equal(hasAny2026Effect(proj.effects), false);
  assert.equal(canUseStaticBackgroundCache(proj), true);

  // Enabling hook or any 2026 FX invalidates static background cache
  assert.equal(canUseStaticBackgroundCache({ ...proj, hookConfig: createDefaultHookConfig('desh-bhakti', true) }), false);
  assert.equal(hasAny2026Effect({ ...proj.effects, volumetricGodRays: true }), true);
  assert.equal(canUseStaticBackgroundCache({ ...proj, effects: { ...proj.effects, neonLightTunnel: true } }), false);

  // Legacy migration leaves hookConfig & layers undefined when absent, normalizes when present
  const legacy = normalizeProject({ id: 'old-1', name: 'Old Project' });
  assert.equal(legacy.hookConfig, undefined);
  assert.equal(legacy.layers, undefined);
  const modern = normalizeProject({
    id: 'new-1',
    name: 'Modern Project',
    hookConfig: createDefaultHookConfig('rajasthani', true),
    layers: createDefaultLayers(30),
  });
  assert.equal(modern.hookConfig?.categoryStyle, 'rajasthani');
  assert.equal(modern.layers?.length, 9);

  // Zero collisions across 40 existing + 42 Instagram 2026 templates
  assert.equal(STUDIO_TEMPLATES.length, 40);
  assert.equal(INSTAGRAM_2026_TEMPLATES.length, 42);
  const allIds = new Set([...STUDIO_TEMPLATES.map((t) => t.id), ...INSTAGRAM_2026_TEMPLATES.map((t) => t.id)]);
  assert.equal(allIds.size, 82);
});

test('VN-inspired Hot Templates: full category coverage, 23 text animations, 16 transitions, zero ID collisions', () => {
  assert.equal(TEXT_SLIDE_ANIMATION_OPTIONS.length, 23);
  assert.equal(new Set(TEXT_SLIDE_ANIMATION_OPTIONS.map((a) => a.id)).size, 23);
  assert.equal(SLIDE_TRANSITION_OPTIONS.length, 16);
  assert.equal(new Set(SLIDE_TRANSITION_OPTIONS.map((t) => t.id)).size, 16);

  // Every non-"All" category has at least 1 original template
  const missingCats = HOT_TEMPLATE_CATEGORIES.filter(
    (cat) => cat !== 'All Hot Templates' && !HOT_SLIDE_TEMPLATES.some((t) => t.categories.includes(cat)),
  );
  assert.deepEqual(missingCats, [], `missing hot template categories: ${missingCats.join(', ')}`);

  // Zero ID collisions across all 3 template collections
  const combined = new Set([
    ...STUDIO_TEMPLATES.map((t) => t.id),
    ...INSTAGRAM_2026_TEMPLATES.map((t) => t.id),
    ...HOT_SLIDE_TEMPLATES.map((t) => t.id),
  ]);
  assert.equal(combined.size, STUDIO_TEMPLATES.length + INSTAGRAM_2026_TEMPLATES.length + HOT_SLIDE_TEMPLATES.length);

  // Motion transforms produce valid finite values
  for (const m of ['none', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'rotate', 'parallax', 'ken-burns'] as const) {
    const res = computeSlideMotion(m, 0.5, 1, 0.3);
    assert.ok(Number.isFinite(res.zoom) && res.zoom >= 1);
  }
});

test('slideUtils & slideRenderer: 1-20 slide limits, reorder, duplicate, delete, beat-sync, transitions & storage sanitization', () => {
  const sampleTpl = HOT_SLIDE_TEMPLATES[0];
  const cfg = createSlideShowFromTemplate(sampleTpl);
  assert.equal(cfg.enabled, true);
  assert.ok(cfg.slides.length >= 2);
  assert.ok(getSlideShowTotalDuration(cfg) > 0);

  // Cache invalidated when slideShowConfig is active
  const proj = createNewProject('Slide Test');
  proj.background.mode = 'solid';
  proj.effects = {
    ...proj.effects,
    movingBg: false,
    smoothZoom: false,
    gradientAnimation: false,
    cameraShake: false,
    parallax3d: false,
  };
  assert.equal(canUseStaticBackgroundCache({ ...proj, slideShowConfig: cfg }), false);

  // Active slide & transition lookup
  const s0 = findActiveSlide(cfg, 0.2);
  assert.equal(s0?.activeIndex, 0);
  const s1Trans = findActiveSlide(cfg, cfg.slides[0].duration + 0.1);
  assert.equal(s1Trans?.activeIndex, 1);
  assert.equal(s1Trans?.isTransitioning, true);

  // Reorder, duplicate up to MAX_SLIDE_ITEMS=20, delete down to min 1
  const swapped = reorderSlides(cfg.slides, 0, 1);
  assert.equal(swapped[1].id, cfg.slides[0].id);

  let grown = [...cfg.slides];
  for (let i = 0; i < 25; i++) {
    grown = duplicateSlide(grown, grown[0].id);
  }
  assert.equal(grown.length, MAX_SLIDE_ITEMS);

  let shrunk = [...cfg.slides];
  for (let i = 0; i < 10; i++) {
    shrunk = deleteSlide(shrunk, shrunk[0].id);
  }
  assert.equal(shrunk.length, 1);

  // Beat sync updates all slide durations uniformly
  const synced = applyBeatSyncTiming(cfg.slides, 120, 4);
  assert.equal(synced[0].duration, 2);
  assert.equal(synced[0].textLayers[0].endTime, 2);

  // Auto-fill fills placeholders first and caps at 20
  const filled = autoBuildSlideshowFromFiles(cfg.slides, [
    { fileName: 'a.jpg', mediaKey: 'product:a', previewUrl: 'blob:http://local/a', mediaType: 'image' },
    { fileName: 'b.mp4', mediaKey: 'product:b', previewUrl: 'blob:http://local/b', mediaType: 'video' },
  ]);
  assert.equal(filled[0].mediaType, 'image');
  assert.equal(filled[1].mediaType, 'video');

  // Sanitization strips ephemeral blob URLs while keeping mediaKey
  const sanitized = sanitizeSlideShowForStorage({ ...cfg, slides: filled });
  assert.equal(sanitized?.slides[0].previewUrl, null);
  assert.equal(sanitized?.slides[0].mediaKey, 'product:a');
});

test('affiliateTemplates: 15 unique business templates, 11 icon niches, 7 CTA presets, zero ID collisions across all 136 templates', () => {
  assert.equal(AFFILIATE_BUSINESS_TEMPLATES.length, 15);
  assert.equal(AFFILIATE_ICON_CATEGORIES.length, 11);
  assert.equal(AFFILIATE_CTA_PRESETS.length, 7);

  // Check all 11 icon libraries are populated with non-empty options
  for (const cat of AFFILIATE_ICON_CATEGORIES) {
    assert.ok(AFFILIATE_ICON_LIBRARY[cat].length >= 4, `Expected >=4 icons in ${cat}`);
  }

  // Zero ID collisions across YouTube (40) + Instagram (42) + Hot (39) + Affiliate (15) = 136
  const allIds = [
    ...STUDIO_TEMPLATES.map((t) => t.id),
    ...INSTAGRAM_2026_TEMPLATES.map((t) => t.id),
    ...HOT_SLIDE_TEMPLATES.map((t) => t.id),
    ...AFFILIATE_BUSINESS_TEMPLATES.map((t) => t.id),
  ];
  assert.equal(new Set(allIds).size, allIds.length);
  assert.equal(new Set(AFFILIATE_BUSINESS_TEMPLATES.map((t) => t.layoutKind)).size, 15);

  // Switching templates preserves user photos, pricing, brand, CTA, link, caption, tags, hashtags, disclosure
  const proj = createAffiliateProject('My Watch Ad');
  const orig = proj.affiliateConfig!;
  const customized = {
    ...orig,
    brandName: 'SAINI STORE',
    productName: 'Classic Chrono Watch',
    price: '₹1,299',
    mrp: '₹2,999',
    discountBadge: '56% OFF',
    ctaText: 'BUY NOW',
    affiliateLink: 'https://example.com/watch?ref=123',
    caption: 'Check out this sleek dial!',
    tags: 'watch, men, gift',
    hashtags: '#Watch #Deal',
    includeDisclosure: true,
    disclosureText: 'Affiliate link (#ad).',
    photos: [
      {
        id: 'p1',
        fileName: 'watch-1.png',
        mediaKey: 'product:p1',
        previewUrl: 'blob:http://local/1',
        duration: 4,
        motion: 'zoom-in' as const,
        fit: 'contain' as const,
        cropX: 10,
        cropY: -5,
        rotation: 2,
      },
    ],
  };

  const luxury = getAffiliateTemplateById('aff-luxury-showcase')!;
  const applied1 = applyAffiliateTemplatePreservingDetails(customized, luxury);
  assert.equal(applied1.templateId, 'aff-luxury-showcase');
  assert.equal(applied1.productName, 'Classic Chrono Watch');
  assert.equal(applied1.brandName, 'SAINI STORE');
  assert.equal(applied1.price, '₹1,299');
  assert.equal(applied1.mrp, '₹2,999');
  assert.equal(applied1.discountBadge, '56% OFF');
  assert.equal(applied1.ctaText, 'BUY NOW');
  assert.equal(applied1.affiliateLink, 'https://example.com/watch?ref=123');
  assert.equal(applied1.caption, 'Check out this sleek dial!');
  assert.equal(applied1.photos.length, 1);
  assert.equal(applied1.photos[0].fit, 'contain');

  const flash = getAffiliateTemplateById('aff-flash-sale')!;
  const applied2 = applyAffiliateTemplatePreservingDetails(applied1, flash);
  assert.equal(applied2.templateId, 'aff-flash-sale');
  assert.equal(applied2.productName, 'Classic Chrono Watch');
  assert.equal(applied2.features?.length, applied1.features?.length);
  assert.equal(applied2.photos[0].mediaKey, 'product:p1');

  // Duration presets & active photo/scene resolvers
  for (const preset of [10, 15, 20, 30] as const) {
    const sc = createDefaultAffiliateScenes(preset);
    assert.equal(sc.length, 5);
    const total = sc.reduce((s, item) => s + item.duration, 0);
    assert.ok(Math.abs(total - preset) <= 0.5, `Preset ${preset}s sum was ${total}`);
    const active = resolveActiveAffiliateScene(sc, 0.5);
    assert.equal(active.scene?.type, 'intro');
  }

  const activePhoto = resolveActiveAffiliatePhoto(
    [
      { id: 'a', fileName: 'a.png', mediaKey: null, previewUrl: null, duration: 2, motion: 'zoom-in' },
      { id: 'b', fileName: 'b.png', mediaKey: null, previewUrl: null, duration: 3, motion: 'float' },
    ],
    2.5,
  );
  assert.equal(activePhoto.activeIdx, 1);
  assert.equal(activePhoto.prevIdx, 0);

  // Backward-compatible normalizeProject retains new fields
  const normalized = normalizeProject({
    ...proj,
    affiliateConfig: applied2,
  });
  assert.equal(normalized.affiliateConfig?.templateId, 'aff-flash-sale');
  assert.equal(normalized.affiliateConfig?.brandName, 'SAINI STORE');
  assert.equal(normalized.affiliateConfig?.scenes?.length, 5);
  assert.ok((normalized.affiliateConfig?.features?.length ?? 0) > 0);
});

test('cinematicEngine: tailored design languages across all 136 templates, Devanagari safety, and overlapping product transitions', () => {
  assert.ok(ALL_STUDIO_FONT_FAMILIES.includes('Playfair Display'));
  assert.ok(ALL_STUDIO_FONT_FAMILIES.includes('Cormorant Garamond'));
  assert.ok(ALL_STUDIO_FONT_FAMILIES.includes('Montserrat'));
  assert.ok(ALL_STUDIO_FONT_FAMILIES.includes('Rozha One'));
  assert.ok(ALL_STUDIO_FONT_FAMILIES.includes('Noto Sans Devanagari'));

  // Verify every major requested category resolves to a distinct visual design language
  assert.equal(resolveTemplateDesignLanguage('aff-luxury-showcase', 'Jewellery').mood, 'luxury');
  assert.equal(resolveTemplateDesignLanguage('aff-electronics-hud', 'Electronics').mood, 'electronics');
  assert.equal(resolveTemplateDesignLanguage('aff-fashion-editorial', 'Fashion').mood, 'fashion');
  assert.equal(resolveTemplateDesignLanguage('aff-beauty-skincare', 'Beauty').mood, 'beauty');
  assert.equal(resolveTemplateDesignLanguage('aff-food-snacks', 'Food').mood, 'food');
  assert.equal(resolveTemplateDesignLanguage('bhajan-temple-glow', 'Bhajan').mood, 'devotional');
  assert.equal(resolveTemplateDesignLanguage('rajasthani-royal-gold', 'Rajasthani Folk').mood, 'rajasthani');
  assert.equal(resolveTemplateDesignLanguage('aff-minimal-clean', 'General Shopping').isLight, true);

  // Check every preset keeps vignette/grain/flare safely bounded (no blowout or pitch black)
  for (const preset of Object.values(DESIGN_LANGUAGE_PRESETS)) {
    assert.ok(preset.vignetteStrength >= 0 && preset.vignetteStrength <= 0.65);
    assert.ok(preset.grainStrength >= 0 && preset.grainStrength <= 0.08);
    assert.ok(preset.lensFlareAlpha >= 0 && preset.lensFlareAlpha <= 0.55);
    assert.ok(preset.lineHeight >= 1.15 && preset.lineHeight <= 1.5);
  }

  // Verify EVERY one of the 136 templates resolves cleanly
  const allTemplates = [
    ...STUDIO_TEMPLATES,
    ...INSTAGRAM_2026_TEMPLATES,
    ...HOT_SLIDE_TEMPLATES,
    ...AFFILIATE_BUSINESS_TEMPLATES,
  ];
  assert.equal(allTemplates.length, 136);
  for (const tpl of allTemplates) {
    const lang = resolveTemplateDesignLanguage(tpl.id, (tpl as { category?: string }).category);
    assert.ok(lang.titleFont.length > 0);
    assert.ok(lang.bodyFont.length > 0);
  }

  // Verify affiliate photo switcher produces genuine overlapping transition window (no hard cut)
  const twoPhotos = [
    { id: 'p1', fileName: '1.png', mediaKey: null, previewUrl: null, duration: 3, motion: 'zoom-in' as const },
    { id: 'p2', fileName: '2.png', mediaKey: null, previewUrl: null, duration: 3, motion: 'float' as const },
  ];
  const midTrans = resolveActiveAffiliatePhoto(twoPhotos, 3.2);
  assert.equal(midTrans.activeIdx, 1);
  assert.equal(midTrans.prevIdx, 0);
  assert.equal(midTrans.isTransitioning, true);
  assert.ok(midTrans.transitionProgress > 0 && midTrans.transitionProgress < 1);
});

test('longVideoExport: 10-song bundle durations, mixed sample rates, segmentation, realistic RAM, presets, and error classification', () => {
  // 1. All 4 required export presets exist and have valid specs
  assert.equal(LONG_VIDEO_EXPORT_PRESETS.length, 4);
  const presetLabels = LONG_VIDEO_EXPORT_PRESETS.map((p) => p.label);
  assert.ok(presetLabels.includes('480p Low Memory'));
  assert.ok(presetLabels.includes('720p Recommended'));
  assert.ok(presetLabels.includes('1080p High Quality'));
  assert.ok(presetLabels.includes('1080p Long Video / Optimized'));

  // 2. Verify realistic peak working-set RAM (NOT inflated 6+ GB linear formula!) across 10, 15, 20, 30, 45, 60 min
  const testDurationsMin = [10, 15, 20, 30, 45, 60];
  for (const mins of testDurationsMin) {
    const durSec = mins * 60;
    const plan720 = buildExportPlan('landscape', 24, durSec, '720p', 'balanced', {
      targetVideoKbps: 1200,
      targetAudioKbps: 160,
      deviceMemoryGb: 8,
    });
    const plan1080Opt = buildExportPlan('landscape', 24, durSec, '1080p', 'balanced', {
      targetVideoKbps: 1350,
      targetAudioKbps: 160,
      deviceMemoryGb: 8,
    });
    const plan1080Hq = buildExportPlan('landscape', 30, durSec, '1080p', 'high', {
      deviceMemoryGb: 8,
    });

    // Peak working-set RAM must remain bounded under 550 MB per active segment (never 6 GB!)
    assert.ok(plan720.estimatedMemoryBytes < 450 * 1024 * 1024, `${mins}m 720p RAM too high`);
    assert.ok(plan1080Opt.estimatedMemoryBytes < 450 * 1024 * 1024, `${mins}m 1080p Opt RAM too high`);
    assert.ok(plan1080Hq.estimatedMemoryBytes < 550 * 1024 * 1024, `${mins}m 1080p HQ RAM too high`);

    // Exact gapless frame alignment across all segments
    const sumFrames = plan1080Opt.segments.reduce((s, seg) => s + seg.frameCount, 0);
    assert.equal(sumFrames, plan1080Opt.totalFrames);
    for (let i = 0; i < plan1080Opt.segments.length; i++) {
      const seg = plan1080Opt.segments[i];
      if (i === 0) {
        assert.equal(seg.startFrame, 0);
        assert.equal(seg.startSec, 0);
      } else {
        const prev = plan1080Opt.segments[i - 1];
        assert.equal(seg.startFrame, prev.endFrame);
        assert.equal(seg.startSec, prev.endSec);
      }
    }
    const lastSeg = plan1080Opt.segments[plan1080Opt.segments.length - 1];
    assert.equal(lastSeg.endFrame, plan1080Opt.totalFrames);
    assert.ok(Math.abs(lastSeg.endSec - durSec) < 0.05);
  }

  // Verify 45-minute 10-song bundle preset & auto-merge decision
  assert.equal(getRecommendedPresetId(2700, 8), 'recommended-720p');
  assert.equal(getRecommendedPresetId(2700, 4), 'low-mem-480p');
  assert.equal(getRecommendedPresetId(900, 8), 'long-1080p');
  const plan45Min720 = buildExportPlan('landscape', 24, 2700, '720p', 'balanced', {
    targetVideoKbps: 1200,
    targetAudioKbps: 160,
    deviceMemoryGb: 8,
  });
  assert.equal(plan45Min720.segmentDurationSec, 360);
  assert.equal(plan45Min720.totalSegments, 8);
  assert.equal(plan45Min720.allSegmentsUnderTenMin, true);
  assert.equal(plan45Min720.canAutoMergeInBrowser, true);

  const plan45Min1080Opt = buildExportPlan('landscape', 24, 2700, '1080p', 'balanced', {
    targetVideoKbps: 1350,
    targetAudioKbps: 160,
    deviceMemoryGb: 8,
  });
  assert.equal(plan45Min1080Opt.segmentDurationSec, 300);
  assert.equal(plan45Min1080Opt.totalSegments, 9);
  assert.equal(plan45Min1080Opt.allSegmentsUnderTenMin, true);
  assert.equal(plan45Min1080Opt.canAutoMergeInBrowser, true);

  // 3. Concat list & numbered segment filename formatting
  const seg0 = generateSegmentFileName('jukebox_10_songs', 1920, 1080, 0, 15);
  const seg14 = generateSegmentFileName('jukebox_10_songs', 1920, 1080, 14, 15);
  assert.equal(seg0, 'jukebox_10_songs_part_01_of_15_1920x1080.mp4');
  assert.equal(seg14, 'jukebox_10_songs_part_15_of_15_1920x1080.mp4');
  const concatTxt = buildConcatListFile(['seg_000.mp4', 'seg_001.mp4', 'seg_002.mp4']);
  assert.equal(concatTxt, "file 'seg_000.mp4'\nfile 'seg_001.mp4'\nfile 'seg_002.mp4'");

  // 4. Simulate a real 10-song bundle with different durations & mixed sample rates (44100/48000/22050)
  // Using fast low-rate scaled buffers in Node to verify exact combined duration & zero truncation/skipping
  const rates = [400, 500, 440, 400, 300, 500, 440, 400, 300, 500];
  const durations = [1.8, 2.4, 2.1, 3.0, 1.5, 2.7, 2.2, 2.9, 1.6, 2.5]; // 10 distinct songs = 22.7s total
  const targetRate = 400;
  const expectedGaplessSum = durations.reduce((a, b) => a + b, 0);

  const songInputs = durations.map((dur, idx) => {
    const sr = rates[idx];
    const len = Math.round(dur * sr);
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      // Unique tone frequency per song so we can confirm every track is present in order
      const amp = Math.sin((2 * Math.PI * (2 + idx) * i) / sr) * 0.45;
      left[i] = amp;
      right[i] = amp;
    }
    return {
      pcm: { left, right, sampleRate: sr, duration: dur },
      trimStart: 0,
      trimEnd: dur,
      volume: 1,
      fadeIn: 0.05,
      fadeOut: 0.05,
    };
  });

  const gapless = concatenateBundlePcm(songInputs, 0, targetRate);
  assert.ok(Math.abs(gapless.duration - expectedGaplessSum) < 0.05);

  const crossfaded = concatenateBundlePcm(songInputs, 0.2, targetRate);
  const expectedCrossfadeSum = expectedGaplessSum - 9 * 0.2;
  assert.ok(Math.abs(crossfaded.duration - expectedCrossfadeSum) < 0.08);

  // Confirm mixMultiTrackPcm no longer silently truncates at 1800s (30 min)!
  const tinyPcm = {
    left: new Float32Array(100),
    right: new Float32Array(100),
    sampleRate: 10,
    duration: 10,
  };
  const longMixCheck = mixMultiTrackPcm(
    [
      {
        pcm: tinyPcm,
        volume: 1,
        muted: false,
        startTime: 2400, // 40 min mark — previously truncated at 1800s!
        endTime: 2405,
        trimStart: 0,
        trimEnd: 5,
        fadeIn: 0,
        fadeOut: 0,
        loop: false,
      },
    ],
    10,
  );
  assert.equal(longMixCheck.duration, 2405);

  // 5. Verify all 5 error classification buckets + unknown
  assert.equal(classifyExportError(new RangeError('Array buffer allocation failed')).kind, 'insufficient-memory');
  assert.equal(classifyExportError(new Error('WebCodecs AVC codec not supported')).kind, 'unsupported-format');
  assert.equal(classifyExportError(new Error('Audio decoding failed for song.mp3')).kind, 'audio-decode');
  assert.equal(classifyExportError(new Error('VideoEncoder encoding failed')).kind, 'video-encode');
  assert.equal(classifyExportError(new Error('Segment merge failed with exit code 1')).kind, 'segment-merge');
  assert.equal(classifyExportError(new Error('Something unexpected')).kind, 'unknown');

  // 6. Verify single-segment short plan matches directly
  const shortSegs = buildExportSegments(120, 24, 300);
  assert.equal(shortSegs.length, 1);
  assert.equal(shortSegs[0].frameCount, 2880);
});

test('smart long video export: 53:45 (3225s), <10m, >60m (75m/50 songs), 5-8 min chunking, boundary snapping & desktop merge helpers', async () => {
  // 1. Variable-length song limit is raised far above 10 songs
  assert.ok(MAX_BUNDLE_SONGS >= 50);

  // 2. All default presets use 5–8 min segments strictly below 10 min (600s)
  for (const preset of LONG_VIDEO_EXPORT_PRESETS) {
    assert.ok(
      preset.segmentDurationSec >= 300 && preset.segmentDurationSec <= 480,
      `Preset ${preset.id} default segment ${preset.segmentDurationSec}s must be 5–8 min`,
    );
    assert.ok(preset.segmentDurationSec <= MAX_SAFE_SEGMENT_SEC);
  }

  // 3. Exact 53:45 (3,225s) 10-song project across 480p, 720p, 1080p Opt & 1080p HQ
  const dur5345 = 53 * 60 + 45; // 3225s
  const songDurations10 = [312, 338, 294, 345, 301, 326, 319, 340, 328, 322]; // exact sum = 3225s
  const boundaries10 = computeBundleSongBoundaries(
    songDurations10.map((d) => ({ duration: d })),
    0,
  );
  assert.equal(boundaries10.length, 9);
  assert.equal(boundaries10[0], 312);

  for (const cfg of [
    { name: '480p Eco', res: '480p' as const, fps: 24 as const, q: 'small' as const, kbps: 420, akbps: 128, expW: 854, expH: 480 },
    { name: '720p Rec', res: '720p' as const, fps: 24 as const, q: 'balanced' as const, kbps: 1200, akbps: 160, expW: 1280, expH: 720 },
    { name: '1080p Opt', res: '1080p' as const, fps: 24 as const, q: 'balanced' as const, kbps: 1350, akbps: 160, expW: 1920, expH: 1080 },
    { name: '1080p HQ', res: '1080p' as const, fps: 30 as const, q: 'high' as const, kbps: 4400, akbps: 256, expW: 1920, expH: 1080 },
  ]) {
    const plan = buildExportPlan('landscape', cfg.fps, dur5345, cfg.res, cfg.q, {
      targetVideoKbps: cfg.kbps,
      targetAudioKbps: cfg.akbps,
      preferredSplitPointsSec: boundaries10,
      deviceMemoryGb: 8,
    });

    // Never silently lower user-selected resolution
    assert.equal(plan.resolution, cfg.res, `${cfg.name} resolution changed silently!`);
    assert.equal(plan.width, cfg.expW);
    assert.equal(plan.height, cfg.expH);

    // Every segment strictly under 10 minutes
    assert.equal(plan.allSegmentsUnderTenMin, true);
    for (const seg of plan.segments) {
      assert.ok(seg.durationSec > 0 && seg.durationSec <= MAX_SAFE_SEGMENT_SEC, `${cfg.name} seg exceeded 9 min`);
      assert.ok(seg.durationSec < 600);
    }

    // Gapless frame continuity & exact final duration
    assert.equal(plan.segments[0].startFrame, 0);
    for (let i = 1; i < plan.segments.length; i++) {
      assert.equal(plan.segments[i].startFrame, plan.segments[i - 1].endFrame);
      assert.equal(plan.segments[i].startSec, plan.segments[i - 1].endSec);
    }
    const totalFramesSum = plan.segments.reduce((s, seg) => s + seg.frameCount, 0);
    assert.equal(totalFramesSum, plan.totalFrames);
    assert.ok(Math.abs(plan.segments[plan.segments.length - 1].endSec - dur5345) < 0.05);

    // Bounded peak RAM per active segment (never 6 GB!)
    assert.ok(plan.estimatedMemoryBytes < 600 * 1024 * 1024, `${cfg.name} RAM exceeded 600 MB`);
  }

  // Verify smart boundary snapping hit song transitions instead of slicing mid-song
  const snapped1080 = buildExportPlan('landscape', 24, dur5345, '1080p', 'balanced', {
    targetVideoKbps: 1350,
    targetAudioKbps: 160,
    preferredSplitPointsSec: boundaries10,
    deviceMemoryGb: 8,
  });
  assert.ok(boundaries10.includes(Math.round(snapped1080.segments[0].endSec)));

  // 4. Short video (<10 min, 4:30 = 270s) uses single-segment fast path
  const shortPlan = buildExportPlan('landscape', 30, 270, '1080p', 'high', { deviceMemoryGb: 8 });
  assert.equal(shortPlan.totalSegments, 1);
  assert.equal(shortPlan.mergeStrategy, 'single-segment');
  assert.equal(shortPlan.allSegmentsUnderTenMin, true);

  // 5. >60-minute project (75:00 = 4,500s / 20 songs & 50-song bundle math)
  const dur75 = 75 * 60; // 4500s
  const plan75Hq = buildExportPlan('landscape', 30, dur75, '1080p', 'high', { deviceMemoryGb: 8 });
  assert.equal(plan75Hq.resolution, '1080p'); // never downgraded
  assert.equal(plan75Hq.allSegmentsUnderTenMin, true);
  assert.equal(plan75Hq.mergeStrategy, 'segmented-desktop-merge');
  assert.equal(plan75Hq.canAutoMergeInBrowser, false);
  assert.ok(plan75Hq.memoryWarning !== null);

  const songs50 = Array.from({ length: 50 }, (_, i) => ({ duration: 150 + (i % 5) * 10 }));
  const boundaries50 = computeBundleSongBoundaries(songs50, 2.0);
  assert.equal(boundaries50.length, 49);
  for (let i = 1; i < boundaries50.length; i++) {
    assert.ok(boundaries50[i] > boundaries50[i - 1]);
  }

  // Verify mixMultiTrackPcm no longer truncates at 60 minutes (3600s)
  const tiny = {
    left: new Float32Array(20),
    right: new Float32Array(20),
    sampleRate: 10,
    duration: 2,
  };
  const mixOver60m = mixMultiTrackPcm(
    [
      {
        pcm: tiny,
        volume: 1,
        muted: false,
        startTime: 4498,
        endTime: 4500,
        trimStart: 0,
        trimEnd: 2,
        fadeIn: 0,
        fadeOut: 0,
        loop: false,
      },
    ],
    10,
  );
  assert.equal(mixOver60m.duration, 4500);

  // 6. Desktop lossless merge helpers (concat_list.txt, FFmpeg CLI, .bat, .sh)
  const helpers = buildDesktopMergeHelpers(
    ['jukebox_part_01_of_03_1920x1080.mp4', "it's_part_02.mp4", 'jukebox_part_03_of_03_1920x1080.mp4'],
    'My Jukebox 53:45.mp4',
  );
  assert.ok(helpers.concatListText.includes("file 'jukebox_part_01_of_03_1920x1080.mp4'"));
  assert.ok(helpers.concatListText.includes("it'\\''s_part_02.mp4"));
  assert.ok(helpers.ffmpegCommand.includes('-f concat -safe 0 -i concat_list.txt -c copy'));
  assert.ok(helpers.ffmpegCommand.includes('-movflags +faststart'));
  assert.ok(helpers.windowsBatScript.includes('@echo off'));
  assert.ok(helpers.unixShScript.startsWith('#!/usr/bin/env bash'));

  // 7. SegmentRenderError carries failedSegmentIndex + exact range
  const segErr = new SegmentRenderError('boom', 3, 900, 1200);
  assert.equal(segErr.failedSegmentIndex, 3);
  assert.equal(segErr.segmentStartSec, 900);
  assert.equal(segErr.segmentEndSec, 1200);

  // 8. Export rejects corrupted / zero-length audio buffer cleanly
  const origDoc = globalThis.document;
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({ getContext: () => ({}) }),
  };
  try {
    const controller = new AbortController();
    const proj = createNewProject('Invalid Audio');
    const badBuf = {
      sampleRate: 44100,
      length: 0,
      numberOfChannels: 2,
      duration: 0,
      getChannelData: () => new Float32Array(0),
    } as unknown as AudioBuffer;
    await assert.rejects(
      () =>
        exportProjectToMp4({
          project: proj,
          audioBuffer: badBuf,
          format: 'landscape',
          resolution: '720p',
          fps: 24,
          quality: 'balanced',
          signal: controller.signal,
          onProgress: () => undefined,
        }),
      /Invalid or corrupted audio buffer/i,
    );
  } finally {
    (globalThis as unknown as { document: unknown }).document = origDoc;
  }
});

test('Professional Reel Design System: 15 distinct Affiliate layouts, 7 light themes, 3-tier effect caps, safe logo & Devanagari text wrap', () => {
  // 1. All 15 Affiliate business templates preserved with unique IDs & recommendedEffectLevel
  assert.equal(AFFILIATE_BUSINESS_TEMPLATES.length, 15);
  const uniqueIds = new Set(AFFILIATE_BUSINESS_TEMPLATES.map((t) => t.id));
  assert.equal(uniqueIds.size, 15);

  const lightCount = AFFILIATE_BUSINESS_TEMPLATES.filter((t) => isAffiliateLightTemplate(t)).length;
  assert.ok(lightCount >= 7, `Expected >=7 bright/light commercial themes, got ${lightCount}`);

  const geometrySignatures = new Set<string>();
  const palettes = new Set<string>();
  for (const tpl of AFFILIATE_BUSINESS_TEMPLATES) {
    assert.ok(
      tpl.recommendedEffectLevel === 'minimal' ||
        tpl.recommendedEffectLevel === 'professional' ||
        tpl.recommendedEffectLevel === 'cinematic',
      `Template ${tpl.id} must have a valid recommendedEffectLevel`,
    );
    assert.ok(Boolean(tpl.compositionStyle && tpl.compositionStyle.length > 0));
    const layout = computeAffiliateLayout(tpl, 1080, 1920, 1);
    assert.ok(layout.card.w > 200 && layout.card.h > 200, `Hero photo box too small for ${tpl.id}`);
    assert.ok(layout.ctaY + layout.ctaH <= 1920, `CTA overflows frame on ${tpl.id}`);
    assert.ok(layout.disclosureY <= 1920, `Disclosure overflows frame on ${tpl.id}`);
    geometrySignatures.add(
      `${Math.round(layout.card.x)}:${Math.round(layout.card.y)}:${Math.round(layout.card.w)}:${Math.round(layout.card.h)}:${layout.priceLayout}:${layout.headerAlign}`,
    );
    palettes.add(tpl.palette.join('|'));
  }
  // Ensure templates are genuinely distinct in composition & palette
  assert.ok(geometrySignatures.size >= 10, `Expected diverse hero geometries, got ${geometrySignatures.size}`);
  assert.equal(palettes.size, 15, 'Every Affiliate template must have a distinct primary palette + accent');

  // 2. 3-tier Effect Levels enforce hard caps against distracting effects
  assert.deepEqual(Object.keys(EFFECT_LEVEL_PROFILES).sort(), ['cinematic', 'minimal', 'professional']);
  const noisyFx = {
    bgMode: 'template' as const,
    bgColor1: '#000000',
    bgColor2: '#111111',
    intensity: 1.5,
    spotlight: true,
    zoom3d: true,
    floatMotion: true,
    parallax: true,
    studioShadow: true,
    glassReflection: true,
    neonEdge: true,
    goldenSweep: true,
    volumetricRays: true,
    particleBurst: true,
    liquidBg: true,
    revealMask: false,
    cameraPush: true,
    glowBloom: true,
    featureIconReveal: true,
    collageTransition: false,
  };
  const minimalOut = resolveAffiliateEffectsForLevel(noisyFx, 'minimal');
  assert.equal(minimalOut.particleBurst, false);
  assert.equal(minimalOut.volumetricRays, false);
  assert.equal(minimalOut.glowBloom, false);
  assert.equal(minimalOut.neonEdge, false);
  assert.equal(minimalOut.liquidBg, false);
  assert.equal(minimalOut.goldenSweep, false);
  assert.equal(minimalOut.spotlight, false);
  assert.ok(minimalOut.intensity <= EFFECT_LEVEL_PROFILES.minimal.maxMotionIntensity);

  const proOut = resolveAffiliateEffectsForLevel(noisyFx, 'professional');
  assert.equal(proOut.particleBurst, false);
  assert.equal(proOut.volumetricRays, false);
  assert.equal(proOut.glowBloom, false);
  assert.equal(proOut.neonEdge, false);
  assert.equal(proOut.liquidBg, false);
  assert.equal(proOut.goldenSweep, true);

  const cineOut = resolveAffiliateEffectsForLevel(noisyFx, 'cinematic');
  assert.equal(cineOut.particleBurst, true);
  assert.equal(cineOut.volumetricRays, true);
  assert.equal(cineOut.glowBloom, true);
  assert.equal(resolveEffectiveEffectLevel(undefined, 'minimal'), 'minimal');
  assert.equal(resolveEffectiveEffectLevel('cinematic', 'minimal'), 'cinematic');

  // 3. Contrast ink returns dark ink on bright amber/white and light ink on dark navy/crimson
  assert.equal(getContrastInk('#FDE68A'), '#111827');
  assert.equal(getContrastInk('#FFFFFF'), '#111827');
  assert.equal(getContrastInk('#0F172A'), '#FFFFFF');
  assert.equal(getContrastInk('#DC2626'), '#FFFFFF');

  // 4. Safe logo bounds preserve aspect ratio & stay inside canvas safe areas
  const rect = computeSafeLogoRect(1200, 400, 1080, 1920, 'top-right', 18, 24, 1);
  assert.ok(Math.abs(rect.w / rect.h - 3) < 0.01, 'Logo aspect ratio must be preserved');
  assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= 1080 && rect.y + rect.h <= 1920);

  // 5. All 10 Category Design Identities resolve distinctly
  assert.equal(Object.keys(CATEGORY_DESIGN_IDENTITIES).length, 10);
  assert.equal(resolveCategoryDesignIdentity('yt-minimal-studio', 'youtube', 'music-video').key, 'youtube-music');
  assert.equal(resolveCategoryDesignIdentity('bhajan-aarti', 'devotional', 'music-video').key, 'devotional-bhajan');
  assert.equal(resolveCategoryDesignIdentity('hindi-romantic-night', 'hindi', 'music-video').key, 'hindi-songs');
  assert.equal(resolveCategoryDesignIdentity('rajasthani-thar-gold', 'folk', 'music-video').key, 'rajasthani-songs');
  assert.equal(resolveCategoryDesignIdentity('shayari-01', 'shayari', 'shayari-reel').key, 'shayari-reels');
  assert.equal(resolveCategoryDesignIdentity('cyber-neon-2026', 'instagram', 'music-video').key, 'instagram-2026');
  assert.equal(resolveCategoryDesignIdentity('hot-magazine-cover', 'editorial', 'music-video').key, 'hot-templates');
  assert.equal(resolveCategoryDesignIdentity('aff-minimal-clean', 'business', 'affiliate-reel').key, 'business-product');
  assert.equal(resolveCategoryDesignIdentity('polaroid-memories', 'slideshow', 'music-video').key, 'photo-slideshow');
  assert.equal(resolveCategoryDesignIdentity('travel-vlog-coast', 'travel', 'music-video').key, 'travel-lifestyle');

  // 6. Devanagari + English text wrap stays within maxLines and appends ellipsis when clipped
  const fakeCtx = {
    measureText: (s: string) => ({ width: Array.from(s).length * 10 }),
  } as unknown as CanvasRenderingContext2D;
  const wrapped = fitMultilineTextInBox(fakeCtx, 'प्रीमियम कॉटन कुर्ता सेट फेस्टिव कलेक्शन सीमित ऑफर', 160, 2);
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped[1].endsWith('…'));

  // 7. Preserving product fields when applying any redesigned template
  const preserved = applyAffiliateTemplatePreservingDetails(
    {
      templateId: 'aff-minimal-clean',
      title: 'My Custom Title',
      productName: 'Premium Silk Saree',
      brandName: 'SAINIWALAA',
      price: '₹1,499',
      mrp: '₹2,999',
      discountBadge: '50% OFF',
      offerText: 'Limited stock',
      ctaEnabled: true,
      ctaText: 'ORDER NOW',
      ctaAnimation: 'pulse',
      ctaKeywords: ['ORDER'],
      affiliateLink: 'https://example.com/item',
      caption: 'Handcrafted silk',
      hashtags: '#silk',
      tags: 'silk',
      includeDisclosure: true,
      disclosureText: 'Affiliate link.',
      accentColor: '#F59E0B',
      badgeColor: '#F59E0B',
      showSafeZoneGuides: false,
      photos: [],
    },
    AFFILIATE_BUSINESS_TEMPLATES[0],
  );
  assert.equal(preserved.productName, 'Premium Silk Saree');
  assert.equal(preserved.price, '₹1,499');
  assert.equal(preserved.affiliateLink, 'https://example.com/item');
  assert.equal(preserved.effectLevel, AFFILIATE_BUSINESS_TEMPLATES[0].recommendedEffectLevel);
});

test('Instagram Publishing Audit & Reels MP4 Validator stay truthful and accurate', () => {
  assert.equal(INSTAGRAM_FEATURE_AUDIT.length, 7);
  assert.deepEqual(INSTAGRAM_FEATURE_AUDIT.map((i) => i.code), ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.equal(INSTAGRAM_WORKFLOW_STEPS.length, 8);
  assert.ok(INSTAGRAM_PREREQUISITES.length >= 5);

  // None of the blocked features falsely claim "Fully implemented"
  const publishingRows = INSTAGRAM_FEATURE_AUDIT.filter((i) => ['A', 'D', 'E', 'F', 'G'].includes(i.code));
  for (const row of publishingRows) {
    assert.notEqual(row.status, 'Fully implemented');
  }

  // Validator accepts proper 9:16 MP4 15s Reel
  const validReel = validateReelForInstagram({
    blob: new Blob([], { type: 'video/mp4' }),
    fileName: 'affiliate_reel.mp4',
    url: 'blob:demo',
    sizeBytes: 12 * 1024 * 1024,
    width: 1080,
    height: 1920,
    fps: 30,
    duration: 15,
    codecValidated: true,
    renderTimeSeconds: 4.2,
  });
  assert.equal(validReel.valid, true);
  assert.equal(validReel.warnings.length, 0);

  // Validator rejects 16:9 landscape or too-long video
  const badRatio = validateReelForInstagram({
    blob: new Blob([], { type: 'video/mp4' }),
    fileName: 'youtube_song.mp4',
    url: 'blob:demo',
    sizeBytes: 25 * 1024 * 1024,
    width: 1920,
    height: 1080,
    fps: 30,
    duration: 120,
    codecValidated: true,
    renderTimeSeconds: 8.5,
  });
  assert.equal(badRatio.valid, false);
  assert.equal(badRatio.checks.find((c) => c.label === 'Aspect Ratio')?.passed, false);
  assert.equal(badRatio.checks.find((c) => c.label === 'Reel Duration')?.passed, false);

  assert.equal(validateReelForInstagram(null).valid, false);
  assert.equal(
    formatInstagramCaption('Great deal!', '#reels', 'Affiliate link.'),
    'Great deal!\n\nAffiliate link.\n\n#reels',
  );
});

// Phase 2: ChatGPT AI Music Assistant + Smart YouTube Upload Workflow
test('AI Music Assistant generates Hindi & Rajasthani metadata across all 7 required fields', () => {
  const hindiProject = createNewProject('हिंदी गीत');
  hindiProject.textOverlay.title = 'तुम ही मेरी पहचान';
  hindiProject.textOverlay.artist = 'रोहित शर्मा';
  hindiProject.format = 'landscape';

  const hindiDraft = buildLocalMusicMetadataDraft({
    project: hindiProject,
    notes: 'हिंदी गीत प्रस्तुति',
  });
  assert.equal(hindiDraft.detectedLanguage, 'hi');
  assert.equal(detectMusicLanguage('तुम ही मेरी पहचान official release'), 'hi-en');
  assert.equal(hindiDraft.detectedGenre, 'Hindi Songs');
  assert.equal(hindiDraft.suggestedCategoryId, '10');
  assert.equal(hindiDraft.approved, false);
  assert.equal(hindiDraft.estimatedCostUsd, 0);
  assert.ok(hindiDraft.youtubeTitle.length > 0 && hindiDraft.youtubeTitle.length <= 100);
  assert.ok(hindiDraft.youtubeDescription.includes('रोहित शर्मा'));
  assert.ok(hindiDraft.youtubeTagsInput.includes('hindi'));
  assert.ok(hindiDraft.hashtagsInput.includes('#HindiSong'));
  assert.ok(hindiDraft.thumbnailText.length > 0);
  assert.ok(hindiDraft.instagramCaption.length > 0);

  const rajProject = createNewProject('Desert Folk');
  rajProject.textOverlay.title = 'केसरिया बालम पधारो';
  rajProject.activeTemplateId = 'instagram-2026-neon';
  const rajDraft = buildLocalMusicMetadataDraft({ project: rajProject });
  assert.equal(rajDraft.detectedLanguage, 'raj');
  assert.equal(rajDraft.detectedGenre, 'Rajasthani Songs');
  assert.ok(rajDraft.hashtagsInput.includes('#RajasthaniSong'));

  assert.equal(detectMusicLanguage('Kesariya Balam Padharo'), 'raj');
  assert.notEqual(detectMusicGenre('Morning Vibes', 'instagram-2026-clean'), 'Bhajan');
});

test('AI Music Assistant recognizes Bhajan and Desh Bhakti accurately without inventing credits', () => {
  const bhajanProject = createNewProject('Temple Release');
  bhajanProject.textOverlay.title = 'खाटू श्याम भजन';
  bhajanProject.textOverlay.artist = '';
  const bhajanDraft = buildLocalMusicMetadataDraft({ project: bhajanProject });
  assert.equal(bhajanDraft.detectedGenre, 'Bhajan');
  assert.equal(bhajanDraft.suggestedCategoryId, '10');
  assert.ok(bhajanDraft.hashtagsInput.includes('#Bhajan'));
  assert.ok(
    bhajanDraft.uncertainties.some((u) => u.toLowerCase().includes('singer / artist credit')),
  );
  assert.ok(bhajanDraft.youtubeDescription.includes('[Add verified singer'));

  const patrioticProject = createNewProject('Republic Day Special');
  patrioticProject.textOverlay.title = 'Vande Mataram Desh Bhakti Geet';
  patrioticProject.format = 'shorts';
  const patrioticDraft = buildLocalMusicMetadataDraft({ project: patrioticProject });
  assert.equal(patrioticDraft.detectedGenre, 'Desh Bhakti');
  assert.equal(patrioticDraft.suggestedCategoryId, '10');
  assert.ok(patrioticDraft.youtubeTitle.includes('#Shorts'));
  assert.ok(patrioticDraft.hashtagsInput.includes('#DeshBhakti'));
  assert.ok(patrioticDraft.hashtagsInput.includes('#Shorts'));
});

test('AI Music Assistant flags missing lyrics, filename guesses, and copyright confirmation honestly', () => {
  assert.equal(
    extractSongFilenameHints('01_Khatu_Shyam_Official_Audio_320kbps.mp3'),
    'Khatu Shyam',
  );

  const sparseProject = createNewProject('');
  sparseProject.textOverlay.title = '';
  sparseProject.textOverlay.artist = '';
  sparseProject.captions = [];
  sparseProject.audioMeta = {
    fileName: '02_Desh_Bhakti_Full_Song_4K.mp3',
    duration: 215,
    fileSize: 4_200_000,
    sampleRate: 44100,
    channels: 2,
    mimeType: 'audio/mpeg',
    trimStart: 0,
    trimEnd: 215,
    volume: 1,
    peaks: [],
  };

  const draft = buildLocalMusicMetadataDraft({ project: sparseProject });
  assert.ok(draft.youtubeTitle.includes('Desh Bhakti'));
  assert.ok(draft.uncertainties.some((u) => u.toLowerCase().includes('inferred from filename')));
  assert.ok(draft.uncertainties.some((u) => u.toLowerCase().includes('singer / artist')));
  assert.ok(draft.uncertainties.some((u) => /transcription|whisper/i.test(u)));
  assert.ok(draft.uncertainties.some((u) => u.toLowerCase().includes('copyright')));

  const approvedDraft = {
    ...draft,
    youtubeTitle: 'Edited Verified Title | Desh Bhakti Song',
    approved: true,
    approvedAt: new Date().toISOString(),
  };
  const copied = formatAiMetadataForCopy(approvedDraft);
  assert.ok(copied.includes('Edited Verified Title | Desh Bhakti Song'));
  assert.ok(copied.includes('Instagram Caption:'));
  assert.ok(copied.includes('Thumbnail Text:'));
});

test('Duplicate YouTube upload guard matches file name + size case-insensitively', () => {
  const history = [
    {
      id: 'yt_1',
      videoId: 'abc12345',
      videoUrl: 'https://www.youtube.com/watch?v=abc12345',
      title: 'Existing Bhajan',
      categoryId: '10',
      madeForKids: false,
      privacyStatus: 'private' as const,
      uploadedAt: '2026-12-01T10:00:00.000Z',
      fileName: 'Khatu_Shyam_1080p.mp4',
      fileSize: 15_000_000,
    },
  ];

  const dup = findDuplicateYouTubeUpload(history, 'khatu_shyam_1080p.mp4', 15_000_000);
  assert.equal(dup?.videoId, 'abc12345');
  assert.equal(findDuplicateYouTubeUpload(history, 'khatu_shyam_1080p.mp4', 15_000_001), null);
  assert.equal(findDuplicateYouTubeUpload(history, 'different_song.mp4', 15_000_000), null);
  assert.equal(findDuplicateYouTubeUpload(history, 'khatu_shyam_1080p.mp4', 0), null);
});

test('AI backend URL validation and local $0 fallback enforce security without API keys', async () => {
  assert.equal(isValidAiBackendUrl('https://api.example.com/music-assistant'), true);
  assert.equal(isValidAiBackendUrl('http://localhost:8787/api/music-assistant'), true);
  assert.equal(isValidAiBackendUrl('http://evil.example.com/api'), false);
  assert.equal(isValidAiBackendUrl('javascript:alert(1)'), false);
  assert.equal(isValidAiBackendUrl(''), false);

  const project = createNewProject('Local Draft Test');
  project.textOverlay.title = 'मेरा पहला गीत';
  const res = await requestAiMusicMetadata({ project }, { aiBackendUrl: '' });
  assert.equal(res.draft.source, 'local-analyzer');
  assert.equal(res.draft.estimatedCostUsd, 0);
  assert.ok(res.notice.includes('$0 API cost'));
});

test('OpenAI server-side scaffold enforces missing-key safety, daily quota, cost estimation, and sanitization', async () => {
  assert.equal(readOpenAiServerConfig({}), null);
  const cfg = readOpenAiServerConfig({
    OPENAI_API_KEY: 'test-placeholder-only',
    OPENAI_MODEL: 'gpt-4o-mini',
    OPENAI_DAILY_REQUEST_LIMIT: '3',
    OPENAI_MAX_OUTPUT_TOKENS: '800',
  });
  assert.ok(cfg !== null);
  assert.equal(cfg?.dailyRequestLimit, 3);
  assert.equal(cfg?.maxOutputTokens, 800);

  const cost = estimateOpenAiRequestCost('gpt-4o-mini', 1000, 500);
  assert.ok(cost > 0 && cost < 0.01);

  const caller = `unit-test-user-${Date.now()}`;
  const day = new Date('2026-12-22T00:00:00.000Z');
  assert.equal(checkAndConsumeServerDailyQuota(caller, 2, day).allowed, true);
  assert.equal(checkAndConsumeServerDailyQuota(caller, 2, day).allowed, true);
  const blocked = checkAndConsumeServerDailyQuota(caller, 2, day);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  const prompt = buildMusicAssistantSystemPrompt();
  assert.ok(prompt.includes('NEVER invent singer names'));
  assert.ok(prompt.includes('uncertainties'));

  const sanitized = sanitizePayloadForOpenAi({
    songTitle: 'x'.repeat(500),
    lyrics: 'y'.repeat(6000),
    durationSec: -5,
    format: 'shorts',
  });
  assert.equal(sanitized.songTitle?.length, 120);
  assert.equal(sanitized.lyrics?.length, 3500);
  assert.equal(sanitized.durationSec, 0);
  assert.equal(sanitized.format, 'shorts');

  await assert.rejects(() => transcribeAudioWithWhisperScaffold(), /server-side OpenAI Audio API/);
});

// =========================================================================
// GLOBAL SHORT-FORM DURATION SYSTEM (ALL REELS + YOUTUBE SHORTS)
// =========================================================================

function makeSyntheticStereoAudioBuffer(durationSec: number, sampleRate = 1000, amplitude = 0.8): AudioBuffer {
  const length = Math.round(durationSec * sampleRate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    left[i] = amplitude;
    right[i] = amplitude * 0.5;
  }
  return {
    sampleRate,
    length,
    duration: durationSec,
    numberOfChannels: 2,
    getChannelData: (ch: number) => (ch === 0 ? left : right),
    copyFromChannel: () => {
      throw new Error('not needed');
    },
    copyToChannel: () => {
      throw new Error('not needed');
    },
  } as unknown as AudioBuffer;
}

test('short-form duration presets, 90s default, 100s cap, and creator detection', () => {
  assert.deepEqual([...SHORT_FORM_DURATION_PRESETS], [15, 30, 60, 90, 100]);
  assert.equal(DEFAULT_SHORT_FORM_DURATION_SEC, 90);
  assert.equal(MAX_SHORT_FORM_DURATION_SEC, 100);
  assert.equal(normalizeShortFormPreset(undefined), 90);
  assert.equal(normalizeShortFormPreset(180), 100);
  assert.equal(clampShortFormDurationSec(258), 100);
  assert.equal(clampShortFormDurationSec(90), 90);

  // All short-form creators must be detected
  const affiliate = createAffiliateProject();
  const shayari = createShayariProject();
  const igReel = createNewProject('IG Reel');
  igReel.format = 'shorts';
  igReel.instagramStyleId = 'neon-cyber-pulse';
  const ytShorts = createNewProject('YT Shorts');
  ytShorts.format = 'shorts';
  const hotSlideReel = createNewProject('Hot Slide Reel');
  hotSlideReel.format = 'shorts';
  hotSlideReel.slideShowConfig = createSlideShowFromTemplate(HOT_SLIDE_TEMPLATES[0]);
  const hotSlideSquare = createNewProject('Hot Slide Square');
  hotSlideSquare.format = 'square';
  hotSlideSquare.slideShowConfig = createSlideShowFromTemplate(HOT_SLIDE_TEMPLATES[0]);

  for (const proj of [affiliate, shayari, igReel, ytShorts, hotSlideReel, hotSlideSquare]) {
    assert.equal(isShortFormProject(proj), true);
  }
  assert.equal(affiliate.shortFormDurationSec, 90);
  assert.equal(shayari.shortFormDurationSec, 90);

  // Default long-form landscape YouTube videos, jukeboxes & bundles MUST NOT be capped
  const ytLandscape = createNewProject('YT Landscape');
  ytLandscape.format = 'landscape';
  const jukebox = createNewProject('10 Song Rajasthani Jukebox');
  jukebox.format = 'landscape';
  jukebox.audioMeta = {
    fileName: 'bundle_10_songs.mp3',
    fileSize: 50_000_000,
    mimeType: 'audio/mpeg',
    duration: 3225, // 53:45
    sampleRate: 44100,
    channels: 2,
    trimStart: 0,
    trimEnd: 3225,
    volume: 1,
    peaks: [],
    songBoundaries: [320, 650, 980, 1300, 1620, 1950, 2280, 2600, 2910],
  };
  assert.equal(isShortFormProject(ytLandscape), false);
  assert.equal(isShortFormProject(jukebox), false);

  const resolvedLong = resolveShortFormDuration(jukebox, 3225, 'landscape');
  assert.equal(resolvedLong.isShortForm, false);
  assert.equal(resolvedLong.effectiveDurationSec, 3225);
  assert.equal(resolvedLong.audioFadeOutSec, 0);
  assert.equal(resolvedLong.hookDurationSec, 0);

  const longPlan = buildExportPlan('landscape', 30, resolvedLong.effectiveDurationSec, '1080p', 'balanced');
  assert.ok(longPlan.totalSegments >= 5, '53:45 long-form bundle must stay segmented without 100s cap');
});

test('all 5 duration presets sync Hook Intro (2-3s), scenes, and slides across every short creator', () => {
  const sampleRate = 100;
  const sourceDur = 258; // 4:18 song

  for (const preset of SHORT_FORM_DURATION_PRESETS) {
    const expectedHook = computeShortFormHookSec(preset);
    assert.ok(expectedHook >= 2 && expectedHook <= 3, `Hook must be 2–3s for ${preset}s`);

    // 1. Affiliate Product Reel
    const aff = applyShortFormDurationToProject(createAffiliateProject(), preset, sourceDur);
    assert.equal(aff.shortFormDurationSec, preset);
    assert.equal(aff.format, 'shorts');
    assert.equal(aff.audioMeta?.trimEnd, undefined); // no audioMeta yet
    assert.equal(aff.hookConfig?.enabled, true);
    assert.ok((aff.hookConfig?.durationSec ?? 0) >= 2 && (aff.hookConfig?.durationSec ?? 0) <= 3);
    const affScenes = aff.affiliateConfig?.scenes ?? [];
    const affScenesSum = affScenes.reduce((s, sc) => s + sc.duration, 0);
    assert.ok(Math.abs(affScenesSum - preset) < 0.15, `Affiliate scenes sum (${affScenesSum}) != ${preset}`);
    const firstAffDur = affScenes[0]?.duration ?? 0;
    assert.ok(firstAffDur >= 2 && firstAffDur <= 3, `Affiliate opening scene must be 2–3s, got ${firstAffDur}`);

    // 2. Shayari Reel
    const sh = applyShortFormDurationToProject(createShayariProject(), preset, sourceDur);
    assert.equal(sh.shortFormDurationSec, preset);
    assert.equal(sh.hookConfig?.enabled, true);
    const shSlides = sh.shayariConfig?.slides ?? [];
    assert.ok(shSlides.length > 0);
    assert.ok(Math.abs(shSlides[shSlides.length - 1].endTime - preset) < 0.15);

    // 3. Instagram 2026 Reel
    const igAudioMeta = {
      fileName: 'song_4m18s.mp3',
      fileSize: 5_000_000,
      mimeType: 'audio/mpeg',
      duration: sourceDur,
      sampleRate,
      channels: 2,
      trimStart: 0,
      trimEnd: sourceDur,
      volume: 1,
      peaks: [],
    };
    const igBase = createNewProject('IG 2026 Reel');
    igBase.format = 'shorts';
    igBase.instagramStyleId = 'cinematic-teal-orange';
    igBase.audioMeta = igAudioMeta;
    const ig = applyShortFormDurationToProject(igBase, preset, sourceDur);
    assert.equal(ig.audioMeta?.trimEnd, preset);
    assert.equal(ig.hookConfig?.enabled, true);
    assert.ok((ig.hookConfig?.durationSec ?? 0) >= 2 && (ig.hookConfig?.durationSec ?? 0) <= 3);

    // 4. YouTube Shorts
    const ysBase = createNewProject('YT Shorts');
    ysBase.format = 'shorts';
    ysBase.audioMeta = { ...igAudioMeta };
    const ys = applyShortFormDurationToProject(ysBase, preset, sourceDur);
    const resolvedYs = resolveShortFormDuration(ys, sourceDur, 'shorts');
    assert.equal(resolvedYs.effectiveDurationSec, preset);
    assert.equal(resolvedYs.audioTrimmedFromLonger, true);

    // 5. Hot Slide Template (short-form)
    const hotBase = createNewProject('Hot Slide Short');
    hotBase.format = 'shorts';
    hotBase.slideShowConfig = createSlideShowFromTemplate(HOT_SLIDE_TEMPLATES[0]);
    const hot = applyShortFormDurationToProject(hotBase, preset, sourceDur);
    const hotSum = getSlideShowTotalDuration(hot.slideShowConfig!);
    assert.ok(Math.abs(hotSum - preset) < 0.25, `Hot slides sum (${hotSum}) != ${preset}`);

    // Exact frame alignment at 24fps and 30fps
    const plan30 = buildExportPlan('shorts', 30, preset, '1080p', 'balanced');
    assert.equal(plan30.totalFrames, preset * 30);
    assert.equal(plan30.totalSegments, 1);
    const plan24 = buildExportPlan('shorts', 24, preset, '1080p', 'balanced');
    assert.equal(plan24.totalFrames, preset * 24);
  }

  // normalizeHookConfig must preserve 2–3s hooks without stretching to 4s
  const shortHook = normalizeHookConfig({ ...createDefaultHookConfig('shayari', true), durationSec: 2.5 });
  assert.ok(shortHook !== undefined);
  assert.equal(shortHook.durationSec, 2.5);
  assert.ok(shortHook.markers[0] < shortHook.markers[1]);
  assert.ok(shortHook.markers[1] < shortHook.markers[2]);
  assert.ok(shortHook.markers[2] < shortHook.markers[3]);
  assert.equal(shortHook.markers[3], 2.5);

  // ensureShortFormHookConfig turns disabled/10s hooks into a crisp 2–3s MP4 hook
  const rawAff = createAffiliateProject();
  rawAff.hookConfig = { ...createDefaultHookConfig('shayari', false), durationSec: 10 };
  const ensured = ensureShortFormHookConfig(rawAff, 90);
  assert.equal(ensured.enabled, true);
  assert.ok(ensured.durationSec >= 2 && ensured.durationSec <= 3);

  // Distribution helpers directly
  const affScenes = distributeAffiliateScenes(createDefaultAffiliateScenes(30), 90);
  assert.ok(Math.abs(affScenes.reduce((a, b) => a + b.duration, 0) - 90) < 0.15);
  const shDist = distributeShayariSlides(createShayariProject().shayariConfig!.slides, 60);
  assert.ok(Math.abs(shDist[shDist.length - 1].endTime - 60) < 0.15);
  const hotDist = distributeHotSlides(createSlideShowFromTemplate(HOT_SLIDE_TEMPLATES[0]).slides, 100);
  assert.ok(Math.abs(hotDist.reduce((a, b) => a + b.duration, 0) - 100) < 0.25);
});

test('4:18 (258s) source audio trims to exact 90s with smooth cosine fade-out; short audio fades and pads silence to exact 90s', () => {
  const sampleRate = 100;
  // Case A: 4:18 (258s) song trimmed to 90s
  const longBuf = makeSyntheticStereoAudioBuffer(258, sampleRate, 0.8);
  const projLong = createNewProject('Beat Flash Reel');
  projLong.format = 'shorts';
  projLong.instagramStyleId = 'luxury-gold-motion';
  projLong.shortFormDurationSec = 90;
  const resolvedLong = resolveShortFormDuration(projLong, longBuf.duration, 'shorts');
  assert.equal(resolvedLong.effectiveDurationSec, 90);
  assert.equal(resolvedLong.audioTrimEnd, 90);
  assert.equal(resolvedLong.audioTrimmedFromLonger, true);
  assert.equal(resolvedLong.audioShorterThanSelected, false);
  assert.equal(resolvedLong.audioFadeOutSec, computeShortFormFadeOutSec(90));

  const pcm90 = extractTrimmedStereoPlanar(longBuf, 0, resolvedLong.audioTrimEnd, 1, sampleRate, {
    fadeOutSec: resolvedLong.audioFadeOutSec,
    padToDurationSec: resolvedLong.effectiveDurationSec,
    segmentStartSec: 0,
    totalDurationSec: resolvedLong.effectiveDurationSec,
  });
  assert.equal(pcm90.left.length, 90 * sampleRate);
  assert.ok(Math.abs(pcm90.left[0] - 0.8) < 1e-4, 'Start of audio stays full amplitude');
  assert.ok(pcm90.left[pcm90.left.length - 1] < 0.05, 'End of 90s audio fades smoothly near zero');
  assert.ok(pcm90.left[89 * sampleRate] < pcm90.left[85 * sampleRate], 'Fade-out strictly decreases');

  // Case A2: Multi-segment fade continuity — segment 1 does NOT fade out mid-video
  const seg1 = extractTrimmedStereoPlanar(longBuf, 0, 45, 1, sampleRate, {
    fadeOutSec: 2,
    segmentStartSec: 0,
    totalDurationSec: 90,
  });
  assert.ok(Math.abs(seg1.left[seg1.left.length - 1] - 0.8) < 1e-4, 'Non-final segment must not fade early');

  // Case B: Short 20s audio with 90s selected -> fades at 20s and pads exact 70s silence
  const shortBuf = makeSyntheticStereoAudioBuffer(20, sampleRate, 0.8);
  const resolvedShort = resolveShortFormDuration(projLong, shortBuf.duration, 'shorts');
  assert.equal(resolvedShort.effectiveDurationSec, 90);
  assert.equal(resolvedShort.audioTrimmedFromLonger, false);
  assert.equal(resolvedShort.audioShorterThanSelected, true);
  assert.equal(resolvedShort.sourceAudioUsedSec, 20);

  const pcmPadded = extractTrimmedStereoPlanar(shortBuf, 0, resolvedShort.audioTrimEnd, 1, sampleRate, {
    fadeOutSec: resolvedShort.audioFadeOutSec,
    padToDurationSec: resolvedShort.effectiveDurationSec,
    segmentStartSec: 0,
    totalDurationSec: resolvedShort.effectiveDurationSec,
  });
  assert.equal(pcmPadded.left.length, 90 * sampleRate);
  assert.ok(pcmPadded.left[20 * sampleRate - 1] < 0.05, 'Short audio fades cleanly at 20s EOF');
  assert.equal(pcmPadded.left[21 * sampleRate], 0, 'Trailing region is clean silence');
  assert.equal(pcmPadded.left[89 * sampleRate], 0, 'Silence extends to exact 90s');

  // WAV encoder matches exact padded 90s byte length (44 byte header + 90*100*2*2 = 36044 bytes)
  const wav = encodeAudioBufferToWav(shortBuf, 0, resolvedShort.audioTrimEnd, 1, {
    fadeOutSec: resolvedShort.audioFadeOutSec,
    padToDurationSec: resolvedShort.effectiveDurationSec,
    segmentStartSec: 0,
    totalDurationSec: resolvedShort.effectiveDurationSec,
  });
  assert.equal(wav.byteLength, 44 + 90 * sampleRate * 2 * 2);
});

test('validateShortFormExport enforces 9:16 vertical MP4, <=100s cap, Meta 90s soft warning, and ±0.5s duration match', () => {
  const baseVideo = {
    blob: new Blob([new Uint8Array(1024)], { type: 'video/mp4' }),
    url: 'blob:test',
    fileName: 'reel_90s.mp4',
    sizeBytes: 1024,
    width: 1080,
    height: 1920,
    fps: 30 as const,
    duration: 90,
    mimeType: 'video/mp4',
    codecValidated: true,
    renderTimeSeconds: 5,
  };

  const ok90 = validateShortFormExport(baseVideo, 90);
  assert.equal(ok90.valid, true);
  assert.equal(ok90.warnings.length, 0);

  const ok100 = validateShortFormExport({ ...baseVideo, duration: 100 }, 100);
  assert.equal(ok100.valid, true);
  assert.ok(ok100.warnings.some((w) => w.includes('90')), 'Should warn softly above 90s for Instagram API');

  const over100 = validateShortFormExport({ ...baseVideo, duration: 101 }, 101);
  assert.equal(over100.valid, false);

  const landscape = validateShortFormExport({ ...baseVideo, width: 1920, height: 1080 }, 90);
  assert.equal(landscape.valid, false);

  const mismatch = validateShortFormExport({ ...baseVideo, duration: 88.2 }, 90);
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.checks.some((c) => c.label === 'Duration Match' && !c.passed));
});

test('SPA routing: all 18 PageId routes round-trip via query/hash/path and save/loadLastRoute restores refresh state', () => {
  const allPages = [
    'dashboard',
    'library',
    'mixer',
    'bundle',
    'studio',
    'shayari',
    'affiliate',
    'projects',
    'templates',
    'instagram-templates',
    'hot-templates',
    'youtube',
    'instagram',
    'storage',
    'settings',
    'help',
    'privacy',
    'terms',
  ] as const;

  for (const page of allPages) {
    const url = getUrlPathForPage(page, page === 'affiliate' ? 'aff_123' : undefined);
    const [path, qs] = url.split('?');
    assert.equal(resolvePageFromLocation(path || '/', '', qs ? `?${qs}` : ''), page, `round-trip failed for ${page}`);
    if (page !== 'dashboard' && page !== 'privacy' && page !== 'terms') {
      assert.equal(resolvePageFromLocation('/', `#/${page}`), page, `hash fallback failed for ${page}`);
    }
  }
  assert.equal(resolveProjectIdFromLocation('?page=affiliate&project=aff_123'), 'aff_123');
  assert.equal(resolveProjectIdFromLocation('', '#/studio?project=stud_99'), 'stud_99');

  // Persist & restore route via localStorage mock
  const store = new Map<string, string>();
  const origLocal = (globalThis as unknown as { localStorage?: Storage }).localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  try {
    saveLastRoute('affiliate', 'aff_legacy_2');
    const restored = loadLastRoute();
    assert.equal(restored?.page, 'affiliate');
    assert.equal(restored?.projectId, 'aff_legacy_2');
  } finally {
    (globalThis as unknown as { localStorage?: Storage }).localStorage = origLocal;
  }
});

test('Legacy Affiliate Reel 2 (258.9s trimEnd) clamps to 90s on normalize and preserves 90s when switching templates', () => {
  const baseAff = createAffiliateProject('Affiliate Reel 2');
  const legacy258 = {
    ...baseAff,
    shortFormDurationSec: undefined,
    audioMeta: {
      fileName: 'song_4m18s.mp3',
      fileSize: 4_000_000,
      mimeType: 'audio/mpeg',
      duration: 258.9,
      sampleRate: 48000,
      channels: 2,
      trimStart: 0,
      trimEnd: 258.9,
      volume: 1,
      peaks: [],
    },
  };
  const normalized = normalizeProject(legacy258);
  assert.equal(normalized.shortFormDurationSec, 90);
  assert.equal(normalized.audioMeta?.trimEnd, 90);
  assert.ok((normalized.audioMeta!.trimEnd - normalized.audioMeta!.trimStart) <= MAX_SHORT_FORM_DURATION_SEC);

  // Switching across ALL 15 templates must preserve 90s duration and keep product copy intact
  const userCfg = {
    ...normalized.affiliateConfig!,
    productName: 'Pure Brass Diya Set',
    price: '₹699',
    mrp: '₹1,299',
    discountBadge: '46% OFF',
  };
  const seenHookStyles = new Set<string>();
  const seenLayouts = new Set<string>();
  for (const tpl of AFFILIATE_BUSINESS_TEMPLATES) {
    seenLayouts.add(tpl.layoutKind);
    const updated = applyAffiliateTemplatePreservingDetails(userCfg, tpl, {
      preferredDurationSec: 90,
    });
    assert.equal(updated.totalDurationPreset, 90, `${tpl.id} must preserve 90s`);
    const sum = (updated.scenes ?? []).reduce((acc, s) => acc + s.duration, 0);
    assert.ok(Math.abs(sum - 90) < 0.25, `${tpl.id} scene sum (${sum}) must match 90s`);
    assert.equal(updated.productName, 'Pure Brass Diya Set');
    assert.equal(updated.price, '₹699');
    seenHookStyles.add(resolveAffiliateHookStyle({ ...userCfg, hookStyle: undefined }, tpl));
  }
  assert.equal(seenLayouts.size, 15);
  assert.equal(seenHookStyles.size, 5);
});

test('Commercial copy hygiene: zero STOP SCROLLING defaults and safe delayed Blob URL revocation', () => {
  for (const profile of Object.values(HOOK_CATEGORY_PROFILES)) {
    assert.equal(
      profile.defaultHeadline.toUpperCase().includes('STOP SCROLLING'),
      false,
      `Hook profile ${profile.id} must not default to STOP SCROLLING`,
    );
  }
  for (const tpl of AFFILIATE_BUSINESS_TEMPLATES) {
    assert.equal(tpl.defaultOfferText.toUpperCase().includes('STOP SCROLLING'), false);
    assert.equal(tpl.defaultCtaText.toUpperCase().includes('STOP SCROLLING'), false);
  }
  assert.ok(COMMERCIAL_PROMO_COPY_PRESETS.length >= 6);

  // Delayed Blob URL revocation must not revoke synchronously
  const revoked: string[] = [];
  const origRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = (u: string) => {
    revoked.push(u);
  };
  try {
    scheduleBlobUrlRevoke('blob:http://localhost/test-mp4', 50);
    assert.equal(revoked.length, 0, 'Must not revoke blob URL immediately on navigation');
  } finally {
    URL.revokeObjectURL = origRevoke;
  }
});

test('Background Music mixer: preserves main song, supports mute/volume/trim/loop/fade, SFX placement, segment continuity, and soft-clip limiting', () => {
  const sr = 8000;
  const makeTone = (seconds: number, freq: number, amp = 0.5) => {
    const len = Math.floor(seconds * sr);
    const l = new Float32Array(len);
    const r = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const s = Math.sin((2 * Math.PI * freq * i) / sr) * amp;
      l[i] = s;
      r[i] = s;
    }
    return { left: l, right: r, sampleRate: sr, duration: seconds };
  };

  const mainPcm = makeTone(6, 440, 0.7);
  const bgPcm = makeTone(2, 220, 0.6);
  const sfxPcm = makeTone(1, 880, 0.8);

  const bgCfg = {
    enabled: true,
    fileName: 'bg.wav',
    fileSize: 1000,
    mimeType: 'audio/wav',
    duration: 2,
    trimStart: 0,
    trimEnd: 2,
    volume: 0.9,
    muted: false,
    loop: true,
    fadeIn: 1.0,
    fadeOut: 1.0,
  };
  const sfxCfg = {
    enabled: true,
    fileName: 'sfx.wav',
    fileSize: 500,
    mimeType: 'audio/wav',
    duration: 1,
    volume: 0.9,
    muted: false,
    startTime: 3.0,
  };

  // Full 6s mix
  const full = mixStudioExportStereoPcm({
    mainPcm,
    mainTrimStart: 0,
    mainTrimEnd: 6,
    mainVolume: 1.0,
    mainMuted: false,
    bgMusic: { pcm: bgPcm, config: bgCfg },
    sfx: { pcm: sfxPcm, config: sfxCfg },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 6,
    totalDurationSec: 6,
  });
  assert.equal(full.left.length, 6 * sr);
  // Soft-clip limiter must keep peaks strictly inside [-1, 1]
  let maxPeak = 0;
  for (let i = 0; i < full.left.length; i++) {
    maxPeak = Math.max(maxPeak, Math.abs(full.left[i]), Math.abs(full.right[i]));
  }
  assert.ok(maxPeak > 0.5 && maxPeak <= 1.0, `Expected limited peak <= 1.0, got ${maxPeak}`);

  // Main song muted + BG music muted => silence
  const silent = mixStudioExportStereoPcm({
    mainPcm,
    mainTrimStart: 0,
    mainTrimEnd: 4,
    mainVolume: 1.0,
    mainMuted: true,
    bgMusic: { pcm: bgPcm, config: { ...bgCfg, muted: true } },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 4,
    totalDurationSec: 4,
  });
  assert.equal(silent.left[1000], 0);

  // Fade-in & fade-out check on BG-only mix
  const bgOnly = mixStudioExportStereoPcm({
    mainPcm,
    mainTrimStart: 0,
    mainTrimEnd: 6,
    mainVolume: 0,
    mainMuted: true,
    bgMusic: { pcm: bgPcm, config: { ...bgCfg, volume: 0.5, fadeIn: 1.0, fadeOut: 1.0 } },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 6,
    totalDurationSec: 6,
  });
  assert.ok(Math.abs(bgOnly.left[0]) < 0.001, 'Fade-in must start near 0');
  assert.ok(Math.abs(bgOnly.left[bgOnly.left.length - 1]) < 0.01, 'Fade-out must end near 0');

  // Segment continuity check: [0..3] + [3..6] must match [0..6] sample-for-sample
  const segA = mixStudioExportStereoPcm({
    mainPcm,
    mainTrimStart: 0,
    mainTrimEnd: 3,
    mainVolume: 0.8,
    bgMusic: { pcm: bgPcm, config: bgCfg },
    sfx: { pcm: sfxPcm, config: sfxCfg },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 3,
    totalDurationSec: 6,
  });
  const segB = mixStudioExportStereoPcm({
    mainPcm,
    mainTrimStart: 3,
    mainTrimEnd: 6,
    mainVolume: 0.8,
    bgMusic: { pcm: bgPcm, config: bgCfg },
    sfx: { pcm: sfxPcm, config: sfxCfg },
    sampleRate: sr,
    segmentStartSec: 3,
    segmentDurationSec: 3,
    totalDurationSec: 6,
  });
  const ref = mixStudioExportStereoPcm({
    mainPcm,
    mainTrimStart: 0,
    mainTrimEnd: 6,
    mainVolume: 0.8,
    bgMusic: { pcm: bgPcm, config: bgCfg },
    sfx: { pcm: sfxPcm, config: sfxCfg },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 6,
    totalDurationSec: 6,
  });
  assert.ok(Math.abs(segA.left[1000] - ref.left[1000]) < 1e-6);
  assert.ok(Math.abs(segB.left[1234] - ref.left[3 * sr + 1234]) < 1e-6);

  // Valid RIFF/WAVE header from WAV wrapper
  const wav = mixStudioExportAudioWav({
    mainPcm,
    mainTrimStart: 0,
    mainTrimEnd: 2,
    mainVolume: 0.9,
    bgMusic: { pcm: bgPcm, config: bgCfg },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 2,
    totalDurationSec: 2,
  });
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
});

test('Cartoon Dance animations: 8 distinct original styles animate continuously, react to bass, and honor timing window', () => {
  assert.equal(CARTOON_DANCE_STYLES.length, 8);
  const uniqueIds = new Set(CARTOON_DANCE_STYLES.map((s) => s.id));
  assert.equal(uniqueIds.size, 8);

  assert.ok(CARTOON_PLACEMENT_PRESETS.left < CARTOON_PLACEMENT_PRESETS.center);
  assert.ok(CARTOON_PLACEMENT_PRESETS.center < CARTOON_PLACEMENT_PRESETS.right);

  for (const st of CARTOON_DANCE_STYLES) {
    const p0 = computeCartoonDancePose(st.id, 0.0, 0.1, true);
    const p1 = computeCartoonDancePose(st.id, 0.45, 0.1, true);
    const changed =
      Math.abs(p0.bounceY - p1.bounceY) > 0.1 ||
      Math.abs(p0.leftArmAngle - p1.leftArmAngle) > 0.05 ||
      Math.abs(p0.hipSwayX - p1.hipSwayX) > 0.1;
    assert.equal(changed, true, `Cartoon style ${st.id} must animate over time`);

    const lowBass = computeCartoonDancePose(st.id, 0.5, 0.0, true);
    const highBass = computeCartoonDancePose(st.id, 0.5, 0.95, true);
    assert.ok(highBass.beatBoost > lowBass.beatBoost, `${st.id} beatBoost must rise with bass`);
    assert.ok(highBass.bounceY <= lowBass.bounceY, `${st.id} bounce must jump higher on strong bass`);
  }

  const cfg = { ...createDefaultCartoonDanceConfig(true), startTime: 2, endTime: 8 };
  assert.equal(isCartoonDanceActiveAtTime(cfg, 1.5, 30), false);
  assert.equal(isCartoonDanceActiveAtTime(cfg, 4.0, 30), true);
  assert.equal(isCartoonDanceActiveAtTime(cfg, 9.0, 30), false);
});

test('Video Effect Presets: 12 presets with low/medium/high intensity scaling and camera motion', () => {
  assert.equal(VIDEO_EFFECT_PRESETS.length, 12);
  const uniqueIds = new Set(VIDEO_EFFECT_PRESETS.map((p) => p.id));
  assert.equal(uniqueIds.size, 12);

  assert.ok(VIDEO_EFFECT_INTENSITY_SCALE.low < VIDEO_EFFECT_INTENSITY_SCALE.medium);
  assert.ok(VIDEO_EFFECT_INTENSITY_SCALE.medium < VIDEO_EFFECT_INTENSITY_SCALE.high);

  const empty = createDefaultVideoEffectPresetsConfig();
  const neutralCam = computeVideoEffectCameraAdjust(empty, 2.5, 0.7);
  assert.equal(neutralCam.zoom, 1);

  const lowZoom = computeVideoEffectCameraAdjust(
    { activePresets: ['smooth-zoom', 'slow-motion', 'cartoon-pop'], intensity: 'low' },
    1.5,
    0.8,
  );
  const highZoom = computeVideoEffectCameraAdjust(
    { activePresets: ['smooth-zoom', 'slow-motion', 'cartoon-pop'], intensity: 'high' },
    1.5,
    0.8,
  );
  assert.ok(highZoom.zoom > lowZoom.zoom, 'High intensity zoom must exceed low intensity');
  assert.ok(Math.abs(highZoom.panX) > Math.abs(lowZoom.panX));
});

test('Project normalization & dynamic timeline tracks: legacy compatibility + BG/SFX/Cartoon track sync + long-form uncapped', () => {
  const legacy = normalizeProject({ id: 'legacy_1', name: 'Old Song' });
  assert.equal(legacy.bgMusicConfig, undefined);
  assert.equal(legacy.cartoonDanceConfig, undefined);

  const withExtras = normalizeProject({
    id: 'extra_1',
    name: 'Long Jukebox Mix',
    format: 'landscape',
    bgMusicConfig: {
      enabled: true,
      fileName: 'lofi.mp3',
      fileSize: 2048,
      mimeType: 'audio/mpeg',
      duration: 60,
      trimStart: 0,
      trimEnd: 60,
      volume: 0.35,
      muted: false,
      loop: true,
      fadeIn: 1.5,
      fadeOut: 2.0,
    },
    sfxConfig: {
      enabled: true,
      fileName: 'whoosh.wav',
      fileSize: 512,
      mimeType: 'audio/wav',
      duration: 1.2,
      volume: 0.7,
      muted: false,
      startTime: 4,
    },
    cartoonDanceConfig: createDefaultCartoonDanceConfig(true, 'royal-folk-dance'),
    videoEffectPresets: { activePresets: ['cinematic-glow', 'sparkle'], intensity: 'high' },
  });
  assert.equal(withExtras.bgMusicConfig?.fileName, 'lofi.mp3');
  assert.equal(withExtras.sfxConfig?.fileName, 'whoosh.wav');
  assert.equal(withExtras.cartoonDanceConfig?.style, 'royal-folk-dance');
  assert.equal(withExtras.videoEffectPresets?.activePresets.length, 2);

  const tracks = syncDynamicTimelineTracks(withExtras, 3225);
  const ids = new Set(tracks.map((t) => t.id));
  assert.equal(ids.has('audio'), true);
  assert.equal(ids.has('bgMusic'), true);
  assert.equal(ids.has('sfx'), true);
  assert.equal(ids.has('cartoon'), true);
  const longPlan = buildExportPlan('landscape', 24, 3225, '720p', 'balanced');
  assert.ok(longPlan.duration >= 3225, 'Long-form 53m45s export must remain uncapped');
});

test('BUG 1 Regression: CompanionAudioPlayer fade-out seek gain never jumps to full volume', () => {
  const total = 300;
  const fadeIn = 3;
  const fadeOut = 4;
  const target = 0.4;

  // Before fade-out (100s) and exactly at fade-out start (296s)
  const at100 = computeBgGainSchedule(100, total, fadeIn, fadeOut, target);
  assert.equal(at100[0].timeSec, 100);
  assert.ok(Math.abs(at100[0].gain - 0.4) < 1e-9);
  assert.equal(at100[1].timeSec, 296);
  assert.ok(Math.abs(at100[1].gain - 0.4) < 1e-9);
  assert.equal(at100[2].timeSec, 300);
  assert.equal(at100[2].gain, 0);

  const at296 = computeBgGainSchedule(296, total, fadeIn, fadeOut, target);
  assert.equal(at296.length, 2);
  assert.ok(Math.abs(at296[0].gain - 0.4) < 1e-9);
  assert.equal(at296[1].gain, 0);

  // Seek directly at 298s (halfway into 4s fade-out): MUST be 0.20, NEVER 0.40!
  const at298 = computeBgGainSchedule(298, total, fadeIn, fadeOut, target);
  assert.equal(at298.length, 2);
  assert.ok(Math.abs(at298[0].gain - 0.2) < 1e-9, `Expected 0.20 at 298s, got ${at298[0].gain}`);
  assert.equal(at298[1].timeSec, 300);
  assert.equal(at298[1].gain, 0);

  // Multiple positions inside fade-out window must decrease strictly monotonically
  const insideTimes = [296.5, 297, 298, 299, 299.5, 299.8, 300];
  let prevGain = target;
  for (const t of insideTimes) {
    const g = computeBgFadeGain(t, total, fadeIn, fadeOut, target);
    assert.ok(g < prevGain, `Gain at ${t}s (${g}) must be < previous (${prevGain})`);
    const sched = computeBgGainSchedule(t, total, fadeIn, fadeOut, target);
    assert.ok(Math.abs(sched[0].gain - g) < 1e-9);
    prevGain = g;
  }

  // Overlapping fadeIn + fadeOut on a short 4s track produces strictly chronological breakpoints
  const overlap = computeBgGainSchedule(0.5, 4, 3, 3, 1.0);
  for (let i = 1; i < overlap.length; i++) {
    assert.ok(overlap[i].timeSec > overlap[i - 1].timeSec);
  }
  assert.equal(overlap[overlap.length - 1].gain, 0);
});

test('BUG 2 Regression: 25ms equal-power BG loop seam crossfade eliminates opposite-phase clicks across 300s mix', () => {
  const sr = 16000;
  const makeTone = (sec: number, freq: number, amp: number, phase = 0) => {
    const len = Math.floor(sec * sr);
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const s = Math.sin((2 * Math.PI * freq * i) / sr + phase) * amp;
      left[i] = s;
      right[i] = s;
    }
    return { left, right, sampleRate: sr, duration: sec };
  };

  // Non-integer-cycle tone produces a real seam mismatch at 120s without crossfade
  const main300 = makeTone(300, 440, 0.5);
  const bg120 = makeTone(120, 220.004, 0.45, Math.PI * 0.5);
  const bgCfg = {
    enabled: true,
    fileName: 'bg_2min.wav',
    fileSize: 1000,
    mimeType: 'audio/wav',
    duration: 120,
    trimStart: 0,
    trimEnd: 120,
    volume: 0.4,
    muted: false,
    loop: true,
    fadeIn: 3.0,
    fadeOut: 4.0,
  };

  const rawEnd = bg120.left[bg120.left.length - 1];
  const rawStart = bg120.left[0];
  const rawWrapJump = Math.abs(rawEnd - rawStart) * bgCfg.volume;

  const bgOnly300 = mixStudioExportStereoPcm({
    mainPcm: main300,
    mainTrimStart: 0,
    mainTrimEnd: 300,
    mainVolume: 0,
    mainMuted: true,
    bgMusic: { pcm: bg120, config: bgCfg },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 300,
    totalDurationSec: 300,
  });

  // Exact 300s duration preserved
  assert.equal(bgOnly300.left.length, 300 * sr);
  assert.equal(bgOnly300.duration, 300);

  // Check max sample-to-sample step across EVERY crossfade seam region (loop 1->2 & loop 2->3)
  const xfadeSamples = Math.floor(0.025 * sr);
  const effectiveLoopSpan = 120 * sr - xfadeSamples;
  const seam1Center = effectiveLoopSpan;
  const seam2Center = 2 * effectiveLoopSpan;

  const maxStepAround = (arr: Float32Array, center: number, radius: number) => {
    let m = 0;
    for (let i = Math.max(1, center - radius); i < Math.min(arr.length, center + radius); i++) {
      m = Math.max(m, Math.abs(arr[i] - arr[i - 1]));
    }
    return m;
  };
  const stepSeam1 = maxStepAround(bgOnly300.left, seam1Center, xfadeSamples + 50);
  const stepSeam2 = maxStepAround(bgOnly300.left, seam2Center, xfadeSamples + 50);

  // Must be dramatically smaller than raw opposite-phase seam jump!
  assert.ok(rawWrapJump > 0.25, `Expected large raw mismatch for test validity, got ${rawWrapJump}`);
  assert.ok(stepSeam1 < 0.025, `Seam 1 jump (${stepSeam1}) must be smoothly crossfaded`);
  assert.ok(stepSeam2 < 0.025, `Seam 2 jump (${stepSeam2}) must be smoothly crossfaded`);

  // Verify fade-in, steady partial 3rd loop, and fade-out at 300s
  assert.ok(Math.abs(bgOnly300.left[0]) < 0.001);
  assert.ok(Math.abs(bgOnly300.left[bgOnly300.left.length - 1]) < 0.005);

  // Verify Main Song volume is completely unaffected when BG crossfades
  const mainOnlyRef = mixStudioExportStereoPcm({
    mainPcm: main300,
    mainTrimStart: 0,
    mainTrimEnd: 300,
    mainVolume: 0.9,
    mainMuted: false,
    bgMusic: null,
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 300,
    totalDurationSec: 300,
  });
  const combined = mixStudioExportStereoPcm({
    mainPcm: main300,
    mainTrimStart: 0,
    mainTrimEnd: 300,
    mainVolume: 0.9,
    mainMuted: false,
    bgMusic: { pcm: bg120, config: bgCfg },
    sampleRate: sr,
    segmentStartSec: 0,
    segmentDurationSec: 300,
    totalDurationSec: 300,
  });
  // Peak stays <= 1.0 and difference inside non-limited region matches exact BG track
  const diffSample = combined.left[seam1Center] - mainOnlyRef.left[seam1Center];
  assert.ok(Math.abs(diffSample - bgOnly300.left[seam1Center]) < 1e-5);

  // Verify 53:45 / 3225s Music Bundle plan remains unaffected
  const bundlePlan = buildExportPlan('landscape', 24, 3225, '720p', 'balanced');
  assert.equal(bundlePlan.duration, 3225);
  assert.ok(bundlePlan.totalSegments > 1);
});

test('builtInMusicLibrary: real public/music/manifest.json parses cleanly with zero fake tracks', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/music/manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'public/music/manifest.json must exist');
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as unknown;
  const tracks = normalizeBuiltInManifest(raw);
  // Every listed track MUST actually exist on disk (no fake or missing playable entries)
  for (const t of tracks) {
    const diskPath = path.resolve(process.cwd(), 'public', t.filePath.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(diskPath), `Manifest references missing audio file: ${t.filePath}`);
  }
  // Confirm zero unreferenced audio files exist silently inside public/music
  const musicDir = path.resolve(process.cwd(), 'public/music');
  const audioFiles = fs
    .readdirSync(musicDir)
    .filter((f) => /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(f));
  assert.equal(tracks.length, audioFiles.length);
});

test('builtInMusicLibrary: validates safe paths, rejects traversal/external URLs, deduplicates files, and never invents metadata', () => {
  assert.equal(isSafeBuiltInMusicPath('/music/calm-flute.mp3'), true);
  assert.equal(isSafeBuiltInMusicPath('/music/sub/tabla_loop.wav'), true);
  assert.equal(isSafeBuiltInMusicPath('/music/ambient.m4a'), true);
  assert.equal(isSafeBuiltInMusicPath('/music/../secret.mp3'), false);
  assert.equal(isSafeBuiltInMusicPath('/music/song.mp3?foo=bar'), false);
  assert.equal(isSafeBuiltInMusicPath('https://evil.example.com/song.mp3'), false);
  assert.equal(isSafeBuiltInMusicPath('/music/not-audio.txt'), false);
  assert.equal(isSafeBuiltInMusicPath('/assets/song.mp3'), false);

  const normalized = normalizeBuiltInManifest({
    version: 1,
    tracks: [
      { id: 't1', title: 'Minimal Track', filePath: '/music/minimal.mp3' },
      {
        id: 't1',
        title: 'Duplicate ID Should Drop',
        filePath: '/music/dup.mp3',
      },
      {
        id: 't1-dup-file',
        title: 'Duplicate File Path Should Drop',
        filePath: '/music/MINIMAL.MP3',
      },
      {
        id: 't2',
        title: 'Full Metadata Track',
        artist: 'Known Artist',
        duration: 124.5,
        filePath: '/music/full.wav',
        license: 'CC BY 4.0',
        attribution: 'Supplied credit line',
      },
      { id: 't3', title: 'M4A Loop', filePath: '/music/ambient.m4a' },
      { id: 'bad1', title: 'Traversal', filePath: '/music/../evil.mp3' },
      { id: 'bad2', title: 'Missing Path' },
      { id: 'bad3', title: 'Wrong Ext', filePath: '/music/pic.png' },
    ],
  });

  assert.equal(normalized.length, 3);
  // Minimal track MUST NOT have invented artist/license/attribution/duration
  assert.equal(normalized[0].id, 't1');
  assert.equal(normalized[0].artist, undefined);
  assert.equal(normalized[0].license, undefined);
  assert.equal(normalized[0].attribution, undefined);
  assert.equal(normalized[0].duration, undefined);
  assert.equal(normalized[0].mimeType, 'audio/mpeg');

  assert.equal(normalized[1].id, 't2');
  assert.equal(normalized[1].artist, 'Known Artist');
  assert.equal(normalized[1].duration, 124.5);
  assert.equal(normalized[1].license, 'CC BY 4.0');
  assert.equal(normalized[1].attribution, 'Supplied credit line');
  assert.equal(normalized[1].mimeType, 'audio/wav');

  assert.equal(normalized[2].id, 't3');
  assert.equal(normalized[2].mimeType, 'audio/mp4');

  // Search filtering
  assert.equal(filterBuiltInTracks(normalized, 'known').length, 1);
  assert.equal(filterBuiltInTracks(normalized, 'cc by').length, 1);
  assert.equal(filterBuiltInTracks(normalized, 'minimal.mp3').length, 1);
  assert.equal(filterBuiltInTracks(normalized, 'ambient.m4a').length, 1);
  assert.equal(filterBuiltInTracks(normalized, 'nonexistent').length, 0);
  assert.equal(filterBuiltInTracks(normalized, '   ').length, 3);
});

test('builtInMusicLibrary: reports 404 and SPA HTML fallbacks as missing instead of playable', async () => {
  const mockFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url === '/music/manifest.json') {
      return new Response(
        JSON.stringify({
          version: 1,
          tracks: [
            { id: 'ok-1', title: 'Valid Track', filePath: '/music/valid.mp3' },
            { id: 'miss-404', title: 'Missing 404', filePath: '/music/gone.mp3' },
            { id: 'miss-spa', title: 'SPA Fallback', filePath: '/music/spa-html.wav' },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (init?.method === 'HEAD' && url === '/music/valid.mp3') {
      return new Response(null, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    if (url === '/music/valid.mp3') {
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x03]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    }
    if (url === '/music/gone.mp3') {
      return new Response(null, { status: 404, headers: { 'content-type': 'text/plain' } });
    }
    if (url === '/music/spa-html.wav') {
      return new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
    return new Response(null, { status: 404 });
  };

  const result = await loadBuiltInMusicManifest(mockFetch);
  assert.equal(result.manifestFound, true);
  assert.equal(result.playable.length, 1);
  assert.equal(result.playable[0].id, 'ok-1');
  assert.equal(result.missing.length, 2);
  assert.deepEqual(
    result.missing.map((m) => m.id).sort(),
    ['miss-404', 'miss-spa'],
  );

  // Valid fetch produces real File; missing HTML fallback rejects cleanly
  const validFile = await fetchBuiltInTrackAsFile(result.playable[0], mockFetch);
  assert.equal(validFile.name, 'valid.mp3');
  assert.equal(validFile.type, 'audio/mpeg');
  assert.equal(validFile.size, 4);

  await assert.rejects(
    () => fetchBuiltInTrackAsFile({ id: 'miss-spa', title: 'SPA', filePath: '/music/spa-html.wav' }, mockFetch),
    /missing or invalid/i,
  );
});

test('builtInMusicLibrary: all 19 real uploaded MP3 tracks load cleanly with zero invented licenses', async () => {
  const manifestPath = path.resolve(process.cwd(), 'public/music/manifest.json');
  const rawBytes = fs.readFileSync(manifestPath, 'utf-8');
  const rawJson = JSON.parse(rawBytes) as { version: number; tracks: unknown[] };
  const tracks = normalizeBuiltInManifest(rawJson);

  assert.equal(tracks.length, 19);
  for (const t of tracks) {
    assert.ok(t.title.length > 0);
    assert.ok(t.artist && t.artist.length > 0);
    assert.ok(typeof t.duration === 'number' && t.duration > 60);
    assert.equal(t.mimeType, 'audio/mpeg');
    // Embedded ID3 tags in the uploaded MP3s do not include license/attribution — must stay omitted.
    assert.equal(t.license, undefined);
    assert.equal(t.attribution, undefined);
  }

  // Search checks across real library tracks
  assert.equal(filterBuiltInTracks(tracks, 'chris haugen').length, 2);
  assert.equal(filterBuiltInTracks(tracks, 'kevin macleod').length, 2);
  assert.equal(filterBuiltInTracks(tracks, 'basant').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'happy haunts').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'dadadum').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'cooper cannell').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'french fuse').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'morning mood').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'humoresque').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'requiem').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'allada').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'dances and dames').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'cartoon hoedown').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'indian music').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'tragic story').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'read all over').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'indian walk').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'snake on the beach').length, 1);
  assert.equal(filterBuiltInTracks(tracks, 'epic battle speech').length, 1);

  // Disk-backed fetch verifies loadBuiltInMusicManifest + fetchBuiltInTrackAsFile for all 19 tracks
  const diskFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url === '/music/manifest.json') {
      return new Response(rawBytes, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) {
      return new Response(null, { status: 404 });
    }
    if (init?.method === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    }
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    });
  };

  const loaded = await loadBuiltInMusicManifest(diskFetch);
  assert.equal(loaded.manifestFound, true);
  assert.equal(loaded.playable.length, 19);
  assert.equal(loaded.missing.length, 0);

  for (const t of loaded.playable) {
    const file = await fetchBuiltInTrackAsFile(t, diskFetch);
    const diskPath = path.resolve(process.cwd(), 'public', t.filePath.replace(/^\/+/, ''));
    const expectedSize = fs.statSync(diskPath).size;
    assert.equal(file.size, expectedSize);
    assert.equal(file.type, 'audio/mpeg');
    assert.ok(file.size > 1_000_000);
  }

  // Alphabetical and duration sorting across all 19 tracks (pure / non-mutating)
  const originalFirstId = tracks[0].id;
  const az = sortBuiltInTracks(tracks, 'title-asc');
  const za = sortBuiltInTracks(tracks, 'title-desc');
  const shortest = sortBuiltInTracks(tracks, 'duration-asc');
  const longest = sortBuiltInTracks(tracks, 'duration-desc');
  const byArtist = sortBuiltInTracks(tracks, 'artist-asc');
  assert.equal(tracks[0].id, originalFirstId);
  assert.equal(az.length, 19);
  assert.equal(az[0].title, 'Allada');
  assert.equal(az[18].title, 'Yoga Style');
  assert.equal(za[0].title, 'Yoga Style');
  assert.equal(za[18].title, 'Allada');
  assert.equal(shortest[0].title, 'Cartoon Hoedown');
  assert.equal(longest[0].title, 'Indian Music to Relax');
  assert.equal(byArtist[0].artist, 'Aaron Kenny');
});

test('aiAffiliateAssistant: verified discount math, strict anti-hallucination, disclosure preservation & YouTube metadata mapping', () => {
  // Verified discount only when MRP > selling price
  assert.equal(computeVerifiedDiscount('₹499', '₹999'), '50% OFF');
  assert.equal(computeVerifiedDiscount('₹499', ''), null);
  assert.equal(computeVerifiedDiscount('₹999', '₹499'), null);
  assert.equal(computeVerifiedDiscount('abc', '₹999'), null);

  // HTTPS URL validation
  assert.equal(isValidHttpsAffiliateUrl('https://example.com/product?id=1'), true);
  assert.equal(isValidHttpsAffiliateUrl('http://insecure.example.com'), false);
  assert.equal(isValidHttpsAffiliateUrl('javascript:alert(1)'), false);

  // Sparse input produces zero invented price/discount/brand/specs and honest confirmation notes
  const sparse = buildGroundedAffiliateDraft({
    productName: '',
    price: '₹499',
    mrp: '',
    category: 'Electronics',
    features: '',
    affiliateLink: 'http://bad-link.test',
    brandName: '',
    ctaText: 'CHECK PRICE',
    includeDisclosure: true,
    disclosureText: 'Disclosure: Contains affiliate link (#ad).',
    photoFileNames: ['product-front.jpg'],
  });
  assert.equal(sparse.liveAiUsed, false);
  assert.equal(sparse.computedDiscountText, null);
  assert.ok(!sparse.youtubeDescription.includes('OFF'));
  assert.ok(!sparse.youtubeDescription.includes('http://bad-link.test'));
  assert.ok(sparse.youtubeDescription.includes('#ad'));
  assert.ok(sparse.confirmationsNeeded.some((c) => /OCR|Vision AI/i.test(c)));
  assert.ok(sparse.confirmationsNeeded.some((c) => /Brand name not entered/i.test(c)));
  assert.ok(sparse.confirmationsNeeded.some((c) => /https:\/\//i.test(c)));

  // Rich verified input maps cleanly to approved YouTube Upload metadata
  const rich = buildGroundedAffiliateDraft({
    productName: 'Steel Water Bottle 1L',
    price: '₹599',
    mrp: '₹1199',
    category: 'Home & Kitchen',
    features: 'Stainless steel body\nLeak-proof cap',
    affiliateLink: 'https://example.com/bottle',
    brandName: 'HydroPeak',
    ctaText: 'ORDER NOW',
    includeDisclosure: true,
    disclosureText: 'Disclosure: Contains affiliate link (#ad).',
    photoFileNames: ['bottle.jpg'],
  });
  assert.equal(rich.computedDiscountText, '50% OFF');
  assert.ok(rich.youtubeTitle.includes('HydroPeak'));
  assert.ok(rich.youtubeTitle.includes('50% OFF'));
  assert.ok(rich.youtubeDescription.includes('https://example.com/bottle'));
  assert.ok(rich.youtubeDescription.includes('Stainless steel body'));
  const yt = toApprovedYouTubeAiMetadata(rich, true);
  assert.equal(yt.approved, true);
  assert.equal(yt.youtubeTitle, rich.youtubeTitle);
  assert.equal(yt.youtubeTagsInput, rich.keywordsTags);
});

test('shortFormDuration: Affiliate Video supports 150s, match-audio & custom (10-300s) while keeping legacy reels capped at 100s', () => {
  const baseAff = createNewProject('Affiliate Extended Test');
  baseAff.mode = 'affiliate-reel';
  baseAff.format = 'shorts';
  const affCfg = {
    ...createDefaultAffiliateConfig(),
    durationMode: '150' as '150' | 'match-audio' | 'custom',
  };
  baseAff.affiliateConfig = affCfg;
  assert.equal(resolveShortFormDuration(baseAff, 180).effectiveDurationSec, 150);

  affCfg.durationMode = 'match-audio';
  assert.equal(resolveShortFormDuration(baseAff, 142.4).effectiveDurationSec, 142);
  assert.equal(resolveShortFormDuration(baseAff, 500).effectiveDurationSec, 300);

  affCfg.durationMode = 'custom';
  affCfg.customDurationSec = 185;
  assert.equal(resolveShortFormDuration(baseAff, 200).effectiveDurationSec, 185);
  affCfg.customDurationSec = 999;
  assert.equal(resolveShortFormDuration(baseAff, 200).effectiveDurationSec, 300);

  // Legacy affiliate reel without explicit durationMode stays capped at 100s
  const legacyAff = createNewProject('Legacy Affiliate');
  legacyAff.mode = 'affiliate-reel';
  legacyAff.format = 'shorts';
  legacyAff.shortFormDurationSec = 150 as unknown as 90;
  assert.equal(resolveShortFormDuration(legacyAff, 250).effectiveDurationSec, 100);
});

test('musicLibraryUi: no hardcoded "16 built-in" track counts remain in studio UI components', () => {
  const checkedFiles = [
    'src/components/DashboardPage.tsx',
    'src/components/StudioWorkflow.tsx',
    'src/components/AffiliateReelCreatorPage.tsx',
    'src/components/BuiltInMusicLibraryPanel.tsx',
  ];
  for (const rel of checkedFiles) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
    assert.equal(
      /16\s+built-in/i.test(src),
      false,
      `Found hardcoded "16 built-in" string in ${rel}`,
    );
  }
});

test('aiMusicAssistant upgrade: unique genre descriptions, alternativeTitles, ctaText & honest lyricsConfidence', () => {
  const bhajanProject = createNewProject('Morning Bhajan');
  bhajanProject.textOverlay.title = 'Khatu Shyam Aarti';
  const deshProject = createNewProject('Patriotic Anthem');
  deshProject.textOverlay.title = 'Tiranga Lehraye';
  const shayariProject = createNewProject('Evening Poetry');
  shayariProject.mode = 'shayari-reel';
  shayariProject.textOverlay.title = 'Dil Ki Baat';

  const bhajan = buildLocalMusicMetadataDraft({
    project: bhajanProject,
    genreHint: 'Bhajan',
    languageHint: 'hi',
  });
  const desh = buildLocalMusicMetadataDraft({
    project: deshProject,
    genreHint: 'Desh Bhakti',
    languageHint: 'hi',
  });
  const shayariWithLyrics = buildLocalMusicMetadataDraft({
    project: shayariProject,
    genreHint: 'Shayari',
    lyricsOverride: 'Khamoshi mein bhi ek awaaz hoti hai',
  });

  // Honest lyricsConfidence
  assert.equal(bhajan.lyricsConfidence, 'unavailable');
  assert.equal(desh.lyricsConfidence, 'unavailable');
  assert.equal(shayariWithLyrics.lyricsConfidence, 'provided');

  // Alternative titles are unique and exclude the primary title
  assert.ok(Array.isArray(bhajan.alternativeTitles) && bhajan.alternativeTitles.length >= 2);
  assert.ok(!bhajan.alternativeTitles!.includes(bhajan.youtubeTitle));
  assert.ok(Array.isArray(desh.alternativeTitles) && desh.alternativeTitles.length >= 2);

  // Distinct genre CTAs and descriptions
  assert.ok(bhajan.ctaText && desh.ctaText && shayariWithLyrics.ctaText);
  assert.notEqual(bhajan.ctaText, desh.ctaText);
  assert.notEqual(bhajan.ctaText, shayariWithLyrics.ctaText);
  assert.notEqual(bhajan.youtubeDescription, desh.youtubeDescription);
  assert.notEqual(bhajan.youtubeDescription, shayariWithLyrics.youtubeDescription);

  // Copy formatter includes Alternative Titles and CTA
  const copied = formatAiMetadataForCopy(bhajan);
  assert.ok(copied.includes('Alternative Titles:'));
  assert.ok(copied.includes('CTA:'));
});

test('aiAffiliateAssistant upgrade: distinct category creative identities & grounded non-identical copy', () => {
  const keys = Object.keys(AFFILIATE_CATEGORY_IDENTITIES);
  assert.ok(keys.length >= 8);

  const leads = new Set<string>();
  const ctas = new Set<string>();
  for (const k of keys) {
    const id = AFFILIATE_CATEGORY_IDENTITIES[k];
    leads.add(id.descriptionLead);
    ctas.add(id.defaultCta);
  }
  assert.equal(leads.size, keys.length);
  assert.equal(ctas.size, keys.length);

  assert.equal(getAffiliateCategoryIdentity('Gadgets').id, 'mobile-accessories');
  assert.equal(getAffiliateCategoryIdentity('Travel').id, 'lifestyle');
  assert.equal(getAffiliateCategoryIdentity('Automotive').id, 'electronics');

  const electronics = buildGroundedAffiliateDraft({
    productName: 'Sample Item X',
    price: '₹999',
    mrp: '',
    category: 'Electronics',
    features: '',
    affiliateLink: '',
    brandName: '',
    ctaText: '',
    includeDisclosure: true,
    disclosureText: 'Disclosure: Contains affiliate link (#ad).',
    photoFileNames: [],
  });
  const fashion = buildGroundedAffiliateDraft({
    productName: 'Sample Item X',
    price: '₹999',
    mrp: '',
    category: 'Fashion',
    features: '',
    affiliateLink: '',
    brandName: '',
    ctaText: '',
    includeDisclosure: true,
    disclosureText: 'Disclosure: Contains affiliate link (#ad).',
    photoFileNames: [],
  });

  assert.notEqual(electronics.youtubeDescription, fashion.youtubeDescription);
  assert.notEqual(electronics.promoText, fashion.promoText);
  assert.notEqual(electronics.ctaText, fashion.ctaText);
  assert.equal(electronics.computedDiscountText, null);
  assert.ok(!electronics.youtubeDescription.includes('OFF'));
});

test('cartoonDanceRenderer upgrade: 7 promo motions, 4 expressions, and 6 Canvas overlays render cleanly in 9:16 and 16:9', () => {
  assert.equal(CARTOON_PROMO_MOTIONS.length, 7);
  assert.equal(CARTOON_PROMO_OVERLAYS.length, 7); // includes 'none' + 6 animated badges
  assert.equal(CARTOON_EXPRESSIONS.length, 4);

  const walkPoseA = computeCartoonDancePose('cartoon-dancer', 0.4, 0.5, true, 'walk-across');
  const walkPoseB = computeCartoonDancePose('cartoon-dancer', 2.0, 0.5, true, 'walk-across');
  assert.notEqual(walkPoseA.hipSwayX, walkPoseB.hipSwayX);

  const jumpPose = computeCartoonDancePose('cartoon-dancer', 0.37, 0.8, true, 'jump-celebrate');
  const wavePose = computeCartoonDancePose('cartoon-dancer', 0.37, 0.2, true, 'wave');
  const pointPose = computeCartoonDancePose('cartoon-dancer', 0.37, 0.2, true, 'point-subscribe');
  const reactPose = computeCartoonDancePose('cartoon-dancer', 0.37, 0.5, true, 'react-social');
  const bellPose = computeCartoonDancePose('cartoon-dancer', 0.37, 0.5, true, 'ring-bell');
  assert.ok(jumpPose.bounceY < wavePose.bounceY);
  assert.notEqual(pointPose.rightArmAngle, reactPose.rightArmAngle);
  assert.notEqual(bellPose.rightArmAngle, wavePose.rightArmAngle);

  // Mock minimal CanvasRenderingContext2D to confirm zero runtime throws across all overlays & formats
  const drawnTexts: string[] = [];
  const noop = () => {};
  const mockCtx = {
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    fillText: (txt: string) => drawnTexts.push(txt),
    measureText: (txt: string) => ({ width: txt.length * 8 }),
    createRadialGradient: () => ({ addColorStop: noop }),
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '',
    textBaseline: 'middle',
    textAlign: 'left',
  } as unknown as CanvasRenderingContext2D;

  const analysis: AudioAnalysisFrame = {
    frequencyData: new Uint8Array(32).fill(120),
    timeDomainData: new Uint8Array(32).fill(128),
    rms: 0.4,
    bass: 0.65,
    mid: 0.4,
    treble: 0.3,
  };

  for (const [w, h] of [
    [1080, 1920],
    [1920, 1080],
  ] as const) {
    for (const ov of CARTOON_PROMO_OVERLAYS) {
      const cfg = {
        ...createDefaultCartoonDanceConfig(true, 'cartoon-dancer'),
        motion: 'point-subscribe' as const,
        expression: 'cool' as const,
        promoOverlay: ov.id,
        channelLabel: 'SAINIWALAA',
      };
      renderCartoonDanceOverlay(mockCtx, w, h, cfg, 1.25, w / 1080, analysis, 30);
    }
  }

  for (const expected of ['LIKE', 'SHARE', 'COMMENT', 'SUBSCRIBE', 'NOTIFY', 'SAINIWALAA']) {
    assert.ok(drawnTexts.includes(expected), `Expected Canvas overlay text "${expected}" to be rendered`);
  }
});

test('gemini-music-assistant: server status never leaks API key and enforces daily quota', () => {
  const secretValue = 'AIzaSyFakeTestSecretValue123456789';
  const status = checkGeminiServerStatus({ GEMINI_API_KEY: secretValue } as NodeJS.ProcessEnv);
  assert.equal(status.configured, true);
  assert.equal(status.model, 'gemini-helium');
  assert.equal(status.transcribeModel, 'gemini-3.5-transcribe');
  assert.ok(!JSON.stringify(status).includes(secretValue), 'API key must never appear in status response');

  const unconfigured = checkGeminiServerStatus({} as NodeJS.ProcessEnv);
  assert.equal(unconfigured.configured, false);

  const caller = `quota-test-${Date.now()}`;
  const first = checkAndConsumeGeminiDailyQuota(caller, 2, new Date('2026-12-27T12:00:00Z'));
  const second = checkAndConsumeGeminiDailyQuota(caller, 2, new Date('2026-12-27T12:01:00Z'));
  const third = checkAndConsumeGeminiDailyQuota(caller, 2, new Date('2026-12-27T12:02:00Z'));
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);
  assert.equal(third.allowed, false);
});

test('gemini-music-assistant: validateEditingPlan enforces allowlist and honest timing notes', () => {
  const invalidPlan = validateEditingPlan(
    {
      templateId: 'non-existent-template-xyz',
      colorGrade: 'hacker-green',
      imageMotion: 'teleport',
      visualizerType: 'lasers',
      textAnimation: 'explode',
      cartoonStyle: 'invalid-style',
      cartoonMotion: 'moonwalk',
      cartoonExpression: 'laser-eyes',
      cartoonOverlay: 'fake-promo',
      cartoonPlacement: 'roof',
      videoEffectPresets: ['cinematic-glow', 'fake-effect', 'sparkle'],
      videoEffectIntensity: 'extreme',
      timingNotes: 'Includes full phoneme lip-sync animation.',
    },
    {
      genre: 'Bhajan',
      title: 'Shyam Dhun',
      ctaFallback: 'Subscribe for more bhajans',
      audioProfile: { energyLevel: 'low', estimatedBpm: 88 },
    },
  );

  assert.ok((ALLOWED_TEMPLATE_IDS as readonly string[]).includes(invalidPlan.templateId));
  assert.equal(invalidPlan.templateId, 'bhajan-general-devotional');
  assert.equal(invalidPlan.colorGrade, 'cinematic');
  assert.deepEqual(invalidPlan.videoEffectPresets, ['cinematic-glow', 'sparkle']);
  assert.equal(invalidPlan.videoEffectIntensity, 'medium');
  assert.equal(invalidPlan.estimatedBpm, 88);
  assert.match(invalidPlan.timingNotes, /no phoneme lip-sync/i);

  const validPlan = validateEditingPlan(
    {
      templateId: 'raj-folk-music',
      colorGrade: 'warm',
      imageMotion: 'pan-right',
      visualizerType: 'equalizer',
      cartoonEnabled: true,
      cartoonStyle: 'royal-folk-dance',
      cartoonMotion: 'dance',
      cartoonExpression: 'excited',
      cartoonOverlay: 'channel-badge',
      cartoonPlacement: 'left',
      videoEffectPresets: ['festival-celebration', 'music-equalizer'],
      videoEffectIntensity: 'high',
    },
    { genre: 'Rajasthani Songs', title: 'Padharo', ctaFallback: 'Share' },
  );
  assert.equal(validPlan.templateId, 'raj-folk-music');
  assert.equal(validPlan.cartoonEnabled, true);
  assert.equal(validPlan.cartoonStyle, 'royal-folk-dance');
  assert.equal(validPlan.cartoonPlacement, 'left');
  assert.equal(validPlan.videoEffectIntensity, 'high');
});

test('gemini-music-assistant: citation extractor filters unsafe URLs and error normalizer maps status codes', () => {
  const sources = extractUrlCitationsFromInteraction({
    steps: [
      {
        type: 'model_output',
        content: [
          {
            type: 'text',
            annotations: [
              { type: 'url_citation', url: 'https://www.youtube.com/results?search_query=bhajan', title: 'YouTube Search' },
              { type: 'url_citation', url: 'https://www.youtube.com/results?search_query=bhajan', title: 'Duplicate' },
              { type: 'url_citation', url: 'javascript:alert(1)', title: 'Unsafe JS' },
              { type: 'url_citation', url: 'data:text/html,hi', title: 'Unsafe Data' },
              { type: 'url_citation', url: 'https://trends.google.com/trends/', title: 'Google Trends' },
            ],
          },
        ],
      },
    ],
  });
  assert.equal(sources.length, 2);
  assert.equal(sources[0].url, 'https://www.youtube.com/results?search_query=bhajan');
  assert.equal(sources[1].url, 'https://trends.google.com/trends/');

  assert.equal(normalizeGeminiError({ status: 429, message: 'quota exceeded' }).status, 429);
  assert.equal(normalizeGeminiError({ status: 403, message: 'permission denied' }).status, 403);
  assert.equal(normalizeGeminiError({ status: 404, message: 'model not found' }).status, 404);
  assert.equal(normalizeGeminiError(new Error('network timeout')).status, 503);
});

test('gemini-music-assistant: rejects missing key and invalid audio MIME types cleanly', async () => {
  await assert.rejects(
    () => generateMusicAnalysisWithGemini({ songTitle: 'Test' }, 'caller-missing-key', {} as NodeJS.ProcessEnv),
    (err: unknown) => err instanceof Error && /GEMINI_API_KEY/i.test(err.message),
  );
  await assert.rejects(
    () =>
      transcribeAudioWithGemini(
        { audioBase64: 'AAAA', mimeType: 'text/plain' },
        'caller-bad-mime',
        { GEMINI_API_KEY: 'dummy-test-key' } as NodeJS.ProcessEnv,
      ),
    (err: unknown) => err instanceof Error && /Unsupported audio MIME/i.test(err.message),
  );
});

test('aiMusicAssistant: Instrumental genre, fallback SEO/editing plan, Gemini error fallback & applyEditingPlanToProject', async () => {
  assert.equal(detectMusicGenre('Relaxing Bamboo Flute Instrumental BGM'), 'Instrumental');

  const sampleProject = {
    id: 'proj-gemini-test',
    name: 'Morning Flute Test',
    mode: 'music-video' as const,
    format: 'shorts' as const,
    fps: 30 as const,
    activeTemplateId: 'static-album-cover',
    audioMeta: {
      fileName: 'morning_flute_instrumental.mp3',
      fileSize: 123456,
      mimeType: 'audio/mp3',
      duration: 95,
      sampleRate: 44100,
      channels: 2,
      trimStart: 0,
      trimEnd: 95,
      volume: 1,
      peaks: [0.2, 0.5, 0.3],
    },
    background: { type: 'gradient' as const, style: 'linear' as const, colorA: '#000000', colorB: '#111111', accentGlow: '#222222', gradientAngle: 135 },
    visualizer: { enabled: true, type: 'equalizer' as const, colorPrimary: '#f59e0b', colorSecondary: '#fbbf24', sensitivity: 1, barCount: 32, positionY: 75, height: 120, opacity: 0.9 },
    effects: { vignette: 0.2 },
    textOverlay: { title: 'Morning Flute', artist: '', album: '', subtitle: '', customText: '', fontFamily: 'Inter' as const, color: '#ffffff', accentColor: '#f59e0b', size: 1, position: 'center' as const, animation: 'fade' as const },
    captions: [],
    createdAt: '2026-12-27T00:00:00Z',
    updatedAt: '2026-12-27T00:00:00Z',
  } as unknown as Parameters<typeof buildLocalMusicMetadataDraft>[0]['project'];

  const localDraft = buildLocalMusicMetadataDraft({ project: sampleProject });
  assert.equal(localDraft.detectedGenre, 'Instrumental');
  assert.ok(localDraft.editingPlan, 'Local draft must include an editingPlan');
  assert.equal(localDraft.editingPlan?.templateId, 'anim-moving-gradient');

  const localSeo = buildLocalSeoFallback('Morning Flute', 'Instrumental', 'en');
  assert.equal(localSeo.source, 'local-fallback');
  assert.equal(localSeo.verifiedSignals.length, 0);
  assert.equal(localSeo.sources.length, 0);

  // Mock 429 fallback
  const fallbackRes = await requestGeminiMusicAnalysis(
    { project: sampleProject },
    {
      fetchFn: async () =>
        new Response(JSON.stringify({ error: 'Daily limit reached' }), { status: 429 }),
    },
  );
  assert.equal(fallbackRes.draft.source, 'local-analyzer');
  assert.match(fallbackRes.notice, /local draft/i);

  // Mock network error SEO fallback
  const seoFallbackRes = await requestGeminiSeoResearch(
    { songTitle: 'Morning Flute', genre: 'Instrumental', language: 'en' },
    {
      fetchFn: async () => {
        throw new Error('offline');
      },
    },
  );
  assert.equal(seoFallbackRes.result.source, 'local-fallback');
  assert.equal(seoFallbackRes.result.verifiedSignals.length, 0);

  // Pure editing plan application preserves audioMeta
  const plan = buildLocalEditingPlan(sampleProject, 'Rajasthani Songs', 'Padharo Mhare Desh', 'Subscribe Now', {
    durationSec: 95,
    estimatedBpm: 112,
    energyLevel: 'high',
    peakRms: 0.8,
    avgRms: 0.25,
    dynamicRange: 'punchy',
  });
  const updated = applyEditingPlanToProject(sampleProject, plan);
  assert.equal(updated.activeTemplateId, 'raj-folk-music');
  assert.equal(updated.effects.colorGrade, 'warm');
  assert.equal(updated.effects.imageMotion, 'pan-right');
  assert.equal(updated.cartoonDanceConfig?.enabled, true);
  assert.equal(updated.cartoonDanceConfig?.style, 'royal-folk-dance');
  assert.equal(updated.videoEffectPresets?.intensity, 'high');
  assert.equal(updated.audioMeta?.fileName, 'morning_flute_instrumental.mp3');
  assert.equal(sampleProject.activeTemplateId, 'static-album-cover', 'Original project must remain unmutated');
});

test('no fake Midnight Echoes / Studio Session / Acoustic Sessions defaults or stale ChatGPT UI strings remain', () => {
  const fresh = createNewProject('New Music Video');
  assert.equal(fresh.textOverlay.title, '');
  assert.equal(fresh.textOverlay.artist, '');
  assert.equal(fresh.textOverlay.album, '');
  assert.equal(fresh.captions.length, 0);

  assert.equal(stripLegacyPlaceholderValue('Midnight Echoes'), '');
  assert.equal(stripLegacyPlaceholderValue('SAINIWALAA Studio Session'), '');
  assert.equal(stripLegacyPlaceholderValue('Acoustic Sessions Vol. I'), '');
  assert.equal(stripLegacyPlaceholderValue('Basant'), 'Basant');

  // Legacy saved project with old fake defaults still infers title from filename cleanly
  const legacyProject = createNewProject('Midnight Echoes Session');
  legacyProject.textOverlay.title = 'Midnight Echoes';
  legacyProject.textOverlay.artist = 'SAINIWALAA Studio Session';
  legacyProject.textOverlay.album = 'Acoustic Sessions Vol. I';
  legacyProject.audioMeta = {
    fileName: 'Aditya Verma - Basant.mp3',
    duration: 180,
    fileSize: 3_000_000,
    sampleRate: 44100,
    channels: 2,
    mimeType: 'audio/mpeg',
    trimStart: 0,
    trimEnd: 180,
    volume: 1,
    peaks: [],
  };
  const draft = buildLocalMusicMetadataDraft({ project: legacyProject });
  assert.ok(!draft.youtubeTitle.includes('Midnight Echoes'));
  assert.ok(!draft.youtubeDescription.includes('SAINIWALAA Studio Session'));
  assert.ok(!draft.youtubeDescription.includes('Acoustic Sessions Vol. I'));
  assert.ok(draft.youtubeTitle.includes('Basant'));

  const panelSource = fs.readFileSync(path.resolve('src/components/AiMusicAssistantPanel.tsx'), 'utf8');
  assert.ok(!/ChatGPT|OpenAI API/i.test(panelSource), 'Panel UI must not show legacy ChatGPT/OpenAI wording');
});

test('BGM presets, Recommended Mix, and status indicator cover active/muted/none accurately', () => {
  assert.deepEqual([...BGM_QUICK_VOLUME_PRESETS], [0, 0.1, 0.2, 0.3, 0.5, 0.75, 1.0]);
  assert.deepEqual(RECOMMENDED_MIX_VOLUMES, { main: 1.0, bgm: 0.2 });

  const baseBg = {
    fileName: 'The Soundlings - DaDaDum.mp3',
    fileSize: 2_400_000,
    mimeType: 'audio/mpeg',
    duration: 99.71,
    volume: 0.35,
    muted: false,
    enabled: true,
    loop: true,
    trimStart: 0,
    trimEnd: 99.71,
    fadeIn: 0,
    fadeOut: 0,
  };

  assert.deepEqual(getBgmStatusInfo(null, false, true), {
    status: 'none',
    label: 'No BGM Added',
    trackName: null,
    volumePercent: 0,
    includedInExport: false,
  });
  assert.deepEqual(getBgmStatusInfo(baseBg, false, true), {
    status: 'none',
    label: 'No BGM Added',
    trackName: null,
    volumePercent: 0,
    includedInExport: false,
  });

  const active = getBgmStatusInfo({ ...baseBg, volume: 0.2 }, true, true);
  assert.equal(active.status, 'active');
  assert.equal(active.label, 'BGM Active');
  assert.equal(active.trackName, 'The Soundlings - DaDaDum.mp3');
  assert.equal(active.volumePercent, 20);
  assert.equal(active.includedInExport, true);

  assert.equal(getBgmStatusInfo({ ...baseBg, muted: true }, true, true).status, 'muted');
  assert.equal(getBgmStatusInfo({ ...baseBg, muted: true }, true, true).label, 'BGM Muted');
  assert.equal(getBgmStatusInfo({ ...baseBg, muted: true }, true, true).includedInExport, false);
  assert.equal(getBgmStatusInfo({ ...baseBg, volume: 0 }, true, true).status, 'muted');
  assert.equal(getBgmStatusInfo({ ...baseBg, enabled: false }, true, true).status, 'muted');
  assert.equal(getBgmStatusInfo(baseBg, true, false).status, 'muted');
});

test('BGM export mix verifies all 5 volume combinations, mute exclusion, and soft-clip limiting', () => {
  const sampleRate = 44100;
  const durationSec = 1.0;
  const samples = Math.floor(sampleRate * durationSec);
  const mainFreq = 440;
  const bgmFreq = 1100;
  const baseAmp = 0.55;

  const makeSinePcm = (freq: number, amp: number) => {
    const left = new Float32Array(samples);
    const right = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const v = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
      left[i] = v;
      right[i] = v;
    }
    return { left, right, sampleRate, duration: durationSec };
  };

  const measureToneAmp = (buf: Float32Array, freq: number): number => {
    let re = 0;
    let im = 0;
    for (let i = 0; i < buf.length; i++) {
      const angle = (2 * Math.PI * freq * i) / sampleRate;
      re += buf[i] * Math.cos(angle);
      im -= buf[i] * Math.sin(angle);
    }
    return (2 * Math.hypot(re, im)) / buf.length;
  };

  const mainPcm = makeSinePcm(mainFreq, baseAmp);
  const bgmPcm = makeSinePcm(bgmFreq, baseAmp);

  const runMix = (mainVolume: number, bgmVolume: number, bgmMuted = false) =>
    mixStudioExportStereoPcm({
      mainPcm,
      mainTrimStart: 0,
      mainTrimEnd: durationSec,
      mainVolume,
      mainMuted: false,
      bgMusic: {
        pcm: bgmPcm,
        config: {
          fileName: 'test-bgm.mp3',
          fileSize: 256_000,
          mimeType: 'audio/mpeg',
          duration: durationSec,
          volume: bgmVolume,
          muted: bgmMuted,
          enabled: true,
          loop: false,
          trimStart: 0,
          trimEnd: durationSec,
          fadeIn: 0,
          fadeOut: 0,
        },
      },
      sampleRate,
      segmentStartSec: 0,
      segmentDurationSec: durationSec,
      totalDurationSec: durationSec,
    });

  const combos = [
    { label: 'Original 100%, BGM 20%', main: 1.0, bgm: 0.2 },
    { label: 'Original 100%, BGM 10%', main: 1.0, bgm: 0.1 },
    { label: 'Original 100%, BGM 0%', main: 1.0, bgm: 0.0 },
    { label: 'Original 70%, BGM 30%', main: 0.7, bgm: 0.3 },
    { label: 'Original 100%, BGM 100%', main: 1.0, bgm: 1.0 },
  ];

  const results = combos.map((c) => {
    const out = runMix(c.main, c.bgm);
    const mainAmp = measureToneAmp(out.left, mainFreq);
    const bgmAmp = measureToneAmp(out.left, bgmFreq);
    let peak = 0;
    for (let i = 0; i < out.left.length; i++) {
      peak = Math.max(peak, Math.abs(out.left[i]), Math.abs(out.right[i]));
    }
    return { ...c, mainAmp, bgmAmp, peak, out };
  });

  // Combinations 1–4 remain below the 0.96 limiter threshold so tone amplitudes match linearly
  for (const r of results.slice(0, 4)) {
    const expectedMain = baseAmp * r.main;
    const expectedBgm = baseAmp * r.bgm;
    assert.ok(
      Math.abs(r.mainAmp - expectedMain) < 0.005,
      `${r.label}: expected main amp ~${expectedMain.toFixed(4)}, got ${r.mainAmp.toFixed(4)}`,
    );
    assert.ok(
      Math.abs(r.bgmAmp - expectedBgm) < 0.005,
      `${r.label}: expected BGM amp ~${expectedBgm.toFixed(4)}, got ${r.bgmAmp.toFixed(4)}`,
    );
    assert.ok(r.peak <= 0.96, `${r.label}: unexpected clipping peak ${r.peak.toFixed(4)}`);
  }

  // Combination 3 (0% BGM) matches solo main and has zero BGM bleed
  const zeroBgm = results[2];
  assert.ok(zeroBgm.bgmAmp < 1e-5, `BGM 0% leaked amplitude ${zeroBgm.bgmAmp}`);

  // Combination 5 (100% / 100%, raw peak 1.10) engages soft-clip limiter cleanly <= 1.0
  const fullMix = results[4];
  assert.ok(fullMix.peak <= 1.0 && fullMix.peak > 0.78, `Soft-clip peak out of range: ${fullMix.peak}`);
  assert.ok(fullMix.mainAmp > 0.5 && fullMix.bgmAmp > 0.5, 'Both 100% tracks must remain strongly present');
  assert.ok(Math.abs(fullMix.mainAmp - fullMix.bgmAmp) < 0.005, '100%/100% mix should balance both sources equally');

  // Muted BGM (even with volume 50%) is bit-identical to BGM 0%
  const mutedOut = runMix(1.0, 0.5, true);
  assert.deepEqual(mutedOut.left, zeroBgm.out.left);
  assert.deepEqual(mutedOut.right, zeroBgm.out.right);

  console.log(
    '[BGM_MIX_VERIFICATION]',
    JSON.stringify(
      results.map((r) => ({
        label: r.label,
        mainAmp: Number(r.mainAmp.toFixed(4)),
        bgmAmp: Number(r.bgmAmp.toFixed(4)),
        mainPctOfBase: Number(((r.mainAmp / baseAmp) * 100).toFixed(1)),
        bgmPctOfBase: Number(((r.bgmAmp / baseAmp) * 100).toFixed(1)),
        peak: Number(r.peak.toFixed(4)),
      })),
    ),
  );
});

test('BGM UI controls, status indicators, and export parity wiring are present', () => {
  const toolbarSrc = fs.readFileSync(path.resolve('src/components/StudioQuickToolsBar.tsx'), 'utf8');
  assert.ok(toolbarSrc.includes('Recommended Mix'), 'Toolbar must include Recommended Mix button');
  assert.ok(toolbarSrc.includes('BGM_QUICK_VOLUME_PRESETS'), 'Toolbar must render quick volume presets');
  assert.ok(toolbarSrc.includes('getBgmStatusInfo'), 'Toolbar must derive status from getBgmStatusInfo');
  assert.ok(toolbarSrc.includes('Original Song Volume'), 'Toolbar must show Original Song Volume label');

  const exportPanelSrc = fs.readFileSync(path.resolve('src/components/ExportPanel.tsx'), 'utf8');
  assert.ok(exportPanelSrc.includes('getBgmStatusInfo'), 'ExportPanel must derive status from getBgmStatusInfo');
  assert.ok(exportPanelSrc.includes('Export Audio Mix'), 'ExportPanel must show Export Audio Mix summary');
  assert.ok(exportPanelSrc.includes('mainExportVolPct'), 'ExportPanel cache key must track main song volume');
  assert.ok(exportPanelSrc.includes('bgmNameSig'), 'ExportPanel cache key must track BGM track filename');

  const exporterSrc = fs.readFileSync(path.resolve('src/utils/videoExporter.ts'), 'utf8');
  const bgTrackChecks = exporterSrc.match(/bgTrackOn/g) ?? [];
  assert.ok(bgTrackChecks.length >= 2, 'Both WebCodecs and FFmpeg export paths must respect bgTrackOn');
});

test('BGM reliability: URL encoding, bounded HEAD concurrency, timeout, abort, retry, and Allada/Basant/DaDaDum progress', async () => {
  assert.equal(
    encodeBuiltInMusicUrl('/music/Kevin MacLeod - Allada.mp3'),
    '/music/Kevin%20MacLeod%20-%20Allada.mp3',
  );
  assert.equal(
    encodeBuiltInMusicUrl('/music/Aditya Verma - Basant.mp3'),
    '/music/Aditya%20Verma%20-%20Basant.mp3',
  );
  assert.equal(
    encodeBuiltInMusicUrl('/music/The Soundlings - DaDaDum.mp3'),
    '/music/The%20Soundlings%20-%20DaDaDum.mp3',
  );

  // Bounded concurrency across all 19 real tracks in manifest.json
  const manifestPath = path.resolve(process.cwd(), 'public/music/manifest.json');
  const rawBytes = fs.readFileSync(manifestPath);
  let active = 0;
  let maxActive = 0;
  const concurrentFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url === '/music/manifest.json') {
      return new Response(rawBytes, { status: 200, headers: { 'content-type': 'application/json' } });
    }
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 8));
    active -= 1;
    if (init?.method === 'HEAD') {
      return new Response(null, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\/+/, ''));
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'content-length': String(buf.byteLength) },
    });
  };

  const manifestRes = await loadBuiltInMusicManifest(concurrentFetch);
  assert.equal(manifestRes.playable.length, 19);
  assert.equal(manifestRes.missing.length, 0);
  assert.ok(
    maxActive <= BUILT_IN_VERIFY_CONCURRENCY,
    `Expected HEAD concurrency <= ${BUILT_IN_VERIFY_CONCURRENCY}, got ${maxActive}`,
  );

  // Verify streaming progress on Allada, Basant, DaDaDum
  for (const targetTitle of ['Allada', 'Basant', 'DaDaDum']) {
    const track = manifestRes.playable.find((t) => t.title === targetTitle);
    assert.ok(track, `Expected "${targetTitle}" in manifest`);
    let lastLoaded = 0;
    let lastTotal = 0;
    const file = await fetchBuiltInTrackAsFile(track, concurrentFetch, {
      onProgress: (loaded, total) => {
        lastLoaded = loaded;
        lastTotal = total;
      },
    });
    assert.ok(file.size > 1_000_000, `${targetTitle} should be >1MB`);
    assert.equal(lastLoaded, file.size, `${targetTitle} final progress should match file size`);
    assert.equal(lastTotal, file.size, `${targetTitle} content-length should match file size`);
  }

  // Transient failure retries once and succeeds without leaving stuck state
  let attempts = 0;
  const flakyFetch = async (): Promise<Response> => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('temporary socket reset');
    }
    return new Response(new Uint8Array(1024), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    });
  };
  const alladaTrack = manifestRes.playable.find((t) => t.title === 'Allada')!;
  const recoveredFile = await fetchBuiltInTrackAsFile(alladaTrack, flakyFetch, { retries: 1 });
  assert.equal(attempts, 2);
  assert.equal(recoveredFile.size, 1024);

  // Timeout aborts hung fetch cleanly
  const hangingFetch = (_url: string, init?: RequestInit): Promise<Response> =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('aborted', 'AbortError'));
      });
    });
  await assert.rejects(
    () => fetchBuiltInTrackAsFile(alladaTrack, hangingFetch, { timeoutMs: 30, retries: 0 }),
    /Timed out (loading|downloading)/i,
  );

  // Caller abort rejects immediately with AbortError (no retry)
  const ac = new AbortController();
  ac.abort();
  let abortAttempts = 0;
  await assert.rejects(
    () =>
      fetchBuiltInTrackAsFile(
        alladaTrack,
        async () => {
          abortAttempts += 1;
          return new Response(new Uint8Array(16), { status: 200 });
        },
        { signal: ac.signal, retries: 2 },
      ),
    (err: unknown) => err instanceof Error && err.name === 'AbortError',
  );
  assert.equal(abortAttempts, 0);

  // Deterministic 404 never retries
  let notFoundAttempts = 0;
  await assert.rejects(
    () =>
      fetchBuiltInTrackAsFile(
        alladaTrack,
        async () => {
          notFoundAttempts += 1;
          return new Response(null, { status: 404 });
        },
        { retries: 2 },
      ),
    /HTTP 404/i,
  );
  assert.equal(notFoundAttempts, 1);
});

test('BGM reliability: Green Added gating, Failed — Retry, 100/20 defaults, abort guard, and stale-track unmute fix', () => {
  const panelSrc = fs.readFileSync(path.resolve('src/components/BuiltInMusicLibraryPanel.tsx'), 'utf8');
  assert.ok(panelSrc.includes('Added ✓'), 'Panel must display green Added ✓ button when connected');
  assert.ok(panelSrc.includes('Failed — Retry'), 'Panel must display Failed — Retry button on failure');
  assert.ok(panelSrc.includes('activeBgConnected'), 'Green Added must be gated by activeBgConnected');
  assert.ok(panelSrc.includes('Audio Engine Ready'), 'Panel must confirm Audio Engine connection');

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('bgmAddRequestIdRef'), 'App must guard concurrent built-in BGM add requests');
  assert.ok(appSrc.includes('bgmAddAbortRef'), 'App must abort stale in-flight BGM add requests');
  assert.ok(appSrc.includes('companionAudio.isBgReady()'), 'App must verify Audio Engine connection before success');
  assert.ok(appSrc.includes('RECOMMENDED_MIX_VOLUMES.bgm'), 'New BGM tracks must default to recommended 20% volume');
  assert.ok(appSrc.includes('RECOMMENDED_MIX_VOLUMES.main'), 'New main songs must default to recommended 100% volume');
  assert.ok(appSrc.includes('nextTracksForEngine'), 'handleUpdateBgMusicConfig must use freshly synced tracks on unmute');
  assert.ok(appSrc.includes('playAttemptIdRef'), 'handlePlayPause must guard AudioContext.resume sync');

  const libPageSrc = fs.readFileSync(path.resolve('src/components/MusicLibraryPage.tsx'), 'utf8');
  assert.ok(libPageSrc.includes('isBgConnected'), 'MusicLibraryPage must forward isBgConnected');
  assert.ok(libPageSrc.includes('throw err;'), 'MusicLibraryPage must rethrow add errors so Retry state triggers');
});

test('builtInMusicLibrary persistent Cache Storage: no repeat downloads, HEAD skip, version invalidation & fallback', async () => {
  clearBuiltInFileCache();

  // Minimal in-memory CacheStorage implementation simulating persistent browser cache
  const createFakeCacheStorage = (initial: Record<string, Map<string, Response>> = {}) => {
    const buckets = new Map<string, Map<string, Response>>(
      Object.entries(initial).map(([k, v]) => [k, new Map(v)]),
    );
    const storage: CacheStorageLike = {
      async open(name: string) {
        if (!buckets.has(name)) buckets.set(name, new Map());
        const map = buckets.get(name)!;
        return {
          async match(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : req.toString();
            const found = map.get(key);
            return found ? found.clone() : undefined;
          },
          async put(req: RequestInfo | URL, res: Response) {
            const key = typeof req === 'string' ? req : req.toString();
            map.set(key, res.clone());
          },
          async delete(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : req.toString();
            return map.delete(key);
          },
          async keys() {
            return Array.from(map.keys()).map((k) => new Request(`http://localhost${k}`));
          },
          async add() {},
          async addAll() {},
          async matchAll() {
            return [];
          },
        } as unknown as Cache;
      },
      async keys() {
        return Array.from(buckets.keys());
      },
      async delete(name: string) {
        return buckets.delete(name);
      },
    };
    return { storage, buckets };
  };

  const { storage, buckets } = createFakeCacheStorage({
    'sainiwalaa-builtin-music-v0-old': new Map(),
    'other-app-cache': new Map(),
  });

  // Prune removes old built-in buckets without touching unrelated caches
  await pruneStaleBuiltInMusicCaches(storage);
  assert.equal(buckets.has('sainiwalaa-builtin-music-v0-old'), false);
  assert.equal(buckets.has('other-app-cache'), true);

  const manifestPath = path.resolve(process.cwd(), 'public/music/manifest.json');
  const rawManifestV1 = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const tracks = normalizeBuiltInManifest(rawManifestV1);
  const allada = tracks.find((t) => t.title === 'Allada')!;
  const basant = tracks.find((t) => t.title === 'Basant')!;
  const dadadum = tracks.find((t) => t.title === 'DaDaDum')!;

  const getCounts = new Map<string, number>();
  const headCounts = new Map<string, number>();
  let manifestVersion = 1;
  const mockFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url === '/music/manifest.json') {
      return new Response(JSON.stringify({ ...rawManifestV1, version: manifestVersion }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (init?.method === 'HEAD') {
      headCounts.set(url, (headCounts.get(url) ?? 0) + 1);
      return new Response(null, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    getCounts.set(url, (getCounts.get(url) ?? 0) + 1);
    const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\/+/, ''));
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'content-length': String(buf.byteLength) },
    });
  };

  // First add loads from network and populates Cache Storage
  for (const t of [allada, basant, dadadum]) {
    const first = await loadBuiltInTrackAsset(t, mockFetch, { cacheStorage: storage });
    assert.equal(first.source, 'network');
    assert.equal(getCounts.get(t.filePath), 1);

    // Repeat add (simulates remove/re-add and browser refresh) hits persistent cache with 0 network GETs
    const second = await loadBuiltInTrackAsset(t, mockFetch, { cacheStorage: storage });
    assert.equal(second.source, 'cache');
    assert.equal(second.file.size, first.file.size);
    assert.equal(getCounts.get(t.filePath), 1);
  }

  // Wait for async cache.put microtasks to settle
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(buckets.get(BUILT_IN_MUSIC_CACHE_NAME)?.has(encodeBuiltInMusicUrl(allada.filePath)));

  // Subsequent manifest load skips HEAD probes for cached Allada, Basant, DaDaDum
  const manifestReload = await loadBuiltInMusicManifest(mockFetch, storage);
  assert.equal(manifestReload.playable.length, 19);
  assert.equal(headCounts.get(allada.filePath) ?? 0, 0);
  assert.equal(headCounts.get(basant.filePath) ?? 0, 0);
  assert.equal(headCounts.get(dadadum.filePath) ?? 0, 0);

  // Manifest version bump invalidates stale cached MP3s safely
  manifestVersion = 2;
  await loadBuiltInMusicManifest(mockFetch, storage);
  assert.equal(buckets.get(BUILT_IN_MUSIC_CACHE_NAME)?.has(encodeBuiltInMusicUrl(allada.filePath)), false);
  const afterBump = await loadBuiltInTrackAsset(allada, mockFetch, { cacheStorage: storage });
  assert.equal(afterBump.source, 'network');
  assert.equal(getCounts.get(allada.filePath), 2);

  // Broken Cache Storage falls back cleanly to static asset fetch
  const brokenStorage: CacheStorageLike = {
    async open() {
      throw new Error('SecurityError: Cache API disabled');
    },
  };
  const fallback = await loadBuiltInTrackAsset(basant, mockFetch, { cacheStorage: brokenStorage });
  assert.equal(fallback.source, 'network');
  assert.ok(fallback.file.size > 1_000_000);

  // Ensure App.tsx does NOT duplicate built-in MP3 bytes into IndexedDB & reuses decoded AudioBuffers
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('builtInDecodedCacheRef'), 'App must reuse decoded built-in AudioBuffers');
  assert.ok(appSrc.includes('builtInFilePath: track.filePath'), 'App must store static path reference only');
  assert.ok(
    appSrc.includes("void deleteProjectMediaSlot(targetProjectId, 'bgMusic')"),
    'Built-in tracks must not duplicate MP3 bytes into IndexedDB',
  );
  const builtInHandlerStart = appSrc.indexOf('const handleSelectBuiltInBgMusic =');
  const builtInHandlerEnd = appSrc.indexOf('const handleRemoveBgMusic =', builtInHandlerStart);
  assert.ok(builtInHandlerStart !== -1 && builtInHandlerEnd > builtInHandlerStart);
  const builtInHandlerSrc = appSrc.slice(builtInHandlerStart, builtInHandlerEnd);
  assert.ok(
    !builtInHandlerSrc.includes("saveProjectMedia("),
    'Built-in add handler must never write MP3 bytes to IndexedDB',
  );
});

test('ALL 19 built-in tracks: zero HEAD probes, 1st-load cache write, repeat-add 0 GETs, watchdog & separation from 5 Local Uploads', async () => {
  clearBuiltInRuntimeCaches();

  const createFakeCacheStorage = () => {
    const buckets = new Map<string, Map<string, Response>>();
    const storage: CacheStorageLike = {
      async open(name: string) {
        if (!buckets.has(name)) buckets.set(name, new Map());
        const map = buckets.get(name)!;
        return {
          async match(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : req.toString();
            const found = map.get(key);
            return found ? found.clone() : undefined;
          },
          async put(req: RequestInfo | URL, res: Response) {
            const key = typeof req === 'string' ? req : req.toString();
            map.set(key, res.clone());
          },
          async delete(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : req.toString();
            return map.delete(key);
          },
          async keys() {
            return Array.from(map.keys()).map((k) => new Request(`http://localhost${k}`));
          },
          async add() {},
          async addAll() {},
          async matchAll() {
            return [];
          },
        } as unknown as Cache;
      },
      async keys() {
        return Array.from(buckets.keys());
      },
      async delete(name: string) {
        return buckets.delete(name);
      },
    };
    return { storage, buckets };
  };

  const { storage, buckets } = createFakeCacheStorage();
  const manifestPath = path.resolve(process.cwd(), 'public/music/manifest.json');
  const rawBytes = fs.readFileSync(manifestPath, 'utf8');
  const getCounts = new Map<string, number>();
  let headCount = 0;

  const diskFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    if (url === '/music/manifest.json') {
      return new Response(rawBytes, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (init?.method === 'HEAD') {
      headCount += 1;
      return new Response(null, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    getCounts.set(url, (getCounts.get(url) ?? 0) + 1);
    const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\/+/, ''));
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'content-length': String(buf.byteLength) },
    });
  };

  // skipHeadProbes: true fires 0 HEAD requests
  const manifest = await loadBuiltInMusicManifest(diskFetch, storage, { skipHeadProbes: true });
  assert.equal(manifest.playable.length, 19);
  assert.equal(headCount, 0, 'Browser UI manifest load must skip redundant HEAD probes');

  // Verify ALL 19 tracks individually: first load = 1 GET, repeat add = 0 GETs (cache hit), refresh = cache hit
  for (const track of manifest.playable) {
    const diskPath = path.resolve(process.cwd(), 'public', track.filePath.replace(/^\/+/, ''));
    const expectedSize = fs.statSync(diskPath).size;

    const first = await loadBuiltInTrackAsset(track, diskFetch, { cacheStorage: storage });
    assert.equal(first.source, 'network', `${track.title} first load should fetch from network`);
    assert.equal(first.file.size, expectedSize, `${track.title} size mismatch on first load`);
    assert.equal(getCounts.get(track.filePath), 1, `${track.title} must perform exactly 1 GET on first load`);
    assert.ok(
      buckets.get(BUILT_IN_MUSIC_CACHE_NAME)?.has(encodeBuiltInMusicUrl(track.filePath)),
      `${track.title} must be persisted in Cache Storage synchronously before returning`,
    );

    // Repeat add / remove-readd / refresh (memory cleared, Cache Storage intact)
    clearBuiltInFileCache();
    const second = await loadBuiltInTrackAsset(track, diskFetch, { cacheStorage: storage });
    assert.equal(second.source, 'cache', `${track.title} repeat add/refresh must hit persistent cache`);
    assert.equal(second.file.size, expectedSize, `${track.title} size mismatch from cache`);
    assert.equal(getCounts.get(track.filePath), 1, `${track.title} repeat add/refresh must make 0 extra GETs`);
  }

  // In-flight chunk watchdog: slow-but-active stream (> timeoutMs total) succeeds cleanly
  const activeStreamFetch = async (): Promise<Response> => {
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        for (let i = 0; i < 4; i++) {
          await new Promise((r) => setTimeout(r, 25));
          controller.enqueue(new Uint8Array(64).fill(i + 1));
        }
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'content-length': '256' },
    });
  };
  const slowTrack = manifest.playable[0];
  let progressCalls = 0;
  const streamed = await loadBuiltInTrackAsset(slowTrack, activeStreamFetch, {
    timeoutMs: 60,
    retries: 0,
    skipCache: true,
    onProgress: () => {
      progressCalls += 1;
    },
  });
  assert.equal(streamed.file.size, 256);
  assert.ok(progressCalls >= 4);

  // Confirm MAX_LIBRARY_SONGS stays strictly 5 and separate from built-in library
  assert.equal(MAX_LIBRARY_SONGS, 5);

  // Confirm root-cause fixes are wired in source
  const libSrc = fs.readFileSync(path.resolve('src/utils/builtInMusicLibrary.ts'), 'utf8');
  assert.equal(/\bres\.clone\s*\(/.test(libSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), false, 'Must not clone large MP3 response streams');
  assert.ok(libSrc.includes('inFlightAssetLoads'), 'Must deduplicate in-flight built-in asset GETs');
  assert.ok(libSrc.includes('resetTimeout'), 'Must use inactivity watchdog for streaming MP3 downloads');

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('inFlightBuiltInDecodesRef'), 'App must deduplicate concurrent built-in decodes');
  assert.ok(appSrc.includes('activeProjIdRef'), 'App must guard project-switch BGM races');
  assert.ok(appSrc.includes('Loading first time:'), 'App must display honest Loading first time status');
  assert.ok(appSrc.includes('skipHeadProbes: true'), 'App must skip HEAD probes on built-in manifest load');
});

test('runtime fix: Basant, Campfire Song & DaDaDum cache-first preview, absolute-origin key fallback & unified connect pipeline', async () => {
  clearBuiltInRuntimeCaches();

  const createFakeCacheStorage = () => {
    const buckets = new Map<string, Map<string, Response>>();
    const storage: CacheStorageLike = {
      async open(name: string) {
        if (!buckets.has(name)) buckets.set(name, new Map());
        const map = buckets.get(name)!;
        return {
          async match(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : req.toString();
            const found = map.get(key);
            return found ? found.clone() : undefined;
          },
          async put(req: RequestInfo | URL, res: Response) {
            const key = typeof req === 'string' ? req : req.toString();
            map.set(key, res.clone());
          },
          async delete(req: RequestInfo | URL) {
            const key = typeof req === 'string' ? req : req.toString();
            return map.delete(key);
          },
          async keys() {
            return Array.from(map.keys()).map((k) => new Request(k.startsWith('http') ? k : `http://localhost:3000${k}`));
          },
          async add() {},
          async addAll() {},
          async matchAll() {
            return [];
          },
        } as unknown as Cache;
      },
      async keys() {
        return Array.from(buckets.keys());
      },
      async delete(name: string) {
        return buckets.delete(name);
      },
    };
    return { storage, buckets };
  };

  const { storage, buckets } = createFakeCacheStorage();
  const manifestPath = path.resolve(process.cwd(), 'public/music/manifest.json');
  const rawBytes = fs.readFileSync(manifestPath, 'utf8');
  const getCounts = new Map<string, number>();

  const diskFetch = async (url: string): Promise<Response> => {
    if (url === '/music/manifest.json') {
      return new Response(rawBytes, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    getCounts.set(url, (getCounts.get(url) ?? 0) + 1);
    const diskPath = path.resolve(process.cwd(), 'public', url.replace(/^\/+/, ''));
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'content-length': String(buf.byteLength) },
    });
  };

  const manifest = await loadBuiltInMusicManifest(diskFetch, storage, { skipHeadProbes: true });
  const targetTitles = ['Basant', 'Campfire Song', 'DaDaDum'];

  for (const title of targetTitles) {
    const track = manifest.playable.find((t) => t.title === title);
    assert.ok(track, `Track ${title} must exist in manifest`);
    const diskPath = path.resolve(process.cwd(), 'public', track.filePath.replace(/^\/+/, ''));
    const expectedSize = fs.statSync(diskPath).size;

    // 1. Uncached: preview helper returns null with 0 network GETs
    const beforeBlob = await getCachedBuiltInTrackBlob(track, storage);
    assert.equal(beforeBlob, null, `${title} should not report cached blob before first load`);
    assert.equal(getCounts.get(track.filePath) ?? 0, 0);

    // 2. First Add: single network GET, exact disk size, persisted in Cache Storage
    const first = await loadBuiltInTrackAsset(track, diskFetch, { cacheStorage: storage });
    assert.equal(first.source, 'network');
    assert.equal(first.file.size, expectedSize);
    assert.equal(getCounts.get(track.filePath), 1);

    // 3. Second Add (Cache Storage hit with injected diskFetch): 0 extra GETs
    const second = await loadBuiltInTrackAsset(track, diskFetch, { cacheStorage: storage });
    assert.equal(second.source, 'cache');
    assert.equal(second.file.size, expectedSize);
    assert.equal(getCounts.get(track.filePath), 1);

    // 4. Remove/Re-add + Refresh simulation (memory cleared, Cache Storage intact): cache hit, 0 extra GETs
    clearBuiltInFileCache();
    const afterRefresh = await loadBuiltInTrackAsset(track, diskFetch, { cacheStorage: storage });
    assert.equal(afterRefresh.source, 'cache');
    assert.equal(afterRefresh.file.size, expectedSize);
    assert.equal(getCounts.get(track.filePath), 1);

    // 5. Cache-first preview blob returns exact MP3 bytes with 0 extra GETs
    clearBuiltInFileCache();
    const previewBlob = await getCachedBuiltInTrackBlob(track, storage);
    assert.ok(previewBlob, `${title} preview blob must resolve from Cache Storage`);
    assert.equal(previewBlob.size, expectedSize);
    assert.equal(getCounts.get(track.filePath), 1);
  }

  // Absolute-origin Cache Storage key fallback (e.g., cached under https/http origin URL)
  clearBuiltInRuntimeCaches();
  const campfire = manifest.playable.find((t) => t.title === 'Campfire Song');
  assert.ok(campfire);
  const absStorage = createFakeCacheStorage();
  const absCache = await absStorage.storage.open(BUILT_IN_MUSIC_CACHE_NAME);
  const absUrl = `http://localhost:3000${encodeBuiltInMusicUrl(campfire.filePath)}`;
  const campfireBytes = fs.readFileSync(path.resolve(process.cwd(), 'public', campfire.filePath.replace(/^\/+/, '')));
  await absCache.put(
    absUrl,
    new Response(campfireBytes, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'content-length': String(campfireBytes.byteLength) },
    }),
  );

  const origLocationDesc = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: { origin: 'http://localhost:3000' },
  });
  try {
    let absFetchCalls = 0;
    const failIfFetched = async (): Promise<Response> => {
      absFetchCalls += 1;
      throw new Error('Should hit absolute-origin cache entry without fetching');
    };
    const matched = await loadBuiltInTrackAsset(campfire, failIfFetched, { cacheStorage: absStorage.storage });
    assert.equal(matched.source, 'cache');
    assert.equal(matched.file.size, campfireBytes.byteLength);
    assert.equal(absFetchCalls, 0);
    const absBlob = await getCachedBuiltInTrackBlob(campfire, absStorage.storage);
    assert.ok(absBlob);
    assert.equal(absBlob.size, campfireBytes.byteLength);
  } finally {
    if (origLocationDesc) {
      Object.defineProperty(globalThis, 'location', origLocationDesc);
    } else {
      delete (globalThis as Record<string, unknown>).location;
    }
  }
  assert.ok(absStorage.buckets.get(BUILT_IN_MUSIC_CACHE_NAME)?.has(absUrl));

  // Verify unified audio connect pipeline & honest track-scoped UI wiring
  const libSrc = fs.readFileSync(path.resolve('src/utils/builtInMusicLibrary.ts'), 'utf8');
  assert.ok(libSrc.includes('matchBuiltInCacheEntry'), 'Must match both relative and absolute-origin cache keys');
  assert.ok(libSrc.includes('export async function getCachedBuiltInTrackBlob'), 'Must expose zero-network preview blob helper');

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const connectCallMatches = appSrc.match(/\bconnectDecodedBgBuffer\s*\(/g) ?? [];
  assert.ok(appSrc.includes('const connectDecodedBgBuffer ='), 'connectDecodedBgBuffer helper must be defined');
  assert.equal(connectCallMatches.length, 3, 'connectDecodedBgBuffer must be called by upload, local library, and built-in handlers');
  assert.ok(appSrc.includes('bgmAddProgressState'), 'App must track per-track built-in add progress state');

  const workflowSrc = fs.readFileSync(path.resolve('src/components/StudioWorkflow.tsx'), 'utf8');
  assert.ok(workflowSrc.includes('bgmAddProgressState'), 'StudioWorkflow must forward bgmAddProgressState');

  const quickBarSrc = fs.readFileSync(path.resolve('src/components/StudioQuickToolsBar.tsx'), 'utf8');
  assert.ok(quickBarSrc.includes('addProgressState={bgmAddProgressState}'), 'StudioQuickToolsBar must pass addProgressState to BuiltInMusicLibraryPanel');

  const libraryPageSrc = fs.readFileSync(path.resolve('src/components/MusicLibraryPage.tsx'), 'utf8');
  assert.ok(libraryPageSrc.includes('addProgressState={bgmAddProgressState}'), 'MusicLibraryPage must pass addProgressState to BuiltInMusicLibraryPanel');

  const panelSrc = fs.readFileSync(path.resolve('src/components/BuiltInMusicLibraryPanel.tsx'), 'utf8');
  assert.ok(panelSrc.includes('Ready · Cached'), 'Panel must label cached tracks explicitly as Ready · Cached');
  assert.ok(panelSrc.includes('Not cached'), 'Panel must label uncached tracks honestly as Not cached');
  assert.ok(panelSrc.includes('Decoding'), 'Panel must display Decoding phase');
  assert.ok(panelSrc.includes('Loading first time'), 'Panel must display Loading first time phase per track');
  assert.ok(panelSrc.includes('getCachedBuiltInTrackBlob'), 'Preview player must read Cache Storage first');
});

test('BGM UX & audio engine fix: fade-preserving volume, safe crossfade switching, immediate remove, Hindi labels & single slider', () => {
  // Fake WebAudio context capturing scheduled gain ramps and start/stop/disconnect calls
  const createdSources: Array<{ started: boolean; stopped: boolean; disconnected: boolean }> = [];
  const createdGains: Array<{
    value: number;
    ramps: Array<{ target: number; time: number }>;
    canceled: number;
    disconnected: boolean;
  }> = [];
  const fakeCtx = {
    currentTime: 0,
    destination: {},
    createBufferSource() {
      const s = {
        buffer: null as AudioBuffer | null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        started: false,
        stopped: false,
        disconnected: false,
        connect() {},
        start() {
          s.started = true;
        },
        stop() {
          s.stopped = true;
        },
        disconnect() {
          s.disconnected = true;
        },
      };
      createdSources.push(s);
      return s as unknown as AudioBufferSourceNode;
    },
    createGain() {
      const g = {
        value: 1,
        ramps: [] as Array<{ target: number; time: number }>,
        canceled: 0,
        disconnected: false,
        gain: {
          get value() {
            return g.value;
          },
          set value(v: number) {
            g.value = v;
          },
          setValueAtTime(v: number) {
            g.value = v;
          },
          linearRampToValueAtTime(target: number, time: number) {
            g.ramps.push({ target, time });
            g.value = target;
          },
          setTargetAtTime(target: number, time: number) {
            g.ramps.push({ target, time });
            g.value = target;
          },
          cancelScheduledValues() {
            g.canceled += 1;
          },
        },
        connect() {},
        disconnect() {
          g.disconnected = true;
        },
      };
      createdGains.push(g);
      return g as unknown as GainNode;
    },
  } as unknown as AudioContext;

  const makeBuf = (dur: number) => ({ duration: dur, sampleRate: 44100, numberOfChannels: 2 } as unknown as AudioBuffer);
  const basantCfg = {
    enabled: true,
    fileName: 'Basant',
    artist: 'Aditya Verma',
    fileSize: 4994649,
    mimeType: 'audio/mpeg',
    duration: 124.8,
    trimStart: 0,
    trimEnd: 124.8,
    volume: 0.3,
    muted: false,
    loop: true,
    fadeIn: 2.0,
    fadeOut: 3.0,
    source: 'builtin' as const,
    builtInTrackId: 'basant',
  };

  const player = new CompanionAudioPlayer();
  player.attachContext(fakeCtx);
  player.setBgBuffer(makeBuf(124.8));
  assert.equal(player.isBgReady(), true);
  player.startSynced({ timelineSec: 1.0, totalDurationSec: 30, bgConfig: basantCfg });
  assert.equal(player.isBgActive(), true);
  assert.equal(player.getRetiringBgCount(), 0);

  // Changing volume mid-fade MUST reschedule remaining fade-in/out ramps rather than wiping them
  const firstGain = createdGains[0];
  firstGain.ramps = [];
  (fakeCtx as unknown as { currentTime: number }).currentTime = 0.25;
  player.updateBgVolume(0.5, false, true);
  assert.ok(
    firstGain.ramps.some((r) => Math.abs(r.target - 0.5) < 0.001),
    'Mid-fade volume change must preserve and reschedule target peak gain',
  );
  assert.ok(
    firstGain.ramps.some((r) => r.target === 0),
    'Mid-fade volume change must preserve trailing fade-out to 0',
  );

  // Setting volume to 0% must NOT disconnect active source
  player.updateBgVolume(0, false, true);
  assert.equal(player.isBgActive(), true, '0% volume must keep active BGM source connected');

  // Switching Basant -> DaDaDum during playback smoothly retires outgoing node (<=1 retiring node)
  player.setBgBuffer(makeBuf(99.7), { crossfadeMs: 80 });
  assert.equal(player.getRetiringBgCount(), 1);
  player.startSynced({
    timelineSec: 1.5,
    totalDurationSec: 30,
    bgConfig: { ...basantCfg, fileName: 'DaDaDum', artist: 'The Soundlings', duration: 99.7, builtInTrackId: 'dadadum' },
    crossfadeInMs: 80,
  });
  assert.equal(player.isBgActive(), true);
  assert.equal(player.getRetiringBgCount(), 1);

  // Rapid third switch immediately stops prior retiring node so duplicates never stack
  player.setBgBuffer(makeBuf(164.2), { crossfadeMs: 80 });
  assert.equal(createdSources[0].stopped, true, 'Previous retiring source must be stopped immediately on rapid switch');
  assert.equal(player.getRetiringBgCount(), 1);

  // Remove BGM stops & disconnects active AND retiring nodes immediately
  player.setBgBuffer(null);
  assert.equal(player.isBgActive(), false);
  assert.equal(player.isBgReady(), false);
  assert.equal(player.getRetiringBgCount(), 0);
  assert.equal(createdSources[1].stopped, true);

  // Source assertions: always-visible Hindi-friendly panel, Change Music modal, no duplicate BGM volume slider
  const barSrc = fs.readFileSync(path.resolve('src/components/StudioQuickToolsBar.tsx'), 'utf8');
  for (const required of [
    'always-visible-bgm-panel',
    'बैकग्राउंड म्यूजिक',
    'आवाज़ कम-ज्यादा करें',
    'म्यूजिक बदलें',
    'म्यूजिक हटाएँ',
    'म्यूजिक चालू',
    'म्यूजिक म्यूट',
    'BGM ACTIVE ✓',
    'No BGM Added',
    'Loading First Time',
    'Decoding',
    'Connecting',
    'Failed — Retry',
    'Select & Replace',
    'role="dialog"',
    'loadCategorizedMedia',
  ]) {
    assert.ok(barSrc.includes(required), `StudioQuickToolsBar missing required UX element: ${required}`);
  }
  const bgmSliderCount = (barSrc.match(/aria-label="Background Music Volume"/g) ?? []).length;
  assert.equal(bgmSliderCount, 1, 'Must keep exactly one synchronized BGM volume slider (no confusing duplicates)');

  // Verify App.tsx hydration guard, artist field & crossfade switch wiring
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes("savedBgCfg?.source !== 'builtin'"), 'Saved built-in track must not be overridden by stale IndexedDB blob');
  assert.ok(appSrc.includes('crossfadeMs: 80'), 'Live track switching must crossfade safely');
  assert.ok(appSrc.includes('artist: track.artist'), 'Built-in track artist must be preserved on BgMusicConfig');
  assert.ok(appSrc.includes('bgmAddError'), 'App must pass bgmAddError so panel shows Failed — Retry');

  // Verify BgMusicConfig includes optional artist
  const typesSrc = fs.readFileSync(path.resolve('src/types/studio.ts'), 'utf8');
  assert.ok(typesSrc.includes('artist?: string;'));

  // Verify workflow & panel props
  const workflowSrc = fs.readFileSync(path.resolve('src/components/StudioWorkflow.tsx'), 'utf8');
  assert.ok(workflowSrc.includes('bgmAddError={bgmAddError}'));
  const libPanelSrc = fs.readFileSync(path.resolve('src/components/BuiltInMusicLibraryPanel.tsx'), 'utf8');
  assert.ok(libPanelSrc.includes('addButtonLabel'));

  // Verify normalization preserves artist & clears on removal
  const proj = createNewProject('BGM UX Test');
  const withBg = normalizeProject({ ...proj, bgMusicConfig: basantCfg });
  assert.equal(withBg.bgMusicConfig?.artist, 'Aditya Verma');
  assert.equal(withBg.bgMusicConfig?.volume, 0.3);
  const removed = normalizeProject({ ...withBg, bgMusicConfig: null });
  assert.equal(removed.bgMusicConfig, undefined);
});

test('Product Post Studio: 1080x1080 templates, verified discount math, grounded SEO, route & Music Reel handoff', () => {
  // 1. Canvas & template invariants
  assert.equal(PRODUCT_POST_CANVAS_SIZE, 1080);
  assert.equal(MAX_PRODUCT_POST_PHOTOS, 4);
  assert.equal(PRODUCT_POST_TEMPLATES.length, 6);
  const uniqueIds = new Set(PRODUCT_POST_TEMPLATES.map((t) => t.id));
  assert.equal(uniqueIds.size, 6, 'All 6 templates must have unique IDs');

  // 2. Pricing, discount & savings math (strictly verified, never invented)
  const valid = computeProductPricing('₹999', '₹1,999');
  assert.equal(valid.hasValidDiscount, true);
  assert.equal(valid.discountLabel, '50% OFF');
  assert.equal(valid.formattedSavings, '₹1,000');
  assert.equal(valid.warning, null);

  const equal = computeProductPricing('999', '999');
  assert.equal(equal.hasValidDiscount, false);
  assert.equal(equal.discountLabel, null);
  assert.ok(equal.warning);

  const inverted = computeProductPricing('1499', '999');
  assert.equal(inverted.hasValidDiscount, false);
  assert.equal(inverted.discountLabel, null);
  assert.ok(inverted.warning);

  const missingMrp = computeProductPricing('499', '');
  assert.equal(missingMrp.hasValidDiscount, false);
  assert.equal(missingMrp.formattedOffer, '₹499');
  assert.equal(missingMrp.formattedMrp, null);
  assert.equal(missingMrp.discountLabel, null);
  assert.equal(missingMrp.formattedSavings, null);

  const missingBoth = computeProductPricing('', '');
  assert.equal(missingBoth.formattedOffer, null);
  assert.equal(missingBoth.formattedMrp, null);
  assert.equal(missingBoth.discountLabel, null);

  // 3. Grounded SEO across Amazon, Flipkart & Meesho with 0..4 photos
  const marketplaces: ProductMarketplace[] = ['Amazon', 'Flipkart', 'Meesho'];
  for (const [idx, marketplace] of marketplaces.entries()) {
    const sparseInput: ProductPostInput = {
      productName: '',
      marketplace,
      mrp: '',
      offerPrice: '',
      productUrl: 'http://insecure.example.com/item',
      highlights: '',
      ctaText: '',
      includeBranding: false,
      includeDisclosure: true,
      templateId: PRODUCT_POST_TEMPLATES[idx].id,
    };
    const sparse = buildProductPostSeoDraft(sparseInput, 0);
    assert.ok(sparse.title.includes(marketplace));
    assert.ok(!sparse.description.includes('OFF'), 'Must not invent discount when MRP/offer missing');
    assert.ok(!sparse.description.includes('http://insecure.example.com'), 'Must omit non-https URLs');
    assert.ok(sparse.description.includes('#ad'));
    assert.ok(sparse.confirmations.length >= 4);

    const richInput: ProductPostInput = {
      productName: 'Cotton Printed Kurta Set',
      marketplace,
      mrp: '1999',
      offerPrice: '799',
      productUrl: 'https://example.com/product/kurta',
      highlights: 'Soft breathable cotton\nIncludes matching dupatta',
      ctaText: 'BUY NOW',
      includeBranding: true,
      includeDisclosure: true,
      templateId: PRODUCT_POST_TEMPLATES[idx + 3].id,
    };
    const rich = buildProductPostSeoDraft(richInput, idx + 1);
    assert.ok(rich.title.includes('Cotton Printed Kurta Set'));
    assert.ok(rich.title.includes('60% OFF'));
    assert.ok(rich.description.includes('₹1,200'));
    assert.ok(rich.description.includes('https://example.com/product/kurta'));
    assert.ok(rich.description.includes('Soft breathable cotton'));
    assert.ok(rich.hashtags.includes('#SAINIWALAA'));
    assert.ok(rich.hashtags.includes('#ad'));
    assert.ok(rich.communityPostText.includes(marketplace));

    // Verify mapping into existing Studio AiMetadataDraft for YouTube Upload reuse
    const aiMeta = toProductPostAiMetadata(rich, richInput);
    assert.equal(aiMeta.youtubeTitle, rich.title);
    assert.equal(aiMeta.youtubeDescription, rich.description);
    assert.equal(aiMeta.source, 'local-analyzer');
    assert.ok(aiMeta.youtubeTagsInput.includes('SAINIWALAA'));
    assert.ok(aiMeta.hashtagsInput.includes('#ad'));
  }

  // 4. Route & navigation registration
  assert.equal(resolvePageFromLocation('/product-post'), 'product-post');
  assert.equal(resolvePageFromLocation('/', '', '?page=product-post'), 'product-post');
  assert.equal(resolvePageFromLocation('/', '#/product-post'), 'product-post');
  assert.equal(getUrlPathForPage('product-post'), '/?page=product-post');

  // 5. Explore Tools separation (kept separate from Affiliate Video & Song Create)
  const sidebarSrc = fs.readFileSync(path.resolve('src/components/Sidebar.tsx'), 'utf8');
  assert.ok(
    sidebarSrc.includes("{ id: 'product-post', label: 'Product Post Studio', icon: ImagePlus }"),
    'Product Post Studio must be listed in Explore Tools',
  );
  const topBarSrc = fs.readFileSync(path.resolve('src/components/TopBar.tsx'), 'utf8');
  assert.ok(topBarSrc.includes("'product-post': 'Product Post Studio'"));

  // 6. Existing Studio Music Reel reuse & real product pixel preservation
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes("activePage === 'product-post'"));
  assert.ok(appSrc.includes('handleCreateMusicReelFromProductPost'));
  assert.ok(appSrc.includes("saveProjectMedia(created.id, 'bgImage', payload.imageFile, payload.imageFile.name)"));
  assert.ok(appSrc.includes("fit: 'contain'"));
  assert.ok(appSrc.includes('dimOverlay: 0'));
  assert.ok(appSrc.includes('aiMetadata: payload.aiMetadata'));

  const pageSrc = fs.readFileSync(path.resolve('src/components/ProductPostStudioPage.tsx'), 'utf8');
  for (const required of [
    'Download PNG',
    'Download JPG',
    'Create Music Reel',
    'validateImageFile',
    'renderProductPostCanvas',
    'manual',
  ]) {
    assert.ok(pageSrc.includes(required), `ProductPostStudioPage missing required element: ${required}`);
  }

  const designerSrc = fs.readFileSync(path.resolve('src/utils/productPostDesigner.ts'), 'utf8');
  assert.ok(
    designerSrc.includes('Math.min(innerW / natW, innerH / natH)'),
    'Canvas renderer must use contain-fit scaling to preserve uploaded product appearance',
  );
});





