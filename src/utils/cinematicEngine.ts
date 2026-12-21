import type { SlideTransitionId } from '../types/studio';
import { CINEMATIC_FONT_STACKS } from './fonts';

export type CinematicCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type DesignMood =
  | 'luxury'
  | 'electronics'
  | 'fashion'
  | 'beauty'
  | 'food'
  | 'fitness'
  | 'automotive'
  | 'travel'
  | 'devotional'
  | 'rajasthani'
  | 'minimal'
  | 'playful'
  | 'business'
  | 'flash';

export interface CinematicDesignLanguage {
  mood: DesignMood;
  titleFont: string;
  bodyFont: string;
  kickerFont: string;
  keyLightColor: string;
  rimLightColor: string;
  ambientColor: string;
  streakColor: string;
  titleTracking: number; // px at 1080p scale
  kickerTracking: number;
  lineHeight: number;
  vignetteStrength: number; // 0 - 0.65
  grainStrength: number; // 0 - 0.08
  reflectionAlpha: number; // 0 - 0.35
  lensFlareAlpha: number; // 0 - 0.55
  anamorphicAlpha: number; // 0 - 0.5
  smokeAlpha: number; // 0 - 0.25
  isLight: boolean;
  preferredTransition: SlideTransitionId | 'whip-pan' | 'dissolve' | 'match-cut';
}

