import type {
  AffiliateBusinessTemplate,
  AffiliateEffectsConfig,
  AffiliateProductPhoto,
  AffiliateReelConfig,
  AffiliateSceneItem,
  BackgroundFit,
  ProductSlideMotion,
} from '../types/studio';
import {
  createDefaultAffiliateEffects,
  getAffiliateTemplateById,
  resolveAffiliateIconSymbol,
} from '../data/affiliateTemplates';
import {
  drawTrackedText,
  fitFontSizeToWidth,
  renderAnamorphicStreakAndFlare,
  renderCinematicFinishPass,
  renderDualLayerTransition,
  renderRimLightAndPedestalReflection,
  renderSoftboxAndAtmosphere,
  resolveTemplateDesignLanguage,
  type CinematicDesignLanguage,
} from './cinematicEngine';

export type AffiliateCanvasCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type AffiliateDrawable = HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null;

export interface AffiliateRenderOptions {
  isExporting?: boolean;
  bassEnergy?: number;
}

interface ActivePhotoState {
  activeIdx: number;
  prevIdx: number;
  slideRel: number;
  slideDur: number;
  progress: number;
  transitionProgress: number;
  isTransitioning: boolean;
  photoMeta?: AffiliateProductPhoto;
}

interface ActiveSceneState {
  scene: AffiliateSceneItem | null;
  sceneRel: number;
  sceneDur: number;
  sceneProgress: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRect(
  ctx: AffiliateCanvasCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function archPath(
  ctx: AffiliateCanvasCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  bottomRadius: number,
): void {
  const rTop = w / 2;
  const rBot = Math.min(bottomRadius, w / 2, h / 3);
  ctx.beginPath();
  ctx.moveTo(x, y + rTop);
  ctx.arc(x + rTop, y + rTop, rTop, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h - rBot);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rBot, y + h);
  ctx.lineTo(x + rBot, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rBot);
  ctx.closePath();
}

function ticketPath(
  ctx: AffiliateCanvasCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  notch: number,
): void {
  const midY = y + h * 0.72;
  ctx.beginPath();
  ctx.moveTo(x + notch, y);
  ctx.lineTo(x + w - notch, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + notch);
  ctx.lineTo(x + w, midY - notch);
  ctx.arc(x + w, midY, notch, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - notch);
  ctx.quadraticCurveTo(x + w, y + h, x + w - notch, y + h);
  ctx.lineTo(x + notch, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - notch);
  ctx.lineTo(x, midY + notch);
  ctx.arc(x, midY, notch, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(x, y + notch);
  ctx.quadraticCurveTo(x, y, x + notch, y);
  ctx.closePath();
}

function jharokhaArchPath(
  ctx: AffiliateCanvasCtx,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const cx = x + w / 2;
  const shoulderY = y + h * 0.16;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, shoulderY);
  ctx.quadraticCurveTo(x + w * 0.12, y + h * 0.04, cx - w * 0.16, y + h * 0.05);
  ctx.quadraticCurveTo(cx, y - h * 0.01, cx, y - h * 0.01);
  ctx.quadraticCurveTo(cx, y - h * 0.01, cx + w * 0.16, y + h * 0.05);
  ctx.quadraticCurveTo(x + w * 0.88, y + h * 0.04, x + w, shoulderY);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function traceTemplateFramePath(
  ctx: AffiliateCanvasCtx,
  tpl: AffiliateBusinessTemplate,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  scaleRef: number,
): void {
  if (tpl.layoutKind === 'aff-luxury-showcase' || tpl.layoutKind === 'aff-beauty-skincare') {
    archPath(ctx, cardX, cardY, cardW, cardH, 24 * scaleRef);
  } else if (tpl.layoutKind === 'aff-food-snacks' || tpl.layoutKind === 'aff-watches-accessories') {
    ctx.beginPath();
    ctx.arc(cardX + cardW / 2, cardY + cardH / 2, cardW / 2, 0, Math.PI * 2);
  } else if (tpl.layoutKind === 'aff-travel-essentials') {
    ticketPath(ctx, cardX, cardY, cardW, cardH, 22 * scaleRef);
  } else if (tpl.layoutKind === 'aff-indian-ethnic') {
    jharokhaArchPath(ctx, cardX, cardY, cardW, cardH);
  } else if (tpl.layoutKind === 'aff-kids-toys') {
    roundRect(ctx, cardX, cardY, cardW, cardH, 44 * scaleRef);
  } else if (tpl.layoutKind === 'aff-minimal-clean') {
    roundRect(ctx, cardX, cardY, cardW, cardH, 4 * scaleRef);
  } else {
    roundRect(ctx, cardX, cardY, cardW, cardH, 24 * scaleRef);
  }
}

export function resolveActiveAffiliatePhoto(
  photos: AffiliateProductPhoto[],
  timeSec: number,
): ActivePhotoState {
  if (!photos.length) {
    return {
      activeIdx: 0,
      prevIdx: 0,
      slideRel: timeSec,
      slideDur: 3,
      progress: 0,
      transitionProgress: 1,
      isTransitioning: false,
    };
  }
  const totalCycle = photos.reduce((s, p) => s + Math.max(1, p.duration || 3), 0);
  let cursor = ((timeSec % totalCycle) + totalCycle) % totalCycle;
  for (let i = 0; i < photos.length; i++) {
    const d = Math.max(1, photos[i].duration || 3);
    if (cursor < d) {
      const transDur = Math.min(0.68, d * 0.34);
      const isTransitioning = photos.length > 1 && cursor < transDur && timeSec >= 0.05;
      return {
        activeIdx: i,
        prevIdx: (i - 1 + photos.length) % photos.length,
        slideRel: cursor,
        slideDur: d,
        progress: clamp(cursor / Math.max(0.5, d), 0, 1),
        transitionProgress: isTransitioning ? clamp(cursor / transDur, 0, 1) : 1,
        isTransitioning,
        photoMeta: photos[i],
      };
    }
    cursor -= d;
  }
  return {
    activeIdx: 0,
    prevIdx: 0,
    slideRel: 0,
    slideDur: Math.max(1, photos[0].duration || 3),
    progress: 0,
    transitionProgress: 1,
    isTransitioning: false,
    photoMeta: photos[0],
  };
}

export function resolveActiveAffiliateScene(
  scenes: AffiliateSceneItem[] | undefined,
  timeSec: number,
): ActiveSceneState {
  if (!scenes || scenes.length === 0) {
    return { scene: null, sceneRel: timeSec, sceneDur: 15, sceneProgress: 0.5 };
  }
  const total = scenes.reduce((s, sc) => s + Math.max(0.5, sc.duration || 2), 0);
  let cursor = ((timeSec % total) + total) % total;
  for (let i = 0; i < scenes.length; i++) {
    const d = Math.max(0.5, scenes[i].duration || 2);
    if (cursor < d) {
      return {
        scene: scenes[i],
        sceneRel: cursor,
        sceneDur: d,
        sceneProgress: clamp(cursor / d, 0, 1),
      };
    }
    cursor -= d;
  }
  return { scene: scenes[0], sceneRel: 0, sceneDur: scenes[0].duration, sceneProgress: 0 };
}

function getBeatPulse(config: AffiliateReelConfig, timeSec: number, bassEnergy: number): number {
  if (!config.beatSync) return clamp(bassEnergy * 0.45, 0, 1);
  const bpm = clamp(config.bpmHint || 120, 60, 180);
  const phase = (timeSec * (bpm / 60)) % 1;
  const synthetic = Math.pow(Math.max(0, 1 - phase * 2.6), 2);
  return clamp(Math.max(synthetic * 0.72, bassEnergy * 0.88), 0, 1);
}

function getImageSize(img: AffiliateDrawable): { w: number; h: number } {
  if (!img) return { w: 0, h: 0 };
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height;
  return { w, h };
}

function drawProductImageInBox(
  ctx: AffiliateCanvasCtx,
  img: AffiliateDrawable,
  x: number,
  y: number,
  w: number,
  h: number,
  photoMeta: AffiliateProductPhoto | undefined,
  motionFallback: ProductSlideMotion,
  progress: number,
  timeSec: number,
  scaleRef: number,
  effects: AffiliateEffectsConfig,
  beatPulse: number,
  isExporting: boolean,
  isLightTheme: boolean,
  accent: string,
  allowHintWhenEmpty = true,
): void {
  const { w: iw, h: ih } = getImageSize(img);
  if (!img || iw <= 0 || ih <= 0) {
    // Export rule: NEVER draw fake placeholder product imagery or helper instructions in exports
    if (isExporting || !allowHintWhenEmpty) return;
    ctx.save();
    const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    bgGrad.addColorStop(0, isLightTheme ? 'rgba(24,24,27,0.04)' : 'rgba(255,255,255,0.06)');
    bgGrad.addColorStop(1, isLightTheme ? 'rgba(24,24,27,0.09)' : 'rgba(0,0,0,0.22)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(x, y, w, h);

    // Subtle geometric studio pedestal cue (clean, not a fake product photo)
    const cx = x + w / 2;
    const cy = y + h * 0.62;
    const pGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.34);
    pGrad.addColorStop(0, hexToRgba(accent, isLightTheme ? 0.14 : 0.24));
    pGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.34, 18 * scaleRef, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(accent, 0.34);
    ctx.setLineDash([7 * scaleRef, 7 * scaleRef]);
    ctx.lineWidth = Math.max(1.2, 1.8 * scaleRef);
    ctx.strokeRect(x + 16 * scaleRef, y + 16 * scaleRef, Math.max(12, w - 32 * scaleRef), Math.max(12, h - 32 * scaleRef));
    ctx.setLineDash([]);
    ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.68)' : hexToRgba(accent, 0.9);
    ctx.font = `600 ${Math.round(23 * scaleRef)}px "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Upload 1–5 Product Photos', cx, y + h / 2 - 12 * scaleRef, Math.max(40, w - 48 * scaleRef));
    ctx.font = `500 ${Math.round(16 * scaleRef)}px "Plus Jakarta Sans", sans-serif`;
    ctx.globalAlpha = 0.72;
    ctx.fillText('Preview cue · hidden in MP4 export', cx, y + h / 2 + 20 * scaleRef, Math.max(40, w - 48 * scaleRef));
    ctx.restore();
    return;
  }

  const intensity = clamp(effects.intensity ?? 0.85, 0.2, 1.5);
  const motion = photoMeta?.motion ?? motionFallback;
  const fit: BackgroundFit = photoMeta?.fit ?? 'cover';
  const cropX = clamp(photoMeta?.cropX ?? 0, -50, 50) / 100;
  const cropY = clamp(photoMeta?.cropY ?? 0, -50, 50) / 100;
  const userRot = ((photoMeta?.rotation ?? 0) * Math.PI) / 180;

  let z = 1.02 + beatPulse * 0.032 * intensity;
  let px = 0;
  let py = 0;
  let rot = userRot;
  let alpha = 1;
  let scaleX = 1;
  let revealFrac = 1;

  if (motion === 'zoom-in') z *= 1 + progress * 0.1 * intensity;
  else if (motion === 'zoom-out') z *= 1 + (1 - progress) * 0.1 * intensity;
  else if (motion === 'pan-left') {
    z *= 1.1;
    px = (0.5 - progress) * 34 * scaleRef * intensity;
  } else if (motion === 'pan-right') {
    z *= 1.1;
    px = (progress - 0.5) * 34 * scaleRef * intensity;
  } else if (motion === 'slide') {
    px = progress < 0.22 ? (1 - easeOutCubic(progress / 0.22)) * 84 * scaleRef : 0;
  } else if (motion === 'crossfade') {
    alpha = progress < 0.22 ? progress / 0.22 : 1;
  } else if (motion === '3d-zoom') {
    z *= 1 + Math.sin(progress * Math.PI) * 0.12 * intensity;
    scaleX = 1 - Math.abs(Math.sin(timeSec * 0.85)) * 0.045 * intensity;
  } else if (motion === 'float') {
    py = Math.sin(timeSec * 2.1) * 12 * scaleRef * intensity;
    z *= 1.05;
  } else if (motion === 'parallax') {
    z *= 1.12;
    px = Math.sin(timeSec * 1.05) * 20 * scaleRef * intensity;
    py = Math.cos(timeSec * 0.8) * 12 * scaleRef * intensity;
  } else if (motion === 'rotate-3d') {
    scaleX = 0.94 + Math.cos(timeSec * 1.35) * 0.055 * intensity;
    rot += Math.sin(timeSec * 1.05) * 0.04 * intensity;
    z *= 1.07;
  } else if (motion === 'reveal-mask') {
    revealFrac = easeOutCubic(clamp(progress / 0.35, 0, 1));
    z *= 1.05 - revealFrac * 0.04;
  } else if (motion === 'camera-push') {
    z *= 1 + Math.pow(progress, 0.72) * 0.15 * intensity;
  }

  if (effects.floatMotion && motion !== 'float') {
    py += Math.sin(timeSec * 1.9) * 7 * scaleRef * intensity;
  }
  if (effects.zoom3d && motion !== '3d-zoom' && motion !== 'camera-push') {
    z *= 1 + Math.sin(timeSec * 0.8) * 0.028 * intensity;
  }
  if (effects.parallax && motion !== 'parallax') {
    px += Math.sin(timeSec * 0.65) * 8 * scaleRef * intensity;
  }
  if (effects.cameraPush && motion !== 'camera-push') {
    z *= 1 + progress * 0.05 * intensity;
  }

  let dw = w;
  let dh = h;
  if (fit === 'contain') {
    const ratio = Math.min(w / iw, h / ih) * z;
    dw = iw * ratio;
    dh = ih * ratio;
  } else if (fit === 'fill') {
    dw = w * z;
    dh = h * z;
  } else {
    const ratio = Math.max(w / iw, h / ih) * z;
    dw = iw * ratio;
    dh = ih * ratio;
  }

  ctx.save();
  if (revealFrac < 0.999) {
    const rw = w * revealFrac;
    ctx.beginPath();
    ctx.rect(x + (w - rw) / 2, y, rw, h);
    ctx.clip();
  }
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x + w / 2 + px, y + h / 2 + py);
  if (rot !== 0) ctx.rotate(rot);
  if (scaleX !== 1) ctx.scale(scaleX, 1);

  const offsetX = cropX * Math.max(0, dw - w * 0.65);
  const offsetY = cropY * Math.max(0, dh - h * 0.65);
  ctx.drawImage(img as CanvasImageSource, -dw / 2 - offsetX, -dh / 2 - offsetY, dw, dh);
  ctx.restore();
}

function drawTemplateBackground(
  ctx: AffiliateCanvasCtx,
  width: number,
  height: number,
  tpl: AffiliateBusinessTemplate,
  lang: CinematicDesignLanguage,
  effects: AffiliateEffectsConfig,
  timeSec: number,
  scaleRef: number,
  beatPulse: number,
): void {
  const c1 = effects.bgMode !== 'template' && effects.bgColor1 ? effects.bgColor1 : tpl.palette[0];
  const c2 = effects.bgMode !== 'template' && effects.bgColor2 ? effects.bgColor2 : tpl.palette[1];
  const accent = tpl.accentColor;
  const intensity = clamp(effects.intensity ?? 0.85, 0.2, 1.5);

  ctx.save();
  if (effects.bgMode === 'solid') {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, width, height);
  } else {
    const angleShift = effects.liquidBg ? Math.sin(timeSec * 0.42) * 0.14 : 0;
    const g = ctx.createLinearGradient(0, 0, width * (0.4 + angleShift), height);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // Softbox directional key light + controlled atmospheric haze
  renderSoftboxAndAtmosphere(ctx, width, height, lang, timeSec, scaleRef, intensity, beatPulse);

  // Signature background geometry per template
  switch (tpl.layoutKind) {
    case 'aff-luxury-showcase': {
      // Architectural double hairlines & subtle pedestal stage floor
      const m = 34 * scaleRef;
      ctx.strokeStyle = hexToRgba('#D4AF37', 0.22);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      ctx.strokeRect(m, m, width - m * 2, height - m * 2);
      const floorGrad = ctx.createLinearGradient(0, height * 0.58, 0, height);
      floorGrad.addColorStop(0, 'rgba(212,175,55,0)');
      floorGrad.addColorStop(0.5, hexToRgba('#D4AF37', 0.08 * intensity));
      floorGrad.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, height * 0.58, width, height * 0.42);
      break;
    }
    case 'aff-flash-sale': {
      ctx.save();
      ctx.translate(width / 2, height * 0.36);
      ctx.rotate(timeSec * 0.16);
      for (let i = 0; i < 16; i++) {
        ctx.rotate((Math.PI * 2) / 16);
        ctx.fillStyle = i % 2 === 0 ? hexToRgba('#FACC15', 0.07 * intensity) : 'transparent';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-42 * scaleRef, -height);
        ctx.lineTo(42 * scaleRef, -height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'aff-electronics-hud': {
      const step = Math.max(24, Math.round(52 * scaleRef));
      ctx.strokeStyle = hexToRgba('#22D3EE', 0.095 * intensity);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += step) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += step) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();
      // Subtle scanning radar line
      const scanY = ((timeSec * 140) % height);
      const scanG = ctx.createLinearGradient(0, scanY - 40 * scaleRef, 0, scanY + 6 * scaleRef);
      scanG.addColorStop(0, 'rgba(34,211,238,0)');
      scanG.addColorStop(1, hexToRgba('#22D3EE', 0.14 * intensity));
      ctx.fillStyle = scanG;
      ctx.fillRect(0, scanY - 40 * scaleRef, width, 46 * scaleRef);
      break;
    }
    case 'aff-fashion-editorial': {
      ctx.fillStyle = hexToRgba('#E7C8A0', 0.08);
      ctx.fillRect(width * 0.56, 0, width * 0.44, height);
      ctx.fillStyle = hexToRgba('#FAF7F2', 0.05);
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      // Editorial vertical rule
      ctx.strokeStyle = hexToRgba('#E7C8A0', 0.25);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(width * 0.89, height * 0.08);
      ctx.lineTo(width * 0.89, height * 0.62);
      ctx.stroke();
      break;
    }
    case 'aff-home-kitchen': {
      ctx.fillStyle = hexToRgba('#E08E5A', 0.13);
      ctx.fillRect(0, height * 0.56, width, height * 0.44);
      ctx.strokeStyle = hexToRgba('#FDE4CF', 0.22);
      ctx.lineWidth = Math.max(1, 2 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.56);
      ctx.lineTo(width, height * 0.56);
      ctx.stroke();
      break;
    }
    case 'aff-fitness-sports': {
      ctx.fillStyle = hexToRgba('#A3E635', 0.095 * intensity);
      const drift = ((timeSec * 45) % 120) * scaleRef;
      for (let i = -2; i < 6; i++) {
        const yOff = i * 240 * scaleRef + drift;
        ctx.beginPath();
        ctx.moveTo(0, yOff);
        ctx.lineTo(width, yOff - 140 * scaleRef);
        ctx.lineTo(width, yOff - 96 * scaleRef);
        ctx.lineTo(0, yOff + 44 * scaleRef);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'aff-automotive': {
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 4 * scaleRef;
      for (let i = -height; i < width + height; i += 28 * scaleRef) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - height * 0.35, height);
        ctx.stroke();
      }
      ctx.fillStyle = hexToRgba('#F97316', 0.18);
      ctx.fillRect(width * 0.08, 0, 12 * scaleRef, height);
      ctx.fillStyle = hexToRgba('#FFFFFF', 0.11);
      ctx.fillRect(width * 0.1, 0, 3 * scaleRef, height);
      break;
    }
    case 'aff-kids-toys': {
      const colors = ['#38BDF8', '#FB7185', '#FDE047', '#34D399'];
      for (let i = 0; i < 16; i++) {
        const cx = ((i * 197.3) % 100) / 100 * width;
        const cy = ((i * 311.7) % 100) / 100 * height + Math.sin(timeSec * 1.4 + i) * 16 * scaleRef;
        const r = (9 + (i % 4) * 8) * scaleRef;
        ctx.fillStyle = hexToRgba(colors[i % colors.length], 0.2);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'aff-travel-essentials': {
      ctx.strokeStyle = hexToRgba('#7DD3FC', 0.24);
      ctx.setLineDash([10 * scaleRef, 10 * scaleRef]);
      ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(width * 0.05, height * 0.11);
      ctx.quadraticCurveTo(width * 0.5, height * 0.02, width * 0.95, height * 0.13);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'aff-indian-ethnic': {
      const m = 24 * scaleRef;
      ctx.strokeStyle = hexToRgba('#F5B942', 0.55);
      ctx.lineWidth = Math.max(2, 3 * scaleRef);
      ctx.strokeRect(m, m, width - m * 2, height - m * 2);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      ctx.strokeStyle = hexToRgba('#FDE68A', 0.34);
      ctx.strokeRect(m + 10 * scaleRef, m + 10 * scaleRef, width - (m + 10 * scaleRef) * 2, height - (m + 10 * scaleRef) * 2);
      // Corner lotus diamond motifs
      const corners = [
        [m + 5 * scaleRef, m + 5 * scaleRef],
        [width - m - 5 * scaleRef, m + 5 * scaleRef],
        [m + 5 * scaleRef, height - m - 5 * scaleRef],
        [width - m - 5 * scaleRef, height - m - 5 * scaleRef],
      ];
      ctx.fillStyle = hexToRgba('#F5B942', 0.72);
      corners.forEach(([cx, cy]) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-7 * scaleRef, -7 * scaleRef, 14 * scaleRef, 14 * scaleRef);
        ctx.restore();
      });
      break;
    }
    case 'aff-minimal-clean': {
      const m = 34 * scaleRef;
      ctx.strokeStyle = 'rgba(24,24,27,0.14)';
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      ctx.strokeRect(m, m, width - m * 2, height - m * 2);
      break;
    }
    default:
      break;
  }

  // Reusable Liquid BG blobs
  if (effects.liquidBg) {
    for (let i = 0; i < 3; i++) {
      const bx = width * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(timeSec * (0.35 + i * 0.12) + i * 2)));
      const by = height * (0.2 + i * 0.25 + Math.cos(timeSec * 0.4 + i) * 0.08);
      const rad = width * (0.34 + i * 0.08);
      const rg = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
      rg.addColorStop(0, hexToRgba(accent, 0.14 * intensity));
      rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Reusable Volumetric Light Rays
  if (effects.volumetricRays) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const sweep = Math.sin(timeSec * 0.52 + i * 1.6) * width * 0.16;
      const rx = width * (0.22 + i * 0.28) + sweep;
      const rg = ctx.createLinearGradient(rx, 0, rx + width * 0.16, height * 0.8);
      rg.addColorStop(0, hexToRgba(lang.keyLightColor, (0.12 + beatPulse * 0.06) * intensity));
      rg.addColorStop(0.65, hexToRgba(accent, 0.04 * intensity));
      rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - 36 * scaleRef, 0);
      ctx.lineTo(rx + 56 * scaleRef, 0);
      ctx.lineTo(rx + 210 * scaleRef, height * 0.85);
      ctx.lineTo(rx - 76 * scaleRef, height * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawFrameEffects(
  ctx: AffiliateCanvasCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  effects: AffiliateEffectsConfig,
  tpl: AffiliateBusinessTemplate,
  timeSec: number,
  scaleRef: number,
): void {
  const intensity = clamp(effects.intensity ?? 0.85, 0.2, 1.5);
  if (effects.glassReflection) {
    const sweepPos = ((timeSec * 0.4) % 2.0) - 0.5;
    const gx = x + w * sweepPos;
    const gg = ctx.createLinearGradient(gx - 70 * scaleRef, y, gx + 70 * scaleRef, y + h);
    gg.addColorStop(0, 'transparent');
    gg.addColorStop(0.5, `rgba(255,255,255,${0.18 * intensity})`);
    gg.addColorStop(1, 'transparent');
    ctx.fillStyle = gg;
    ctx.fillRect(x, y, w, h);
  }
  if (effects.goldenSweep) {
    const sweepPos = ((timeSec * 0.34 + 0.55) % 2.2) - 0.55;
    const gx = x + w * sweepPos;
    const gg = ctx.createLinearGradient(gx - 90 * scaleRef, y, gx + 90 * scaleRef, y + h * 0.55);
    gg.addColorStop(0, 'transparent');
    gg.addColorStop(0.5, hexToRgba('#FDE68A', 0.2 * intensity));
    gg.addColorStop(1, 'transparent');
    ctx.fillStyle = gg;
    ctx.fillRect(x, y, w, h);
  }
  // Subtle photographic inner edge darkening so hero reads as framed cinema, not raw pasted JPEG
  const innerVig = ctx.createRadialGradient(
    x + w / 2,
    y + h * 0.45,
    Math.min(w, h) * 0.28,
    x + w / 2,
    y + h / 2,
    Math.hypot(w, h) * 0.55,
  );
  innerVig.addColorStop(0, 'rgba(0,0,0,0)');
  innerVig.addColorStop(1, tpl.layoutKind === 'aff-minimal-clean' ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0.28)');
  ctx.fillStyle = innerVig;
  ctx.fillRect(x, y, w, h);
}

function drawParticles(
  ctx: AffiliateCanvasCtx,
  width: number,
  height: number,
  accent: string,
  timeSec: number,
  scaleRef: number,
  intensity: number,
): void {
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const seed = i * 73.13;
    const x = ((Math.sin(seed + timeSec * 0.28) * 0.5 + 0.5) * 0.9 + 0.05) * width;
    const y = (((height - ((timeSec * (24 + (i % 5) * 8) + seed * 12) % (height * 0.85))) + height) % height) * 0.86;
    const r = (1.6 + (i % 3) * 1.4) * scaleRef;
    const alpha = (0.22 + 0.28 * Math.sin(timeSec * 2.2 + i)) * clamp(intensity, 0.3, 1.3);
    ctx.fillStyle = hexToRgba(accent, alpha);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFeatureItems(
  ctx: AffiliateCanvasCtx,
  width: number,
  anchorY: number,
  config: AffiliateReelConfig,
  tpl: AffiliateBusinessTemplate,
  lang: CinematicDesignLanguage,
  timeSec: number,
  scaleRef: number,
  cardRect: { x: number; y: number; w: number; h: number },
  isLightTheme: boolean,
): void {
  const features = (config.features ?? []).filter((f) => f.enabled && f.label.trim()).slice(0, 4);
  if (features.length === 0) return;

  const placement = config.featurePlacement ?? tpl.defaultFeaturePlacement;
  const cat = config.featureIconCategory ?? tpl.category;
  const revealOn = config.effects?.featureIconReveal ?? true;

  ctx.save();
  if (placement === 'overlay-chips') {
    features.forEach((feat, idx) => {
      const animT = revealOn ? easeOutBack(clamp((timeSec - idx * 0.14) / 0.52, 0, 1)) : 1;
      const chipW = Math.min(240 * scaleRef, cardRect.w * 0.47);
      const chipH = 42 * scaleRef * clamp(feat.size || 1, 0.75, 1.3);
      const cx = idx % 2 === 0 ? cardRect.x + 14 * scaleRef : cardRect.x + cardRect.w - chipW - 14 * scaleRef;
      const cy = cardRect.y + cardRect.h - 20 * scaleRef - (Math.floor(idx / 2) + 1) * (chipH + 10 * scaleRef);
      const sym = resolveAffiliateIconSymbol(cat, feat.iconKey);

      ctx.save();
      ctx.globalAlpha = clamp(animT, 0, 1);
      ctx.translate(cx + chipW / 2, cy + chipH / 2);
      ctx.scale(animT, animT);
      ctx.fillStyle = isLightTheme ? 'rgba(255,255,255,0.92)' : 'rgba(7,11,20,0.82)';
      roundRect(ctx, -chipW / 2, -chipH / 2, chipW, chipH, chipH / 2);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(feat.color || tpl.accentColor, 0.72);
      ctx.lineWidth = Math.max(1.2, 1.6 * scaleRef);
      ctx.stroke();

      ctx.fillStyle = feat.color || tpl.accentColor;
      ctx.font = `700 ${Math.round(18 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(sym, -chipW / 2 + 14 * scaleRef, 0);

      ctx.fillStyle = isLightTheme ? '#18181B' : '#F8FAFC';
      ctx.font = `600 ${Math.round(17 * scaleRef)}px ${lang.bodyFont}`;
      ctx.fillText(feat.label.trim(), -chipW / 2 + 40 * scaleRef, 0, chipW - 54 * scaleRef);
      ctx.restore();
    });
  } else if (placement === 'vertical-list') {
    const startY = anchorY;
    const rowH = 38 * scaleRef;
    features.forEach((feat, idx) => {
      const animT = revealOn ? easeOutCubic(clamp((timeSec - idx * 0.12) / 0.45, 0, 1)) : 1;
      const slideX = (1 - animT) * -22 * scaleRef;
      const ry = startY + idx * rowH;
      const sym = resolveAffiliateIconSymbol(cat, feat.iconKey);
      ctx.save();
      ctx.globalAlpha = clamp(animT, 0, 1);
      ctx.translate(slideX, 0);
      ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.06)' : 'rgba(255,255,255,0.06)';
      const rw = width * 0.78;
      const rx = (width - rw) / 2;
      roundRect(ctx, rx, ry - rowH * 0.4, rw, rowH * 0.82, 8 * scaleRef);
      ctx.fill();
      ctx.fillStyle = feat.color || tpl.accentColor;
      ctx.font = `700 ${Math.round(19 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(sym, rx + 18 * scaleRef, ry);
      ctx.fillStyle = tpl.textColor;
      ctx.font = `600 ${Math.round(18 * scaleRef)}px ${lang.bodyFont}`;
      ctx.fillText(feat.label.trim(), rx + 48 * scaleRef, ry, rw - 68 * scaleRef);
      ctx.restore();
    });
  } else {
    const gap = 12 * scaleRef;
    const pillH = 36 * scaleRef;
    const maxTotal = width * 0.88;
    const pillW = Math.min(230 * scaleRef, (maxTotal - gap * (features.length - 1)) / features.length);
    const totalW = features.length * pillW + (features.length - 1) * gap;
    features.forEach((feat, idx) => {
      const animT = revealOn ? easeOutCubic(clamp((timeSec - idx * 0.12) / 0.45, 0, 1)) : 1;
      const px = width / 2 - totalW / 2 + idx * (pillW + gap);
      const sym = resolveAffiliateIconSymbol(cat, feat.iconKey);
      ctx.save();
      ctx.globalAlpha = clamp(animT, 0, 1);
      ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.07)' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, px, anchorY - pillH / 2 + (1 - animT) * 10 * scaleRef, pillW, pillH, pillH / 2);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(feat.color || tpl.accentColor, 0.38);
      ctx.lineWidth = Math.max(1, 1.4 * scaleRef);
      ctx.stroke();
      ctx.fillStyle = isLightTheme ? '#18181B' : '#F8FAFC';
      ctx.font = `600 ${Math.round(16 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sym} ${feat.label.trim()}`, px + pillW / 2, anchorY + (1 - animT) * 10 * scaleRef, pillW - 16 * scaleRef);
      ctx.restore();
    });
  }
  ctx.restore();
}

function drawDiscountBadge(
  ctx: AffiliateCanvasCtx,
  config: AffiliateReelConfig,
  tpl: AffiliateBusinessTemplate,
  cardRect: { x: number; y: number; w: number; h: number },
  timeSec: number,
  scaleRef: number,
  isLightTheme: boolean,
): void {
  const text = config.discountBadge?.trim();
  if (!text) return;
  const anim = config.discountAnimation ?? tpl.defaultDiscountAnimation;
  let scale = 1;
  let rot = 0;
  let dy = 0;
  if (anim === 'pulse') scale = 1 + Math.sin(timeSec * 4.8) * 0.05;
  else if (anim === 'bounce') dy = -Math.abs(Math.sin(timeSec * 4.2)) * 9 * scaleRef;
  else if (anim === 'shake') rot = Math.sin(timeSec * 12) * 0.05;

  const badgeW = 190 * scaleRef;
  const badgeH = 52 * scaleRef;
  let bx = cardRect.x + 18 * scaleRef;
  let by = cardRect.y + 18 * scaleRef;

  if (tpl.layoutKind === 'aff-flash-sale') {
    bx = cardRect.x + cardRect.w - badgeW - 6 * scaleRef;
    by = cardRect.y - 12 * scaleRef;
    rot += 0.08;
  } else if (tpl.layoutKind === 'aff-food-snacks' || tpl.layoutKind === 'aff-watches-accessories') {
    bx = cardRect.x + cardRect.w - badgeW * 0.88;
    by = cardRect.y + 10 * scaleRef;
  }

  ctx.save();
  ctx.translate(bx + badgeW / 2, by + badgeH / 2 + dy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 16 * scaleRef;
  ctx.shadowOffsetY = 6 * scaleRef;

  const bg = config.badgeColor || tpl.badgeColor;
  ctx.fillStyle = bg;
  if (tpl.layoutKind === 'aff-food-snacks') {
    ctx.beginPath();
    ctx.arc(0, 0, badgeH * 0.92, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -badgeW / 2, -badgeH / 2, badgeW, badgeH, tpl.layoutKind === 'aff-minimal-clean' ? 2 * scaleRef : 12 * scaleRef);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = isLightTheme ? '#FFFFFF' : tpl.layoutKind === 'aff-flash-sale' ? '#FFFFFF' : '#070B14';
  const fitPx = fitFontSizeToWidth(ctx, text, 800, '"Outfit", "Noto Sans Devanagari", sans-serif', 23 * scaleRef, 13 * scaleRef, badgeW - 18 * scaleRef);
  ctx.font = `800 ${fitPx}px "Outfit", "Noto Sans Devanagari", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0, badgeW - 14 * scaleRef);
  ctx.restore();
}

function drawMultiProductCollage(
  ctx: AffiliateCanvasCtx,
  cardRect: { x: number; y: number; w: number; h: number },
  productImages: AffiliateDrawable[],
  photos: AffiliateProductPhoto[],
  activeIdx: number,
  timeSec: number,
  scaleRef: number,
  effects: AffiliateEffectsConfig,
  tpl: AffiliateBusinessTemplate,
  isExporting: boolean,
): void {
  const count = Math.max(1, Math.min(5, Math.max(photos.length, productImages.filter(Boolean).length, 1)));
  const gap = 12 * scaleRef;
  const { x, y, w, h } = cardRect;

  const slots: Array<{ x: number; y: number; w: number; h: number }> = [];
  if (count === 1) {
    slots.push({ x, y, w, h });
  } else if (count === 2) {
    const hw = (w - gap) / 2;
    slots.push({ x, y, w: hw, h }, { x: x + hw + gap, y, w: hw, h });
  } else if (count === 3) {
    const hw = (w - gap) / 2;
    const hh = (h - gap) / 2;
    slots.push(
      { x, y, w: hw, h },
      { x: x + hw + gap, y, w: hw, h: hh },
      { x: x + hw + gap, y: y + hh + gap, w: hw, h: hh },
    );
  } else if (count === 4) {
    const hw = (w - gap) / 2;
    const hh = (h - gap) / 2;
    slots.push(
      { x, y, w: hw, h: hh },
      { x: x + hw + gap, y, w: hw, h: hh },
      { x, y: y + hh + gap, w: hw, h: hh },
      { x: x + hw + gap, y: y + hh + gap, w: hw, h: hh },
    );
  } else {
    const topH = h * 0.54;
    const botH = h - topH - gap;
    const tw = (w - gap) / 2;
    const bw = (w - gap * 2) / 3;
    slots.push(
      { x, y, w: tw, h: topH },
      { x: x + tw + gap, y, w: tw, h: topH },
      { x, y: y + topH + gap, w: bw, h: botH },
      { x: x + bw + gap, y: y + topH + gap, w: bw, h: botH },
      { x: x + (bw + gap) * 2, y: y + topH + gap, w: bw, h: botH },
    );
  }

  slots.forEach((slot, idx) => {
    const isFocused = idx === activeIdx % slots.length;
    ctx.save();
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 16 * scaleRef);
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawProductImageInBox(
      ctx,
      productImages[idx] ?? null,
      slot.x,
      slot.y,
      slot.w,
      slot.h,
      photos[idx],
      tpl.defaultMotion,
      (timeSec * 0.25 + idx * 0.2) % 1,
      timeSec,
      scaleRef,
      effects,
      isFocused ? 0.45 : 0,
      isExporting,
      false,
      tpl.accentColor,
      idx === 0,
    );
    ctx.restore();
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 16 * scaleRef);
    ctx.strokeStyle = isFocused
      ? hexToRgba(tpl.accentColor, 0.92)
      : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(1.5, (isFocused ? 3.5 : 1.5) * scaleRef);
    ctx.stroke();
    ctx.restore();
  });
}

export function renderAffiliateBusinessScene(
  ctx: AffiliateCanvasCtx,
  width: number,
  height: number,
  config: AffiliateReelConfig,
  productImages: AffiliateDrawable[],
  timeSec: number,
  scaleRef: number,
  options: AffiliateRenderOptions = {},
): void {
  const tpl = getAffiliateTemplateById(config.templateId);
  if (!tpl) return;

  const isExporting = Boolean(options.isExporting);
  const effects = { ...tpl.defaultEffects, ...(config.effects ?? {}) };
  const lang = resolveTemplateDesignLanguage(tpl.id, tpl.category);
  const isLightTheme = tpl.layoutKind === 'aff-minimal-clean';
  const beatPulse = getBeatPulse(config, timeSec, options.bassEnergy ?? 0);
  const activePhoto = resolveActiveAffiliatePhoto(config.photos, timeSec);
  const activeScene = resolveActiveAffiliateScene(config.scenes, timeSec);
  const intensity = clamp(effects.intensity ?? 0.85, 0.2, 1.5);

  // ── PLANE 1: Background & Atmospheric Depth ─────────────────────────────
  drawTemplateBackground(ctx, width, height, tpl, lang, effects, timeSec, scaleRef, beatPulse);

  // ── Top Editorial Brand Kicker + Divider ─────────────────────────────────
  const topY = height * 0.068;
  ctx.save();
  const headerTag = (config.brandName?.trim() || tpl.shortTag).toUpperCase();
  ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.78)' : hexToRgba(tpl.accentColor, 0.95);
  ctx.font = `700 ${Math.round(19 * scaleRef)}px ${lang.kickerFont}`;
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, headerTag, width / 2, topY, lang.kickerTracking * scaleRef, width * 0.8);

  // Hairline editorial rule beneath brand tag
  const ruleW = 84 * scaleRef;
  ctx.fillStyle = hexToRgba(tpl.accentColor, isLightTheme ? 0.35 : 0.65);
  ctx.fillRect(width / 2 - ruleW / 2, topY + 20 * scaleRef, ruleW, Math.max(1.2, 2 * scaleRef));
  ctx.restore();

  // ── PLANE 2: Hero Product Frame, Rim Lighting & Pedestal Reflection ──────
  let cardX = width * 0.08;
  let cardY = height * 0.125;
  let cardW = width * 0.84;
  let cardH = height * 0.45;
  const sceneType = activeScene.scene?.type;
  const sceneEnter = easeOutCubic(clamp(activeScene.sceneRel / 0.55, 0, 1));
  const sceneZoom =
    sceneType === 'intro'
      ? 0.94 + sceneEnter * 0.06
      : sceneType === 'showcase'
        ? 1.0 + activeScene.sceneProgress * 0.045
        : 1;

  if (tpl.layoutKind === 'aff-fashion-editorial') {
    cardX = width * 0.06;
    cardW = width * 0.78;
    cardH = height * 0.475;
  } else if (tpl.layoutKind === 'aff-electronics-hud') {
    cardX = width * 0.07;
    cardW = width * 0.86;
    cardH = height * 0.41;
  } else if (tpl.layoutKind === 'aff-food-snacks' || tpl.layoutKind === 'aff-watches-accessories') {
    const dim = Math.min(width * 0.76, height * 0.44);
    cardW = dim;
    cardH = dim;
    cardX = (width - dim) / 2;
    cardY = height * 0.135;
  } else if (tpl.layoutKind === 'aff-minimal-clean') {
    cardX = width * 0.11;
    cardW = width * 0.78;
    cardH = height * 0.45;
  }

  // Rim light halo & glossy floor pedestal reflection behind hero frame
  renderRimLightAndPedestalReflection(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    lang,
    timeSec,
    scaleRef,
    intensity,
    beatPulse,
  );

  ctx.save();
  if (Math.abs(sceneZoom - 1) > 0.002) {
    ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
    ctx.scale(sceneZoom, sceneZoom);
    ctx.translate(-(cardX + cardW / 2), -(cardY + cardH / 2));
  }

  // Soft studio drop shadow matching template shape
  if (effects.studioShadow) {
    ctx.save();
    ctx.shadowColor = isLightTheme ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.68)';
    ctx.shadowBlur = 46 * scaleRef;
    ctx.shadowOffsetY = 22 * scaleRef;
    ctx.fillStyle = isLightTheme ? '#FFFFFF' : 'rgba(10,14,26,0.92)';
    traceTemplateFramePath(ctx, tpl, cardX, cardY, cardW, cardH, scaleRef);
    ctx.fill();
    ctx.restore();
  }

  if (tpl.layoutKind === 'aff-multi-collection') {
    drawMultiProductCollage(
      ctx,
      { x: cardX, y: cardY, w: cardW, h: cardH },
      productImages,
      config.photos,
      activePhoto.activeIdx,
      timeSec,
      scaleRef,
      effects,
      tpl,
      isExporting,
    );
  } else {
    ctx.save();
    traceTemplateFramePath(ctx, tpl, cardX, cardY, cardW, cardH, scaleRef);
    ctx.fillStyle = isLightTheme ? '#FFFFFF' : 'rgba(12,18,32,0.9)';
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Dual-layer overlapping transition between product photos (ZERO hard cuts!)
    const currImg = productImages[activePhoto.activeIdx] ?? null;
    const prevImg = productImages[activePhoto.prevIdx] ?? null;
    const photoTransition =
      activePhoto.photoMeta?.transition ??
      activeScene.scene?.transition ??
      lang.preferredTransition;

    const drawCurr = () =>
      drawProductImageInBox(
        ctx,
        currImg,
        cardX,
        cardY,
        cardW,
        cardH,
        activePhoto.photoMeta,
        tpl.defaultMotion,
        activePhoto.progress,
        timeSec,
        scaleRef,
        effects,
        beatPulse,
        isExporting,
        isLightTheme,
        tpl.accentColor,
      );

    if (activePhoto.isTransitioning && prevImg && currImg && activePhoto.prevIdx !== activePhoto.activeIdx) {
      const drawPrev = () =>
        drawProductImageInBox(
          ctx,
          prevImg,
          cardX,
          cardY,
          cardW,
          cardH,
          config.photos[activePhoto.prevIdx],
          tpl.defaultMotion,
          1,
          timeSec,
          scaleRef,
          effects,
          beatPulse,
          isExporting,
          isLightTheme,
          tpl.accentColor,
        );
      renderDualLayerTransition(
        ctx,
        cardX,
        cardY,
        cardW,
        cardH,
        photoTransition,
        activePhoto.transitionProgress,
        scaleRef,
        lang.streakColor,
        drawPrev,
        drawCurr,
      );
    } else {
      drawCurr();
    }

    drawFrameEffects(ctx, cardX, cardY, cardW, cardH, effects, tpl, timeSec, scaleRef);
    ctx.restore();

    // Precision Frame Border
    traceTemplateFramePath(ctx, tpl, cardX, cardY, cardW, cardH, scaleRef);
    if (effects.neonEdge) {
      ctx.shadowColor = tpl.accentColor;
      ctx.shadowBlur = (14 + beatPulse * 12) * scaleRef;
    }
    ctx.strokeStyle =
      tpl.layoutKind === 'aff-minimal-clean'
        ? 'rgba(24,24,27,0.22)'
        : hexToRgba(tpl.accentColor, tpl.layoutKind === 'aff-luxury-showcase' ? 0.88 : 0.65);
    ctx.lineWidth = Math.max(2, (tpl.layoutKind === 'aff-kids-toys' ? 5 : 2.8) * scaleRef);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Watch dial tick marks
    if (tpl.layoutKind === 'aff-watches-accessories') {
      const cx = cardX + cardW / 2;
      const cy = cardY + cardH / 2;
      const rOuter = cardW / 2 + 16 * scaleRef;
      ctx.strokeStyle = hexToRgba('#F3E5AB', 0.48);
      ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const inner = rOuter - (i % 6 === 0 ? 12 : 6) * scaleRef;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        ctx.stroke();
      }
    }

    // Electronics HUD corner brackets
    if (tpl.layoutKind === 'aff-electronics-hud') {
      const cLen = 30 * scaleRef;
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = Math.max(2, 4 * scaleRef);
      const corners = [
        [cardX - 6 * scaleRef, cardY - 6 * scaleRef, 1, 1],
        [cardX + cardW + 6 * scaleRef, cardY - 6 * scaleRef, -1, 1],
        [cardX - 6 * scaleRef, cardY + cardH + 6 * scaleRef, 1, -1],
        [cardX + cardW + 6 * scaleRef, cardY + cardH + 6 * scaleRef, -1, -1],
      ];
      corners.forEach(([cx, cy, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(cx + dx * cLen, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * cLen);
        ctx.stroke();
      });
    }

    ctx.restore();
  }
  ctx.restore();

  // Anamorphic light streak + lens flare gliding gently along top rim of hero
  const flareX = cardX + cardW * (0.28 + 0.44 * (0.5 + 0.5 * Math.sin(timeSec * 0.55)));
  renderAnamorphicStreakAndFlare(
    ctx,
    flareX,
    cardY + 14 * scaleRef,
    width,
    lang,
    timeSec,
    scaleRef,
    intensity * (effects.glowBloom ? 1 : 0.45),
    beatPulse,
  );

  // Discount Badge
  drawDiscountBadge(ctx, config, tpl, { x: cardX, y: cardY, w: cardW, h: cardH }, timeSec, scaleRef, isLightTheme);

  // Particle layer
  if (effects.particleBurst) {
    drawParticles(ctx, width, height, tpl.accentColor, timeSec, scaleRef, intensity);
  }

  // Overlay Feature Chips
  const placement = config.featurePlacement ?? tpl.defaultFeaturePlacement;
  if (placement === 'overlay-chips') {
    drawFeatureItems(ctx, width, cardY + cardH, config, tpl, lang, timeSec, scaleRef, { x: cardX, y: cardY, w: cardW, h: cardH }, isLightTheme);
  }

  // ── PLANE 3: Integrated Editorial Typography, Pricing & CTA ──────────────
  const infoStartY = cardY + cardH + (placement === 'vertical-list' ? 40 * scaleRef : 52 * scaleRef);
  const titleReveal = easeOutCubic(clamp(timeSec / 0.65, 0, 1));
  ctx.save();
  ctx.textBaseline = 'middle';

  if (config.productName?.trim()) {
    const prodText = config.productName.trim();
    const fitTitlePx = fitFontSizeToWidth(
      ctx,
      prodText,
      700,
      lang.titleFont,
      42 * scaleRef,
      24 * scaleRef,
      width * 0.86,
    );
    ctx.save();
    ctx.globalAlpha = titleReveal;
    ctx.fillStyle = tpl.textColor;
    ctx.shadowColor = isLightTheme ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = isLightTheme ? 0 : 18 * scaleRef;
    ctx.font = `700 ${fitTitlePx}px ${lang.titleFont}`;
    drawTrackedText(
      ctx,
      prodText,
      width / 2,
      infoStartY + (1 - titleReveal) * 18 * scaleRef,
      lang.titleTracking * 0.5 * scaleRef,
      width * 0.88,
    );
    ctx.restore();
  }

  const priceAnim = config.priceAnimation ?? tpl.defaultPriceAnimation;
  const priceY = infoStartY + 58 * scaleRef;
  if (config.price?.trim() || config.mrp?.trim()) {
    let pScale = sceneType === 'price' ? 1.08 + Math.sin(timeSec * 5) * 0.03 : 1;
    let pShiftX = 0;
    if (priceAnim === 'pop') {
      pScale *= 1 + Math.sin(timeSec * 4) * 0.04 + beatPulse * 0.035;
    } else if (priceAnim === 'slide') {
      pShiftX = (1 - easeOutCubic(clamp((timeSec % 6) / 0.55, 0, 1))) * -30 * scaleRef;
    }
    ctx.save();
    ctx.translate(width / 2 + pShiftX, priceY);
    ctx.scale(pScale, pScale);
    if (priceAnim === 'glow') {
      ctx.shadowColor = tpl.accentColor;
      ctx.shadowBlur = 18 * scaleRef;
    }
    const priceText = config.price?.trim() || '';
    const mrpText = config.mrp?.trim() || '';
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round(46 * scaleRef)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = isLightTheme ? '#18181B' : config.accentColor || tpl.accentColor;
    const pOff = mrpText ? -74 * scaleRef : 0;
    if (priceText) ctx.fillText(priceText, pOff, 0);
    if (mrpText) {
      ctx.shadowBlur = 0;
      ctx.font = `500 ${Math.round(28 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.48)' : 'rgba(203,213,225,0.68)';
      const mrpX = 88 * scaleRef;
      ctx.fillText(mrpText, mrpX, 0);
      const mrpW = ctx.measureText(mrpText).width;
      ctx.strokeStyle = 'rgba(239,68,68,0.88)';
      ctx.lineWidth = Math.max(2, 2.5 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(mrpX - mrpW / 2 - 4, 0);
      ctx.lineTo(mrpX + mrpW / 2 + 4, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  let cursorY = priceY + 46 * scaleRef;
  if (config.offerText?.trim()) {
    ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.72)' : hexToRgba(tpl.textColor, 0.86);
    ctx.font = `500 ${Math.round(23 * scaleRef)}px ${lang.bodyFont}`;
    ctx.textAlign = 'center';
    ctx.fillText(config.offerText.trim(), width / 2, cursorY, width * 0.86);
    cursorY += 40 * scaleRef;
  }
  ctx.restore();

  if (placement !== 'overlay-chips') {
    drawFeatureItems(ctx, width, cursorY, config, tpl, lang, timeSec, scaleRef, { x: cardX, y: cardY, w: cardW, h: cardH }, isLightTheme);
  }

  // Animated CTA Button + Keywords
  if (config.ctaEnabled && config.ctaText?.trim()) {
    const ctaY = height * 0.858;
    const ctaBoost = sceneType === 'cta' ? 1.06 : 1;
    const pulse = (config.ctaAnimation === 'pulse' ? 1 + Math.sin(timeSec * 5.0) * 0.04 + beatPulse * 0.025 : 1) * ctaBoost;
    const slideOffset = config.ctaAnimation === 'slide' ? Math.sin(timeSec * 2.5) * 7 * scaleRef : 0;

    ctx.save();
    ctx.translate(width / 2, ctaY + slideOffset);
    ctx.scale(pulse, pulse);
    const ctaW = Math.min(width * 0.84, 580 * scaleRef);
    const ctaH = 70 * scaleRef;
    if (config.ctaAnimation === 'glow' || sceneType === 'cta') {
      ctx.shadowColor = config.badgeColor || tpl.badgeColor;
      ctx.shadowBlur = (22 + Math.sin(timeSec * 4) * 8) * scaleRef;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18 * scaleRef;
      ctx.shadowOffsetY = 8 * scaleRef;
    }
    ctx.fillStyle = config.badgeColor || tpl.badgeColor;
    const ctaRadius =
      tpl.layoutKind === 'aff-minimal-clean'
        ? 4 * scaleRef
        : tpl.layoutKind === 'aff-electronics-hud'
          ? 10 * scaleRef
          : ctaH / 2;
    roundRect(ctx, -ctaW / 2, -ctaH / 2, ctaW, ctaH, ctaRadius);
    ctx.fill();

    // Subtle glossy specular rim on top half of CTA pill
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const specG = ctx.createLinearGradient(0, -ctaH / 2, 0, 0);
    specG.addColorStop(0, 'rgba(255,255,255,0.22)');
    specG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = specG;
    roundRect(ctx, -ctaW / 2 + 4 * scaleRef, -ctaH / 2 + 2 * scaleRef, ctaW - 8 * scaleRef, ctaH * 0.45, ctaRadius);
    ctx.fill();

    ctx.fillStyle =
      tpl.layoutKind === 'aff-minimal-clean' || tpl.layoutKind === 'aff-flash-sale'
        ? '#FFFFFF'
        : '#070B14';
    const ctaFitPx = fitFontSizeToWidth(ctx, config.ctaText.trim(), 700, lang.titleFont, 29 * scaleRef, 16 * scaleRef, ctaW - 36 * scaleRef);
    ctx.font = `700 ${ctaFitPx}px ${lang.bodyFont}`;
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, config.ctaText.trim(), 0, 0, 1.2 * scaleRef, ctaW - 28 * scaleRef);
    ctx.restore();

    const keywords = (config.ctaKeywords ?? []).filter((k) => k.trim()).slice(0, 4);
    if (keywords.length > 0) {
      const pillY = ctaY + 60 * scaleRef;
      const pillGap = 12 * scaleRef;
      const pillH = 36 * scaleRef;
      const pillW = 104 * scaleRef;
      const totalW = keywords.length * pillW + (keywords.length - 1) * pillGap;
      keywords.forEach((kw, idx) => {
        const px = width / 2 - totalW / 2 + idx * (pillW + pillGap);
        ctx.fillStyle = isLightTheme ? 'rgba(24,24,27,0.08)' : 'rgba(7,11,20,0.82)';
        roundRect(ctx, px, pillY - pillH / 2, pillW, pillH, 8 * scaleRef);
        ctx.fill();
        ctx.strokeStyle = isLightTheme ? 'rgba(24,24,27,0.35)' : hexToRgba(tpl.accentColor, 0.65);
        ctx.lineWidth = Math.max(1.2, 1.6 * scaleRef);
        ctx.stroke();
        ctx.fillStyle = isLightTheme ? '#18181B' : tpl.accentColor;
        ctx.font = `700 ${Math.round(18 * scaleRef)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(kw.trim().toUpperCase(), px + pillW / 2, pillY, pillW - 10 * scaleRef);
      });
    }
  }

  // Final cinematic bokeh, vignette & subtle film grain pass
  renderCinematicFinishPass(ctx, width, height, lang, timeSec, scaleRef, intensity);
}

