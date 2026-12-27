import type {
  AffiliateSceneItem,
  AspectFormat,
  HookEngineConfig,
  ShayariSlide,
  ShortFormDurationPreset,
  SlideItem,
  StudioProject,
} from '../types/studio';
import {
  createDefaultHookConfig,
  inferHookCategoryFromTemplate,
  normalizeHookConfig,
} from './hookEngine';

export const SHORT_FORM_DURATION_PRESETS: readonly ShortFormDurationPreset[] = [
  15,
  30,
  60,
  90,
  100,
] as const;

export const DEFAULT_SHORT_FORM_DURATION_SEC: ShortFormDurationPreset = 90;
export const MAX_SHORT_FORM_DURATION_SEC = 100;
export const MAX_AFFILIATE_EXTENDED_DURATION_SEC = 300;
export const SHORT_FORM_MIN_HOOK_SEC = 2;
export const SHORT_FORM_MAX_HOOK_SEC = 3;
export const SHORT_FORM_DEFAULT_FADE_OUT_SEC = 2;

export interface ResolvedShortFormDuration {
  isShortForm: boolean;
  /** Selected preset or user target duration (seconds). */
  selectedDurationSec: number;
  /** Final exported video duration (seconds). Always <= 100s for short-form. */
  effectiveDurationSec: number;
  /** Audio trim start inside source buffer (seconds). */
  audioTrimStart: number;
  /** Audio trim end inside source buffer (seconds). Never exceeds sourceDurationSec. */
  audioTrimEnd: number;
  /** Duration of usable audio before any trailing silence padding (seconds). */
  sourceAudioUsedSec: number;
  /** Smooth fade-out length applied at the end of audio (seconds). */
  audioFadeOutSec: number;
  /** True when the source song is longer than the selected short-form duration (e.g. 4:18 -> 90s). */
  audioTrimmedFromLonger: boolean;
  /** True when the source song is shorter than the selected duration (pads silence to keep video exact). */
  audioShorterThanSelected: boolean;
  /** Guaranteed 2–3 second Hook Intro duration for short-form exports (0 for long-form). */
  hookDurationSec: number;
  /** Original source audio duration (seconds). */
  sourceDurationSec: number;
}

/**
 * Determines whether a project/export belongs to a short-form Reel/Short workflow.
 * Long-form landscape YouTube videos, jukeboxes, and multi-song bundles always return false.
 */
export function isShortFormProject(
  project: Pick<
    StudioProject,
    'mode' | 'format' | 'instagramStyleId' | 'slideShowConfig' | 'audioMeta'
  >,
  exportFormat?: AspectFormat,
): boolean {
  const effectiveFormat = exportFormat ?? project.format;

  // Dedicated short-form Reel creators always enforce short-form duration control
  if (project.mode === 'affiliate-reel' || project.mode === 'shayari-reel') {
    return true;
  }

  // Instagram 2026 Reel templates
  if (project.instagramStyleId) {
    return true;
  }

  // YouTube Shorts / vertical 9:16 exports — unless it's explicitly a multi-song landscape bundle
  if (effectiveFormat === 'shorts') {
    return true;
  }

  // Hot Slide Templates used for short-form Stories / Reels / Posts (not landscape long-form)
  if (project.slideShowConfig?.enabled && effectiveFormat !== 'landscape') {
    return true;
  }

  return false;
}

/**
 * Normalizes any numeric value to the nearest valid short-form duration preset
 * or clamps strictly to [1, MAX_SHORT_FORM_DURATION_SEC].
 */
export function normalizeShortFormPreset(value?: number | null): ShortFormDurationPreset {
  if (!Number.isFinite(value) || !value || value <= 0) {
    return DEFAULT_SHORT_FORM_DURATION_SEC;
  }
  const clamped = Math.min(MAX_SHORT_FORM_DURATION_SEC, Math.max(1, value));
  let closest: ShortFormDurationPreset = DEFAULT_SHORT_FORM_DURATION_SEC;
  let bestDiff = Infinity;
  for (const preset of SHORT_FORM_DURATION_PRESETS) {
    const diff = Math.abs(preset - clamped);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = preset;
    }
  }
  return closest;
}