export const DESIGN_LANGUAGE_PRESETS: Record<DesignMood, CinematicDesignLanguage> = {
  luxury: {
    mood: 'luxury',
    titleFont: CINEMATIC_FONT_STACKS.luxurySerif,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFF3D1',
    rimLightColor: '#E6C26E',
    ambientColor: '#8B6914',
    streakColor: '#FDE68A',
    titleTracking: 2.2,
    kickerTracking: 5.5,
    lineHeight: 1.24,
    vignetteStrength: 0.46,
    grainStrength: 0.032,
    reflectionAlpha: 0.26,
    lensFlareAlpha: 0.34,
    anamorphicAlpha: 0.32,
    smokeAlpha: 0.11,
    isLight: false,
    preferredTransition: 'dissolve',
  },
  electronics: {
    mood: 'electronics',
    titleFont: CINEMATIC_FONT_STACKS.techSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#E0F2FE',
    rimLightColor: '#38BDF8',
    ambientColor: '#0284C7',
    streakColor: '#67E8F9',
    titleTracking: 1.2,
    kickerTracking: 4.5,
    lineHeight: 1.2,
    vignetteStrength: 0.42,
    grainStrength: 0.02,
    reflectionAlpha: 0.24,
    lensFlareAlpha: 0.28,
    anamorphicAlpha: 0.38,
    smokeAlpha: 0.06,
    isLight: false,
    preferredTransition: 'whip-pan',
  },
  fashion: {
    mood: 'fashion',
    titleFont: CINEMATIC_FONT_STACKS.editorialSerif,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FAF3EA',
    rimLightColor: '#E7C8A0',
    ambientColor: '#A17C5A',
    streakColor: '#F5E6D3',
    titleTracking: 3.0,
    kickerTracking: 6.0,
    lineHeight: 1.22,
    vignetteStrength: 0.34,
    grainStrength: 0.042,
    reflectionAlpha: 0.14,
    lensFlareAlpha: 0.18,
    anamorphicAlpha: 0.16,
    smokeAlpha: 0.07,
    isLight: false,
    preferredTransition: 'smooth-slide',
  },
  beauty: {
    mood: 'beauty',
    titleFont: CINEMATIC_FONT_STACKS.editorialSerif,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.cleanBody,
    keyLightColor: '#FFF5F9',
    rimLightColor: '#FBCFE8',
    ambientColor: '#BE185D',
    streakColor: '#FCE7F3',
    titleTracking: 1.6,
    kickerTracking: 4.2,
    lineHeight: 1.28,
    vignetteStrength: 0.26,
    grainStrength: 0.022,
    reflectionAlpha: 0.22,
    lensFlareAlpha: 0.24,
    anamorphicAlpha: 0.2,
    smokeAlpha: 0.12,
    isLight: false,
    preferredTransition: 'light-leak',
  },
  food: {
    mood: 'food',
    titleFont: CINEMATIC_FONT_STACKS.modernSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFFBEB',
    rimLightColor: '#FDBA74',
    ambientColor: '#C2410C',
    streakColor: '#FDE047',
    titleTracking: 0.8,
    kickerTracking: 4.0,
    lineHeight: 1.22,
    vignetteStrength: 0.38,
    grainStrength: 0.026,
    reflectionAlpha: 0.12,
    lensFlareAlpha: 0.22,
    anamorphicAlpha: 0.18,
    smokeAlpha: 0.15,
    isLight: false,
    preferredTransition: 'zoom',
  },
  fitness: {
    mood: 'fitness',
    titleFont: CINEMATIC_FONT_STACKS.techSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#F7FEE7',
    rimLightColor: '#A3E635',
    ambientColor: '#4D7C0F',
    streakColor: '#BEF264',
    titleTracking: 1.8,
    kickerTracking: 4.5,
    lineHeight: 1.15,
    vignetteStrength: 0.44,
    grainStrength: 0.025,
    reflectionAlpha: 0.16,
    lensFlareAlpha: 0.26,
    anamorphicAlpha: 0.34,
    smokeAlpha: 0.12,
    isLight: false,
    preferredTransition: 'whip-pan',
  },
  automotive: {
    mood: 'automotive',
    titleFont: CINEMATIC_FONT_STACKS.techSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFF7ED',
    rimLightColor: '#FB923C',
    ambientColor: '#EA580C',
    streakColor: '#FDBA74',
    titleTracking: 2.0,
    kickerTracking: 4.8,
    lineHeight: 1.18,
    vignetteStrength: 0.48,
    grainStrength: 0.03,
    reflectionAlpha: 0.3,
    lensFlareAlpha: 0.36,
    anamorphicAlpha: 0.42,
    smokeAlpha: 0.18,
    isLight: false,
    preferredTransition: 'camera-push',
  },
  travel: {
    mood: 'travel',
    titleFont: CINEMATIC_FONT_STACKS.modernSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#F0F9FF',
    rimLightColor: '#7DD3FC',
    ambientColor: '#0369A1',
    streakColor: '#FDE68A',
    titleTracking: 1.2,
    kickerTracking: 4.2,
    lineHeight: 1.24,
    vignetteStrength: 0.3,
    grainStrength: 0.026,
    reflectionAlpha: 0.1,
    lensFlareAlpha: 0.3,
    anamorphicAlpha: 0.24,
    smokeAlpha: 0.08,
    isLight: false,
    preferredTransition: 'light-leak',
  },
  devotional: {
    mood: 'devotional',
    titleFont: CINEMATIC_FONT_STACKS.festiveDevanagari,
    bodyFont: CINEMATIC_FONT_STACKS.devanagariBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFF7DC',
    rimLightColor: '#FBBF24',
    ambientColor: '#B45309',
    streakColor: '#FDE68A',
    titleTracking: 1.4,
    kickerTracking: 4.5,
    lineHeight: 1.4,
    vignetteStrength: 0.4,
    grainStrength: 0.024,
    reflectionAlpha: 0.1,
    lensFlareAlpha: 0.28,
    anamorphicAlpha: 0.2,
    smokeAlpha: 0.14,
    isLight: false,
    preferredTransition: 'dissolve',
  },
  rajasthani: {
    mood: 'rajasthani',
    titleFont: CINEMATIC_FONT_STACKS.festiveDevanagari,
    bodyFont: CINEMATIC_FONT_STACKS.devanagariBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFF4D6',
    rimLightColor: '#F5B942',
    ambientColor: '#9F1239',
    streakColor: '#FDE68A',
    titleTracking: 1.6,
    kickerTracking: 4.8,
    lineHeight: 1.38,
    vignetteStrength: 0.42,
    grainStrength: 0.032,
    reflectionAlpha: 0.18,
    lensFlareAlpha: 0.28,
    anamorphicAlpha: 0.22,
    smokeAlpha: 0.13,
    isLight: false,
    preferredTransition: 'light-leak',
  },
  minimal: {
    mood: 'minimal',
    titleFont: CINEMATIC_FONT_STACKS.modernSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFFFFF',
    rimLightColor: '#71717A',
    ambientColor: '#D4D4D8',
    streakColor: '#FFFFFF',
    titleTracking: 1.6,
    kickerTracking: 5.0,
    lineHeight: 1.24,
    vignetteStrength: 0.08,
    grainStrength: 0.014,
    reflectionAlpha: 0.1,
    lensFlareAlpha: 0.0,
    anamorphicAlpha: 0.0,
    smokeAlpha: 0.0,
    isLight: true,
    preferredTransition: 'mask-reveal',
  },
  playful: {
    mood: 'playful',
    titleFont: CINEMATIC_FONT_STACKS.modernSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFFFFF',
    rimLightColor: '#38BDF8',
    ambientColor: '#F472B6',
    streakColor: '#FDE047',
    titleTracking: 0.8,
    kickerTracking: 3.5,
    lineHeight: 1.24,
    vignetteStrength: 0.22,
    grainStrength: 0.018,
    reflectionAlpha: 0.12,
    lensFlareAlpha: 0.18,
    anamorphicAlpha: 0.14,
    smokeAlpha: 0.05,
    isLight: false,
    preferredTransition: 'shape-wipe',
  },
  flash: {
    mood: 'flash',
    titleFont: CINEMATIC_FONT_STACKS.techSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFFBEB',
    rimLightColor: '#FACC15',
    ambientColor: '#DC2626',
    streakColor: '#FEF08A',
    titleTracking: 1.4,
    kickerTracking: 4.5,
    lineHeight: 1.16,
    vignetteStrength: 0.4,
    grainStrength: 0.024,
    reflectionAlpha: 0.2,
    lensFlareAlpha: 0.34,
    anamorphicAlpha: 0.34,
    smokeAlpha: 0.12,
    isLight: false,
    preferredTransition: 'flash',
  },
  business: {
    mood: 'business',
    titleFont: CINEMATIC_FONT_STACKS.modernSans,
    bodyFont: CINEMATIC_FONT_STACKS.cleanBody,
    kickerFont: CINEMATIC_FONT_STACKS.mono,
    keyLightColor: '#FFFBEB',
    rimLightColor: '#F59E0B',
    ambientColor: '#1E293B',
    streakColor: '#FDE68A',
    titleTracking: 1.0,
    kickerTracking: 4.2,
    lineHeight: 1.24,
    vignetteStrength: 0.36,
    grainStrength: 0.022,
    reflectionAlpha: 0.2,
    lensFlareAlpha: 0.22,
    anamorphicAlpha: 0.2,
    smokeAlpha: 0.08,
    isLight: false,
    preferredTransition: 'smooth-slide',
  },
};

