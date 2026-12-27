import type {
  AffiliateBusinessTemplate,
  AffiliateEffectsConfig,
  AffiliateHookStyle,
  AffiliateProductPhoto,
  AffiliateReelConfig,
  AffiliateSceneItem,
  BackgroundFit,
  EffectLevel,
  LogoConfig,
  LogoPlacement,
  ProductSlideMotion,
} from '../types/studio';
import {
  getAffiliateTemplateById,
  resolveAffiliateIconSymbol,
} from '../data/affiliateTemplates';
import {
  computeSafeLogoRect,
  drawTrackedText,
  fitFontSizeToWidth,
  getContrastInk,
  renderAnamorphicStreakAndFlare,
  renderCinematicFinishPass,
  renderDualLayerTransition,
  renderRimLightAndPedestalReflection,
  renderSoftboxAndAtmosphere,
  resolveAffiliateEffectsForLevel,
  resolveEffectiveEffectLevel,
  resolveTemplateDesignLanguage,
  type CinematicDesignLanguage,
} from './cinematicEngine';

export type AffiliateCanvasCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type AffiliateDrawable = HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null;

export interface AffiliateRenderOptions {
  isExporting?: boolean;
  bassEnergy?: number;
  logoImage?: AffiliateDrawable;
  logoConfig?: LogoConfig;
}

export interface AffiliateLayoutSpec {
  card: { x: number; y: number; w: number; h: number };
  headerAlign: 'left' | 'center' | 'right';
  textAlign: 'left' | 'center' | 'right';
  infoY: number;
  infoX: number;
  infoW: number;
  priceLayout: 'inline-center' | 'inline-left' | 'split-row' | 'deal-box';
  ctaY: number;
  ctaW: number;
  ctaH: number;
  ctaRadius: number;
  badgeCorner: 'top-left' | 'top-right' | 'top-float' | 'stamp-right' | 'bottom-left';
  logoPlacement: LogoPlacement;
  disclosureY: number;
  splitEditorial?: boolean;
}

export function isAffiliateLightTemplate(tpl: AffiliateBusinessTemplate): boolean {
  return (
    tpl.layoutKind === 'aff-minimal-clean' ||
    tpl.layoutKind === 'aff-fashion-editorial' ||
    tpl.layoutKind === 'aff-beauty-skincare' ||
    tpl.layoutKind === 'aff-home-kitchen' ||
    tpl.layoutKind === 'aff-food-snacks' ||
    tpl.layoutKind === 'aff-kids-toys' ||
    tpl.layoutKind === 'aff-travel-essentials'
  );
}

/**
 * Returns genuinely distinct commercial ad compositions for all 15 Affiliate templates.
 * Avoids repeating one identical centered card across categories.
 */