export function clampShortFormDurationSec(value?: number | null): number {
  if (!Number.isFinite(value) || !value || value <= 0) {
    return DEFAULT_SHORT_FORM_DURATION_SEC;
  }
  return Math.max(1, Math.min(MAX_SHORT_FORM_DURATION_SEC, Number(value)));
}

/**
 * Computes a guaranteed visible 2–3 second Hook Intro duration for short-form reels/shorts.
 */
export function computeShortFormHookSec(totalDurationSec: number): number {
  const safe = Math.max(5, Math.min(MAX_SHORT_FORM_DURATION_SEC, totalDurationSec || DEFAULT_SHORT_FORM_DURATION_SEC));
  if (safe <= 15) return 2;
  if (safe <= 30) return 2.5;
  if (safe <= 60) return 2.5;
  return 3;
}

/**
 * Computes the smooth audio fade-out duration (up to 2s, capped at 25% of total duration).
 */
export function computeShortFormFadeOutSec(effectiveDurationSec: number): number {
  if (!Number.isFinite(effectiveDurationSec) || effectiveDurationSec <= 0.5) return 0;
  return Number(Math.min(SHORT_FORM_DEFAULT_FADE_OUT_SEC, effectiveDurationSec * 0.25).toFixed(2));
}

/**
 * Resolves exact synchronized duration, audio trim bounds, fade-out, and Hook Intro
 * for ANY short-form creator while leaving long-form YouTube videos completely untouched.
 */
export function resolveShortFormDuration(
  project: StudioProject,
  sourceAudioDurationSec: number,
  exportFormat?: AspectFormat,
): ResolvedShortFormDuration {
  const sourceDur = Math.max(0, Number.isFinite(sourceAudioDurationSec) ? sourceAudioDurationSec : 0);
  const rawTrimStart = Math.max(0, Math.min(sourceDur, project.audioMeta?.trimStart ?? 0));

  if (!isShortFormProject(project, exportFormat)) {
    const rawTrimEnd =
      project.audioMeta?.trimEnd && project.audioMeta.trimEnd > rawTrimStart
        ? Math.min(sourceDur, project.audioMeta.trimEnd)
        : sourceDur;
    const longDur = Math.max(0, rawTrimEnd - rawTrimStart);
    return {
      isShortForm: false,
      selectedDurationSec: longDur,
      effectiveDurationSec: longDur,
      audioTrimStart: rawTrimStart,
      audioTrimEnd: rawTrimEnd,
      sourceAudioUsedSec: longDur,
      audioFadeOutSec: 0,
      audioTrimmedFromLonger: false,
      audioShorterThanSelected: false,
      hookDurationSec: 0,
      sourceDurationSec: sourceDur,
    };
  }

  // Extended Affiliate Video duration modes (150s, match-audio, custom within 10–300s safe limits)
  if (project.mode === 'affiliate-reel' && project.affiliateConfig?.durationMode) {
    const mode = project.affiliateConfig.durationMode;
    let targetExtended: number | null = null;
    if (mode === '150') {
      targetExtended = 150;
    } else if (mode === 'match-audio' && sourceDur > 0) {
      targetExtended = Math.max(10, Math.min(MAX_AFFILIATE_EXTENDED_DURATION_SEC, Math.round(sourceDur - rawTrimStart)));
    } else if (mode === 'custom' && typeof project.affiliateConfig.customDurationSec === 'number') {
      targetExtended = Math.max(10, Math.min(MAX_AFFILIATE_EXTENDED_DURATION_SEC, Math.round(project.affiliateConfig.customDurationSec)));
    }
    if (targetExtended !== null) {
      const hookDurationSec = 3;
      const audioFadeOutSec = computeShortFormFadeOutSec(targetExtended);
      const availableAudio = Math.max(0, sourceDur - rawTrimStart);
      const audioTrimmedFromLonger = sourceDur > 0 && availableAudio > targetExtended + 0.05;
      const audioShorterThanSelected = sourceDur > 0 && availableAudio < targetExtended - 0.05;
      const sourceAudioUsedSec = Math.min(availableAudio, targetExtended);
      const audioTrimEnd = sourceDur > 0 ? Math.min(sourceDur, rawTrimStart + targetExtended) : 0;
      return {
        isShortForm: true,
        selectedDurationSec: targetExtended,
        effectiveDurationSec: targetExtended,
        audioTrimStart: rawTrimStart,
        audioTrimEnd,
        sourceAudioUsedSec,
        audioFadeOutSec,
        audioTrimmedFromLonger,
        audioShorterThanSelected,
        hookDurationSec,
        sourceDurationSec: sourceDur,
      };
    }
  }

  // Strictly enforce short-form default (90s) and hard ceiling (100s) for legacy short-form reels
  const selected = clampShortFormDurationSec(
    project.shortFormDurationSec ?? DEFAULT_SHORT_FORM_DURATION_SEC,
  );
  const effectiveDurationSec = Math.min(MAX_SHORT_FORM_DURATION_SEC, selected);
  const hookDurationSec = computeShortFormHookSec(effectiveDurationSec);
  const audioFadeOutSec = computeShortFormFadeOutSec(effectiveDurationSec);

  const availableAudio = Math.max(0, sourceDur - rawTrimStart);
  const audioTrimmedFromLonger = sourceDur > 0 && availableAudio > effectiveDurationSec + 0.05;
  const audioShorterThanSelected = sourceDur > 0 && availableAudio < effectiveDurationSec - 0.05;
  const sourceAudioUsedSec = Math.min(availableAudio, effectiveDurationSec);
  const audioTrimEnd = sourceDur > 0 ? Math.min(sourceDur, rawTrimStart + effectiveDurationSec) : 0;

  return {
    isShortForm: true,
    selectedDurationSec: selected,
    effectiveDurationSec,
    audioTrimStart: rawTrimStart,
    audioTrimEnd,
    sourceAudioUsedSec,
    audioFadeOutSec,
    audioTrimmedFromLonger,
    audioShorterThanSelected,
    hookDurationSec,
    sourceDurationSec: sourceDur,
  };
}