/**
 * Resolves a tailored cinematic design language for ANY of the 136 templates
 * (YouTube, Instagram 2026, Hot Slide, Shayari, and 15 Affiliate Business templates).
 */
export function resolveTemplateDesignLanguage(
  templateIdOrHint?: string | null,
  categoryHint?: string | null,
): CinematicDesignLanguage {
  const key = `${templateIdOrHint ?? ''} ${categoryHint ?? ''}`.toLowerCase();
  if (/bhajan|devotional|aarti|mandir|shiva|krishna|desh|patriotic|shayari|poet/.test(key)) return DESIGN_LANGUAGE_PRESETS.devotional;
  if (/ethnic|rajasthani|marwari|folk|ghoomar|traditional|festival|festive/.test(key)) return DESIGN_LANGUAGE_PRESETS.rajasthani;
  if (/luxury|watch|chrono|jewel|royal-gold|wedding/.test(key)) return DESIGN_LANGUAGE_PRESETS.luxury;
  if (/flash|sale|discount|deal/.test(key)) return DESIGN_LANGUAGE_PRESETS.flash;
  if (/electronic|gadget|tech|hud|cyber|ai-/.test(key)) return DESIGN_LANGUAGE_PRESETS.electronics;
  if (/fashion|cloth|editorial|lookbook|model/.test(key)) return DESIGN_LANGUAGE_PRESETS.fashion;
  if (/beauty|skincare|makeup|cosmetic|pastel|romantic|love/.test(key)) return DESIGN_LANGUAGE_PRESETS.beauty;
  if (/food|snack|recipe|menu|kitchen|cafe/.test(key)) return DESIGN_LANGUAGE_PRESETS.food;
  if (/fitness|sport|gym|workout|run|energy/.test(key)) return DESIGN_LANGUAGE_PRESETS.fitness;
  if (/auto|car|bike|drive|motor|racing/.test(key)) return DESIGN_LANGUAGE_PRESETS.automotive;
  if (/travel|voyage|trip|vlog|adventure|nature/.test(key)) return DESIGN_LANGUAGE_PRESETS.travel;
  if (/minimal|clean|gallery|mono/.test(key)) return DESIGN_LANGUAGE_PRESETS.minimal;
  if (/kid|toy|baby|play|pet|comic|funny|birthday/.test(key)) return DESIGN_LANGUAGE_PRESETS.playful;
  if (/gold|glow/.test(key)) return DESIGN_LANGUAGE_PRESETS.luxury;
  return DESIGN_LANGUAGE_PRESETS.business;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function hexAlpha(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(n)) return `rgba(245, 158, 11, ${clamp(alpha, 0, 1)})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${clamp(alpha, 0, 1)})`;
}

