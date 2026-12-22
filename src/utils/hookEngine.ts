import type {
  HookCategoryStyle,
  HookEngineConfig,
  InstagramStyleId,
  StudioFontFamily,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';
import { evaluateEasing } from './easing';

export interface HookCategoryProfile {
  id: HookCategoryStyle;
  label: string;
  hindiLabel: string;
  defaultHeadline: string;
  defaultSubtitle: string;
  primaryColor: string;
  accentColor: string;
  bgTint: string;
  fontFamily: StudioFontFamily;
  motionStyle: 'divine-rise' | 'hero-punch' | 'royal-orbit' | 'lyric-zoom' | 'soft-drift' | 'rain-fade' | 'bass-slam' | 'ink-reveal' | 'product-drop';
  particleKind: 'embers' | 'sparks' | 'petals' | 'bokeh' | 'streaks';
  description: string;
}

export const HOOK_CATEGORY_PROFILES: Record<HookCategoryStyle, HookCategoryProfile> = {
  bhajan: {
    id: 'bhajan',
    label: 'Bhajan / Devotional',
    hindiLabel: 'भजन / भक्ति',
    defaultHeadline: '॥ जय श्री राम ॥',
    defaultSubtitle: 'दिव्य भजन • सुनकर मन शांत होगा',
    primaryColor: '#FFF7ED',
    accentColor: '#F59E0B',
    bgTint: 'rgba(120, 53, 15, 0.24)',
    fontFamily: 'Noto Sans Devanagari',
    motionStyle: 'divine-rise',
    particleKind: 'embers',
    description: 'Golden temple aura, sacred rays, warm diya glow & calm reveal',
  },
  'desh-bhakti': {
    id: 'desh-bhakti',
    label: 'Desh Bhakti / Patriotic',
    hindiLabel: 'देश भक्ति',
    defaultHeadline: 'वन्दे मातरम्',
    defaultSubtitle: 'भारत की शान • गर्व से शेयर करें',
    primaryColor: '#FFFFFF',
    accentColor: '#FB923C',
    bgTint: 'rgba(15, 23, 42, 0.26)',
    fontFamily: 'Noto Sans Devanagari',
    motionStyle: 'hero-punch',
    particleKind: 'sparks',
    description: 'Tricolor energy sweep, heroic camera push & crisp light streaks',
  },
  rajasthani: {
    id: 'rajasthani',
    label: 'Rajasthani Folk',
    hindiLabel: 'राजस्थानी लोक',
    defaultHeadline: 'खम्मा घणी सा',
    defaultSubtitle: 'रंगीलो राजस्थान • रॉयल अंदाज़',
    primaryColor: '#FEF3C7',
    accentColor: '#FBBF24',
    bgTint: 'rgba(136, 19, 55, 0.26)',
    fontFamily: 'Noto Sans Devanagari',
    motionStyle: 'royal-orbit',
    particleKind: 'petals',
    description: 'Royal gold mandala pulse, maroon warmth & cultural swirl',
  },
  'hindi-songs': {
    id: 'hindi-songs',
    label: 'Hindi Songs',
    hindiLabel: 'हिंदी गाने',
    defaultHeadline: 'WAIT FOR THE DROP',
    defaultSubtitle: 'नया ट्रेंडिंग हिंदी वर्ज़न',
    primaryColor: '#FFFFFF',
    accentColor: '#38BDF8',
    bgTint: 'rgba(30, 27, 75, 0.22)',
    fontFamily: 'Outfit',
    motionStyle: 'lyric-zoom',
    particleKind: 'streaks',
    description: 'Beat-synced lyric zoom, anamorphic streaks & kinetic entrance',
  },
  romantic: {
    id: 'romantic',
    label: 'Romantic',
    hindiLabel: 'रोमांटिक',
    defaultHeadline: 'सिर्फ तुम्हारे लिए...',
    defaultSubtitle: 'दिल छू लेने वाली धुन',
    primaryColor: '#FFF1F2',
    accentColor: '#FB7185',
    bgTint: 'rgba(136, 19, 55, 0.18)',
    fontFamily: 'Noto Sans Devanagari',
    motionStyle: 'soft-drift',
    particleKind: 'bokeh',
    description: 'Soft rose-gold bokeh, dreamy lens glow & gentle heart-felt drift',
  },
  sad: {
    id: 'sad',
    label: 'Sad & Emotional',
    hindiLabel: 'सैड / इमोशनल',
    defaultHeadline: 'कुछ बातें अधूरी रह गईं',
    defaultSubtitle: 'दिल से सुनना ये लाइन',
    primaryColor: '#E2E8F0',
    accentColor: '#60A5FA',
    bgTint: 'rgba(15, 23, 42, 0.34)',
    fontFamily: 'Noto Sans Devanagari',
    motionStyle: 'rain-fade',
    particleKind: 'bokeh',
    description: 'Cool rainy-blue vignette, slow camera drift & cinematic depth fade',
  },
  attitude: {
    id: 'attitude',
    label: 'Attitude',
    hindiLabel: 'एटीट्यूड',
    defaultHeadline: 'GAME CHANGER',
    defaultSubtitle: 'अपना लेवल अलग है',
    primaryColor: '#FFFFFF',
    accentColor: '#F43F5E',
    bgTint: 'rgba(76, 5, 25, 0.24)',
    fontFamily: 'Outfit',
    motionStyle: 'bass-slam',
    particleKind: 'sparks',
    description: 'Hard bass punch zoom, crimson RGB split & sharp energy rings',
  },
  shayari: {
    id: 'shayari',
    label: 'Shayari',
    hindiLabel: 'शायरी',
    defaultHeadline: 'ध्यान से सुनना...',
    defaultSubtitle: 'एक गहरी बात आपके नाम',
    primaryColor: '#FEF3C7',
    accentColor: '#D97706',
    bgTint: 'rgba(7, 11, 20, 0.3)',
    fontFamily: 'Noto Sans Devanagari',
    motionStyle: 'ink-reveal',
    particleKind: 'embers',
    description: 'Editorial spotlight card, warm poetry reveal & graceful wipe',
  },
  product: {
    id: 'product',
    label: 'Product Promotion',
    hindiLabel: 'प्रोडक्ट प्रमोशन',
    defaultHeadline: 'Discover Your New Favourite',
    defaultSubtitle: 'Premium Quality, Better Value.',
    primaryColor: '#FFFFFF',
    accentColor: '#FBBF24',
    bgTint: 'rgba(15, 23, 42, 0.24)',
    fontFamily: 'Outfit',
    motionStyle: 'product-drop',
    particleKind: 'streaks',
    description: 'Clean studio spotlight reveal, balanced brand hierarchy & product-first opening',
  },
};

export const COMMERCIAL_PROMO_COPY_PRESETS = [
  'Discover Your New Favourite.',
  'Premium Quality, Better Value.',
  'Special Price Today.',
  'Limited Time Offer.',
  'आपके लिए खास ऑफर।',
  'शानदार क्वालिटी, बेहतरीन कीमत।',
] as const;

export const HOOK_CATEGORY_LIST: HookCategoryProfile[] = Object.values(HOOK_CATEGORY_PROFILES);

export function inferHookCategoryFromTemplate(
  templateId?: string | null,
  instagramStyleId?: InstagramStyleId | null,
  categoryLabel?: string,
): HookCategoryStyle {
  const key = `${templateId ?? ''} ${instagramStyleId ?? ''} ${categoryLabel ?? ''}`.toLowerCase();
  if (key.includes('bhajan') || key.includes('devotional') || key.includes('krishna') || key.includes('mahadev') || key.includes('ram') || key.includes('hanuman') || key.includes('mata')) {
    return 'bhajan';
  }
  if (key.includes('desh') || key.includes('patriotic') || key.includes('tricolor') || key.includes('india') || key.includes('soldier')) {
    return 'desh-bhakti';
  }
  if (key.includes('raj') || key.includes('marwari') || key.includes('thar') || key.includes('palace') || key.includes('ghoomar') || key.includes('bandhani') || key.includes('dhol')) {
    return 'rajasthani';
  }
  if (key.includes('shayari') || key.includes('typewriter') || key.includes('moonlight')) {
    return 'shayari';
  }
  if (key.includes('promo') || key.includes('product') || key.includes('affiliate') || key.includes('flash-drop')) {
    return 'product';
  }
  if (key.includes('romantic') || key.includes('love') || key.includes('rosegold') || key.includes('pastel')) {
    return 'romantic';
  }
  if (key.includes('sad') || key.includes('rainy') || key.includes('emotional')) {
    return 'sad';
  }
  if (key.includes('attitude') || key.includes('dark-red') || key.includes('bass') || key.includes('neon-cyber') || key.includes('electric-green')) {
    return 'attitude';
  }
  return 'hindi-songs';
}

export function createDefaultHookConfig(
  categoryStyle: HookCategoryStyle = 'hindi-songs',
  enabled = false,
): HookEngineConfig {
  const profile = HOOK_CATEGORY_PROFILES[categoryStyle] ?? HOOK_CATEGORY_PROFILES['hindi-songs'];
  return {
    enabled,
    durationSec: 10,
    markers: [2, 4, 7, 10],
    categoryStyle,
    hookHeadline: profile.defaultHeadline,
    revealSubtitle: profile.defaultSubtitle,
    fontFamily: profile.fontFamily,
    fontSize: 1.05,
    textColor: profile.primaryColor,
    accentColor: profile.accentColor,
    shadow: true,
    outline: true,
    intensity: 1,
    glowIntensity: 0.9,
    particleIntensity: 0.85,
    cameraIntensity: 0.8,
  };
}

export function normalizeHookConfig(
  raw?: Partial<HookEngineConfig>,
): HookEngineConfig | undefined {
  if (!raw) return undefined;
  const cat: HookCategoryStyle =
    raw.categoryStyle && raw.categoryStyle in HOOK_CATEGORY_PROFILES
      ? raw.categoryStyle
      : 'hindi-songs';
  const base = createDefaultHookConfig(cat, Boolean(raw.enabled));
  const durationSec = Math.max(2, Math.min(20, Number.isFinite(raw.durationSec) ? Number(raw.durationSec) : 10));

  let markers: [number, number, number, number] = [
    Math.round(durationSec * 0.28 * 100) / 100,
    Math.round(durationSec * 0.56 * 100) / 100,
    Math.round(durationSec * 0.8 * 100) / 100,
    durationSec,
  ];
  if (Array.isArray(raw.markers) && raw.markers.length === 4) {
    const minGap = durationSec <= 3.5 ? 0.25 : 0.5;
    const m0 = Math.max(0.25, Math.min(durationSec - minGap * 3, Number(raw.markers[0]) || markers[0]));
    const m1 = Math.max(m0 + minGap, Math.min(durationSec - minGap * 2, Number(raw.markers[1]) || markers[1]));
    const m2 = Math.max(m1 + minGap, Math.min(durationSec - minGap, Number(raw.markers[2]) || markers[2]));
    const m3 = Math.max(m2 + minGap, Math.min(durationSec, Number(raw.markers[3]) || durationSec));
    markers = [m0, m1, m2, m3];
  }

  return {
    ...base,
    ...raw,
    categoryStyle: cat,
    durationSec,
    markers,
    fontSize: Math.max(0.7, Math.min(1.6, Number(raw.fontSize) || base.fontSize)),
    intensity: Math.max(0.2, Math.min(1.5, Number(raw.intensity) || base.intensity)),
    glowIntensity: Math.max(0, Math.min(1.5, Number.isFinite(raw.glowIntensity) ? Number(raw.glowIntensity) : base.glowIntensity)),
    particleIntensity: Math.max(0, Math.min(1.5, Number.isFinite(raw.particleIntensity) ? Number(raw.particleIntensity) : base.particleIntensity)),
    cameraIntensity: Math.max(0, Math.min(1.5, Number.isFinite(raw.cameraIntensity) ? Number(raw.cameraIntensity) : base.cameraIntensity)),
  };
}

export type HookPhaseId = 'off' | 'stop-scroll' | 'surprise-reveal' | 'content-intro' | 'transition' | 'complete';

export interface HookPhaseState {
  active: boolean;
  phase: HookPhaseId;
  phaseLabel: string;
  phaseProgress: number; // 0 - 1 inside active phase
  totalProgress: number; // 0 - 1 across hook duration
  timeSec: number;
  markers: [number, number, number, number];
}

export function getHookPhaseState(
  config: HookEngineConfig | undefined,
  timeSec: number,
): HookPhaseState {
  const safeTime = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const normalized = config ? normalizeHookConfig(config) : undefined;
  if (!normalized || !normalized.enabled) {
    return {
      active: false,
      phase: 'off',
      phaseLabel: 'Hook Off',
      phaseProgress: 0,
      totalProgress: 0,
      timeSec: safeTime,
      markers: [2, 4, 7, 10],
    };
  }

  const [m0, m1, m2, m3] = normalized.markers;
  if (safeTime >= m3) {
    return {
      active: false,
      phase: 'complete',
      phaseLabel: 'Main Video',
      phaseProgress: 1,
      totalProgress: 1,
      timeSec: safeTime,
      markers: normalized.markers,
    };
  }

  const totalProgress = Math.max(0, Math.min(1, safeTime / Math.max(0.5, m3)));
  if (safeTime < m0) {
    return {
      active: true,
      phase: 'stop-scroll',
      phaseLabel: '0–2s Stop-Scroll Hook',
      phaseProgress: Math.max(0, Math.min(1, safeTime / Math.max(0.2, m0))),
      totalProgress,
      timeSec: safeTime,
      markers: normalized.markers,
    };
  }
  if (safeTime < m1) {
    return {
      active: true,
      phase: 'surprise-reveal',
      phaseLabel: '2–4s Surprise Reveal',
      phaseProgress: Math.max(0, Math.min(1, (safeTime - m0) / Math.max(0.2, m1 - m0))),
      totalProgress,
      timeSec: safeTime,
      markers: normalized.markers,
    };
  }
  if (safeTime < m2) {
    return {
      active: true,
      phase: 'content-intro',
      phaseLabel: '4–7s Content Intro',
      phaseProgress: Math.max(0, Math.min(1, (safeTime - m1) / Math.max(0.2, m2 - m1))),
      totalProgress,
      timeSec: safeTime,
      markers: normalized.markers,
    };
  }
  return {
    active: true,
    phase: 'transition',
    phaseLabel: '7–10s Smooth Transition',
    phaseProgress: Math.max(0, Math.min(1, (safeTime - m2) / Math.max(0.2, m3 - m2))),
    totalProgress,
    timeSec: safeTime,
    markers: normalized.markers,
  };
}

export function computeHookCameraTransform(
  config: HookEngineConfig | undefined,
  timeSec: number,
  scaleRef: number,
  analysis?: AudioAnalysisFrame,
): { zoom: number; panX: number; panY: number; rotate: number } {
  const state = getHookPhaseState(config, timeSec);
  if (!state.active || !config) {
    return { zoom: 1, panX: 0, panY: 0, rotate: 0 };
  }

  const cam = Math.max(0, Math.min(1.5, config.cameraIntensity ?? 0.8));
  if (cam <= 0.01) {
    return { zoom: 1, panX: 0, panY: 0, rotate: 0 };
  }

  const profile = HOOK_CATEGORY_PROFILES[config.categoryStyle] ?? HOOK_CATEGORY_PROFILES['hindi-songs'];
  const bass = analysis ? analysis.bass : 0;
  const p = state.phaseProgress;

  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let rotate = 0;

  if (state.phase === 'stop-scroll') {
    const punch = 1 - evaluateEasing('ease-out', p);
    zoom = 1 + (0.095 * punch + bass * 0.03) * cam;
    if (profile.motionStyle === 'bass-slam' || profile.motionStyle === 'hero-punch') {
      zoom += 0.03 * punch * cam;
      rotate = Math.sin(p * Math.PI * 3) * 0.014 * punch * cam;
    } else if (profile.motionStyle === 'royal-orbit') {
      panX = Math.sin(p * Math.PI) * 16 * scaleRef * cam;
      panY = Math.cos(p * Math.PI) * 8 * scaleRef * cam;
    }
  } else if (state.phase === 'surprise-reveal') {
    const wave = Math.sin(p * Math.PI);
    zoom = 1 + (0.055 * wave + bass * 0.025) * cam;
    panX = Math.sin(p * Math.PI * 2) * 18 * scaleRef * cam * wave;
    panY = (0.5 - p) * 10 * scaleRef * cam * wave;
    rotate = Math.sin(p * Math.PI * 2) * 0.012 * cam * wave;
  } else if (state.phase === 'content-intro') {
    const drift = Math.sin(p * Math.PI);
    zoom = 1 + (0.035 * drift + bass * 0.015) * cam;
    panX = Math.sin(timeSec * 0.9) * 10 * scaleRef * cam * drift;
    panY = Math.cos(timeSec * 0.7) * 6 * scaleRef * cam * drift;
  } else if (state.phase === 'transition') {
    // Smooth settle to exact identity (1, 0, 0, 0) so there is zero jump at 10s
    const settle = 1 - evaluateEasing('ease-in-out', p);
    zoom = 1 + 0.03 * settle * cam;
    panX = Math.sin(p * Math.PI) * 8 * scaleRef * settle * cam;
    panY = 0;
    rotate = 0;
  }

  return { zoom, panX, panY, rotate };
}

function resolveHookFont(family: StudioFontFamily | string): string {
  if (family === 'Georgia') return 'Georgia, "Noto Sans Devanagari", serif';
  if (family === 'Noto Sans Devanagari') {
    return '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  }
  return `"${family}", "Noto Sans Devanagari", sans-serif`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

export function renderHookEngineOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: HookEngineConfig | undefined,
  timeSec: number,
  scaleRef: number,
  analysis: AudioAnalysisFrame,
): void {
  const state = getHookPhaseState(config, timeSec);
  if (!state.active || !config) return;

  const profile = HOOK_CATEGORY_PROFILES[config.categoryStyle] ?? HOOK_CATEGORY_PROFILES['hindi-songs'];
  const intensity = Math.max(0.2, Math.min(1.5, config.intensity ?? 1));
  const glowAmt = Math.max(0, Math.min(1.5, config.glowIntensity ?? 0.9));
  const particleAmt = Math.max(0, Math.min(1.5, config.particleIntensity ?? 0.85));
  const accent = config.accentColor || profile.accentColor;
  const textCol = config.textColor || profile.primaryColor;
  const p = state.phaseProgress;
  const cx = width / 2;
  const cy = height * 0.44;
  const minDim = Math.min(width, height);

  ctx.save();

  // Category atmosphere tint — smoothly fades out during phase 4 (NO black screen!)
  const envAlpha =
    state.phase === 'transition'
      ? Math.max(0, 1 - evaluateEasing('ease-in-out', p))
      : state.phase === 'stop-scroll'
        ? 0.65 + 0.35 * Math.sin(p * Math.PI)
        : 0.85;

  // 1. Category background radial aura
  if (glowAmt > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, envAlpha * glowAmt * intensity * 0.72);
    const auraR = minDim * (state.phase === 'stop-scroll' ? 0.68 : state.phase === 'surprise-reveal' ? 0.78 : 0.62);
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, auraR);
    aura.addColorStop(0, hexToRgba(accent, 0.36));
    aura.addColorStop(0.55, profile.bgTint);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 2. Category-specific motif decoration (tricolor sweep, temple ring, mandala, rain streaks, etc.)
  if (config.categoryStyle === 'desh-bhakti') {
    const sweepX = -width * 0.3 + width * 1.6 * state.totalProgress;
    ctx.save();
    ctx.globalAlpha = 0.2 * envAlpha * intensity;
    const bandW = width * 0.28;
    const grad = ctx.createLinearGradient(sweepX - bandW, 0, sweepX + bandW, height * 0.25);
    grad.addColorStop(0, 'rgba(255,153,51,0)');
    grad.addColorStop(0.32, '#FF9933');
    grad.addColorStop(0.5, '#FFFFFF');
    grad.addColorStop(0.68, '#138808');
    grad.addColorStop(1, 'rgba(19,136,8,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height * 0.08, width, height * 0.14);
    ctx.restore();
  } else if (config.categoryStyle === 'bhajan' || config.categoryStyle === 'rajasthani') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(timeSec * (config.categoryStyle === 'rajasthani' ? 0.45 : 0.18));
    ctx.globalAlpha = 0.24 * envAlpha * intensity;
    const spokes = config.categoryStyle === 'rajasthani' ? 16 : 12;
    const rayR = minDim * 0.56;
    for (let i = 0; i < spokes; i++) {
      const ang = (i / spokes) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? accent : '#FDE68A';
      ctx.lineWidth = (2.5 + (i % 2) * 1.5) * scaleRef;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rayR * 0.28, Math.sin(ang) * rayR * 0.28);
      ctx.lineTo(Math.cos(ang) * rayR, Math.sin(ang) * rayR);
      ctx.stroke();
    }
    ctx.restore();
  } else if (config.categoryStyle === 'sad') {
    // Soft diagonal rain lines
    ctx.save();
    ctx.globalAlpha = 0.22 * envAlpha * intensity;
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = Math.max(1, 1.6 * scaleRef);
    const drops = 22;
    for (let i = 0; i < drops; i++) {
      const s = ((i * 3917) % 1000) / 1000;
      const rx = ((s + timeSec * 0.08) % 1) * width;
      const ry = ((s * 3.1 + timeSec * 0.65) % 1) * height;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 12 * scaleRef, ry + 56 * scaleRef);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Phase-specific visuals
  if (state.phase === 'stop-scroll') {
    // Soft capped beat flash (never harsh strobing)
    const flash = Math.max(0, Math.pow(1 - p, 3.2)) * (0.2 + analysis.bass * 0.06) * Math.min(1, intensity);
    if (flash > 0.01) {
      ctx.fillStyle = hexToRgba('#FFFFFF', Math.min(0.24, flash));
      ctx.fillRect(0, 0, width, height);
    }

    // Expanding impact ring
    const ringR = minDim * (0.08 + evaluateEasing('ease-out', p) * 0.62);
    ctx.strokeStyle = hexToRgba(accent, Math.max(0, (1 - p) * 0.72 * intensity));
    ctx.lineWidth = Math.max(2, (10 * (1 - p) + 2) * scaleRef);
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (state.phase === 'surprise-reveal') {
    // Radial particle burst from center
    if (particleAmt > 0.05) {
      const burstCount = Math.round(28 * Math.min(1.4, particleAmt));
      const burstEased = evaluateEasing('ease-out', p);
      for (let i = 0; i < burstCount; i++) {
        const angle = (i / burstCount) * Math.PI * 2 + (i % 3) * 0.14;
        const dist = minDim * (0.06 + burstEased * (0.45 + ((i * 73) % 100) / 300));
        const px = cx + Math.cos(angle) * dist;
        const py = cy + Math.sin(angle) * dist;
        const size = (3 + (i % 4) * 1.4) * scaleRef * (1 - p * 0.45);
        ctx.fillStyle = i % 2 === 0
          ? hexToRgba(accent, (1 - p * 0.7) * 0.85 * Math.min(1, particleAmt))
          : hexToRgba('#FFFFFF', (1 - p * 0.8) * 0.75 * Math.min(1, particleAmt));
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Diagonal light streak sweep
    const streakX = -width * 0.35 + width * 1.7 * p;
    ctx.save();
    const sg = ctx.createLinearGradient(streakX - 180 * scaleRef, 0, streakX + 180 * scaleRef, height * 0.25);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, hexToRgba(accent, 0.32 * intensity));
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (state.phase === 'content-intro') {
    // Beat-reactive circular halo behind intro text
    const pulseR = minDim * (0.28 + analysis.bass * 0.05 * intensity);
    ctx.save();
    ctx.globalAlpha = 0.25 * intensity;
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.5, 3 * scaleRef);
    ctx.setLineDash([12 * scaleRef, 10 * scaleRef]);
    ctx.beginPath();
    ctx.arc(cx, cy, pulseR, timeSec * 0.4, timeSec * 0.4 + Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }

  if (state.phase === 'transition') {
    // Smooth luminous veil sweep into main video — zero black screen!
    const sweepP = evaluateEasing('ease-in-out', p);
    const sweepX = -width * 0.4 + width * 1.8 * sweepP;
    const lg = ctx.createLinearGradient(sweepX - width * 0.25, 0, sweepX + width * 0.25, 0);
    lg.addColorStop(0, hexToRgba(accent, 0));
    lg.addColorStop(0.5, hexToRgba('#FFFBEB', 0.2 * (1 - Math.abs(sweepP - 0.5) * 1.6) * intensity));
    lg.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, width, height);
  }

  // 4. Floating ambient particles throughout hook (scaled by particleIntensity)
  if (particleAmt > 0.05 && state.phase !== 'transition') {
    const count = Math.round(18 * Math.min(1.4, particleAmt));
    for (let i = 0; i < count; i++) {
      const s1 = ((i * 5219) % 1000) / 1000;
      const s2 = ((i * 9137) % 1000) / 1000;
      const px = ((s1 + Math.sin(timeSec * 0.7 + i) * 0.04) % 1) * width;
      const py = ((1 - ((s2 + timeSec * 0.14 * (0.6 + s1)) % 1)) * height);
      const r = (2 + (i % 3) * 1.2) * scaleRef;
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : '#FFFFFF', 0.36 * envAlpha * Math.min(1, particleAmt));
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Hook Typography (Headline + Reveal Subtitle) with 3D extrusion in phase 1 & 2
  const headline = (config.hookHeadline || profile.defaultHeadline).trim();
  const subtitle = (config.revealSubtitle || profile.defaultSubtitle).trim();
  const fontScale = Math.max(0.7, Math.min(1.6, config.fontSize || 1.05));
  const headlineSize = Math.round(68 * scaleRef * fontScale);
  const subtitleSize = Math.round(30 * scaleRef * fontScale);
  const fontFace = resolveHookFont(config.fontFamily || profile.fontFamily);

  let textAlpha = envAlpha;
  let textScale = 1;
  let offsetY = 0;

  if (state.phase === 'stop-scroll') {
    const pop = evaluateEasing('spring', Math.min(1, p * 1.6));
    textScale = 0.72 + 0.34 * pop;
    offsetY = (1 - pop) * 32 * scaleRef;
    textAlpha = Math.min(1, p * 3.5);
  } else if (state.phase === 'surprise-reveal') {
    textScale = 1.02 + Math.sin(p * Math.PI) * 0.06;
    offsetY = -12 * scaleRef * evaluateEasing('ease-out', p);
    textAlpha = 1;
  } else if (state.phase === 'content-intro') {
    textScale = 0.96 + analysis.bass * 0.03 * intensity;
    offsetY = -28 * scaleRef;
    textAlpha = Math.max(0.18, 1 - p * 0.15);
  } else if (state.phase === 'transition') {
    const out = evaluateEasing('ease-in', p);
    textScale = 0.96 + out * 0.12;
    offsetY = -28 * scaleRef - out * 64 * scaleRef;
    textAlpha = Math.max(0, 1 - out);
  }

  if (textAlpha > 0.02 && (headline || subtitle)) {
    ctx.save();
    ctx.translate(cx, cy + offsetY);
    ctx.scale(textScale, textScale);
    ctx.globalAlpha = Math.max(0, Math.min(1, textAlpha));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Category badge line
    const tagY = -headlineSize * 0.98;
    ctx.font = `700 ${Math.round(20 * scaleRef * Math.min(1.2, fontScale))}px "JetBrains Mono", "Noto Sans Devanagari", monospace`;
    ctx.fillStyle = accent;
    ctx.fillText(profile.hindiLabel.toUpperCase(), 0, tagY, width * 0.86);

    if (headline) {
      ctx.font = `800 ${headlineSize}px ${fontFace}`;
      // Soft 3D depth extrusion during opening phases
      if (state.phase === 'stop-scroll' || state.phase === 'surprise-reveal') {
        ctx.fillStyle = hexToRgba(accent, 0.38);
        for (let d = 4; d >= 1; d--) {
          ctx.fillText(headline, d * 1.6 * scaleRef, d * 1.6 * scaleRef, width * 0.88);
        }
      }

      if (config.shadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 22 * scaleRef;
      }
      if (config.outline) {
        ctx.strokeStyle = 'rgba(5, 8, 16, 0.9)';
        ctx.lineWidth = Math.max(2.5, 6 * scaleRef);
        ctx.strokeText(headline, 0, 0, width * 0.88);
      }
      ctx.fillStyle = textCol;
      ctx.fillText(headline, 0, 0, width * 0.88);
    }

    // Subtitle reveals smoothly from 2s onwards (and hints at 0–2s)
    if (subtitle && (state.phase !== 'stop-scroll' || p > 0.45)) {
      const subIn =
        state.phase === 'stop-scroll'
          ? Math.max(0, (p - 0.45) / 0.55)
          : state.phase === 'surprise-reveal'
            ? Math.min(1, 0.5 + p * 0.8)
            : 1;
      ctx.save();
      ctx.globalAlpha = textAlpha * subIn;
      ctx.font = `600 ${subtitleSize}px ${fontFace}`;
      const subY = headlineSize * 0.86;
      if (config.shadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
        ctx.shadowBlur = 14 * scaleRef;
      }
      ctx.fillStyle = '#FEF3C7';
      ctx.fillText(subtitle, 0, subY, width * 0.86);
      ctx.restore();
    }

    ctx.restore();
  }

  // 6. Subtle bottom progress rail for the 10-second Hook
  const railW = width * 0.46;
  const railH = Math.max(3, 5 * scaleRef);
  const railX = cx - railW / 2;
  const railY = height * 0.91;
  ctx.globalAlpha = 0.5 * envAlpha;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(railX, railY, railW, railH);
  ctx.fillStyle = accent;
  ctx.fillRect(railX, railY, railW * state.totalProgress, railH);

  ctx.restore();
}