/**
 * Ensures every short-form project has an active 2–3 second Hook Intro that renders
 * identically in both live preview and exported MP4 frames.
 */
export function ensureShortFormHookConfig(
  project: StudioProject,
  totalDurationSec: number,
): HookEngineConfig {
  const hookSec = computeShortFormHookSec(totalDurationSec);
  const inferredCat = inferHookCategoryFromTemplate(
    project.activeTemplateId,
    project.instagramStyleId,
    project.mode === 'affiliate-reel'
      ? 'product affiliate'
      : project.mode === 'shayari-reel'
        ? 'shayari'
        : undefined,
  );

  const existing = project.hookConfig ? normalizeHookConfig(project.hookConfig) : undefined;
  const base = existing ?? createDefaultHookConfig(inferredCat, true);

  // If the user hasn't customized a longer hook explicitly for Instagram 10s, or if hook is disabled,
  // guarantee a crisp visible 2–3 second opening hook inside the short-form MP4.
  const effectiveHookSec =
    existing && existing.enabled && existing.durationSec <= SHORT_FORM_MAX_HOOK_SEC
      ? Math.max(SHORT_FORM_MIN_HOOK_SEC, existing.durationSec)
      : hookSec;

  const markers: [number, number, number, number] = [
    Number((effectiveHookSec * 0.3).toFixed(2)),
    Number((effectiveHookSec * 0.6).toFixed(2)),
    Number((effectiveHookSec * 0.82).toFixed(2)),
    effectiveHookSec,
  ];

  // Auto-populate headline from project context when empty
  const fallbackHeadline =
    project.mode === 'affiliate-reel'
      ? project.affiliateConfig?.productName?.trim() || base.hookHeadline
      : project.textOverlay.title?.trim() || base.hookHeadline;

  return {
    ...base,
    enabled: true,
    durationSec: effectiveHookSec,
    markers,
    hookHeadline: base.hookHeadline || fallbackHeadline,
  };
}

/**
 * Automatically distributes Affiliate scenes across the exact target short-form duration.
 * Scene 1 is always reserved as a visible 2–3s Hook Intro.
 */
