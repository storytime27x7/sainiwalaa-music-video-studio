import type {
  StudioProject,
  TimelineTrack,
  TrackId,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';
import { findActiveCaption } from './srt';
import {
  buildImageFilterString,
  computeImageMotionTransform,
  renderAdvancedLightingAndParticles,
  renderAffiliateReelScene,
  renderSafeZoneGuides,
  renderShayariSlideOverlay,
  renderWatermarkOverlay,
} from './canvasEffects';
import {
  computeCameraShakeOffset,
  renderInstagramStyleArtwork,
} from './canvasInstagramStyles';
import { hasAny2026Effect } from './canvasEffects2026';
import { getLayerTimingState, normalizeLayerOrder } from './easing';
import {
  computeHookCameraTransform,
  renderHookEngineOverlay,
} from './hookEngine';
import {
  renderOriginalSlideLayout,
  type SlideMediaElement,
} from './slideRenderer';
import {
  EFFECT_LEVEL_PROFILES,
  computeSafeLogoRect,
  drawTrackedText,
  fitFontSizeToWidth,
  getRecommendedEffectLevelForTemplate,
  renderCinematicFinishPass,
  renderSoftboxAndAtmosphere,
  resolveCategoryDesignIdentity,
  resolveEffectiveEffectLevel,
  resolveTemplateDesignLanguage,
} from './cinematicEngine';
import { renderCartoonDanceOverlay } from './cartoonDanceRenderer';
import {
  computeVideoEffectCameraAdjust,
  renderVideoEffectPresetsOverlay,
} from './videoEffectPresets';

export interface RenderLayerCache {
  eqGradKey?: string;
  eqGrad?: CanvasGradient;
  specGradKey?: string;
  specGrad?: CanvasGradient;
  titleCanvasKey?: string;
  titleCanvas?: HTMLCanvasElement | OffscreenCanvas;
  lyricCanvasKey?: string;
  lyricCanvas?: HTMLCanvasElement | OffscreenCanvas;
  scaledLogoKey?: string;
  scaledLogoCanvas?: HTMLCanvasElement | OffscreenCanvas;
}

export interface RenderResources {
  bgImage: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null;
  bgVideo: HTMLVideoElement | null;
  logoImage: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null;
  productImages?: Array<HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null>;
  slideImages?: SlideMediaElement[];
  cachedBgCanvas?: HTMLCanvasElement | OffscreenCanvas | null;
  cache?: RenderLayerCache;
  preferFastShadows?: boolean;
  isExporting?: boolean;
}

function getImageDimensions(
  media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas,
): { w: number; h: number; ready: boolean } {
  if (typeof HTMLImageElement !== 'undefined' && media instanceof HTMLImageElement) {
    return { w: media.naturalWidth, h: media.naturalHeight, ready: media.complete && media.naturalWidth > 0 };
  }
  if (typeof HTMLVideoElement !== 'undefined' && media instanceof HTMLVideoElement) {
    return { w: media.videoWidth, h: media.videoHeight, ready: media.readyState >= 2 && media.videoWidth > 0 };
  }
  const c = media as HTMLCanvasElement | OffscreenCanvas;
  return { w: c.width, h: c.height, ready: c.width > 0 && c.height > 0 };
}

function createOffscreenBuffer(w: number, h: number): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
} | null {
  const safeW = Math.max(2, Math.ceil(w));
  const safeH = Math.max(2, Math.ceil(h));
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(safeW, safeH);
    const ctx = c.getContext('2d');
    if (ctx) return { canvas: c, ctx };
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = safeW;
    c.height = safeH;
    const ctx = c.getContext('2d');
    if (ctx) return { canvas: c, ctx };
  }
  return null;
}

export function canUseStaticBackgroundCache(project: StudioProject): boolean {
  const { background, effects, tracks } = project;
  if (background.mode === 'video') return false;
  const bgTrack = tracks.find((t) => t.id === 'background');
  if (bgTrack && (bgTrack.startTime > 0 || bgTrack.endTime < 99999)) {
    // Still safe when track spans entire duration, otherwise fall back to dynamic fade
    if (bgTrack.startTime > 0) return false;
  }
  const fxEnabled = tracks.find((t) => t.id === 'effects')?.enabled ?? true;
  if (project.instagramStyleId) return false;
  if (project.slideShowConfig?.enabled) return false;
  if (project.hookConfig?.enabled) return false;
  if (fxEnabled && hasAny2026Effect(effects)) return false;
  const hasImageEffects =
    background.mode === 'image' &&
    ((effects.imageMotion && effects.imageMotion !== 'none') ||
      (effects.colorGrade && effects.colorGrade !== 'none') ||
      (effects.brightness !== undefined && Math.abs(effects.brightness - 1) > 0.01) ||
      (effects.contrast !== undefined && Math.abs(effects.contrast - 1) > 0.01) ||
      (effects.saturation !== undefined && Math.abs(effects.saturation - 1) > 0.01) ||
      (effects.blur !== undefined && effects.blur > 0.1) ||
      (effects.hueShift !== undefined && Math.abs(effects.hueShift) > 0.5) ||
      (effects.temperature !== undefined && Math.abs(effects.temperature) > 4) ||
      Boolean(effects.parallax3d));
  if (
    fxEnabled &&
    (effects.movingBg ||
      effects.smoothZoom ||
      Boolean(effects.cameraShake) ||
      hasImageEffects ||
      (background.mode === 'gradient' && effects.gradientAnimation))
  ) {
    return false;
  }
  return true;
}