/**
 * Renders directional softbox key light + subtle drifting smoke haze for real 3-plane depth.
 */
export function renderSoftboxAndAtmosphere(
  ctx: CinematicCtx,
  width: number,
  height: number,
  lang: CinematicDesignLanguage,
  timeSec: number,
  scaleRef: number,
  intensity = 0.85,
  beatPulse = 0,
): void {
  const k = clamp(intensity, 0, 1.5);
  if (k <= 0.01) return;

  ctx.save();
  // Softbox key light from upper-left/top studio angle
  const sx = width * (0.34 + Math.sin(timeSec * 0.25) * 0.08);
  const sy = height * 0.14;
  const sr = Math.max(width, height) * (0.62 + beatPulse * 0.06);
  const keyGrad = ctx.createRadialGradient(sx, sy, 12 * scaleRef, sx, sy, sr);
  keyGrad.addColorStop(0, hexAlpha(lang.keyLightColor, (lang.isLight ? 0.28 : 0.16) * k));
  keyGrad.addColorStop(0.45, hexAlpha(lang.rimLightColor, (lang.isLight ? 0.08 : 0.07) * k));
  keyGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = keyGrad;
  ctx.fillRect(0, 0, width, height);

  // Opposing cool/warm fill ambient rim wash
  const fx = width * 0.82;
  const fy = height * 0.68;
  const fr = Math.max(width, height) * 0.5;
  const fillGrad = ctx.createRadialGradient(fx, fy, 10, fx, fy, fr);
  fillGrad.addColorStop(0, hexAlpha(lang.ambientColor, (lang.isLight ? 0.08 : 0.14) * k));
  fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fillGrad;
  ctx.fillRect(0, 0, width, height);

  // Controlled volumetric haze/smoke ribbons (no bright fog blowout)
  if (!lang.isLight && lang.smokeAlpha > 0.01) {
    for (let i = 0; i < 3; i++) {
      const mx = width * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(timeSec * (0.16 + i * 0.05) + i * 2.1)));
      const my = height * (0.52 + i * 0.14);
      const mr = width * (0.42 + i * 0.1);
      const sg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      sg.addColorStop(0, hexAlpha(lang.rimLightColor, lang.smokeAlpha * 0.65 * k));
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}

/**
 * Renders rim-light aura hugging the hero product frame and a glossy floor pedestal reflection.
 */
export function renderRimLightAndPedestalReflection(
  ctx: CinematicCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  lang: CinematicDesignLanguage,
  timeSec: number,
  scaleRef: number,
  intensity = 0.85,
  beatPulse = 0,
): void {
  const k = clamp(intensity, 0, 1.5);
  if (k <= 0.01) return;

  ctx.save();
  // Rim aura behind subject frame
  const cx = x + w / 2;
  const cy = y + h * 0.48;
  const haloR = Math.max(w, h) * (0.68 + beatPulse * 0.06);
  const halo = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.24, cx, cy, haloR);
  halo.addColorStop(0, hexAlpha(lang.rimLightColor, (lang.isLight ? 0.08 : 0.26) * k));
  halo.addColorStop(0.55, hexAlpha(lang.ambientColor, (lang.isLight ? 0.04 : 0.11) * k));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(Math.max(0, cx - haloR), Math.max(0, cy - haloR), haloR * 2, haloR * 2);

  // Glossy contact shadow + specular studio pedestal reflection line beneath hero
  if (lang.reflectionAlpha > 0.01) {
    const floorY = y + h + 8 * scaleRef;
    const contactGrad = ctx.createRadialGradient(
      cx,
      floorY,
      w * 0.05,
      cx,
      floorY,
      w * 0.56,
    );
    contactGrad.addColorStop(0, lang.isLight ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.58)');
    contactGrad.addColorStop(0.65, lang.isLight ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.16)');
    contactGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = contactGrad;
    ctx.beginPath();
    ctx.ellipse(cx, floorY, w * 0.56, 18 * scaleRef, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular rim sheen sweep on pedestal horizon
    const shimmerX = x + w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(timeSec * 0.9)));
    const specLine = ctx.createLinearGradient(x, floorY, x + w, floorY);
    specLine.addColorStop(0, 'rgba(255,255,255,0)');
    specLine.addColorStop(clamp((shimmerX - x) / w, 0.15, 0.85), hexAlpha(lang.keyLightColor, lang.reflectionAlpha * k));
    specLine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = specLine;
    ctx.fillRect(x, floorY - 1.5 * scaleRef, w, Math.max(1.5, 3 * scaleRef));
  }
  ctx.restore();
}