export function distributeAffiliateScenes(
  scenes: AffiliateSceneItem[],
  totalDurationSec: number,
  hookSec = computeShortFormHookSec(totalDurationSec),
  allowExtended = false,
): AffiliateSceneItem[] {
  const target = allowExtended
    ? Math.max(10, Math.min(MAX_AFFILIATE_EXTENDED_DURATION_SEC, Math.round(totalDurationSec || 90)))
    : clampShortFormDurationSec(totalDurationSec);
  const safeHook = Math.min(SHORT_FORM_MAX_HOOK_SEC, Math.max(SHORT_FORM_MIN_HOOK_SEC, hookSec));

  if (!scenes || scenes.length === 0) {
    return [
      {
        id: 'aff-scene-intro-0',
        type: 'intro',
        label: 'Hook Intro',
        duration: safeHook,
        transition: 'zoom',
        textAnimation: 'zoom-in',
      },
      {
        id: 'aff-scene-showcase-1',
        type: 'showcase',
        label: 'Product Showcase',
        duration: Number(Math.max(1, target - safeHook).toFixed(2)),
        transition: 'smooth-slide',
        textAnimation: 'slide-up',
      },
    ];
  }

  const firstIsIntro = scenes[0].type === 'intro';
  const introScene: AffiliateSceneItem = firstIsIntro
    ? { ...scenes[0], duration: Number(safeHook.toFixed(2)) }
    : {
        id: 'aff-scene-intro-auto',
        type: 'intro',
        label: 'Hook Intro',
        duration: Number(safeHook.toFixed(2)),
        transition: 'zoom',
        textAnimation: 'zoom-in',
      };

  const rest = firstIsIntro ? scenes.slice(1) : scenes;
  if (rest.length === 0) {
    return [{ ...introScene, duration: Number(target.toFixed(2)) }];
  }

  const remaining = Math.max(0.5, target - introScene.duration);
  const weightSum = rest.reduce((acc, sc) => acc + Math.max(0.5, sc.duration || 1), 0);

  let used = 0;
  const distributed = rest.map((sc, idx) => {
    const isLast = idx === rest.length - 1;
    const raw = isLast
      ? remaining - used
      : (Math.max(0.5, sc.duration || 1) / weightSum) * remaining;
    const rounded = Math.max(0.5, Number(raw.toFixed(2)));
    used += rounded;
    return {
      ...sc,
      duration: rounded,
    };
  });

  // Final micro-correction so exact sum === target within 0.01s
  const totalNow = introScene.duration + distributed.reduce((s, x) => s + x.duration, 0);
  const diff = Number((target - totalNow).toFixed(2));
  if (Math.abs(diff) > 0 && distributed.length > 0) {
    const lastIdx = distributed.length - 1;
    distributed[lastIdx] = {
      ...distributed[lastIdx],
      duration: Math.max(0.5, Number((distributed[lastIdx].duration + diff).toFixed(2))),
    };
  }

  return [introScene, ...distributed];
}

/**
 * Automatically distributes Shayari Reel slides across [hookSec, totalDurationSec].
 * Keeps slide transitions gapless and ensures the final slide finishes exactly at totalDurationSec.
 */
export function distributeShayariSlides(
  slides: ShayariSlide[],
  totalDurationSec: number,
  hookSec = computeShortFormHookSec(totalDurationSec),
): ShayariSlide[] {
  const target = clampShortFormDurationSec(totalDurationSec);
  if (!slides || slides.length === 0) return [];
  const safeHook = Math.min(target * 0.4, Math.min(SHORT_FORM_MAX_HOOK_SEC, Math.max(SHORT_FORM_MIN_HOOK_SEC, hookSec)));
  const span = Math.max(1, target - safeHook);
  const perSlide = span / slides.length;

  return slides.map((slide, idx) => {
    const startTime = Number((safeHook + idx * perSlide).toFixed(2));
    const endTime =
      idx === slides.length - 1
        ? Number(target.toFixed(2))
        : Number((safeHook + (idx + 1) * perSlide).toFixed(2));
    return {
      ...slide,
      startTime,
      endTime: Math.max(startTime + 0.5, endTime),
    };
  });
}

/**
 * Automatically distributes Hot Template slides across the exact target short-form duration.
 * Slide 1 carries the opening 2–3s Hook window cleanly; remaining slides split the balance evenly.
 */