export function renderBackgroundLayerToCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  project: StudioProject,
  bgImage: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null,
): void {
  const { background } = project;
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, width, height);

  const bgDims = bgImage ? getImageDimensions(bgImage) : { w: 0, h: 0, ready: false };

  if (background.mode === 'solid') {
    ctx.fillStyle = background.color1 || '#070B14';
    ctx.fillRect(0, 0, width, height);
  } else if (background.mode === 'gradient') {
    const rad = (background.gradientAngle * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.hypot(width, height) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * r,
      cy - Math.sin(rad) * r,
      cx + Math.cos(rad) * r,
      cy + Math.sin(rad) * r,
    );
    grad.addColorStop(0, background.color1 || '#070B14');
    if (background.color3) {
      grad.addColorStop(0.5, background.color2 || '#1E293B');
      grad.addColorStop(1, background.color3);
    } else {
      grad.addColorStop(1, background.color2 || '#2A1806');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (background.mode === 'image' && bgImage && bgDims.ready) {
    drawCoverImageOrVideo(
      ctx as CanvasRenderingContext2D,
      bgImage,
      bgDims.w,
      bgDims.h,
      width,
      height,
      background.fit,
      background.cropX,
      background.cropY,
      1,
      0,
      0,
    );
  } else {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.4,
      20,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8,
    );
    grad.addColorStop(0, '#131D35');
    grad.addColorStop(1, '#070B14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (background.dimOverlay > 0) {
    ctx.fillStyle = `rgba(5, 8, 16, ${Math.min(0.88, Math.max(0, background.dimOverlay))})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function isTrackActive(tracks: TimelineTrack[], id: TrackId, timeSec: number): boolean {
  const track = tracks.find((t) => t.id === id);
  if (!track) return true;
  if (!track.enabled) return false;
  return timeSec >= track.startTime && timeSec <= track.endTime;
}

function getTrackFadeAlpha(tracks: TimelineTrack[], id: TrackId, timeSec: number): number {
  const track = tracks.find((t) => t.id === id);
  if (!track) return 1;
  const fadeDur = 0.35;
  const inAlpha = Math.min(1, Math.max(0, (timeSec - track.startTime) / fadeDur));
  const outAlpha = Math.min(1, Math.max(0, (track.endTime - timeSec) / fadeDur));
  return Math.min(inAlpha, outAlpha);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | number[],
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radii);
    return;
  }
  const r = Array.isArray(radii) ? radii[0] : radii;
  const safeR = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + safeR, y);
  ctx.lineTo(x + w - safeR, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + safeR);
  ctx.lineTo(x + w, y + h - safeR);
  ctx.quadraticCurveTo(x + w, y + h, x + w - safeR, y + h);
  ctx.lineTo(x + safeR, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - safeR);
  ctx.lineTo(x, y + safeR);
  ctx.quadraticCurveTo(x, y, x + safeR, y);
  ctx.closePath();
}

function drawCoverImageOrVideo(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas,
  mediaWidth: number,
  mediaHeight: number,
  width: number,
  height: number,
  fit: 'cover' | 'contain' | 'fill',
  cropX: number,
  cropY: number,
  zoomFactor: number,
  panX: number,
  panY: number,
) {
  if (!mediaWidth || !mediaHeight) return;

  ctx.save();
  ctx.translate(width / 2 + panX, height / 2 + panY);
  ctx.scale(zoomFactor, zoomFactor);

  if (fit === 'fill') {
    ctx.drawImage(media as CanvasImageSource, -width / 2, -height / 2, width, height);
    ctx.restore();
    return;
  }

  const canvasRatio = width / height;
  const mediaRatio = mediaWidth / mediaHeight;

  let drawW = width;
  let drawH = height;

  if (fit === 'cover') {
    if (mediaRatio > canvasRatio) {
      drawH = height;
      drawW = height * mediaRatio;
    } else {
      drawW = width;
      drawH = width / mediaRatio;
    }
  } else {
    // contain
    if (mediaRatio > canvasRatio) {
      drawW = width;
      drawH = width / mediaRatio;
    } else {
      drawH = height;
      drawW = height * mediaRatio;
    }
  }

  const maxOffsetX = Math.max(0, (drawW - width) / 2);
  const maxOffsetY = Math.max(0, (drawH - height) / 2);
  const offsetX = (cropX / 50) * maxOffsetX;
  const offsetY = (cropY / 50) * maxOffsetY;

  ctx.drawImage(
    media as CanvasImageSource,
    -drawW / 2 - offsetX,
    -drawH / 2 - offsetY,
    drawW,
    drawH,
  );
  ctx.restore();
}

function renderTitleTextBlock(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  baseY: number,
  scaleRef: number,
  project: StudioProject,
): void {
  const { textOverlay } = project;
  const designLang = resolveTemplateDesignLanguage(
    project.activeTemplateId,
    project.instagramStyleId || project.mode,
  );
  const categoryIdentity = resolveCategoryDesignIdentity(
    project.activeTemplateId,
    project.instagramStyleId || project.mode,
    project.mode,
  );
  const align = categoryIdentity.titleAlign;
  const anchorX =
    align === 'left' ? width * 0.08 : align === 'right' ? width * 0.92 : width / 2;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  const fontFace =
    textOverlay.fontFamily === 'Georgia'
      ? designLang.titleFont
      : textOverlay.fontFamily === 'Noto Sans Devanagari'
        ? '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif'
        : `"${textOverlay.fontFamily}", "Noto Sans Devanagari", sans-serif`;

  const desiredTitlePx = Math.round(58 * scaleRef * textOverlay.size);
  const maxTextW = align === 'center' ? width * 0.86 : width * 0.78;
  const titlePx = textOverlay.title
    ? fitFontSizeToWidth(ctx, textOverlay.title, 700, fontFace, desiredTitlePx, 24 * scaleRef, maxTextW)
    : desiredTitlePx;
  const artistPx = Math.round(26 * scaleRef * textOverlay.size);
  const subPx = Math.round(18 * scaleRef * textOverlay.size);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 18 * scaleRef;

  if (textOverlay.subtitle) {
    ctx.font = `600 ${subPx}px ${designLang.kickerFont}`;
    ctx.fillStyle = textOverlay.accentColor;
    const subText = textOverlay.subtitle.toUpperCase();
    if (align === 'center') {
      drawTrackedText(
        ctx,
        subText,
        anchorX,
        baseY - titlePx * 0.96,
        designLang.kickerTracking * 0.65 * scaleRef,
        maxTextW,
      );
    } else {
      ctx.textAlign = align;
      ctx.fillText(subText, anchorX, baseY - titlePx * 0.96, maxTextW);
    }
  }

  if (textOverlay.title) {
    ctx.font = `700 ${titlePx}px ${fontFace}`;
    ctx.fillStyle = textOverlay.color;
    if (align === 'center') {
      drawTrackedText(
        ctx,
        textOverlay.title,
        anchorX,
        baseY,
        designLang.titleTracking * 0.45 * scaleRef,
        maxTextW,
      );
    } else {
      ctx.textAlign = align;
      ctx.fillText(textOverlay.title, anchorX, baseY, maxTextW);
    }

    // Category-specific divider under hero title
    ctx.shadowBlur = 0;
    const dividerStyle = categoryIdentity.dividerStyle;
    if (dividerStyle !== 'none') {
      const ruleW = Math.min(maxTextW * 0.28, 128 * scaleRef);
      const ruleY = baseY + titlePx * 0.56;
      const ruleX =
        align === 'left' ? anchorX : align === 'right' ? anchorX - ruleW : anchorX - ruleW / 2;
      ctx.fillStyle = textOverlay.accentColor;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 0.8);
      if (dividerStyle === 'double-gold') {
        const h1 = Math.max(1.5, 2.2 * scaleRef);
        ctx.fillRect(ruleX, ruleY - 2 * scaleRef, ruleW, h1);
        ctx.fillRect(ruleX + ruleW * 0.14, ruleY + 3.5 * scaleRef, ruleW * 0.72, Math.max(1, 1.3 * scaleRef));
      } else if (dividerStyle === 'diamond') {
        const half = Math.max(14, ruleW * 0.44);
        ctx.fillRect(anchorX - half, ruleY, half - 8 * scaleRef, Math.max(1, 1.6 * scaleRef));
        ctx.fillRect(anchorX + 8 * scaleRef, ruleY, half - 8 * scaleRef, Math.max(1, 1.6 * scaleRef));
        ctx.save();
        ctx.translate(anchorX, ruleY + 0.8 * scaleRef);
        ctx.rotate(Math.PI / 4);
        const d = Math.max(4, 5.5 * scaleRef);
        ctx.fillRect(-d / 2, -d / 2, d, d);
        ctx.restore();
      } else if (dividerStyle === 'accent-bar') {
        ctx.fillRect(ruleX, ruleY, Math.min(ruleW, 88 * scaleRef), Math.max(2.5, 4 * scaleRef));
      } else {
        ctx.fillRect(ruleX, ruleY, ruleW, Math.max(1, 1.5 * scaleRef));
      }
      ctx.restore();
    }
    ctx.shadowBlur = 16 * scaleRef;
  }

  ctx.textAlign = align;
  const metaParts = [textOverlay.artist, textOverlay.album].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.font = `500 ${artistPx}px ${fontFace}`;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
    ctx.fillText(metaParts.join('  ·  '), anchorX, baseY + titlePx * 0.92, maxTextW);
  }

  if (textOverlay.customText) {
    ctx.font = `400 ${Math.round(subPx * 0.98)}px ${fontFace}`;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.84)';
    ctx.fillText(textOverlay.customText, anchorX, baseY + titlePx * 1.46, maxTextW);
  }
}

export function renderStudioFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  project: StudioProject,
  analysis: AudioAnalysisFrame,
  timeSec: number,
  resources: RenderResources,
): void {
  const { background, visualizer, effects, logo, textOverlay, captions, tracks } = project;
  const scaleRef = Math.min(width, height) / 1080;
  const recommendedEffectLevel = getRecommendedEffectLevelForTemplate(
    project.activeTemplateId,
    project.instagramStyleId || project.mode,
    project.mode,
  );
  const effectLevel = resolveEffectiveEffectLevel(effects.effectLevel, recommendedEffectLevel);
  const effectProfile = EFFECT_LEVEL_PROFILES[effectLevel];
  const bassBoost = effects.soundReactive ? 1 + analysis.bass * 0.35 * effects.intensity : 1;
  const layerCache = resources.cache;
  const shake = isTrackActive(tracks, 'effects', timeSec)
    ? computeCameraShakeOffset(effects, timeSec, scaleRef, analysis)
    : { x: 0, y: 0 };
  const hookCam = computeHookCameraTransform(project.hookConfig, timeSec, scaleRef, analysis);
  const beatZoom =
    isTrackActive(tracks, 'effects', timeSec) && effects.beatSyncedFlashZoom
      ? 1 + (effects.soundReactive ? analysis.bass * 0.045 : 0.015) * (effects.fx2026Intensity ?? 0.9)
      : 1;
  const fxPresetCam = computeVideoEffectCameraAdjust(
    project.videoEffectPresets,
    timeSec,
    analysis.bass,
  );
  const totalCamZoom = hookCam.zoom * beatZoom * fxPresetCam.zoom;
  const totalPanX = shake.x + hookCam.panX + fxPresetCam.panX * scaleRef;
  const totalPanY = shake.y + hookCam.panY + fxPresetCam.panY * scaleRef;
  const totalRotate = hookCam.rotate + fxPresetCam.rotate;
  const hasCameraTransform =
    Math.abs(totalPanX) > 0.05 ||
    Math.abs(totalPanY) > 0.05 ||
    Math.abs(totalCamZoom - 1) > 0.002 ||
    Math.abs(totalRotate) > 0.0005;
  if (hasCameraTransform) {
    ctx.save();
    ctx.translate(width / 2 + totalPanX, height / 2 + totalPanY);
    if (Math.abs(totalRotate) > 0.0005) {
      ctx.rotate(totalRotate);
    }
    if (Math.abs(totalCamZoom - 1) > 0.002) {
      ctx.scale(totalCamZoom, totalCamZoom);
    }
    ctx.translate(-width / 2, -height / 2);
  }

  // Helper: map optional StudioLayer config by kind (undefined preserves legacy behavior)
  const sortedLayers = Array.isArray(project.layers) && project.layers.length > 0
    ? normalizeLayerOrder(project.layers)
    : null;
  const findFirstLayer = (kind: string) =>
    sortedLayers ? sortedLayers.find((l) => l.kind === kind) : undefined;
  const bgLayer = findFirstLayer('background');
  const bgLayerState = getLayerTimingState(bgLayer, timeSec);
  const mediaLayer = background.mode === 'video' ? findFirstLayer('video') : background.mode === 'image' ? findFirstLayer('image') : undefined;
  const mediaLayerState = getLayerTimingState(mediaLayer, timeSec);
  const shouldRenderBg = bgLayer ? bgLayerState.active : true;
  const shouldRenderMedia = mediaLayer ? mediaLayerState.active : true;

  // 1. Background Track
  if (shouldRenderBg && isTrackActive(tracks, 'background', timeSec)) {
    const bgAlpha = getTrackFadeAlpha(tracks, 'background', timeSec) * bgLayerState.alpha;
    if (resources.cachedBgCanvas && bgAlpha >= 0.99 && shouldRenderMedia) {
      ctx.drawImage(resources.cachedBgCanvas, 0, 0);
    } else {
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = bgAlpha;

      const fxActive = isTrackActive(tracks, 'effects', timeSec);
      const motion = fxActive
        ? computeImageMotionTransform(effects, timeSec, scaleRef, analysis)
        : { zoom: 1, panX: 0, panY: 0, blurPx: 0, alpha: 1 };
      const zoom =
        fxActive && effects.imageMotion && effects.imageMotion !== 'none'
          ? motion.zoom
          : fxActive && effects.smoothZoom
            ? 1.03 + Math.sin(timeSec * 0.28) * 0.03 + (effects.soundReactive ? analysis.bass * 0.035 * effects.intensity : 0)
            : 1;
      const panX =
        fxActive && effects.imageMotion && effects.imageMotion !== 'none'
          ? motion.panX
          : fxActive && effects.movingBg
            ? Math.sin(timeSec * 0.35) * 18 * scaleRef
            : 0;
      const panY =
        fxActive && effects.imageMotion && effects.imageMotion !== 'none'
          ? motion.panY
          : fxActive && effects.movingBg
            ? Math.cos(timeSec * 0.25) * 12 * scaleRef
            : 0;
      const baseFilter = fxActive ? buildImageFilterString(effects) : 'none';
      const combinedFilter =
        motion.blurPx > 0.1
          ? baseFilter === 'none'
            ? `blur(${motion.blurPx.toFixed(1)}px)`
            : `${baseFilter} blur(${motion.blurPx.toFixed(1)}px)`
          : baseFilter;
      const bgDims = resources.bgImage ? getImageDimensions(resources.bgImage) : { w: 0, h: 0, ready: false };

      if (resources.cachedBgCanvas) {
        ctx.drawImage(resources.cachedBgCanvas, 0, 0);
      } else if (background.mode === 'solid') {
        ctx.fillStyle = background.color1 || '#070B14';
        ctx.fillRect(0, 0, width, height);
      } else if (background.mode === 'gradient') {
        const animAngle =
          fxActive && effects.gradientAnimation
            ? background.gradientAngle + timeSec * 18
            : background.gradientAngle;
        const rad = (animAngle * Math.PI) / 180;
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.hypot(width, height) / 2;
        const grad = ctx.createLinearGradient(
          cx - Math.cos(rad) * r,
          cy - Math.sin(rad) * r,
          cx + Math.cos(rad) * r,
          cy + Math.sin(rad) * r,
        );
        grad.addColorStop(0, background.color1 || '#070B14');
        if (background.color3) {
          grad.addColorStop(0.5, background.color2 || '#1E293B');
          grad.addColorStop(1, background.color3);
        } else {
          grad.addColorStop(1, background.color2 || '#2A1806');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else if (
        shouldRenderMedia &&
        background.mode === 'video' &&
        resources.bgVideo &&
        resources.bgVideo.readyState >= 2
      ) {
        ctx.save();
        ctx.globalAlpha = bgAlpha * motion.alpha * mediaLayerState.alpha;
        if (combinedFilter !== 'none' && 'filter' in ctx) {
          (ctx as CanvasRenderingContext2D).filter = combinedFilter;
        }
        drawCoverImageOrVideo(
          ctx as CanvasRenderingContext2D,
          resources.bgVideo,
          resources.bgVideo.videoWidth,
          resources.bgVideo.videoHeight,
          width,
          height,
          background.fit,
          background.cropX,
          background.cropY,
          zoom,
          panX,
          panY,
        );
        ctx.restore();
      } else if (shouldRenderMedia && background.mode === 'image' && resources.bgImage && bgDims.ready) {
        ctx.save();
        ctx.globalAlpha = bgAlpha * motion.alpha * mediaLayerState.alpha;
        if (combinedFilter !== 'none' && 'filter' in ctx) {
          (ctx as CanvasRenderingContext2D).filter = combinedFilter;
        }
        drawCoverImageOrVideo(
          ctx as CanvasRenderingContext2D,
          resources.bgImage,
          bgDims.w,
          bgDims.h,
          width,
          height,
          background.fit,
          background.cropX,
          background.cropY,
          zoom,
          panX,
          panY,
        );
        ctx.restore();
      } else {
        const grad = ctx.createRadialGradient(width * 0.5, height * 0.4, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
        grad.addColorStop(0, '#131D35');
        grad.addColorStop(1, '#070B14');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Dim scrim for readability (skip if already baked into cachedBgCanvas)
      if (!resources.cachedBgCanvas && background.dimOverlay > 0) {
        ctx.fillStyle = `rgba(5, 8, 16, ${Math.min(0.88, Math.max(0, background.dimOverlay))})`;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, width, height);
  }

  // 1b. Instagram 2026 Distinct Style Artwork Layer (matches card preview & MP4 export)
  if (project.instagramStyleId && isTrackActive(tracks, 'background', timeSec)) {
    renderInstagramStyleArtwork(
      ctx,
      width,
      height,
      project.instagramStyleId,
      textOverlay.accentColor || effects.fxColor || '#F59E0B',
      background.color2 || '#1E293B',
      timeSec,
      scaleRef,
      analysis,
    );
  }

  const isSpecialMode =
    (project.mode === 'shayari-reel' && Boolean(project.shayariConfig)) ||
    (project.mode === 'affiliate-reel' && Boolean(project.affiliateConfig));

  const renderEffectsLayer = (layerAlpha = 1, blendMode?: GlobalCompositeOperation) => {
    if (!isTrackActive(tracks, 'effects', timeSec)) return;
    const fxAlpha = getTrackFadeAlpha(tracks, 'effects', timeSec) * effects.intensity * layerAlpha;
    ctx.save();
    if (blendMode && blendMode !== 'source-over') {
      try {
        ctx.globalCompositeOperation = blendMode;
      } catch {
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    if (effects.lightRays && effectProfile.volumetricRaysAllowed) {
      const rayCount = 5;
      for (let i = 0; i < rayCount; i++) {
        const angle = -0.35 + i * 0.18 + Math.sin(timeSec * 0.4 + i) * 0.06;
        const originX = width * (0.2 + i * 0.15);
        const rayWidth = width * (0.11 + analysis.mid * 0.06);
        const grad = ctx.createLinearGradient(originX, 0, originX + Math.sin(angle) * height, height);
        grad.addColorStop(0, `rgba(245, 158, 11, ${0.14 * fxAlpha * bassBoost})`);
        grad.addColorStop(0.6, `rgba(251, 191, 36, ${0.04 * fxAlpha})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(originX - rayWidth * 0.25, 0);
        ctx.lineTo(originX + rayWidth * 0.25, 0);
        ctx.lineTo(originX + Math.sin(angle) * height + rayWidth, height);
        ctx.lineTo(originX + Math.sin(angle) * height - rayWidth, height);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (effects.particles && effectProfile.particlesAllowed) {
      const count = 42;
      for (let i = 0; i < count; i++) {
        const seed1 = ((i * 73856093) % 1000) / 1000;
        const seed2 = ((i * 19349663) % 1000) / 1000;
        const seed3 = ((i * 83492791) % 1000) / 1000;
        const speed = (0.04 + seed3 * 0.08) * (effects.soundReactive ? 1 + analysis.treble * 0.8 : 1);
        const px = ((seed1 + Math.sin(timeSec * 0.3 + i) * 0.025) % 1) * width;
        const py = ((1 - ((seed2 + timeSec * speed) % 1)) * height);
        const radius = (1.8 + seed3 * 3.5) * scaleRef * (effects.soundReactive ? 1 + analysis.rms * 0.5 : 1);
        const alpha = (0.2 + seed1 * 0.5) * Math.min(1, fxAlpha);

        ctx.fillStyle = i % 3 === 0 ? `rgba(253, 230, 138, ${alpha})` : `rgba(245, 158, 11, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (effects.musicBars) {
      const edgeBars = 28;
      const barW = width / (edgeBars * 2);
      ctx.fillStyle = `rgba(245, 158, 11, ${0.28 * Math.min(1, fxAlpha)})`;
      for (let i = 0; i < edgeBars; i++) {
        const freqIdx = Math.floor((i / edgeBars) * (analysis.frequencyData.length * 0.7));
        const amp = (analysis.frequencyData[freqIdx] || 0) / 255;
        const h = (8 + amp * 42 * bassBoost) * scaleRef;
        const x = (i / edgeBars) * width;
        ctx.fillRect(x, height - h, barW, h);
      }
    }

    if (effectLevel !== 'minimal') {
      renderAdvancedLightingAndParticles(
        ctx,
        width,
        height,
        effectProfile.particlesAllowed ? effects : { ...effects, particles: false, lightRays: false, glow: false },
        analysis,
        timeSec,
        scaleRef,
        fxAlpha,
        textOverlay.title,
      );
    }

    ctx.restore();
  };

  const renderVisualizerLayer = (layerAlpha = 1, blendMode?: GlobalCompositeOperation) => {
    if (!visualizer.enabled || isSpecialMode || !isTrackActive(tracks, 'visualizer', timeSec)) return;
    const visAlpha = getTrackFadeAlpha(tracks, 'visualizer', timeSec) * layerAlpha;
    ctx.save();
    if (blendMode && blendMode !== 'source-over') {
      try {
        ctx.globalCompositeOperation = blendMode;
      } catch {
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.globalAlpha = visAlpha;

    const useGlow =
      Boolean(effects.glow) &&
      effectProfile.glowBloomAllowed &&
      isTrackActive(tracks, 'effects', timeSec);
    // Single-source-of-truth glow (identical pixels in preview AND export)
    if (useGlow && visualizer.type !== 'equalizer') {
      ctx.shadowColor = visualizer.primaryColor;
      ctx.shadowBlur = (14 + analysis.bass * 18) * scaleRef * effects.intensity;
    }

    const centerY = (visualizer.positionY / 100) * height;
    const freq = analysis.frequencyData;
    const td = analysis.timeDomainData;
    const sens = visualizer.sensitivity;
    const vScale = visualizer.scale;

    if (visualizer.type === 'equalizer') {
      const bars = visualizer.barCount;
      const totalWidth = width * 0.78 * Math.min(1.15, vScale);
      const startX = (width - totalWidth) / 2;
      const slotW = totalWidth / bars;
      const barW = Math.max(2, slotW * 0.64);
      const maxH = height * 0.28 * vScale;

      const eqKey = `${width}|${height}|${centerY}|${maxH}|${visualizer.primaryColor}|${visualizer.secondaryColor}`;
      let grad = layerCache?.eqGradKey === eqKey ? layerCache.eqGrad : undefined;
      if (!grad) {
        grad = ctx.createLinearGradient(0, centerY - maxH, 0, centerY + 10);
        grad.addColorStop(0, visualizer.secondaryColor);
        grad.addColorStop(1, visualizer.primaryColor);
        if (layerCache) {
          layerCache.eqGradKey = eqKey;
          layerCache.eqGrad = grad;
        }
      }

      if (useGlow) {
        // Unified outer glow pass — identical in live preview and MP4 export & fast on CPU
        ctx.save();
        ctx.globalAlpha = visAlpha * (0.2 + analysis.bass * 0.16) * Math.min(1, effects.intensity);
        ctx.fillStyle = visualizer.primaryColor;
        const pad = 4 * scaleRef;
        for (let i = 0; i < bars; i++) {
          const bin = Math.min(freq.length - 1, Math.floor((i / bars) * (freq.length * 0.78)));
          const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
          const barH = Math.max(6 * scaleRef, val * maxH);
          const x = startX + i * slotW + (slotW - barW) / 2;
          const y = centerY - barH;
          const radius = Math.min((barW + pad * 2) / 2, 6 * scaleRef);
          ctx.beginPath();
          drawRoundedRect(ctx, x - pad, y - pad, barW + pad * 2, barH + pad * 1.5, [radius, radius, 2, 2]);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.fillStyle = grad;
      for (let i = 0; i < bars; i++) {
        const bin = Math.min(freq.length - 1, Math.floor((i / bars) * (freq.length * 0.78)));
        const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
        const barH = Math.max(6 * scaleRef, val * maxH);
        const x = startX + i * slotW + (slotW - barW) / 2;
        const y = centerY - barH;
        const radius = Math.min(barW / 2, 4 * scaleRef);
        ctx.beginPath();
        drawRoundedRect(ctx, x, y, barW, barH, [radius, radius, 2, 2]);
        ctx.fill();
      }
    } else if (visualizer.type === 'waveform') {
      const spanW = width * 0.82 * Math.min(1.15, vScale);
      const startX = (width - spanW) / 2;
      const ampH = height * 0.16 * vScale * sens;

      ctx.strokeStyle = visualizer.primaryColor;
      ctx.lineWidth = Math.max(2.5, 4 * scaleRef);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < td.length; i++) {
        const x = startX + (i / (td.length - 1)) * spanW;
        const norm = (td[i] - 128) / 128;
        const y = centerY + norm * ampH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = visualizer.secondaryColor;
      ctx.globalAlpha = visAlpha * 0.4;
      ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
      ctx.beginPath();
      for (let i = 0; i < td.length; i++) {
        const x = startX + (i / (td.length - 1)) * spanW;
        const norm = (td[i] - 128) / 128;
        const y = centerY - norm * ampH * 0.65;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (visualizer.type === 'circular') {
      const cx = width / 2;
      const cy = centerY;
      const baseR = Math.min(width, height) * 0.16 * vScale * (1 + analysis.bass * 0.08);
      const bars = visualizer.barCount;
      const maxLen = Math.min(width, height) * 0.16 * vScale;

      ctx.strokeStyle = visualizer.primaryColor;
      ctx.lineWidth = Math.max(2, 3.5 * scaleRef);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
        const bin = Math.min(freq.length - 1, Math.floor((i / bars) * (freq.length * 0.72)));
        const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
        const len = 8 * scaleRef + val * maxLen;
        const x1 = cx + Math.cos(angle) * (baseR + 6 * scaleRef);
        const y1 = cy + Math.sin(angle) * (baseR + 6 * scaleRef);
        const x2 = cx + Math.cos(angle) * (baseR + 6 * scaleRef + len);
        const y2 = cy + Math.sin(angle) * (baseR + 6 * scaleRef + len);

        ctx.strokeStyle = i % 2 === 0 ? visualizer.primaryColor : visualizer.secondaryColor;
        ctx.lineWidth = Math.max(2, (baseR * 2 * Math.PI) / (bars * 1.9));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    } else if (visualizer.type === 'spectrum') {
      const spanW = width * 0.84 * Math.min(1.15, vScale);
      const startX = (width - spanW) / 2;
      const maxH = height * 0.25 * vScale;
      const bins = Math.min(80, freq.length);

      const specKey = `${width}|${height}|${centerY}|${maxH}|${visualizer.primaryColor}|${visualizer.secondaryColor}`;
      let fillGrad = layerCache?.specGradKey === specKey ? layerCache.specGrad : undefined;
      if (!fillGrad) {
        fillGrad = ctx.createLinearGradient(0, centerY - maxH, 0, centerY);
        fillGrad.addColorStop(0, visualizer.secondaryColor);
        fillGrad.addColorStop(0.5, visualizer.primaryColor);
        fillGrad.addColorStop(1, 'rgba(245, 158, 11, 0.05)');
        if (layerCache) {
          layerCache.specGradKey = specKey;
          layerCache.specGrad = fillGrad;
        }
      }

      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      for (let i = 0; i < bins; i++) {
        const x = startX + (i / (bins - 1)) * spanW;
        const val = Math.min(1, ((freq[i] || 0) / 255) * sens);
        const y = centerY - val * maxH;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(startX + spanW, centerY);
      ctx.closePath();
      ctx.fillStyle = fillGrad;
      ctx.fill();

      ctx.strokeStyle = visualizer.secondaryColor;
      ctx.lineWidth = Math.max(2, 3 * scaleRef);
      ctx.beginPath();
      for (let i = 0; i < bins; i++) {
        const x = startX + (i / (bins - 1)) * spanW;
        const val = Math.min(1, ((freq[i] || 0) / 255) * sens);
        const y = centerY - val * maxH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (visualizer.type === 'pulse') {
      const cx = width / 2;
      const cy = centerY;
      const energy = Math.min(1, (analysis.bass * 0.65 + analysis.rms * 0.5) * sens);
      const baseR = Math.min(width, height) * 0.11 * vScale;
      const r = baseR * (1 + energy * 0.65);

      const radial = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.9);
      radial.addColorStop(0, visualizer.secondaryColor);
      radial.addColorStop(0.45, visualizer.primaryColor);
      radial.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = radial;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = visualizer.secondaryColor;
      ctx.lineWidth = 3 * scaleRef;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (visualizer.type === 'rings') {
      const cx = width / 2;
      const cy = centerY;
      const ringCount = 5;
      const maxR = Math.min(width, height) * 0.3 * vScale;

      for (let i = 0; i < ringCount; i++) {
        const bin = Math.min(freq.length - 1, i * 10 + 2);
        const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
        const phase = ((timeSec * 0.45 + i / ringCount) % 1);
        const radius = maxR * (0.2 + phase * 0.8) * (0.85 + val * 0.35);
        const alpha = (1 - phase) * 0.85 * visAlpha;

        ctx.strokeStyle = i % 2 === 0 ? visualizer.primaryColor : visualizer.secondaryColor;
        ctx.globalAlpha = Math.max(0.08, alpha);
        ctx.lineWidth = (2 + val * 4) * scaleRef;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  // Logo helper (template-based affiliate reels draw their own non-overlapping brand logo slot)
  const renderLogoLayer = () => {
    if (project.mode === 'affiliate-reel' && project.affiliateConfig?.templateId) return;
    const logoDims = resources.logoImage ? getImageDimensions(resources.logoImage) : { w: 0, h: 0, ready: false };
    if (
      logo.dataUrl &&
      resources.logoImage &&
      logoDims.ready &&
      isTrackActive(tracks, 'logo', timeSec)
    ) {
      const logoAlpha = getTrackFadeAlpha(tracks, 'logo', timeSec) * logo.opacity;
      const safeRect = computeSafeLogoRect(
        logoDims.w,
        logoDims.h,
        width,
        height,
        logo.placement,
        logo.size,
        logo.margin,
        scaleRef,
      );
      const { x: lx, y: ly, w: targetW, h: targetH } = safeRect;

    let drawLogo: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas = resources.logoImage;
    if (layerCache) {
      const logoKey = `${logo.dataUrl}|${Math.round(targetW)}x${Math.round(targetH)}`;
      if (layerCache.scaledLogoKey !== logoKey || !layerCache.scaledLogoCanvas) {
        const buf = createOffscreenBuffer(targetW, targetH);
        if (buf) {
          buf.ctx.drawImage(resources.logoImage as CanvasImageSource, 0, 0, buf.canvas.width, buf.canvas.height);
          layerCache.scaledLogoKey = logoKey;
          layerCache.scaledLogoCanvas = buf.canvas;
        }
      }
      if (layerCache.scaledLogoCanvas) {
        drawLogo = layerCache.scaledLogoCanvas;
      }
    }

    const logoReveal = Math.min(1, Math.max(0, timeSec / 0.65));
    const easeLogo = 1 - Math.pow(1 - logoReveal, 3);
    const logoScale = 0.9 + easeLogo * 0.1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, logoAlpha * easeLogo));
    ctx.translate(lx + targetW / 2, ly + targetH / 2);
    ctx.scale(logoScale, logoScale);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12 * scaleRef;
    ctx.drawImage(drawLogo as CanvasImageSource, -targetW / 2, -targetH / 2, targetW, targetH);

    // Subtle periodic light sweep across logo without altering transparency bounds
    const sweepCycle = (timeSec % 6.5) / 1.1;
    if (sweepCycle <= 1) {
      ctx.shadowBlur = 0;
      const sx = -targetW / 2 + targetW * (sweepCycle * 1.4 - 0.2);
      const sg = ctx.createLinearGradient(sx - 20 * scaleRef, -targetH / 2, sx + 20 * scaleRef, targetH / 2);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = sg;
      ctx.fillRect(-targetW / 2, -targetH / 2, targetW, targetH);
    }
    ctx.restore();
  }
  };

  const renderTextLayer = (layerAlpha = 1, blendMode?: GlobalCompositeOperation) => {
    if (isSpecialMode || !isTrackActive(tracks, 'text', timeSec)) return;
    const textTrack = tracks.find((t) => t.id === 'text');
    const relTime = Math.max(0, timeSec - (textTrack?.startTime ?? 0));
    let alpha = getTrackFadeAlpha(tracks, 'text', timeSec) * layerAlpha;
    let offsetY = 0;
    let scaleAnim = 1;
    if (blendMode && blendMode !== 'source-over') {
      ctx.save();
      try {
        ctx.globalCompositeOperation = blendMode;
      } catch {
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    if (textOverlay.animation === 'fade') {
      alpha *= Math.min(1, relTime / 0.8);
    } else if (textOverlay.animation === 'slide') {
      const p = Math.min(1, relTime / 0.7);
      const ease = 1 - Math.pow(1 - p, 3);
      offsetY = (1 - ease) * 32 * scaleRef;
      alpha *= p;
    } else if (textOverlay.animation === 'pulse') {
      scaleAnim = 1 + analysis.bass * 0.045;
    }

    if (textOverlay.title || textOverlay.artist || textOverlay.album || textOverlay.subtitle || textOverlay.customText) {
      let baseY = height * 0.22;
      if (textOverlay.position === 'center') baseY = height * 0.46;
      else if (textOverlay.position === 'bottom') baseY = height * 0.78;

      const canCacheTitle = Boolean(
        layerCache &&
          textOverlay.animation !== 'pulse' &&
          offsetY === 0 &&
          scaleAnim === 1,
      );

      if (canCacheTitle && layerCache) {
        const titleKey = `${width}x${height}|${project.activeTemplateId ?? ''}|${project.mode}|${textOverlay.title}|${textOverlay.artist}|${textOverlay.album}|${textOverlay.subtitle}|${textOverlay.customText}|${textOverlay.fontFamily}|${textOverlay.color}|${textOverlay.accentColor}|${textOverlay.size}|${textOverlay.position}`;
        if (layerCache.titleCanvasKey !== titleKey || !layerCache.titleCanvas) {
          const buf = createOffscreenBuffer(width, height);
          if (buf) {
            renderTitleTextBlock(buf.ctx, width, baseY, scaleRef, project);
            layerCache.titleCanvasKey = titleKey;
            layerCache.titleCanvas = buf.canvas;
          }
        }
        if (layerCache.titleCanvas) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.drawImage(layerCache.titleCanvas, 0, 0);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          renderTitleTextBlock(ctx, width, baseY + offsetY, scaleRef, project);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(width / 2, baseY + offsetY);
        ctx.scale(scaleAnim, scaleAnim);
        ctx.translate(-width / 2, -baseY);
        renderTitleTextBlock(ctx, width, baseY, scaleRef, project);
        ctx.restore();
      }
    }
    if (blendMode && blendMode !== 'source-over') {
      ctx.restore();
    }
  };

  const renderLyricsLayer = (layerAlpha = 1, blendMode?: GlobalCompositeOperation) => {
    if (isSpecialMode || !isTrackActive(tracks, 'lyrics', timeSec)) return;
    const activeCue = findActiveCaption(captions, timeSec);
    if (activeCue) {
      const cueFadeIn = Math.min(1, (timeSec - activeCue.startTime) / 0.2);
      const cueFadeOut = Math.min(1, (activeCue.endTime - timeSec) / 0.2);
      const cueAlpha = Math.max(0, Math.min(1, Math.min(cueFadeIn, cueFadeOut))) * getTrackFadeAlpha(tracks, 'lyrics', timeSec) * layerAlpha;
      if (blendMode && blendMode !== 'source-over') {
        ctx.save();
        try {
          ctx.globalCompositeOperation = blendMode;
        } catch {
          ctx.globalCompositeOperation = 'source-over';
        }
      }

      const lyricFontSize = Math.round(34 * scaleRef * Math.max(0.85, textOverlay.size * 0.95));
      const fontFace =
        textOverlay.fontFamily === 'Georgia'
          ? 'Georgia, "Noto Sans Devanagari", serif'
          : textOverlay.fontFamily === 'Noto Sans Devanagari'
            ? '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif'
            : `"${textOverlay.fontFamily}", "Noto Sans Devanagari", sans-serif`;
      const lyricY = textOverlay.position === 'bottom' ? height * 0.56 : height * 0.87;

      const drawLyricCard = (
        targetCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
        cardW: number,
        cardCenterY: number,
      ) => {
        targetCtx.font = `600 ${lyricFontSize}px ${fontFace}`;
        targetCtx.textAlign = 'center';
        targetCtx.textBaseline = 'middle';

        const lines = activeCue.text.split('\n').slice(0, 3);
        const lineHeight = lyricFontSize * 1.35;

        let maxLineW = 0;
        for (const line of lines) {
          maxLineW = Math.max(maxLineW, targetCtx.measureText(line).width);
        }

        const padX = 28 * scaleRef;
        const padY = 14 * scaleRef;
        const boxW = Math.min(cardW * 0.9, maxLineW + padX * 2);
        const boxH = lines.length * lineHeight + padY * 1.5;

        targetCtx.fillStyle = 'rgba(7, 11, 20, 0.68)';
        targetCtx.beginPath();
        drawRoundedRect(
          targetCtx,
          (cardW - boxW) / 2,
          cardCenterY - boxH / 2,
          boxW,
          boxH,
          10 * scaleRef,
        );
        targetCtx.fill();

        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.shadowColor = 'rgba(0,0,0,0.6)';
        targetCtx.shadowBlur = 8 * scaleRef;
        const startLineY = cardCenterY - ((lines.length - 1) * lineHeight) / 2;
        lines.forEach((line, idx) => {
          targetCtx.fillText(line, cardW / 2, startLineY + idx * lineHeight, cardW * 0.86);
        });
      };

      let drewCached = false;
      if (layerCache) {
        const lyricKey = `${width}x${height}|${activeCue.id}|${activeCue.text}|${lyricFontSize}|${textOverlay.fontFamily}|${textOverlay.position}`;
        if (layerCache.lyricCanvasKey !== lyricKey || !layerCache.lyricCanvas) {
          const buf = createOffscreenBuffer(width, height);
          if (buf) {
            drawLyricCard(buf.ctx, width, lyricY);
            layerCache.lyricCanvasKey = lyricKey;
            layerCache.lyricCanvas = buf.canvas;
          }
        }
        if (layerCache.lyricCanvas) {
          ctx.save();
          ctx.globalAlpha = cueAlpha;
          ctx.drawImage(layerCache.lyricCanvas, 0, 0);
          ctx.restore();
          drewCached = true;
        }
      }

      if (!drewCached) {
        ctx.save();
        ctx.globalAlpha = cueAlpha;
        drawLyricCard(ctx, width, lyricY);
        ctx.restore();
      }
      if (blendMode && blendMode !== 'source-over') {
        ctx.restore();
      }
    }
  };

  // Dispatch foreground layers in user-defined StudioLayer order (or legacy fixed order)
  if (sortedLayers) {
    let effectsRenderedOnce = false;
    let logoRendered = false;
    for (const layer of sortedLayers) {
      const timing = getLayerTimingState(layer, timeSec);
      if (!timing.active || timing.alpha <= 0.005) continue;
      const mode = layer.blendMode as GlobalCompositeOperation;
      if (layer.kind === 'effects' || layer.kind === 'lighting' || layer.kind === 'particles') {
        if (!effectsRenderedOnce) {
          effectsRenderedOnce = true;
          renderEffectsLayer(timing.alpha, mode);
        }
      } else if (layer.kind === 'visualizer') {
        renderVisualizerLayer(timing.alpha, mode);
      } else if (layer.kind === 'text') {
        if (!logoRendered) {
          renderLogoLayer();
          logoRendered = true;
        }
        renderTextLayer(timing.alpha, mode);
      } else if (layer.kind === 'lyrics') {
        renderLyricsLayer(timing.alpha, mode);
      }
    }
    if (!logoRendered) renderLogoLayer();
  } else {
    renderEffectsLayer(1);
    renderVisualizerLayer(1);
    renderLogoLayer();
    renderTextLayer(1);
    renderLyricsLayer(1);
  }

  // 7. Special Reel Modes (Slide Show Templates, Shayari Reel & Affiliate Product Reel)
  if (project.slideShowConfig?.enabled && project.slideShowConfig.slides.length > 0) {
    renderOriginalSlideLayout(
      ctx,
      width,
      height,
      project.slideShowConfig,
      resources.slideImages ?? [],
      timeSec,
      scaleRef,
      analysis,
    );
  } else if (project.mode === 'shayari-reel' && project.shayariConfig) {
    renderShayariSlideOverlay(ctx, width, height, project.shayariConfig, timeSec, scaleRef);
  } else if (project.mode === 'affiliate-reel' && project.affiliateConfig) {
    renderAffiliateReelScene(
      ctx,
      width,
      height,
      project.affiliateConfig,
      resources.productImages ?? [],
      timeSec,
      scaleRef,
      {
        isExporting: resources.isExporting,
        bassEnergy: analysis.bass,
        logoImage: resources.logoImage,
        logoConfig: project.logo,
      },
    );
  }

  // 7b. Subtle template-specific cinematic atmosphere & finish for non-affiliate modes
  // (affiliate-reel runs its own tailored 3-plane cinematicEngine pipeline)
  if (!(project.mode === 'affiliate-reel' && project.affiliateConfig?.templateId)) {
    const lang = resolveTemplateDesignLanguage(
      project.activeTemplateId,
      project.instagramStyleId || project.mode,
    );
    const cinIntensity = Math.min(1.2, Math.max(0.2, effects.intensity ?? 0.85)) * 0.55;
    renderSoftboxAndAtmosphere(
      ctx,
      width,
      height,
      lang,
      timeSec,
      scaleRef,
      cinIntensity,
      analysis.bass,
      effectLevel,
    );
    renderCinematicFinishPass(
      ctx,
      width,
      height,
      lang,
      timeSec,
      scaleRef,
      cinIntensity,
      effectLevel,
    );
  }

  // 7c. Hook Engine Overlay (identical in preview, replay & MP4 export).
  // Affiliate Product Reels render their own dedicated category-specific 2–3s commercial Hook
  // inside renderAffiliateReelScene so product photos, branding, and prices are never obscured.
  if (project.mode !== 'affiliate-reel') {
    renderHookEngineOverlay(ctx, width, height, project.hookConfig, timeSec, scaleRef, analysis);
  }

  // 7d. User-selected Screen / Video Effect Presets (12 presets with Low/Medium/High intensity)
  if (project.videoEffectPresets?.activePresets?.length) {
    renderVideoEffectPresetsOverlay(
      ctx,
      width,
      height,
      project.videoEffectPresets,
      timeSec,
      scaleRef,
      analysis,
    );
  }

  // 7e. Original procedural Cartoon Dance animated overlay (honors timeline track toggle if present)
  if (
    project.cartoonDanceConfig?.enabled &&
    isTrackActive(tracks, 'cartoon', timeSec)
  ) {
    const approxDuration = project.audioMeta
      ? Math.max(0.5, project.audioMeta.trimEnd - project.audioMeta.trimStart)
      : undefined;
    renderCartoonDanceOverlay(
      ctx,
      width,
      height,
      project.cartoonDanceConfig,
      timeSec,
      scaleRef,
      analysis,
      approxDuration,
    );
  }

  // 8. @username Watermark Overlay
  renderWatermarkOverlay(ctx, width, height, project.watermark, scaleRef);

  if (hasCameraTransform) {
    ctx.restore();
  }

  // 9. Preview-only Reels Safe-Zone Guides (never rendered into exported MP4)
  if (
    !resources.isExporting &&
    (project.showSafeZoneGuides ||
      (project.mode === 'shayari-reel' && project.shayariConfig?.showSafeZoneGuides) ||
      (project.mode === 'affiliate-reel' && project.affiliateConfig?.showSafeZoneGuides))
  ) {
    renderSafeZoneGuides(ctx, width, height, scaleRef);
  }
}