/**
 * Renders controlled anamorphic horizontal lens streak + soft multi-point flare.
 */
export function renderAnamorphicStreakAndFlare(
  ctx: CinematicCtx,
  anchorX: number,
  anchorY: number,
  width: number,
  lang: CinematicDesignLanguage,
  timeSec: number,
  scaleRef: number,
  intensity = 0.85,
  beatPulse = 0,
): void {
  const k = clamp(intensity, 0, 1.5);
  if (lang.isLight || k <= 0.05) return;

  ctx.save();
  try {
    ctx.globalCompositeOperation = 'screen';
  } catch {
    ctx.globalCompositeOperation = 'source-over';
  }

  const pulse = 0.72 + 0.28 * Math.sin(timeSec * 1.6) + beatPulse * 0.35;

  // Thin horizontal anamorphic streak
  if (lang.anamorphicAlpha > 0.01) {
    const streakW = width * (0.72 + beatPulse * 0.16);
    const streakH = Math.max(2, 6 * scaleRef);
    const sg = ctx.createLinearGradient(anchorX - streakW / 2, anchorY, anchorX + streakW / 2, anchorY);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.35, hexAlpha(lang.rimLightColor, lang.anamorphicAlpha * 0.35 * k * pulse));
    sg.addColorStop(0.5, hexAlpha(lang.keyLightColor, lang.anamorphicAlpha * 0.85 * k * pulse));
    sg.addColorStop(0.65, hexAlpha(lang.streakColor, lang.anamorphicAlpha * 0.35 * k * pulse));
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(anchorX - streakW / 2, anchorY - streakH / 2, streakW, streakH);
  }

  // Primary lens flare core + two soft bokeh ghost rings
  if (lang.lensFlareAlpha > 0.01) {
    const coreR = 54 * scaleRef;
    const fg = ctx.createRadialGradient(anchorX, anchorY, 1, anchorX, anchorY, coreR);
    fg.addColorStop(0, hexAlpha('#FFFFFF', lang.lensFlareAlpha * 0.75 * k * pulse));
    fg.addColorStop(0.3, hexAlpha(lang.streakColor, lang.lensFlareAlpha * 0.28 * k * pulse));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(anchorX, anchorY, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle secondary flare orbs opposite center
    const offsets = [0.22, 0.44];
    offsets.forEach((f, idx) => {
      const gx = anchorX + (width / 2 - anchorX) * (1 + f * 1.4);
      const gy = anchorY + (idx + 1) * 42 * scaleRef;
      const gr = (14 + idx * 9) * scaleRef;
      ctx.fillStyle = hexAlpha(lang.rimLightColor, lang.lensFlareAlpha * 0.14 * k);
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
}

/**
 * Renders subtle depth-matched bokeh orbs, drifting dust motes, vignette, and
 * lightweight deterministic analog film grain (no expensive per-pixel getImageData).
 */
export function renderCinematicFinishPass(
  ctx: CinematicCtx,
  width: number,
  height: number,
  lang: CinematicDesignLanguage,
  timeSec: number,
  scaleRef: number,
  intensity = 0.85,
): void {
  const k = clamp(intensity, 0, 1.5);
  ctx.save();

  // Foreground out-of-focus bokeh (very gentle)
  if (!lang.isLight && k > 0.1) {
    for (let i = 0; i < 6; i++) {
      const seed = i * 47.7;
      const bx = (((i * 213.4) % 100) / 100 + Math.sin(timeSec * 0.2 + i) * 0.04) * width;
      const by = ((((i * 389.2) % 100) / 100 - timeSec * 0.015 * (0.6 + (i % 3) * 0.25)) % 1 + 1) % 1 * height;
      const br = (22 + (i % 3) * 18) * scaleRef;
      const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      bg.addColorStop(0, hexAlpha(lang.streakColor, 0.075 * k));
      bg.addColorStop(0.7, hexAlpha(lang.rimLightColor, 0.028 * k));
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx + (seed % 10) * scaleRef, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Controlled cinematic vignette framing the subject
  if (lang.vignetteStrength > 0.01) {
    const outerR = Math.hypot(width, height) * 0.56;
    const vg = ctx.createRadialGradient(
      width / 2,
      height * 0.44,
      Math.min(width, height) * 0.3,
      width / 2,
      height / 2,
      outerR,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(2, 4, 10, ${clamp(lang.vignetteStrength * (0.7 + k * 0.3), 0, 0.68)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
  }

  // Fast deterministic analog grain specks (identical in preview & export, zero ImageData stall)
  if (lang.grainStrength > 0.005) {
    const tick = Math.floor(timeSec * 24);
    const specks = Math.round(65 * clamp(k, 0.4, 1.3));
    const gColor = lang.isLight ? 'rgba(0,0,0,' : 'rgba(255,255,255,';
    for (let i = 0; i < specks; i++) {
      const h1 = Math.sin((i + 1) * 12.9898 + tick * 78.233) * 43758.5453;
      const h2 = Math.sin((i + 1) * 93.9898 + tick * 37.719) * 24634.6345;
      const gx = (h1 - Math.floor(h1)) * width;
      const gy = (h2 - Math.floor(h2)) * height;
      const alpha = lang.grainStrength * (0.45 + ((i * 19) % 10) / 18);
      ctx.fillStyle = `${gColor}${alpha.toFixed(3)})`;
      ctx.fillRect(gx, gy, Math.max(1, 1.6 * scaleRef), Math.max(1, 1.6 * scaleRef));
    }
  }
  ctx.restore();
}

/**
 * Draws tracked text cleanly across all browsers (with optional canvas letterSpacing support
 * and safe fallback character spacing).
 */
export function drawTrackedText(
  ctx: CinematicCtx,
  text: string,
  cx: number,
  cy: number,
  trackingPx: number,
  maxWidth?: number,
): void {
  if (!text) return;
  const clean = text.trim();
  if (!clean) return;

  // Never letter-space Devanagari scripts because breaking conjuncts harms ligatures
  const hasDevanagari = /[\u0900-\u097F]/.test(clean);
  if (hasDevanagari || trackingPx <= 0.2) {
    ctx.textAlign = 'center';
    ctx.fillText(clean, cx, cy, maxWidth);
    return;
  }

  const chars = Array.from(clean);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  let totalW = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);
  let scale = 1;
  if (maxWidth && totalW > maxWidth && totalW > 0) {
    scale = maxWidth / totalW;
    totalW = maxWidth;
  }

  ctx.save();
  ctx.translate(cx, cy);
  if (scale < 1) ctx.scale(scale, 1);
  ctx.textAlign = 'left';
  let cursor = -(widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1)) / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cursor, 0);
    cursor += widths[i] + trackingPx;
  });
  ctx.restore();
}

/**
 * Auto-fits font size downward so titles NEVER clip horizontally on 9:16 or 16:9 frames.
 */
export function fitFontSizeToWidth(
  ctx: CinematicCtx,
  text: string,
  weight: string | number,
  fontStack: string,
  desiredPx: number,
  minPx: number,
  maxWidth: number,
): number {
  let size = Math.round(desiredPx);
  const floor = Math.round(minPx);
  while (size > floor) {
    ctx.font = `${weight} ${size}px ${fontStack}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= Math.max(2, Math.round(desiredPx * 0.06));
  }
  return floor;
}

/**
 * Dual-layer overlapping commercial transition engine.
 * Renders outgoing and incoming product scenes seamlessly with zero hard cuts.
 */
export function renderDualLayerTransition(
  ctx: CinematicCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  transition: SlideTransitionId | 'whip-pan' | 'dissolve' | 'match-cut',
  progress: number, // 0..1 during transition window
  scaleRef: number,
  streakColor: string,
  drawPrev: () => void,
  drawCurr: () => void,
): void {
  const t = clamp(progress, 0, 1);
  const ease = 1 - Math.pow(1 - t, 3);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (t >= 0.999) {
    drawCurr();
    ctx.restore();
    return;
  }

  switch (transition) {
    case 'smooth-slide':
    case 'swipe-reveal': {
      ctx.save();
      ctx.translate(-w * ease, 0);
      drawPrev();
      ctx.restore();
      ctx.save();
      ctx.translate(w * (1 - ease), 0);
      drawCurr();
      ctx.restore();
      break;
    }
    case 'whip-pan': {
      const blur = Math.sin(t * Math.PI) * 10 * scaleRef;
      ctx.save();
      ctx.translate(-w * Math.pow(t, 1.4), 0);
      if ('filter' in ctx && blur > 0.5) (ctx as CanvasRenderingContext2D).filter = `blur(${blur.toFixed(1)}px)`;
      drawPrev();
      ctx.restore();
      ctx.save();
      ctx.translate(w * (1 - Math.pow(t, 0.72)), 0);
      if ('filter' in ctx && blur > 0.5) (ctx as CanvasRenderingContext2D).filter = `blur(${blur.toFixed(1)}px)`;
      drawCurr();
      ctx.restore();
      // Motion streak highlight
      ctx.fillStyle = hexAlpha(streakColor, Math.sin(t * Math.PI) * 0.28);
      ctx.fillRect(x, y, w, h);
      break;
    }
    case 'zoom':
    case 'camera-push': {
      ctx.save();
      ctx.globalAlpha = 1 - ease;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(1 + ease * 0.24, 1 + ease * 0.24);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      drawPrev();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = ease;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(0.84 + ease * 0.16, 0.84 + ease * 0.16);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      drawCurr();
      ctx.restore();
      break;
    }
    case 'mask-reveal':
    case 'shape-wipe': {
      drawPrev();
      const rw = w * ease;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + (w - rw) / 2, y, rw, h);
      ctx.clip();
      drawCurr();
      ctx.restore();
      // Edge gleam line
      ctx.fillStyle = hexAlpha(streakColor, (1 - ease) * 0.55);
      ctx.fillRect(x + (w - rw) / 2, y, 2 * scaleRef, h);
      ctx.fillRect(x + (w + rw) / 2 - 2 * scaleRef, y, 2 * scaleRef, h);
      break;
    }
    case 'light-leak': {
      drawPrev();
      ctx.save();
      ctx.globalAlpha = ease;
      drawCurr();
      ctx.restore();
      const lx = x + w * (t * 1.4 - 0.2);
      const lg = ctx.createRadialGradient(lx, y + h * 0.45, 4, lx, y + h * 0.45, w * 0.72);
      lg.addColorStop(0, hexAlpha('#FFFBEB', Math.sin(t * Math.PI) * 0.72));
      lg.addColorStop(0.45, hexAlpha(streakColor, Math.sin(t * Math.PI) * 0.42));
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, y, w, h);
      break;
    }
    case 'flash': {
      if (t < 0.5) drawPrev();
      else drawCurr();
      const flashA = Math.pow(1 - Math.abs(t - 0.5) * 2, 1.8) * 0.82;
      ctx.fillStyle = `rgba(255, 251, 235, ${flashA})`;
      ctx.fillRect(x, y, w, h);
      break;
    }
    case 'blur':
    case 'motion-blur': {
      const b = Math.sin(t * Math.PI) * 8 * scaleRef;
      ctx.save();
      ctx.globalAlpha = 1 - ease;
      if ('filter' in ctx && b > 0.5) (ctx as CanvasRenderingContext2D).filter = `blur(${b.toFixed(1)}px)`;
      drawPrev();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = ease;
      if ('filter' in ctx && b > 0.5) (ctx as CanvasRenderingContext2D).filter = `blur(${b.toFixed(1)}px)`;
      drawCurr();
      ctx.restore();
      break;
    }
    case 'spin': {
      ctx.save();
      ctx.globalAlpha = 1 - ease;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(ease * 0.35);
      ctx.scale(1 - ease * 0.14, 1 - ease * 0.14);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      drawPrev();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = ease;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate((1 - ease) * -0.35);
      ctx.scale(0.86 + ease * 0.14, 0.86 + ease * 0.14);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      drawCurr();
      ctx.restore();
      break;
    }
    case 'dissolve':
    case 'match-cut':
    default: {
      ctx.save();
      ctx.globalAlpha = 1 - ease;
      drawPrev();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = ease;
      drawCurr();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}