/**
 * Renders a live animated thumbnail preview of any Affiliate Business Template
 * inside the Template Gallery (with preview-only hint, never exported as fake ad art).
 */
export function renderAffiliateTemplateCardCanvas(
  canvas: HTMLCanvasElement,
  tpl: AffiliateBusinessTemplate,
  timeSec: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const scaleRef = Math.min(w / 1080, h / 1920);
  ctx.clearRect(0, 0, w, h);

  const demoConfig: AffiliateReelConfig = {
    photos: [],
    productName: tpl.name.split('&')[0].trim(),
    price: '₹999',
    mrp: '₹1,499',
    discountBadge: tpl.shortTag,
    offerText: tpl.defaultOfferText,
    ctaText: tpl.defaultCtaText,
    ctaEnabled: true,
    ctaKeywords: [],
    ctaAnimation: tpl.defaultCtaAnimation,
    title: tpl.name,
    caption: '',
    tags: '',
    hashtags: '',
    affiliateLink: '',
    includeDisclosure: false,
    disclosureText: '',
    showSafeZoneGuides: false,
    badgeColor: tpl.badgeColor,
    accentColor: tpl.accentColor,
    templateId: tpl.id,
    featureIconCategory: tpl.category,
    featurePlacement: tpl.defaultFeaturePlacement,
    features: tpl.defaultFeatures.slice(0, 2).map((f, i) => ({
      id: `prev-${i}`,
      label: f.label,
      iconKey: f.iconKey,
      color: tpl.accentColor,
      size: 1,
      animation: 'pop',
      enabled: true,
    })),
    effects: tpl.defaultEffects,
    priceAnimation: tpl.defaultPriceAnimation,
    discountAnimation: tpl.defaultDiscountAnimation,
  };

  renderAffiliateBusinessScene(ctx, w, h, demoConfig, [], timeSec, scaleRef, { isExporting: false });
}