export function computeAffiliateLayout(
  tpl: AffiliateBusinessTemplate,
  width: number,
  height: number,
  scaleRef: number,
): AffiliateLayoutSpec {
  const padX = width * 0.065;
  const contentW = width - padX * 2;
  const defaultDisclosureY = height * 0.948;

  switch (tpl.layoutKind) {
    case 'aff-fashion-editorial':
      // Asymmetric magazine lookbook: tall right-anchored photo + left editorial copy column
      return {
        card: { x: width * 0.34, y: height * 0.095, w: width * 0.60, h: height * 0.56 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: width * 0.25,
        infoY: height * 0.26,
        priceLayout: 'inline-left',
        ctaY: height * 0.84,
        ctaW: contentW,
        ctaH: 66 * scaleRef,
        ctaRadius: 4 * scaleRef,
        badgeCorner: 'bottom-left',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
        splitEditorial: true,
      };
    case 'aff-minimal-clean':
      // Gallery-white hero occupying ~70% visual focus with hairline divider & split price footer
      return {
        card: { x: width * 0.07, y: height * 0.09, w: width * 0.86, h: height * 0.54 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.675,
        priceLayout: 'split-row',
        ctaY: height * 0.858,
        ctaW: contentW,
        ctaH: 64 * scaleRef,
        ctaRadius: 4 * scaleRef,
        badgeCorner: 'top-left',
        logoPlacement: 'top-right',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-home-kitchen':
      // Bright daylight full-width lifestyle photo + structured warm lower footer panel
      return {
        card: { x: width * 0.045, y: height * 0.085, w: width * 0.91, h: height * 0.47 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.605,
        priceLayout: 'split-row',
        ctaY: height * 0.848,
        ctaW: contentW,
        ctaH: 66 * scaleRef,
        ctaRadius: 14 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-beauty-skincare':
      // Airy ivory-blush studio arch centered high with calm centered serif hierarchy
      return {
        card: { x: width * 0.14, y: height * 0.11, w: width * 0.72, h: height * 0.46 },
        headerAlign: 'center',
        textAlign: 'center',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.625,
        priceLayout: 'inline-center',
        ctaY: height * 0.845,
        ctaW: width * 0.72,
        ctaH: 64 * scaleRef,
        ctaRadius: 32 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-flash-sale':
      // Urgent retail deal header + bold framed photo + Offer vs MRP comparison card
      return {
        card: { x: width * 0.065, y: height * 0.135, w: width * 0.87, h: height * 0.415 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.595,
        priceLayout: 'deal-box',
        ctaY: height * 0.855,
        ctaW: contentW,
        ctaH: 72 * scaleRef,
        ctaRadius: 12 * scaleRef,
        badgeCorner: 'top-float',
        logoPlacement: 'top-right',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-electronics-hud':
      // Wide slate tech stage + numbered vertical spec rail below + mono price
      return {
        card: { x: width * 0.06, y: height * 0.105, w: width * 0.88, h: height * 0.375 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.525,
        priceLayout: 'split-row',
        ctaY: height * 0.855,
        ctaW: contentW,
        ctaH: 64 * scaleRef,
        ctaRadius: 8 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-food-snacks': {
      // Warm menu card with circular dish hero + circular stamp discount badge
      const dim = Math.min(width * 0.78, height * 0.44);
      return {
        card: { x: (width - dim) / 2, y: height * 0.115, w: dim, h: dim },
        headerAlign: 'center',
        textAlign: 'center',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.115 + dim + 48 * scaleRef,
        priceLayout: 'inline-center',
        ctaY: height * 0.848,
        ctaW: width * 0.78,
        ctaH: 66 * scaleRef,
        ctaRadius: 33 * scaleRef,
        badgeCorner: 'stamp-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    }
    case 'aff-watches-accessories': {
      // Midnight velvet macro dial + minimalist tick ring + split plaque footer
      const dim = Math.min(width * 0.76, height * 0.44);
      return {
        card: { x: (width - dim) / 2, y: height * 0.13, w: dim, h: dim },
        headerAlign: 'center',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.13 + dim + 58 * scaleRef,
        priceLayout: 'split-row',
        ctaY: height * 0.852,
        ctaW: width * 0.82,
        ctaH: 64 * scaleRef,
        ctaRadius: 6 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    }
    case 'aff-fitness-sports':
      // High-energy charcoal & lime diagonal split + bold left headline
      return {
        card: { x: width * 0.06, y: height * 0.115, w: width * 0.88, h: height * 0.42 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.58,
        priceLayout: 'deal-box',
        ctaY: height * 0.855,
        ctaW: contentW,
        ctaH: 70 * scaleRef,
        ctaRadius: 10 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-kids-toys':
      // Cheerful bright sky/cream bento frame + rounded corners + friendly badge
      return {
        card: { x: width * 0.07, y: height * 0.11, w: width * 0.86, h: height * 0.455 },
        headerAlign: 'center',
        textAlign: 'center',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.618,
        priceLayout: 'inline-center',
        ctaY: height * 0.848,
        ctaW: width * 0.82,
        ctaH: 68 * scaleRef,
        ctaRadius: 34 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-automotive':
      // Wide-angle showroom card spanning 92% width + crisp spec strip
      return {
        card: { x: width * 0.04, y: height * 0.13, w: width * 0.92, h: height * 0.39 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.575,
        priceLayout: 'split-row',
        ctaY: height * 0.852,
        ctaW: contentW,
        ctaH: 66 * scaleRef,
        ctaRadius: 8 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-travel-essentials':
      // Coastal daylight boarding-pass notched ticket frame
      return {
        card: { x: width * 0.07, y: height * 0.105, w: width * 0.86, h: height * 0.465 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.618,
        priceLayout: 'split-row',
        ctaY: height * 0.85,
        ctaW: contentW,
        ctaH: 66 * scaleRef,
        ctaRadius: 12 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-indian-ethnic':
      // Royal maroon & gold jharokha arch with balanced festive symmetry
      return {
        card: { x: width * 0.11, y: height * 0.115, w: width * 0.78, h: height * 0.465 },
        headerAlign: 'center',
        textAlign: 'center',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.632,
        priceLayout: 'inline-center',
        ctaY: height * 0.85,
        ctaW: width * 0.8,
        ctaH: 68 * scaleRef,
        ctaRadius: 34 * scaleRef,
        badgeCorner: 'top-left',
        logoPlacement: 'top-right',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-multi-collection':
      // Balanced 2–5 tile collection collage + unified bundle footer
      return {
        card: { x: width * 0.06, y: height * 0.105, w: width * 0.88, h: height * 0.48 },
        headerAlign: 'left',
        textAlign: 'left',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.63,
        priceLayout: 'split-row',
        ctaY: height * 0.85,
        ctaW: contentW,
        ctaH: 68 * scaleRef,
        ctaRadius: 14 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
    case 'aff-luxury-showcase':
    default:
      // Tall dark obsidian & champagne gold editorial arch pedestal
      return {
        card: { x: width * 0.13, y: height * 0.115, w: width * 0.74, h: height * 0.475 },
        headerAlign: 'center',
        textAlign: 'center',
        infoX: padX,
        infoW: contentW,
        infoY: height * 0.64,
        priceLayout: 'inline-center',
        ctaY: height * 0.852,
        ctaW: width * 0.76,
        ctaH: 64 * scaleRef,
        ctaRadius: 4 * scaleRef,
        badgeCorner: 'top-right',
        logoPlacement: 'top-left',
        disclosureY: defaultDisclosureY,
      };
  }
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

const luminanceCache = new WeakMap<object, number>();

/**
 * Samples average perceived luminance (0..1) of a product image once and caches it.
 * Falls back safely to null in headless/Node/CORS-tainted environments.
 */
export function sampleImageLuminance(img: AffiliateDrawable): number | null {
  if (!img || typeof img !== 'object') return null;
  if (luminanceCache.has(img)) return luminanceCache.get(img) ?? null;
  try {
    if (typeof document === 'undefined') return null;
    const { w, h } = getImageSize(img);
    if (w <= 0 || h <= 0) return null;
    const probe = document.createElement('canvas');
    probe.width = 16;
    probe.height = 16;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return null;
    pctx.drawImage(img as CanvasImageSource, 0, 0, 16, 16);
    const data = pctx.getImageData(0, 0, 16, 16).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 20) continue;
      sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      count += 1;
    }
    if (count === 0) return null;
    const lum = clamp(sum / count, 0, 1);
    luminanceCache.set(img, lum);
    return lum;
  } catch {
    return null;
  }
}

export function resolveAffiliateHookStyle(
  config: AffiliateReelConfig,
  tpl: AffiliateBusinessTemplate,
): AffiliateHookStyle {
  if (config.hookStyle) return config.hookStyle;
  if (tpl.defaultHookStyle) return tpl.defaultHookStyle;
  switch (tpl.layoutKind) {
    case 'aff-flash-sale':
    case 'aff-kids-toys':
      return 'price-reveal';
    case 'aff-electronics-hud':
    case 'aff-fitness-sports':
    case 'aff-automotive':
      return 'feature-reveal';
    case 'aff-fashion-editorial':
    case 'aff-home-kitchen':
    case 'aff-travel-essentials':
      return 'editorial-split';
    case 'aff-luxury-showcase':
    case 'aff-beauty-skincare':
    case 'aff-food-snacks':
    case 'aff-indian-ethnic':
      return 'warm-showcase';
    default:
      return 'product-reveal';
  }
}

function drawWrappedText(
  ctx: AffiliateCanvasCtx,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(current);
  lines.slice(0, maxLines).forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight, maxWidth);
  });
  return y + Math.min(lines.length, maxLines) * lineHeight;
}

function renderAffiliateHookIntro(
  ctx: AffiliateCanvasCtx,
  width: number,
  height: number,
  config: AffiliateReelConfig,
  tpl: AffiliateBusinessTemplate,
  lang: CinematicDesignLanguage,
  heroImg: AffiliateDrawable,
  timeSec: number,
  hookDurationSec: number,
  scaleRef: number,
  isLightTheme: boolean,
  isExporting: boolean,
  primaryColor: string,
  accentColor: string,
  effects: AffiliateEffectsConfig,
): void {
  const style = resolveAffiliateHookStyle(config, tpl);
  const progress = clamp(timeSec / Math.max(0.5, hookDurationSec), 0, 1);
  // Smooth fade-out into main ad layout over last 0.45s
  const fadeOut = timeSec > hookDurationSec - 0.45 ? clamp((hookDurationSec - timeSec) / 0.45, 0, 1) : 1;
  const enter = easeOutCubic(clamp(progress / 0.35, 0, 1));
  const prodName = config.productName?.trim() || tpl.name;
  const brandLabel = (config.brandName?.trim() || tpl.shortTag).toUpperCase();
  const priceText = config.price?.trim() || '';
  const mrpText = config.mrp?.trim() || '';
  const badgeText = config.discountBadge?.trim() || '';
  const offerText = config.offerText?.trim() || '';
  const bgC1 = effects.bgMode !== 'template' && effects.bgColor1 ? effects.bgColor1 : tpl.palette[0];
  const bgC2 = effects.bgMode !== 'template' && effects.bgColor2 ? effects.bgColor2 : tpl.palette[1];

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // Clean backdrop matched to template polarity
  const bgGrad = ctx.createLinearGradient(0, 0, width * 0.45, height);
  bgGrad.addColorStop(0, bgC1);
  bgGrad.addColorStop(1, bgC2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (style === 'editorial-split') {
    const splitX = width * 0.42;
    ctx.fillStyle = isLightTheme ? 'rgba(255,255,255,0.88)' : 'rgba(7,11,20,0.88)';
    ctx.fillRect(0, 0, splitX, height);
    ctx.fillStyle = primaryColor;
    ctx.fillRect(splitX - 3 * scaleRef, 0, 3 * scaleRef, height);

    // Product hero right pane
    if (heroImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, width - splitX, height);
      ctx.clip();
      drawProductImageInBox(
        ctx,
        heroImg,
        splitX,
        0,
        width - splitX,
        height,
        config.photos[0],
        'zoom-in',
        progress,
        timeSec,
        scaleRef,
        effects,
        0,
        isExporting,
        isLightTheme,
        accentColor,
        false,
      );
      ctx.restore();
    }

    // Left editorial text column
    const colX = width * 0.055;
    const colW = splitX - colX * 1.4;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(18 * scaleRef)}px ${lang.kickerFont}`;
    ctx.fillText(brandLabel, colX, height * 0.34, colW);
    ctx.fillStyle = tpl.textColor;
    const titlePx = fitFontSizeToWidth(ctx, prodName, 700, lang.titleFont, 46 * scaleRef, 26 * scaleRef, colW);
    ctx.font = `700 ${titlePx}px ${lang.titleFont}`;
    const afterTitleY = drawWrappedText(ctx, prodName, colX, height * 0.44 - (1 - enter) * 18 * scaleRef, colW, titlePx * 1.18, 3);
    if (priceText) {
      ctx.fillStyle = isLightTheme ? tpl.textColor : accentColor;
      ctx.font = `800 ${Math.round(44 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillText(priceText, colX, afterTitleY + 28 * scaleRef, colW);
    }
    if (offerText) {
      ctx.fillStyle = hexToRgba(tpl.textColor, 0.78);
      ctx.font = `500 ${Math.round(20 * scaleRef)}px ${lang.bodyFont}`;
      drawWrappedText(ctx, offerText, colX, afterTitleY + 86 * scaleRef, colW, 26 * scaleRef, 2);
    }
  } else if (style === 'price-reveal') {
    const heroH = height * 0.62;
    if (heroImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, heroH);
      ctx.clip();
      drawProductImageInBox(
        ctx,
        heroImg,
        0,
        0,
        width,
        heroH,
        config.photos[0],
        'camera-push',
        progress,
        timeSec,
        scaleRef,
        effects,
        0,
        isExporting,
        isLightTheme,
        accentColor,
        false,
      );
      ctx.restore();
    }
    const cardY = heroH - 36 * scaleRef + (1 - enter) * 80 * scaleRef;
    const cardH = height * 0.31;
    ctx.fillStyle = isLightTheme ? '#FFFFFF' : '#0E1420';
    roundRect(ctx, width * 0.06, cardY, width * 0.88, cardH, 24 * scaleRef);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(primaryColor, 0.65);
    ctx.lineWidth = Math.max(2, 2.5 * scaleRef);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (badgeText) {
      ctx.fillStyle = primaryColor;
      roundRect(ctx, width * 0.32, cardY - 22 * scaleRef, width * 0.36, 44 * scaleRef, 22 * scaleRef);
      ctx.fill();
      ctx.fillStyle = getContrastInk(primaryColor);
      ctx.font = `800 ${Math.round(20 * scaleRef)}px "Outfit", sans-serif`;
      ctx.fillText(badgeText, width / 2, cardY, width * 0.32);
    }
    ctx.fillStyle = tpl.textColor;
    const titlePx = fitFontSizeToWidth(ctx, prodName, 800, lang.titleFont, 44 * scaleRef, 24 * scaleRef, width * 0.78);
    ctx.font = `800 ${titlePx}px ${lang.titleFont}`;
    ctx.fillText(prodName, width / 2, cardY + 72 * scaleRef, width * 0.78);
    if (priceText) {
      ctx.fillStyle = isLightTheme ? primaryColor : accentColor;
      ctx.font = `800 ${Math.round(76 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillText(priceText, width / 2, cardY + 158 * scaleRef, width * 0.78);
    }
    if (mrpText) {
      ctx.fillStyle = hexToRgba(tpl.textColor, 0.55);
      ctx.font = `600 ${Math.round(28 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillText(`MRP ${mrpText}`, width / 2, cardY + 216 * scaleRef, width * 0.78);
    }
  } else if (style === 'feature-reveal') {
    const heroW = width * 0.88;
    const heroH = height * 0.50;
    const heroX = (width - heroW) / 2;
    const heroY = height * 0.11;
    ctx.save();
    roundRect(ctx, heroX, heroY, heroW, heroH, 24 * scaleRef);
    ctx.clip();
    if (heroImg) {
      drawProductImageInBox(
        ctx,
        heroImg,
        heroX,
        heroY,
        heroW,
        heroH,
        config.photos[0],
        'zoom-in',
        progress,
        timeSec,
        scaleRef,
        effects,
        0,
        isExporting,
        isLightTheme,
        accentColor,
        false,
      );
    }
    ctx.restore();
    ctx.strokeStyle = hexToRgba(accentColor, 0.55);
    ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
    roundRect(ctx, heroX, heroY, heroW, heroH, 24 * scaleRef);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(18 * scaleRef)}px ${lang.kickerFont}`;
    ctx.fillText(brandLabel, heroX, height * 0.068, heroW);

    ctx.fillStyle = tpl.textColor;
    const titlePx = fitFontSizeToWidth(ctx, prodName, 800, lang.titleFont, 46 * scaleRef, 26 * scaleRef, heroW);
    ctx.font = `800 ${titlePx}px ${lang.titleFont}`;
    ctx.fillText(prodName, heroX, heroY + heroH + 54 * scaleRef, heroW);

    const feats = (config.features ?? []).filter((f) => f.enabled && f.label.trim()).slice(0, 3);
    feats.forEach((f, idx) => {
      const fEnter = easeOutCubic(clamp((progress - idx * 0.16) / 0.3, 0, 1));
      const fy = heroY + heroH + 116 * scaleRef + idx * 56 * scaleRef;
      ctx.save();
      ctx.globalAlpha = fadeOut * fEnter;
      ctx.translate((1 - fEnter) * -32 * scaleRef, 0);
      ctx.fillStyle = isLightTheme ? 'rgba(17,24,39,0.06)' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, heroX, fy - 22 * scaleRef, heroW, 44 * scaleRef, 10 * scaleRef);
      ctx.fill();
      ctx.fillStyle = primaryColor;
      ctx.fillRect(heroX, fy - 22 * scaleRef, 6 * scaleRef, 44 * scaleRef);
      ctx.fillStyle = tpl.textColor;
      ctx.font = `600 ${Math.round(22 * scaleRef)}px ${lang.bodyFont}`;
      ctx.fillText(f.label.trim(), heroX + 24 * scaleRef, fy, heroW - 40 * scaleRef);
      ctx.restore();
    });
  } else if (style === 'warm-showcase') {
    const rad = Math.min(width, height) * (0.34 + enter * 0.08);
    const halo = ctx.createRadialGradient(width / 2, height * 0.42, rad * 0.15, width / 2, height * 0.42, rad * 1.45);
    halo.addColorStop(0, hexToRgba(accentColor, isLightTheme ? 0.14 : 0.22));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);

    const archW = width * 0.72;
    const archH = height * 0.56;
    const archX = (width - archW) / 2;
    const archY = height * 0.12;
    ctx.save();
    archPath(ctx, archX, archY, archW, archH, 28 * scaleRef);
    ctx.clip();
    if (heroImg) {
      drawProductImageInBox(
        ctx,
        heroImg,
        archX,
        archY,
        archW,
        archH,
        config.photos[0],
        'zoom-in',
        progress,
        timeSec,
        scaleRef,
        effects,
        0,
        isExporting,
        isLightTheme,
        accentColor,
        false,
      );
    }
    ctx.restore();
    ctx.strokeStyle = hexToRgba(accentColor, 0.55);
    ctx.lineWidth = Math.max(1.5, 2.2 * scaleRef);
    archPath(ctx, archX, archY, archW, archH, 28 * scaleRef);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isLightTheme ? hexToRgba(tpl.textColor, 0.72) : accentColor;
    ctx.font = `700 ${Math.round(18 * scaleRef)}px ${lang.kickerFont}`;
    drawTrackedText(ctx, brandLabel, width / 2, height * 0.072, 2.4 * scaleRef, width * 0.75);

    ctx.fillStyle = tpl.textColor;
    const titlePx = fitFontSizeToWidth(ctx, prodName, 700, lang.titleFont, 50 * scaleRef, 26 * scaleRef, width * 0.84);
    ctx.font = `700 ${titlePx}px ${lang.titleFont}`;
    ctx.fillText(prodName, width / 2, height * 0.745, width * 0.84);

    if (offerText) {
      ctx.fillStyle = hexToRgba(tpl.textColor, 0.82);
      ctx.font = `500 ${Math.round(24 * scaleRef)}px ${lang.bodyFont}`;
      ctx.fillText(offerText, width / 2, height * 0.805, width * 0.8);
    }
    if (priceText) {
      ctx.fillStyle = isLightTheme ? primaryColor : accentColor;
      ctx.font = `700 ${Math.round(42 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillText(priceText, width / 2, height * 0.862, width * 0.8);
    }
  } else {
    // 'product-reveal' — crisp aperture reveal unveiling the actual product
    const frameW = width * (0.76 + enter * 0.12);
    const frameH = height * (0.50 + enter * 0.08);
    const frameX = (width - frameW) / 2;
    const frameY = height * 0.14;

    ctx.save();
    roundRect(ctx, frameX, frameY, frameW, frameH, 24 * scaleRef);
    ctx.clip();
    if (heroImg) {
      drawProductImageInBox(
        ctx,
        heroImg,
        frameX,
        frameY,
        frameW,
        frameH,
        config.photos[0],
        'zoom-in',
        progress,
        timeSec,
        scaleRef,
        effects,
        0,
        isExporting,
        isLightTheme,
        accentColor,
        false,
      );
    }
    ctx.restore();
    ctx.strokeStyle = hexToRgba(accentColor, isLightTheme ? 0.3 : 0.6);
    ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
    roundRect(ctx, frameX, frameY, frameW, frameH, 24 * scaleRef);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(18 * scaleRef)}px ${lang.kickerFont}`;
    drawTrackedText(ctx, brandLabel, width / 2, height * 0.082, 2.2 * scaleRef, width * 0.8);

    ctx.fillStyle = tpl.textColor;
    const titlePx = fitFontSizeToWidth(ctx, prodName, 700, lang.titleFont, 50 * scaleRef, 26 * scaleRef, width * 0.84);
    ctx.font = `700 ${titlePx}px ${lang.titleFont}`;
    ctx.fillText(prodName, width / 2, height * 0.785, width * 0.84);

    if (priceText || offerText) {
      ctx.fillStyle = isLightTheme ? primaryColor : accentColor;
      ctx.font = `700 ${Math.round(32 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillText(priceText || offerText, width / 2, height * 0.85, width * 0.8);
    }
  }

  ctx.restore();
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
  effectLevel: EffectLevel,
  isLightTheme: boolean,
): void {
  const c1 = effects.bgMode !== 'template' && effects.bgColor1 ? effects.bgColor1 : tpl.palette[0];
  const c2 = effects.bgMode !== 'template' && effects.bgColor2 ? effects.bgColor2 : tpl.palette[1];
  const accent = tpl.accentColor;
  const intensity = clamp(effects.intensity ?? 0.72, 0.2, 1.5);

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

  // Softbox directional key light + controlled atmospheric haze (respects effectLevel)
  if (!isLightTheme) {
    renderSoftboxAndAtmosphere(
      ctx,
      width,
      height,
      lang,
      timeSec,
      scaleRef,
      intensity,
      beatPulse,
      effectLevel,
    );
  }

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
      ctx.fillStyle = hexToRgba('#8B5E3C', 0.06);
      ctx.fillRect(0, 0, width * 0.30, height);
      ctx.strokeStyle = hexToRgba('#2B211B', 0.16);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(width * 0.30, height * 0.09);
      ctx.lineTo(width * 0.30, height * 0.72);
      ctx.stroke();
      break;
    }
    case 'aff-beauty-skincare': {
      // Delicate botanical horizon ring behind daylight arch
      ctx.strokeStyle = hexToRgba('#9D4B5D', 0.14);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.34, width * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'aff-home-kitchen': {
      ctx.fillStyle = '#EFE6D8';
      ctx.fillRect(0, height * 0.54, width, height * 0.46);
      ctx.strokeStyle = hexToRgba('#B45A32', 0.25);
      ctx.lineWidth = Math.max(1, 2 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.54);
      ctx.lineTo(width, height * 0.54);
      ctx.stroke();
      break;
    }
    case 'aff-food-snacks': {
      ctx.strokeStyle = hexToRgba('#C2410C', 0.16);
      ctx.lineWidth = Math.max(1, 2 * scaleRef);
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.335, Math.min(width, height) * 0.43, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'aff-fitness-sports': {
      ctx.fillStyle = hexToRgba('#84CC16', effectLevel === 'cinematic' ? 0.12 : 0.06);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.56);
      ctx.lineTo(width, height * 0.47);
      ctx.lineTo(width, height * 0.495);
      ctx.lineTo(0, height * 0.585);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'aff-automotive': {
      ctx.fillStyle = hexToRgba('#EA580C', 0.18);
      ctx.fillRect(width * 0.04, 0, 8 * scaleRef, height);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, height * 0.545, width, 1.5 * scaleRef);
      break;
    }
    case 'aff-kids-toys': {
      const colors = ['#38BDF8', '#FB7185', '#FBBF24', '#34D399'];
      for (let i = 0; i < 8; i++) {
        const cx = ((i * 213.7 + 17) % 92 + 4) / 100 * width;
        const cy = ((i * 271.3 + 23) % 88 + 6) / 100 * height;
        const r = (10 + (i % 3) * 8) * scaleRef;
        ctx.fillStyle = hexToRgba(colors[i % colors.length], 0.18);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'aff-travel-essentials': {
      ctx.strokeStyle = hexToRgba('#0F4C5C', 0.24);
      ctx.setLineDash([8 * scaleRef, 8 * scaleRef]);
      ctx.lineWidth = Math.max(1.2, 2 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(width * 0.06, height * 0.085);
      ctx.lineTo(width * 0.94, height * 0.085);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'aff-indian-ethnic': {
      const m = 24 * scaleRef;
      ctx.strokeStyle = hexToRgba('#E5B45B', 0.5);
      ctx.lineWidth = Math.max(2, 2.8 * scaleRef);
      ctx.strokeRect(m, m, width - m * 2, height - m * 2);
      ctx.lineWidth = Math.max(1, 1.4 * scaleRef);
      ctx.strokeStyle = hexToRgba('#FDE68A', 0.28);
      ctx.strokeRect(m + 9 * scaleRef, m + 9 * scaleRef, width - (m + 9 * scaleRef) * 2, height - (m + 9 * scaleRef) * 2);
      const corners = [
        [m + 4.5 * scaleRef, m + 4.5 * scaleRef],
        [width - m - 4.5 * scaleRef, m + 4.5 * scaleRef],
        [m + 4.5 * scaleRef, height - m - 4.5 * scaleRef],
        [width - m - 4.5 * scaleRef, height - m - 4.5 * scaleRef],
      ];
      ctx.fillStyle = hexToRgba('#E5B45B', 0.72);
      corners.forEach(([cx, cy]) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-6 * scaleRef, -6 * scaleRef, 12 * scaleRef, 12 * scaleRef);
        ctx.restore();
      });
      break;
    }
    case 'aff-minimal-clean': {
      const m = 28 * scaleRef;
      ctx.strokeStyle = 'rgba(17,24,39,0.09)';
      ctx.lineWidth = Math.max(1, 1.2 * scaleRef);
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
  _tpl: AffiliateBusinessTemplate,
  timeSec: number,
  scaleRef: number,
  isLightTheme: boolean,
  effectLevel: EffectLevel,
): void {
  if (effectLevel === 'minimal') return;
  const intensity = clamp(effects.intensity ?? 0.72, 0.2, 1.5);
  if (effects.glassReflection) {
    const sweepPos = ((timeSec * 0.36) % 2.2) - 0.6;
    const gx = x + w * sweepPos;
    const gg = ctx.createLinearGradient(gx - 60 * scaleRef, y, gx + 60 * scaleRef, y + h);
    gg.addColorStop(0, 'transparent');
    gg.addColorStop(0.5, `rgba(255,255,255,${(isLightTheme ? 0.14 : 0.12) * intensity})`);
    gg.addColorStop(1, 'transparent');
    ctx.fillStyle = gg;
    ctx.fillRect(x, y, w, h);
  }
  if (effects.goldenSweep) {
    const sweepPos = ((timeSec * 0.32 + 0.55) % 2.4) - 0.6;
    const gx = x + w * sweepPos;
    const gg = ctx.createLinearGradient(gx - 80 * scaleRef, y, gx + 80 * scaleRef, y + h * 0.5);
    gg.addColorStop(0, 'transparent');
    gg.addColorStop(0.5, hexToRgba('#FDE68A', 0.13 * intensity));
    gg.addColorStop(1, 'transparent');
    ctx.fillStyle = gg;
    ctx.fillRect(x, y, w, h);
  }
  // Never darken light/minimal product photography; gentle edge framing only on dark cinematic ads
  if (!isLightTheme && effectLevel === 'cinematic') {
    const innerVig = ctx.createRadialGradient(
      x + w / 2,
      y + h * 0.46,
      Math.min(w, h) * 0.34,
      x + w / 2,
      y + h / 2,
      Math.hypot(w, h) * 0.58,
    );
    innerVig.addColorStop(0, 'rgba(0,0,0,0)');
    innerVig.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = innerVig;
    ctx.fillRect(x, y, w, h);
  }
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
  corner: AffiliateLayoutSpec['badgeCorner'],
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
  if (anim === 'pulse') scale = 1 + Math.sin(timeSec * 4.5) * 0.04;
  else if (anim === 'bounce') dy = -Math.abs(Math.sin(timeSec * 4.0)) * 7 * scaleRef;
  else if (anim === 'shake') rot = Math.sin(timeSec * 11) * 0.04;

  const badgeW = Math.min(200 * scaleRef, cardRect.w * 0.46);
  const badgeH = 48 * scaleRef;
  let bx = cardRect.x + 18 * scaleRef;
  let by = cardRect.y + 18 * scaleRef;

  if (corner === 'top-right') {
    bx = cardRect.x + cardRect.w - badgeW - 18 * scaleRef;
    by = cardRect.y + 18 * scaleRef;
  } else if (corner === 'top-float') {
    bx = cardRect.x + cardRect.w - badgeW - 6 * scaleRef;
    by = cardRect.y - 14 * scaleRef;
    rot += 0.04;
  } else if (corner === 'bottom-left') {
    bx = cardRect.x + 16 * scaleRef;
    by = cardRect.y + cardRect.h - badgeH - 16 * scaleRef;
  } else if (corner === 'stamp-right') {
    bx = cardRect.x + cardRect.w - badgeH * 1.6;
    by = cardRect.y + 8 * scaleRef;
  }

  ctx.save();
  ctx.translate(bx + badgeW / 2, by + badgeH / 2 + dy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.shadowColor = isLightTheme ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 12 * scaleRef;
  ctx.shadowOffsetY = 4 * scaleRef;

  const bg = config.badgeColor || tpl.badgeColor;
  ctx.fillStyle = bg;
  if (corner === 'stamp-right') {
    ctx.beginPath();
    ctx.arc(0, 0, badgeH * 0.88, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -badgeW / 2, -badgeH / 2, badgeW, badgeH, tpl.layoutKind === 'aff-minimal-clean' || tpl.layoutKind === 'aff-fashion-editorial' ? 3 * scaleRef : 10 * scaleRef);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = getContrastInk(bg);
  const fitPx = fitFontSizeToWidth(
    ctx,
    text,
    800,
    '"Outfit", "Noto Sans Devanagari", sans-serif',
    21 * scaleRef,
    12 * scaleRef,
    (corner === 'stamp-right' ? badgeH * 1.55 : badgeW) - 18 * scaleRef,
  );
  ctx.font = `800 ${fitPx}px "Outfit", "Noto Sans Devanagari", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0, (corner === 'stamp-right' ? badgeH * 1.55 : badgeW) - 14 * scaleRef);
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
  const effectLevel = resolveEffectiveEffectLevel(
    config.effectLevel ?? config.effects?.effectLevel,
    tpl.recommendedEffectLevel ?? 'professional',
  );
  const rawEffects = { ...tpl.defaultEffects, ...(config.effects ?? {}) };
  const effects = resolveAffiliateEffectsForLevel(rawEffects, effectLevel);
  const lang = resolveTemplateDesignLanguage(tpl.id, tpl.category);
  const isLightTheme = isAffiliateLightTemplate(tpl);
  const layout = computeAffiliateLayout(tpl, width, height, scaleRef);
  const beatPulse = getBeatPulse(config, timeSec, options.bassEnergy ?? 0);
  const activePhoto = resolveActiveAffiliatePhoto(config.photos, timeSec);
  const activeScene = resolveActiveAffiliateScene(config.scenes, timeSec);
  const intensity = clamp(effects.intensity ?? 0.72, 0.2, 1.3);
  const effectivePrimaryColor = config.brandPrimaryColor?.trim() || config.badgeColor || tpl.badgeColor;
  const effectiveAccentColor = config.brandAccentColor?.trim() || config.accentColor || tpl.accentColor;

  // Dynamic photo luminance contrast adaptation (cached per image; zero per-frame readback cost)
  const heroPhotoImg = productImages[activePhoto.activeIdx] ?? productImages[0] ?? null;
  const heroLum = sampleImageLuminance(heroPhotoImg);
  const adaptiveFrameBorder =
    heroLum === null
      ? isLightTheme
        ? 'rgba(17,24,39,0.14)'
        : hexToRgba(effectiveAccentColor, tpl.layoutKind === 'aff-luxury-showcase' ? 0.72 : 0.45)
      : isLightTheme && heroLum > 0.82
        ? 'rgba(17,24,39,0.28)'
        : !isLightTheme && heroLum < 0.2
          ? hexToRgba(effectiveAccentColor, 0.75)
          : isLightTheme
            ? 'rgba(17,24,39,0.14)'
            : hexToRgba(effectiveAccentColor, tpl.layoutKind === 'aff-luxury-showcase' ? 0.72 : 0.48);

  // Baked 2–3s opening commercial Hook Intro (preview + exported MP4)
  const firstSceneDur = config.scenes?.[0]?.type === 'intro' ? config.scenes[0].duration : 2.5;
  const hookDurationSec = clamp(firstSceneDur || 2.5, 2, 3);
  const inOpeningHook = heroPhotoImg !== null && timeSec >= 0 && timeSec < hookDurationSec;

  // ── PLANE 1: Background & Restrained Atmosphere ──────────────────────────
  drawTemplateBackground(
    ctx,
    width,
    height,
    tpl,
    lang,
    effects,
    timeSec,
    scaleRef,
    beatPulse,
    effectLevel,
    isLightTheme,
  );

  // ── Brand Logo (aspect-ratio-preserving, zero overlap with kicker/badge) ─
  const logoImg = options.logoImage;
  const logoCfg = options.logoConfig;
  if (logoImg && logoCfg?.dataUrl) {
    const { w: natW, h: natH } = getImageSize(logoImg);
    if (natW > 0 && natH > 0) {
      const slot = computeSafeLogoRect(
        natW,
        natH,
        width,
        height,
        logoCfg.placement || tpl.logoPlacement || layout.logoPlacement,
        Math.min(20, logoCfg.size || 14),
        logoCfg.margin || 28,
        scaleRef,
      );
      ctx.save();
      ctx.globalAlpha = clamp(logoCfg.opacity ?? 0.92, 0.15, 1);
      ctx.drawImage(logoImg as CanvasImageSource, slot.x, slot.y, slot.w, slot.h);
      ctx.restore();
    }
  }

  // ── Top Editorial Brand Kicker ───────────────────────────────────────────
  const topY = height * 0.056;
  ctx.save();
  const headerTag = (config.brandName?.trim() || tpl.shortTag).toUpperCase();
  ctx.fillStyle = isLightTheme ? hexToRgba(tpl.textColor, 0.72) : hexToRgba(effectiveAccentColor, 0.92);
  ctx.font = `700 ${Math.round(18 * scaleRef)}px ${lang.kickerFont}`;
  ctx.textBaseline = 'middle';
  const hasDevanagariHeader = /[\u0900-\u097F]/.test(headerTag);
  if (layout.headerAlign === 'left') {
    ctx.textAlign = 'left';
    ctx.fillText(headerTag, layout.infoX, topY, width * 0.56);
    ctx.fillStyle = hexToRgba(effectivePrimaryColor, 0.7);
    ctx.fillRect(layout.infoX, topY + 18 * scaleRef, 56 * scaleRef, Math.max(2, 2.5 * scaleRef));
  } else {
    if (hasDevanagariHeader) {
      ctx.textAlign = 'center';
      ctx.fillText(headerTag, width / 2, topY, width * 0.6);
    } else {
      drawTrackedText(ctx, headerTag, width / 2, topY, lang.kickerTracking * 0.65 * scaleRef, width * 0.6);
    }
    const ruleW = 72 * scaleRef;
    ctx.fillStyle = hexToRgba(effectiveAccentColor, isLightTheme ? 0.35 : 0.6);
    ctx.fillRect(width / 2 - ruleW / 2, topY + 18 * scaleRef, ruleW, Math.max(1.2, 2 * scaleRef));
  }
  ctx.restore();

  // ── PLANE 2: Hero Product Frame (Product-First Focus) ────────────────────
  const { x: cardX, y: cardY, w: cardW, h: cardH } = layout.card;
  const sceneType = activeScene.scene?.type;
  const sceneEnter = easeOutCubic(clamp(activeScene.sceneRel / 0.5, 0, 1));
  const sceneZoom =
    effectLevel === 'minimal'
      ? 1
      : sceneType === 'intro'
        ? 0.96 + sceneEnter * 0.04
        : sceneType === 'showcase'
          ? 1.0 + activeScene.sceneProgress * 0.03
          : 1;

  // Rim halo & floor reflection (strictly gated by effectLevel and light theme)
  if (!isLightTheme && effectLevel !== 'minimal') {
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
      effectLevel,
    );
  }

  ctx.save();
  if (Math.abs(sceneZoom - 1) > 0.002) {
    ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
    ctx.scale(sceneZoom, sceneZoom);
    ctx.translate(-(cardX + cardW / 2), -(cardY + cardH / 2));
  }

  // Clean studio elevation shadow
  if (effects.studioShadow) {
    ctx.save();
    ctx.shadowColor = isLightTheme ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.58)';
    ctx.shadowBlur = (isLightTheme ? 28 : 40) * scaleRef;
    ctx.shadowOffsetY = (isLightTheme ? 12 : 18) * scaleRef;
    ctx.fillStyle = isLightTheme ? '#FFFFFF' : 'rgba(12,18,30,0.95)';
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
    ctx.fillStyle = isLightTheme ? '#FFFFFF' : 'rgba(14,20,32,0.94)';
    ctx.fill();
    ctx.save();
    ctx.clip();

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

    drawFrameEffects(ctx, cardX, cardY, cardW, cardH, effects, tpl, timeSec, scaleRef, isLightTheme, effectLevel);
    ctx.restore();

    // Precision Frame Border
    traceTemplateFramePath(ctx, tpl, cardX, cardY, cardW, cardH, scaleRef);
    if (effects.neonEdge) {
      ctx.shadowColor = tpl.accentColor;
      ctx.shadowBlur = (10 + beatPulse * 8) * scaleRef;
    }
    ctx.strokeStyle = adaptiveFrameBorder;
    ctx.lineWidth = Math.max(1.5, (tpl.layoutKind === 'aff-kids-toys' ? 4 : 2) * scaleRef);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Watch dial tick marks
    if (tpl.layoutKind === 'aff-watches-accessories') {
      const cx = cardX + cardW / 2;
      const cy = cardY + cardH / 2;
      const rOuter = cardW / 2 + 16 * scaleRef;
      ctx.strokeStyle = hexToRgba('#EBD9B2', 0.45);
      ctx.lineWidth = Math.max(1.4, 2 * scaleRef);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const inner = rOuter - (i % 6 === 0 ? 12 : 6) * scaleRef;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        ctx.stroke();
      }
    }

    // Electronics subtle corner ticks
    if (tpl.layoutKind === 'aff-electronics-hud') {
      const cLen = 26 * scaleRef;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = Math.max(2, 3 * scaleRef);
      const corners = [
        [cardX - 5 * scaleRef, cardY - 5 * scaleRef, 1, 1],
        [cardX + cardW + 5 * scaleRef, cardY - 5 * scaleRef, -1, 1],
        [cardX - 5 * scaleRef, cardY + cardH + 5 * scaleRef, 1, -1],
        [cardX + cardW + 5 * scaleRef, cardY + cardH + 5 * scaleRef, -1, -1],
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

  // Optional restrained anamorphic streak (ONLY cinematic dark templates)
  if (!isLightTheme && effectLevel === 'cinematic') {
    const flareX = cardX + cardW * (0.28 + 0.44 * (0.5 + 0.5 * Math.sin(timeSec * 0.5)));
    renderAnamorphicStreakAndFlare(
      ctx,
      flareX,
      cardY + 12 * scaleRef,
      width,
      lang,
      timeSec,
      scaleRef,
      intensity * 0.65,
      beatPulse,
      effectLevel,
    );
  }

  // Discount Badge
  drawDiscountBadge(
    ctx,
    config,
    tpl,
    { x: cardX, y: cardY, w: cardW, h: cardH },
    layout.badgeCorner,
    timeSec,
    scaleRef,
    isLightTheme,
  );

  // Particles ONLY if enabled AND cinematic level
  if (effects.particleBurst && effectLevel === 'cinematic') {
    drawParticles(ctx, width, height, tpl.accentColor, timeSec, scaleRef, intensity * 0.7);
  }

  // ── PLANE 3: Product-First Typography, Price, Offer & Features ───────────
  const infoX = layout.infoX;
  const infoW = layout.infoW;
  let cursorY = layout.infoY;
  const titleReveal = effectLevel === 'minimal' ? 1 : easeOutCubic(clamp(timeSec / 0.55, 0, 1));
  const prodText = config.productName?.trim() || '';
  const priceText = config.price?.trim() || '';
  const mrpText = config.mrp?.trim() || '';
  const offerText = config.offerText?.trim() || '';

  ctx.save();
  ctx.textBaseline = 'middle';

  if (layout.splitEditorial) {
    // Fashion Editorial asymmetric left column (word-wrapped for long English/Hindi names)
    if (prodText) {
      ctx.fillStyle = tpl.textColor;
      const fitPx = Math.max(20 * scaleRef, Math.min(34 * scaleRef, fitFontSizeToWidth(ctx, prodText, 700, lang.titleFont, 32 * scaleRef, 20 * scaleRef, infoW * 1.6)));
      ctx.font = `700 ${Math.round(fitPx)}px ${lang.titleFont}`;
      ctx.textAlign = 'left';
      cursorY = drawWrappedText(ctx, prodText, infoX, cursorY, infoW, fitPx * 1.2, 3) + 18 * scaleRef;
    }
    if (priceText) {
      ctx.fillStyle = tpl.textColor;
      ctx.font = `700 ${Math.round(38 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(priceText, infoX, cursorY, infoW);
      cursorY += 36 * scaleRef;
    }
    if (mrpText) {
      ctx.fillStyle = hexToRgba(tpl.textColor, 0.52);
      ctx.font = `500 ${Math.round(22 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(mrpText, infoX, cursorY);
      const mw = ctx.measureText(mrpText).width;
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(infoX, cursorY);
      ctx.lineTo(infoX + mw, cursorY);
      ctx.stroke();
      cursorY += 42 * scaleRef;
    }
    if (offerText) {
      ctx.fillStyle = hexToRgba(tpl.textColor, 0.72);
      ctx.font = `500 ${Math.round(19 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(offerText, infoX, cursorY, infoW);
    }
    // Feature strip neatly below photo across bottom width
    drawFeatureItems(
      ctx,
      width,
      height * 0.725,
      { ...config, featurePlacement: 'under-photo' },
      tpl,
      lang,
      timeSec,
      scaleRef,
      layout.card,
      isLightTheme,
    );
  } else if (layout.priceLayout === 'split-row') {
    // Left name + right bold price (Minimal Clean, Home & Kitchen, Electronics, Watches, Auto, Travel, Multi)
    const nameMaxW = infoW * (priceText ? 0.62 : 1);
    if (prodText) {
      const fitPx = fitFontSizeToWidth(ctx, prodText, 700, lang.titleFont, 38 * scaleRef, 22 * scaleRef, nameMaxW);
      ctx.fillStyle = tpl.textColor;
      ctx.globalAlpha = titleReveal;
      ctx.font = `700 ${fitPx}px ${lang.titleFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(prodText, infoX, cursorY, nameMaxW);
      ctx.globalAlpha = 1;
    }
    if (priceText || mrpText) {
      ctx.textAlign = 'right';
      const rightEdge = infoX + infoW;
      if (priceText) {
        ctx.fillStyle = isLightTheme ? tpl.textColor : config.accentColor || tpl.accentColor;
        ctx.font = `700 ${Math.round(42 * scaleRef)}px "JetBrains Mono", monospace`;
        ctx.fillText(priceText, rightEdge, cursorY);
      }
      if (mrpText) {
        ctx.fillStyle = isLightTheme ? 'rgba(17,24,39,0.45)' : 'rgba(203,213,225,0.62)';
        ctx.font = `500 ${Math.round(22 * scaleRef)}px "JetBrains Mono", monospace`;
        const my = cursorY + 34 * scaleRef;
        ctx.fillText(mrpText, rightEdge, my);
        const mw = ctx.measureText(mrpText).width;
        ctx.strokeStyle = 'rgba(220,38,38,0.85)';
        ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
        ctx.beginPath();
        ctx.moveTo(rightEdge - mw - 3, my);
        ctx.lineTo(rightEdge + 3, my);
        ctx.stroke();
      }
    }
    // Hairline separator
    const ruleY = cursorY + 46 * scaleRef;
    ctx.fillStyle = isLightTheme ? 'rgba(17,24,39,0.12)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(infoX, ruleY, infoW, Math.max(1, 1.5 * scaleRef));
    cursorY = ruleY + 28 * scaleRef;
    if (offerText) {
      ctx.fillStyle = isLightTheme ? hexToRgba(tpl.textColor, 0.72) : hexToRgba(tpl.textColor, 0.84);
      ctx.font = `500 ${Math.round(21 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(offerText, infoX, cursorY, infoW);
      cursorY += 36 * scaleRef;
    }
    const placement = config.featurePlacement === 'overlay-chips' ? 'under-photo' : (config.featurePlacement ?? tpl.defaultFeaturePlacement);
    drawFeatureItems(
      ctx,
      width,
      placement === 'vertical-list' ? cursorY + 12 * scaleRef : cursorY + 16 * scaleRef,
      { ...config, featurePlacement: placement },
      tpl,
      lang,
      timeSec,
      scaleRef,
      layout.card,
      isLightTheme,
    );
  } else if (layout.priceLayout === 'deal-box') {
    // High-contrast Offer vs MRP card (Flash Sale & Fitness)
    if (prodText) {
      const fitPx = fitFontSizeToWidth(ctx, prodText, 800, lang.titleFont, 38 * scaleRef, 22 * scaleRef, infoW);
      ctx.fillStyle = tpl.textColor;
      ctx.font = `800 ${fitPx}px ${lang.titleFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(prodText, infoX, cursorY, infoW);
      cursorY += 46 * scaleRef;
    }
    // Clean high-contrast deal strip
    const stripH = 68 * scaleRef;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, infoX, cursorY - 12 * scaleRef, infoW, stripH, 10 * scaleRef);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(tpl.badgeColor, 0.6);
    ctx.lineWidth = Math.max(1.2, 1.8 * scaleRef);
    ctx.stroke();

    if (priceText) {
      ctx.fillStyle = tpl.accentColor;
      ctx.font = `800 ${Math.round(42 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(priceText, infoX + 18 * scaleRef, cursorY + stripH * 0.34);
    }
    if (mrpText) {
      ctx.fillStyle = 'rgba(226,232,240,0.68)';
      ctx.font = `600 ${Math.round(24 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'right';
      const rightX = infoX + infoW - 18 * scaleRef;
      const my = cursorY + stripH * 0.34;
      ctx.fillText(`MRP ${mrpText}`, rightX, my);
      const mw = ctx.measureText(mrpText).width;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(2, 2.5 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(rightX - mw - 2, my);
      ctx.lineTo(rightX + 2, my);
      ctx.stroke();
    }
    cursorY += stripH + 22 * scaleRef;
    if (offerText) {
      ctx.fillStyle = hexToRgba(tpl.textColor, 0.85);
      ctx.font = `600 ${Math.round(20 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(offerText, infoX, cursorY, infoW);
      cursorY += 34 * scaleRef;
    }
    drawFeatureItems(
      ctx,
      width,
      cursorY + 8 * scaleRef,
      { ...config, featurePlacement: config.featurePlacement === 'vertical-list' ? 'vertical-list' : 'under-photo' },
      tpl,
      lang,
      timeSec,
      scaleRef,
      layout.card,
      isLightTheme,
    );
  } else {
    // Centered hierarchy (Luxury, Beauty, Food, Kids, Indian Ethnic)
    if (prodText) {
      const fitPx = fitFontSizeToWidth(ctx, prodText, 700, lang.titleFont, 40 * scaleRef, 22 * scaleRef, infoW);
      ctx.fillStyle = tpl.textColor;
      ctx.globalAlpha = titleReveal;
      ctx.font = `700 ${fitPx}px ${lang.titleFont}`;
      const hasDev = /[\u0900-\u097F]/.test(prodText);
      if (hasDev) {
        ctx.textAlign = 'center';
        ctx.fillText(prodText, width / 2, cursorY, infoW);
      } else {
        drawTrackedText(ctx, prodText, width / 2, cursorY, lang.titleTracking * 0.45 * scaleRef, infoW);
      }
      ctx.globalAlpha = 1;
      cursorY += 54 * scaleRef;
    }
    if (priceText || mrpText) {
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(44 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isLightTheme ? tpl.textColor : config.accentColor || tpl.accentColor;
      const pOff = mrpText ? -74 * scaleRef : 0;
      if (priceText) ctx.fillText(priceText, width / 2 + pOff, cursorY);
      if (mrpText) {
        ctx.font = `500 ${Math.round(26 * scaleRef)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = isLightTheme ? 'rgba(17,24,39,0.45)' : 'rgba(203,213,225,0.68)';
        const mrpX = width / 2 + 86 * scaleRef;
        ctx.fillText(mrpText, mrpX, cursorY);
        const mw = ctx.measureText(mrpText).width;
        ctx.strokeStyle = 'rgba(220,38,38,0.88)';
        ctx.lineWidth = Math.max(2, 2.4 * scaleRef);
        ctx.beginPath();
        ctx.moveTo(mrpX - mw / 2 - 4, cursorY);
        ctx.lineTo(mrpX + mw / 2 + 4, cursorY);
        ctx.stroke();
      }
      cursorY += 44 * scaleRef;
    }
    if (offerText) {
      ctx.fillStyle = isLightTheme ? hexToRgba(tpl.textColor, 0.72) : hexToRgba(tpl.textColor, 0.86);
      ctx.font = `500 ${Math.round(22 * scaleRef)}px ${lang.bodyFont}`;
      ctx.textAlign = 'center';
      ctx.fillText(offerText, width / 2, cursorY, infoW);
      cursorY += 40 * scaleRef;
    }
    drawFeatureItems(
      ctx,
      width,
      cursorY + 6 * scaleRef,
      { ...config, featurePlacement: 'under-photo' },
      tpl,
      lang,
      timeSec,
      scaleRef,
      layout.card,
      isLightTheme,
    );
  }
  ctx.restore();

  // ── Clear Accessible CTA Button ──────────────────────────────────────────
  if (config.ctaEnabled && config.ctaText?.trim()) {
    const ctaY = layout.ctaY;
    const ctaBoost = effectLevel === 'minimal' ? 1 : sceneType === 'cta' ? 1.04 : 1;
    const pulse =
      effectLevel !== 'minimal' && config.ctaAnimation === 'pulse'
        ? (1 + Math.sin(timeSec * 4.4) * 0.03 + beatPulse * 0.02) * ctaBoost
        : ctaBoost;
    const slideOffset =
      effectLevel !== 'minimal' && config.ctaAnimation === 'slide'
        ? Math.sin(timeSec * 2.2) * 5 * scaleRef
        : 0;
    const ctaFill = effectivePrimaryColor;

    ctx.save();
    ctx.translate(width / 2, ctaY + slideOffset);
    ctx.scale(pulse, pulse);
    if (!isLightTheme && effectLevel === 'cinematic' && config.ctaAnimation === 'glow') {
      ctx.shadowColor = ctaFill;
      ctx.shadowBlur = 16 * scaleRef;
    } else {
      ctx.shadowColor = isLightTheme ? 'rgba(15,23,42,0.12)' : 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = 12 * scaleRef;
      ctx.shadowOffsetY = 5 * scaleRef;
    }
    ctx.fillStyle = ctaFill;
    roundRect(ctx, -layout.ctaW / 2, -layout.ctaH / 2, layout.ctaW, layout.ctaH, layout.ctaRadius);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = getContrastInk(ctaFill);
    const ctaFitPx = fitFontSizeToWidth(
      ctx,
      config.ctaText.trim(),
      700,
      lang.bodyFont,
      27 * scaleRef,
      15 * scaleRef,
      layout.ctaW - 36 * scaleRef,
    );
    ctx.font = `700 ${ctaFitPx}px ${lang.bodyFont}`;
    ctx.textBaseline = 'middle';
    const hasDevCta = /[\u0900-\u097F]/.test(config.ctaText);
    if (hasDevCta) {
      ctx.textAlign = 'center';
      ctx.fillText(config.ctaText.trim(), 0, 0, layout.ctaW - 28 * scaleRef);
    } else {
      drawTrackedText(ctx, config.ctaText.trim(), 0, 0, 1.0 * scaleRef, layout.ctaW - 28 * scaleRef);
    }
    ctx.restore();

    const keywords = (config.ctaKeywords ?? []).filter((k) => k.trim()).slice(0, 4);
    if (keywords.length > 0) {
      const pillY = ctaY + layout.ctaH * 0.5 + 28 * scaleRef;
      const pillGap = 10 * scaleRef;
      const pillH = 30 * scaleRef;
      const pillW = Math.min(112 * scaleRef, (layout.ctaW - pillGap * (keywords.length - 1)) / keywords.length);
      const totalW = keywords.length * pillW + (keywords.length - 1) * pillGap;
      keywords.forEach((kw, idx) => {
        const px = width / 2 - totalW / 2 + idx * (pillW + pillGap);
        ctx.fillStyle = isLightTheme ? 'rgba(17,24,39,0.06)' : 'rgba(255,255,255,0.08)';
        roundRect(ctx, px, pillY - pillH / 2, pillW, pillH, 6 * scaleRef);
        ctx.fill();
        ctx.fillStyle = isLightTheme ? tpl.textColor : tpl.accentColor;
        ctx.font = `700 ${Math.round(16 * scaleRef)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(kw.trim().toUpperCase(), px + pillW / 2, pillY, pillW - 10 * scaleRef);
      });
    }
  }

  // Optional Brand Website / Store Handle inside safe-zone above disclosure
  if (config.brandWebsite?.trim()) {
    ctx.save();
    ctx.font = `600 ${Math.round(17 * scaleRef)}px ${lang.bodyFont}`;
    ctx.fillStyle = isLightTheme ? hexToRgba(tpl.textColor, 0.72) : hexToRgba(effectiveAccentColor, 0.88);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.brandWebsite.trim(), width / 2, layout.disclosureY - 28 * scaleRef, width * 0.86);
    ctx.restore();
  }

  // ── Affiliate Disclosure (ALWAYS rendered inside safe margin when enabled) ─
  if (config.includeDisclosure && config.disclosureText?.trim()) {
    ctx.save();
    ctx.font = `500 ${Math.round(16 * scaleRef)}px ${lang.bodyFont}`;
    ctx.fillStyle = isLightTheme ? 'rgba(17,24,39,0.58)' : 'rgba(241,245,249,0.68)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.disclosureText.trim(), width / 2, layout.disclosureY, width * 0.88);
    ctx.restore();
  }

  // Final finish pass strictly honoring effectLevel (Minimal = zero bokeh/grain)
  if (!isLightTheme || effectLevel !== 'minimal') {
    renderCinematicFinishPass(ctx, width, height, lang, timeSec, scaleRef, intensity, effectLevel);
  }

  // Baked opening 2–3s commercial Hook Intro layered cleanly on top and fading out into the main ad
  if (inOpeningHook) {
    renderAffiliateHookIntro(
      ctx,
      width,
      height,
      config,
      tpl,
      lang,
      heroPhotoImg,
      timeSec,
      hookDurationSec,
      scaleRef,
      isLightTheme,
      isExporting,
      effectivePrimaryColor,
      effectiveAccentColor,
      effects,
    );
  }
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
