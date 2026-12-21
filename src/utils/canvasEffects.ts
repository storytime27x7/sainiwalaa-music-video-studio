import type {
  AffiliateReelConfig,
  ColorGradePreset,
  EffectsConfig,
  ShayariReelConfig,
  ShayariSlide,
  StudioFontFamily,
  WatermarkConfig,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';
import { renderInstagramAdvancedFx } from './canvasInstagramStyles';
import { renderAdvanced2026Effects } from './canvasEffects2026';
import {
  renderAffiliateBusinessScene,
  type AffiliateRenderOptions,
} from './affiliateRenderer';

function resolveFontStack(family: StudioFontFamily | string): string {
  if (family === 'Georgia') return 'Georgia, "Noto Sans Devanagari", serif';
  if (family === 'Noto Sans Devanagari') {
    return '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  }
  return `"${family}", "Noto Sans Devanagari", sans-serif`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const safeR = Math.max(0, Math.min(r, w / 2, h / 2));
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, safeR);
    return;
  }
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

export function buildImageFilterString(effects: EffectsConfig): string {
  const baseBrightness = effects.brightness ?? 1;
  const baseContrast = effects.contrast ?? 1;
  const baseSaturation = effects.saturation ?? 1;
  const shadowsAdj = (effects.shadows ?? 0) / 400; // -0.25..0.25
  const highlightsAdj = (effects.highlights ?? 0) / 400;
  const brightness = Math.max(0.4, baseBrightness + shadowsAdj * 0.6 + highlightsAdj * 0.5);
  const contrast = Math.max(0.5, baseContrast + highlightsAdj * 0.3 - shadowsAdj * 0.25);
  const saturation = baseSaturation;
  const blur = effects.blur ?? 0;
  const hueShift = effects.hueShift ?? 0;
  const temperature = effects.temperature ?? 0; // -100..100
  const grade: ColorGradePreset = effects.colorGrade ?? 'none';

  const parts: string[] = [];
  if (Math.abs(brightness - 1) > 0.01) parts.push(`brightness(${brightness.toFixed(2)})`);
  if (Math.abs(contrast - 1) > 0.01) parts.push(`contrast(${contrast.toFixed(2)})`);
  if (Math.abs(saturation - 1) > 0.01) parts.push(`saturate(${saturation.toFixed(2)})`);
  if (Math.abs(hueShift) > 0.5) parts.push(`hue-rotate(${Math.round(hueShift)}deg)`);
  if (temperature > 4) parts.push(`sepia(${Math.min(0.45, temperature / 220).toFixed(2)})`);
  if (temperature < -4) parts.push(`hue-rotate(${Math.round(temperature / 5)}deg)`);
  if (blur > 0.1) parts.push(`blur(${Math.min(12, blur).toFixed(1)}px)`);

  if (grade === 'warm') parts.push('sepia(0.18) saturate(1.12)');
  else if (grade === 'cool') parts.push('hue-rotate(-10deg) saturate(0.95) brightness(0.98)');
  else if (grade === 'cinematic') parts.push('contrast(1.14) saturate(0.92)');
  else if (grade === 'golden') parts.push('sepia(0.28) saturate(1.22) brightness(1.03)');
  else if (grade === 'moody') parts.push('brightness(0.88) contrast(1.12) saturate(0.75)');
  else if (grade === 'vibrant') parts.push('saturate(1.32) contrast(1.08)');
  else if (grade === 'vintage') parts.push('sepia(0.36) contrast(0.94) brightness(0.96) saturate(0.82)');
  else if (grade === 'dreamy') parts.push('brightness(1.06) contrast(0.92) saturate(1.14)');
  else if (grade === 'royal-gold') parts.push('sepia(0.24) contrast(1.12) saturate(1.18)');
  else if (grade === 'neon-night') parts.push('contrast(1.2) saturate(1.35) brightness(0.95)');

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function computeImageMotionTransform(
  effects: EffectsConfig,
  timeSec: number,
  scaleRef: number,
  analysis?: AudioAnalysisFrame,
): { zoom: number; panX: number; panY: number; blurPx: number; alpha: number } {
  const motion = effects.imageMotion ?? (effects.smoothZoom ? 'ken-burns' : 'none');
  const speed = Math.max(0.3, Math.min(2.5, effects.fxSpeed ?? 1));
  const dur = Math.max(4, effects.motionDuration ?? 12);
  const phase = ((timeSec * speed) % dur) / dur; // 0..1
  const smooth = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2); // 0..1..0
  const bassZoom =
    effects.soundReactive && analysis ? analysis.bass * 0.03 * effects.intensity : 0;

  let zoom = 1 + bassZoom;
  let panX = 0;
  let panY = 0;
  let blurPx = 0;
  let alpha = 1;

  if (motion === 'zoom-in') {
    zoom = 1 + smooth * 0.12 + bassZoom;
  } else if (motion === 'zoom-out') {
    zoom = 1.12 - smooth * 0.12 + bassZoom;
  } else if (motion === 'pan-left') {
    zoom = 1.1 + bassZoom;
    panX = (0.5 - smooth) * 54 * scaleRef;
  } else if (motion === 'pan-right') {
    zoom = 1.1 + bassZoom;
    panX = (smooth - 0.5) * 54 * scaleRef;
  } else if (motion === 'pan-up') {
    zoom = 1.1 + bassZoom;
    panY = (0.5 - smooth) * 44 * scaleRef;
  } else if (motion === 'pan-down') {
    zoom = 1.1 + bassZoom;
    panY = (smooth - 0.5) * 44 * scaleRef;
  } else if (motion === 'ken-burns') {
    zoom = 1.03 + smooth * 0.09 + bassZoom;
    panX = Math.sin(timeSec * 0.25 * speed) * 20 * scaleRef;
    panY = Math.cos(timeSec * 0.2 * speed) * 14 * scaleRef;
  } else if (motion === 'crossfade') {
    zoom = 1.02 + bassZoom;
    alpha = 0.85 + 0.15 * Math.sin(timeSec * 0.8 * speed);
  } else if (motion === 'slide') {
    zoom = 1.08 + bassZoom;
    panX = Math.sin(timeSec * 0.5 * speed) * 38 * scaleRef;
  } else if (motion === 'blur') {
    zoom = 1.04 + bassZoom;
    blurPx = Math.max(0, Math.sin(timeSec * 0.6 * speed) * 2.2);
  }

  if (effects.parallax3d) {
    const pInt = Math.max(0.1, Math.min(1, effects.parallaxIntensity ?? 0.45));
    zoom = Math.max(zoom, 1.06 + pInt * 0.05);
    panX += Math.sin(timeSec * 0.42 * speed) * 24 * pInt * scaleRef;
    panY += Math.cos(timeSec * 0.34 * speed) * 16 * pInt * scaleRef;
  }

  return { zoom, panX, panY, blurPx, alpha };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function renderAdvancedLightingAndParticles(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  effects: EffectsConfig,
  analysis: AudioAnalysisFrame,
  timeSec: number,
  scaleRef: number,
  fxAlpha: number,
  headlineText?: string,
): void {
  const speed = Math.max(0.3, Math.min(2.5, effects.fxSpeed ?? 1));
  const fxOpacity = Math.max(0.1, Math.min(1, effects.fxOpacity ?? 0.85));
  const fxColor = effects.fxColor || '#F59E0B';
  const a = Math.min(1, Math.max(0, fxAlpha * fxOpacity));
  const bassBoost = effects.soundReactive ? 1 + analysis.bass * 0.35 * effects.intensity : 1;

  // Color grade subtle overlay tint
  const grade = effects.colorGrade ?? 'none';
  if (grade === 'warm' || grade === 'golden' || grade === 'royal-gold') {
    ctx.fillStyle =
      grade === 'golden' || grade === 'royal-gold'
        ? `rgba(245, 158, 11, ${0.09 * fxOpacity})`
        : `rgba(251, 146, 60, ${0.07 * fxOpacity})`;
    ctx.fillRect(0, 0, width, height);
  } else if (grade === 'cool') {
    ctx.fillStyle = `rgba(56, 189, 248, ${0.08 * fxOpacity})`;
    ctx.fillRect(0, 0, width, height);
  } else if (grade === 'cinematic') {
    const cg = ctx.createLinearGradient(0, 0, width, height);
    cg.addColorStop(0, `rgba(14, 116, 144, ${0.09 * fxOpacity})`);
    cg.addColorStop(1, `rgba(217, 119, 6, ${0.09 * fxOpacity})`);
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, width, height);
  } else if (grade === 'dreamy') {
    ctx.fillStyle = `rgba(244, 114, 182, ${0.06 * fxOpacity})`;
    ctx.fillRect(0, 0, width, height);
  } else if (grade === 'neon-night') {
    const ng = ctx.createLinearGradient(0, 0, width, height);
    ng.addColorStop(0, `rgba(56, 189, 248, ${0.08 * fxOpacity})`);
    ng.addColorStop(1, `rgba(192, 132, 252, ${0.09 * fxOpacity})`);
    ctx.fillStyle = ng;
    ctx.fillRect(0, 0, width, height);
  } else if (grade === 'vintage') {
    ctx.fillStyle = `rgba(180, 83, 9, ${0.08 * fxOpacity})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Soft / Golden / Neon Glow (honors glowIntensity & lightAngle)
  const glowScale = Math.max(0, Math.min(1.5, effects.glowIntensity ?? 1));
  const lightRad = ((effects.lightAngle ?? 90) * Math.PI) / 180;
  if ((effects.softGlow || effects.goldenGlow || effects.neonGlow) && glowScale > 0.01) {
    const glowColor = effects.goldenGlow
      ? '#FBBF24'
      : effects.neonGlow
        ? fxColor
        : '#FDE68A';
    const r = Math.max(width, height) * 0.55;
    const gx = width * (0.5 + Math.cos(lightRad) * 0.18);
    const gy = height * (0.42 + Math.sin(lightRad) * 0.16);
    const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, r);
    const strength = (effects.neonGlow ? 0.19 : 0.14) * glowScale;
    g.addColorStop(0, hexToRgba(glowColor, strength * a * bassBoost));
    g.addColorStop(1, hexToRgba(glowColor, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // Spotlight
  if (effects.spotlight) {
    const sx = width * (0.5 + Math.cos(lightRad) * 0.2 + Math.sin(timeSec * 0.25 * speed) * 0.1);
    const sg = ctx.createRadialGradient(sx, 0, 10, sx, height * 0.45, Math.max(width, height) * 0.65);
    sg.addColorStop(0, hexToRgba('#FFFBEB', 0.18 * a));
    sg.addColorStop(0.5, hexToRgba(fxColor, 0.08 * a));
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, width, height);
  }

  // Volumetric Light beams
  if (effects.volumetricLight) {
    for (let i = 0; i < 3; i++) {
      const topX = width * (0.18 + i * 0.32 + Math.sin(timeSec * 0.22 * speed + i) * 0.05);
      const beamW = width * 0.22;
      const bg = ctx.createLinearGradient(topX, 0, topX, height);
      bg.addColorStop(0, hexToRgba(fxColor, 0.14 * a));
      bg.addColorStop(0.65, hexToRgba(fxColor, 0.03 * a));
      bg.addColorStop(1, hexToRgba(fxColor, 0));
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(topX - beamW * 0.2, 0);
      ctx.lineTo(topX + beamW * 0.2, 0);
      ctx.lineTo(topX + beamW * 0.9, height);
      ctx.lineTo(topX - beamW * 0.9, height);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Diya / Candle Glow (warm flickering base aura)
  if (effects.diyaGlow) {
    const flicker = 0.85 + Math.sin(timeSec * 7.5 * speed) * 0.08 + Math.sin(timeSec * 13.3 * speed) * 0.05;
    const dx = width * 0.5;
    const dy = height * 0.92;
    const dr = Math.min(width, height) * 0.65 * flicker;
    const dg = ctx.createRadialGradient(dx, dy, 8, dx, dy, dr);
    dg.addColorStop(0, `rgba(251, 191, 36, ${0.32 * a * flicker})`);
    dg.addColorStop(0.45, `rgba(249, 115, 22, ${0.14 * a * flicker})`);
    dg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = dg;
    ctx.fillRect(0, 0, width, height);
  }

  // Bloom halo (honors bloomIntensity)
  const bloomScale = Math.max(0, Math.min(1.5, effects.bloomIntensity ?? 1));
  if (effects.bloom && bloomScale > 0.01) {
    const bR = Math.min(width, height) * 0.42;
    const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 20, width * 0.5, height * 0.5, bR);
    bg.addColorStop(0, hexToRgba('#FEF3C7', 0.14 * bloomScale * a * bassBoost));
    bg.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  // Light Leaks
  if (effects.lightLeaks) {
    const lx = width * (0.1 + 0.8 * ((Math.sin(timeSec * 0.18 * speed) + 1) / 2));
    const lg = ctx.createRadialGradient(lx, height * 0.15, 8, lx, height * 0.15, Math.max(width, height) * 0.45);
    lg.addColorStop(0, `rgba(251, 146, 60, ${0.22 * a})`);
    lg.addColorStop(0.5, `rgba(244, 63, 94, ${0.08 * a})`);
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, width, height);
  }

  // Lens Flare
  if (effects.lensFlare) {
    const fx = width * (0.28 + Math.sin(timeSec * 0.2 * speed) * 0.22);
    const fy = height * 0.22;
    const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 110 * scaleRef);
    fg.addColorStop(0, `rgba(255, 251, 235, ${0.55 * a})`);
    fg.addColorStop(0.35, hexToRgba(fxColor, 0.22 * a));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(fx, fy, 110 * scaleRef, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bokeh orbs
  if (effects.bokeh) {
    const orbs = 12;
    for (let i = 0; i < orbs; i++) {
      const s1 = ((i * 51783) % 1000) / 1000;
      const s2 = ((i * 93217) % 1000) / 1000;
      const s3 = ((i * 34913) % 1000) / 1000;
      const px = ((s1 + Math.sin(timeSec * 0.14 * speed + i) * 0.04) % 1) * width;
      const py = ((1 - ((s2 + timeSec * 0.025 * speed * (0.6 + s3)) % 1)) * height);
      const r = (18 + s3 * 36) * scaleRef;
      ctx.fillStyle = i % 2 === 0 ? hexToRgba(fxColor, 0.09 * a) : `rgba(254, 243, 199, ${0.07 * a})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine Floating Dust Particles (honors particleDensity & particleColor)
  if (effects.dustParticles) {
    const density = Math.max(0.2, Math.min(2, effects.particleDensity ?? 1));
    const count = Math.round(36 * density);
    const dustColor = effects.particleColor || '#FFFBEB';
    for (let i = 0; i < count; i++) {
      const s1 = ((i * 7919) % 1000) / 1000;
      const s2 = ((i * 15401) % 1000) / 1000;
      const px = ((s1 + Math.sin(timeSec * 0.25 * speed + i * 1.4) * 0.02) % 1) * width;
      const py = ((s2 + timeSec * 0.03 * speed * (0.5 + s1)) % 1) * height;
      const r = (1 + (i % 3) * 0.9) * scaleRef;
      ctx.fillStyle = hexToRgba(dustColor, (0.18 + s1 * 0.35) * a);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Instagram 2026 advanced FX layers (smoke, sparks, embers, fireflies, streaks, neon edge, rgb split, motion blur, grain)
  renderInstagramAdvancedFx(ctx, width, height, effects, analysis, timeSec, scaleRef, fxAlpha);

  // 20 Advanced 2026 Effects (individually toggleable & intensity-scaled)
  renderAdvanced2026Effects(ctx, width, height, effects, analysis, timeSec, scaleRef, fxAlpha, headlineText);

  // Vignette
  const vignette = Math.max(0, Math.min(0.9, effects.vignette ?? 0));
  if (vignette > 0.01) {
    const outerR = Math.hypot(width, height) * 0.56;
    const vg = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.28, width / 2, height / 2, outerR);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(2, 4, 10, ${vignette})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
  }
}

export function renderWatermarkOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  watermark: WatermarkConfig | undefined,
  scaleRef: number,
): void {
  if (!watermark || !watermark.enabled || !watermark.username.trim()) return;
  const label = watermark.username.trim().startsWith('@')
    ? watermark.username.trim()
    : `@${watermark.username.trim()}`;

  ctx.save();
  const fontSize = Math.round(24 * scaleRef * Math.max(0.6, Math.min(1.6, watermark.scale || 1)));
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
  const textW = ctx.measureText(label).width;
  const padX = 16 * scaleRef;
  const padY = 8 * scaleRef;
  const boxW = textW + padX * 2;
  const boxH = fontSize + padY * 2;
  const marginX = 44 * scaleRef;
  const marginY = height > width ? 120 * scaleRef : 40 * scaleRef;

  let x = width - boxW - marginX;
  let y = height - boxH - marginY;
  if (watermark.placement === 'top-left') {
    x = marginX;
    y = marginY;
  } else if (watermark.placement === 'top-right') {
    x = width - boxW - marginX;
    y = marginY;
  } else if (watermark.placement === 'bottom-left') {
    x = marginX;
    y = height - boxH - marginY;
  } else if (watermark.placement === 'center') {
    x = (width - boxW) / 2;
    y = (height - boxH) / 2;
  }

  ctx.globalAlpha = Math.max(0.1, Math.min(1, watermark.opacity ?? 0.85));
  ctx.fillStyle = 'rgba(7, 11, 20, 0.52)';
  ctx.beginPath();
  drawRoundedRectPath(ctx, x, y, boxW, boxH, boxH / 2);
  ctx.fill();

  ctx.fillStyle = '#FEF3C7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + boxW / 2, y + boxH / 2);
  ctx.restore();
}

export function findActiveShayariSlide(
  slides: ShayariSlide[],
  timeSec: number,
): ShayariSlide | null {
  for (const s of slides) {
    if (timeSec >= s.startTime && timeSec <= s.endTime) return s;
  }
  return slides[0] ?? null;
}

export function renderShayariSlideOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: ShayariReelConfig,
  timeSec: number,
  scaleRef: number,
): void {
  const slide = findActiveShayariSlide(config.slides, timeSec);
  if (!slide || !slide.text.trim()) return;

  const duration = Math.max(0.5, slide.endTime - slide.startTime);
  const rel = Math.max(0, timeSec - slide.startTime);
  const inP = Math.min(1, rel / Math.min(0.65, duration * 0.25));
  const outP = Math.min(1, Math.max(0, (slide.endTime - timeSec) / Math.min(0.45, duration * 0.2)));
  const fadeAlpha = Math.min(inP, outP);

  let alpha = fadeAlpha;
  let offsetY = 0;
  let scale = 1;
  let blurPx = 0;
  let displayText = slide.text;

  if (slide.animation === 'slide-up') {
    const ease = 1 - Math.pow(1 - inP, 3);
    offsetY = (1 - ease) * 46 * scaleRef;
  } else if (slide.animation === 'zoom-fade') {
    scale = 0.92 + inP * 0.08;
  } else if (slide.animation === 'blur-in') {
    blurPx = (1 - inP) * 6;
  } else if (slide.animation === 'typewriter') {
    alpha = outP;
    const chars = Math.max(1, Math.floor((Math.min(1, rel / Math.max(0.8, duration * 0.65))) * slide.text.length));
    // Slice by grapheme clusters where Intl.Segmenter is available to preserve Hindi matras/conjuncts!
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter('hi', { granularity: 'grapheme' });
      const graphemes = Array.from(seg.segment(slide.text), (s) => s.segment);
      const count = Math.max(1, Math.floor(Math.min(1, rel / Math.max(0.8, duration * 0.65)) * graphemes.length));
      displayText = graphemes.slice(0, count).join('');
    } else {
      displayText = slide.text.slice(0, chars);
    }
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(width / 2, height * 0.48 + offsetY);
  ctx.scale(scale, scale);
  if (blurPx > 0.2 && 'filter' in ctx) {
    (ctx as CanvasRenderingContext2D).filter = `blur(${blurPx.toFixed(1)}px)`;
  }

  const fontSize = Math.round(52 * scaleRef * Math.max(0.65, Math.min(1.8, slide.fontSize || 1)));
  const lineHeight = fontSize * 1.48;
  const maxTextW = width * 0.82;
  ctx.font = `${slide.fontWeight || 600} ${fontSize}px ${resolveFontStack(slide.fontFamily)}`;
  ctx.textAlign = slide.align || 'center';
  ctx.textBaseline = 'middle';

  // Word-wrap preserving explicit newlines
  const lines: string[] = [];
  for (const rawLine of displayText.split('\n')) {
    const words = rawLine.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxTextW) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  const totalH = lines.length * lineHeight + (slide.author ? fontSize * 1.1 : 0);
  if (slide.panelEnabled) {
    const boxW = width * 0.88;
    const boxH = totalH + 64 * scaleRef;
    ctx.fillStyle = `rgba(7, 11, 20, ${Math.max(0.15, Math.min(0.9, slide.panelOpacity ?? 0.45))})`;
    ctx.beginPath();
    drawRoundedRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 22 * scaleRef);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(slide.accentColor || '#FBBF24', 0.3);
    ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
    ctx.stroke();
  }

  if (slide.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 16 * scaleRef;
  }

  if (slide.gradientText) {
    const grad = ctx.createLinearGradient(-maxTextW / 2, -totalH / 2, maxTextW / 2, totalH / 2);
    grad.addColorStop(0, slide.color || '#FFFFFF');
    grad.addColorStop(1, slide.accentColor || '#FBBF24');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = slide.color || '#FFFFFF';
  }

  const xAnchor =
    slide.align === 'left'
      ? -maxTextW / 2
      : slide.align === 'right'
        ? maxTextW / 2
        : 0;

  const startY = -totalH / 2 + lineHeight / 2;
  lines.forEach((line, i) => {
    const y = startY + i * lineHeight;
    if (slide.stroke) {
      ctx.strokeStyle = 'rgba(5, 8, 16, 0.9)';
      ctx.lineWidth = Math.max(2, 5 * scaleRef);
      ctx.strokeText(line, xAnchor, y, maxTextW);
    }
    ctx.fillText(line, xAnchor, y, maxTextW);
  });

  if (slide.author?.trim()) {
    ctx.font = `500 ${Math.round(fontSize * 0.52)}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = slide.accentColor || '#FBBF24';
    ctx.textAlign = 'center';
    ctx.fillText(`— ${slide.author.trim()}`, 0, startY + lines.length * lineHeight + 10 * scaleRef);
  }

  ctx.restore();
}

export function renderAffiliateReelScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: AffiliateReelConfig,
  productImages: Array<HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null>,
  timeSec: number,
  scaleRef: number,
  options?: AffiliateRenderOptions,
): void {
  if (config.templateId) {
    renderAffiliateBusinessScene(
      ctx,
      width,
      height,
      config,
      productImages,
      timeSec,
      scaleRef,
      options,
    );
    return;
  }
  const photos = config.photos;
  // Determine active product slide by duration
  let activeIdx = 0;
  let slideRel = timeSec;
  let slideDur = 3;
  if (photos.length > 0) {
    const totalCycle = photos.reduce((s, p) => s + Math.max(1, p.duration || 3), 0);
    let cursor = timeSec % totalCycle;
    for (let i = 0; i < photos.length; i++) {
      const d = Math.max(1, photos[i].duration || 3);
      if (cursor < d) {
        activeIdx = i;
        slideRel = cursor;
        slideDur = d;
        break;
      }
      cursor -= d;
    }
  }

  const cardW = width * 0.84;
  const cardH = height * 0.48;
  const cardX = (width - cardW) / 2;
  const cardY = height * 0.14;

  // Draw product photo frame
  ctx.save();
  ctx.beginPath();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 24 * scaleRef);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();
  ctx.strokeStyle = hexToRgba(config.badgeColor || '#F59E0B', 0.45);
  ctx.lineWidth = Math.max(2, 3 * scaleRef);
  ctx.stroke();
  ctx.clip();

  const img = productImages[activeIdx];
  const slideMeta = photos[activeIdx];
  const progress = Math.min(1, Math.max(0, slideRel / Math.max(0.5, slideDur)));
  if (img) {
    const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
    const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
    if (iw > 0 && ih > 0) {
      let z = 1;
      let px = 0;
      let alpha = 1;
      const motion = slideMeta?.motion ?? 'zoom-in';
      if (motion === 'zoom-in') z = 1 + progress * 0.1;
      else if (motion === 'zoom-out') z = 1.1 - progress * 0.1;
      else if (motion === 'pan-left') {
        z = 1.1;
        px = (0.5 - progress) * 32 * scaleRef;
      } else if (motion === 'pan-right') {
        z = 1.1;
        px = (progress - 0.5) * 32 * scaleRef;
      } else if (motion === 'slide') {
        px = progress < 0.15 ? (1 - progress / 0.15) * 90 * scaleRef : 0;
      } else if (motion === 'crossfade') {
        alpha = progress < 0.2 ? progress / 0.2 : 1;
      }

      const ratio = Math.max(cardW / iw, cardH / ih) * z;
      const dw = iw * ratio;
      const dh = ih * ratio;
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        img as CanvasImageSource,
        cardX + (cardW - dw) / 2 + px,
        cardY + (cardH - dh) / 2,
        dw,
        dh,
      );
    }
  } else if (!options?.isExporting) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.fillStyle = '#FDE68A';
    ctx.font = `600 ${Math.round(30 * scaleRef)}px "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Add 1–5 Product Photos', width / 2, cardY + cardH / 2);
  }
  ctx.restore();

  // Discount badge on top-left corner of product card
  if (config.discountBadge?.trim()) {
    const badgeW = 190 * scaleRef;
    const badgeH = 54 * scaleRef;
    const bx = cardX + 20 * scaleRef;
    const by = cardY + 20 * scaleRef;
    ctx.save();
    ctx.fillStyle = config.badgeColor || '#F59E0B';
    ctx.beginPath();
    drawRoundedRectPath(ctx, bx, by, badgeW, badgeH, 12 * scaleRef);
    ctx.fill();
    ctx.fillStyle = '#070B14';
    ctx.font = `700 ${Math.round(28 * scaleRef)}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.discountBadge.trim(), bx + badgeW / 2, by + badgeH / 2, badgeW - 14);
    ctx.restore();
  }

  // Product info card below photo
  const infoY = cardY + cardH + 40 * scaleRef;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (config.productName?.trim()) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(42 * scaleRef)}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(config.productName.trim(), width / 2, infoY, width * 0.86);
  }

  const priceLineY = infoY + 58 * scaleRef;
  if (config.price?.trim() || config.mrp?.trim()) {
    ctx.font = `700 ${Math.round(46 * scaleRef)}px "JetBrains Mono", monospace`;
    const priceText = config.price?.trim() || '';
    ctx.fillStyle = config.accentColor || '#FDE68A';
    const priceOffset = config.mrp?.trim() ? -70 * scaleRef : 0;
    ctx.fillText(priceText, width / 2 + priceOffset, priceLineY);
    if (config.mrp?.trim()) {
      ctx.font = `500 ${Math.round(30 * scaleRef)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      const mrpX = width / 2 + 88 * scaleRef;
      ctx.fillText(config.mrp.trim(), mrpX, priceLineY);
      const mrpW = ctx.measureText(config.mrp.trim()).width;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
      ctx.lineWidth = Math.max(2, 3 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(mrpX - mrpW / 2 - 4, priceLineY);
      ctx.lineTo(mrpX + mrpW / 2 + 4, priceLineY);
      ctx.stroke();
    }
  }

  if (config.offerText?.trim()) {
    ctx.fillStyle = '#FEF3C7';
    ctx.font = `500 ${Math.round(26 * scaleRef)}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(config.offerText.trim(), width / 2, priceLineY + 52 * scaleRef, width * 0.86);
  }

  // Animated CTA Badge + Keyword Pills
  if (config.ctaEnabled && config.ctaText?.trim()) {
    const ctaY = height * 0.81;
    const pulse =
      config.ctaAnimation === 'pulse'
        ? 1 + Math.sin(timeSec * 5.2) * 0.04
        : 1;
    const slideOffset =
      config.ctaAnimation === 'slide'
        ? Math.sin(timeSec * 2.5) * 10 * scaleRef
        : 0;
    ctx.save();
    ctx.translate(width / 2, ctaY + slideOffset);
    ctx.scale(pulse, pulse);
    const ctaW = Math.min(width * 0.84, 580 * scaleRef);
    const ctaH = 74 * scaleRef;
    if (config.ctaAnimation === 'glow') {
      ctx.shadowColor = config.badgeColor || '#F59E0B';
      ctx.shadowBlur = (18 + Math.sin(timeSec * 4) * 8) * scaleRef;
    }
    ctx.fillStyle = config.badgeColor || '#F59E0B';
    ctx.beginPath();
    drawRoundedRectPath(ctx, -ctaW / 2, -ctaH / 2, ctaW, ctaH, ctaH / 2);
    ctx.fill();
    ctx.fillStyle = '#070B14';
    ctx.font = `700 ${Math.round(32 * scaleRef)}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(config.ctaText.trim(), 0, 0, ctaW - 24);
    ctx.restore();

    const keywords = (config.ctaKeywords ?? []).filter((k) => k.trim()).slice(0, 4);
    if (keywords.length > 0) {
      const pillY = ctaY + 66 * scaleRef;
      const pillGap = 16 * scaleRef;
      const pillH = 42 * scaleRef;
      const pillW = 112 * scaleRef;
      const totalW = keywords.length * pillW + (keywords.length - 1) * pillGap;
      keywords.forEach((kw, idx) => {
        const px = width / 2 - totalW / 2 + idx * (pillW + pillGap);
        ctx.fillStyle = 'rgba(7, 11, 20, 0.78)';
        ctx.beginPath();
        drawRoundedRectPath(ctx, px, pillY - pillH / 2, pillW, pillH, 10 * scaleRef);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(config.accentColor || '#FDE68A', 0.7);
        ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
        ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.font = `700 ${Math.round(22 * scaleRef)}px "JetBrains Mono", monospace`;
        ctx.fillText(kw.trim().toUpperCase(), px + pillW / 2, pillY, pillW - 10);
      });
    }
  }

  ctx.restore();
}

export function renderSafeZoneGuides(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  scaleRef: number,
): void {
  if (height <= width) return; // Portrait 9:16 Reels safe zones
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.setLineDash([8 * scaleRef, 8 * scaleRef]);
  ctx.lineWidth = Math.max(1, 2 * scaleRef);
  const top = height * 0.1;
  const bottom = height * 0.15;
  const right = width * 0.14;
  ctx.strokeRect(24 * scaleRef, top, width - right - 24 * scaleRef, height - top - bottom);
  ctx.restore();
}