export function distributeHotSlides(
  slides: SlideItem[],
  totalDurationSec: number,
  hookSec = computeShortFormHookSec(totalDurationSec),
): SlideItem[] {
  const target = clampShortFormDurationSec(totalDurationSec);
  if (!slides || slides.length === 0) return [];
  if (slides.length === 1) {
    return [{ ...slides[0], duration: Number(target.toFixed(2)) }];
  }

  const safeHook = Math.min(SHORT_FORM_MAX_HOOK_SEC, Math.max(SHORT_FORM_MIN_HOOK_SEC, hookSec));
  const rest = slides.slice(1);
  const restDur = Math.max(0.8 * rest.length, target - safeHook);
  const firstDur = Number(Math.max(0.8, target - restDur).toFixed(2));
  const each = (target - firstDur) / rest.length;

  let used = firstDur;
  const body = rest.map((s, idx) => {
    const isLast = idx === rest.length - 1;
    const dur = isLast
      ? Number((target - used).toFixed(2))
      : Number(Math.max(0.8, each).toFixed(2));
    used += dur;
    return { ...s, duration: Math.max(0.8, dur) };
  });

  return [{ ...slides[0], duration: firstDur }, ...body];
}

/**
 * Applies a global short-form duration preset (15, 30, 60, 90, 100s) consistently across
 * project metadata, audio trim bounds, Hook Intro, Affiliate scenes, Shayari slides, and Hot slides.
 */
export function applyShortFormDurationToProject(
  project: StudioProject,
  presetSec: ShortFormDurationPreset,
  sourceAudioDurationSec?: number,
): StudioProject {
  const safePreset = normalizeShortFormPreset(presetSec);
  const hookSec = computeShortFormHookSec(safePreset);

  let nextAudioMeta = project.audioMeta;
  const totalAudioDur = sourceAudioDurationSec ?? project.audioMeta?.duration;
  if (project.audioMeta && totalAudioDur && totalAudioDur > 0) {
    const trimStart = Math.max(0, Math.min(totalAudioDur - 0.5, project.audioMeta.trimStart));
    const trimEnd = Math.min(totalAudioDur, trimStart + safePreset);
    nextAudioMeta = {
      ...project.audioMeta,
      trimStart,
      trimEnd: Math.max(trimStart + 0.5, trimEnd),
    };
  }

  const nextHook = ensureShortFormHookConfig(
    { ...project, shortFormDurationSec: safePreset },
    safePreset,
  );

  const nextAffiliate = project.affiliateConfig
    ? {
        ...project.affiliateConfig,
        totalDurationPreset: safePreset,
        scenes: distributeAffiliateScenes(project.affiliateConfig.scenes ?? [], safePreset, hookSec),
      }
    : undefined;

  const nextShayari = project.shayariConfig
    ? {
        ...project.shayariConfig,
        slides: distributeShayariSlides(project.shayariConfig.slides ?? [], safePreset, hookSec),
      }
    : undefined;

  const nextSlideShow =
    project.slideShowConfig && project.slideShowConfig.enabled
      ? {
          ...project.slideShowConfig,
          slides: distributeHotSlides(project.slideShowConfig.slides ?? [], safePreset, hookSec),
        }
      : project.slideShowConfig;

  const nextTracks = project.tracks.map((tr) => ({
    ...tr,
    startTime: 0,
    endTime: safePreset,
  }));

  return {
    ...project,
    format: project.format === 'landscape' ? 'shorts' : project.format,
    shortFormDurationSec: safePreset,
    audioMeta: nextAudioMeta,
    hookConfig: { ...nextHook, durationSec: hookSec, markers: [
      Number((hookSec * 0.3).toFixed(2)),
      Number((hookSec * 0.6).toFixed(2)),
      Number((hookSec * 0.82).toFixed(2)),
      hookSec,
    ] },
    tracks: nextTracks,
    ...(nextAffiliate ? { affiliateConfig: nextAffiliate } : {}),
    ...(nextShayari ? { shayariConfig: nextShayari } : {}),
    ...(nextSlideShow ? { slideShowConfig: nextSlideShow } : {}),
  };
}
