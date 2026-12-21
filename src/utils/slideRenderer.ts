import type {
  HotSlideTemplate,
  SlideItem,
  SlideShowConfig,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';
import {
  applySlideTransition,
  computeSlideMotion,
  renderAnimatedTextLayer,
} from './slideAnimations';
import { createSlideShowFromTemplate } from './slideUtils';

export type SlideMediaElement =
  | HTMLImageElement
  | HTMLCanvasElement
  | OffscreenCanvas
  | HTMLVideoElement
  | null;

export interface ActiveSlideInfo {
  activeIndex: number;
  outgoingIndex: number | null;
  slide: SlideItem;
  outgoingSlide: SlideItem | null;
  slideRelSec: number;
  slideProgress: number; // 0..1
  transitionProgress: number; // 0..1 (1 when not transitioning)
  isTransitioning: boolean;
}

export function findActiveSlide(
  config: SlideShowConfig,
  timeSec: number,
): ActiveSlideInfo | null {
  const slides = config.slides;
  if (!Array.isArray(slides) || slides.length === 0) return null;

  const totalDur = slides.reduce((sum, s) => sum + Math.max(0.8, Number(s.duration) || 3), 0);
  if (totalDur <= 0) return null;

  const t = ((Math.max(0, timeSec) % totalDur) + totalDur) % totalDur;
  let cursor = 0;
  for (let i = 0; i < slides.length; i++) {
    const dur = Math.max(0.8, Number(slides[i].duration) || 3);
    if (t < cursor + dur || i === slides.length - 1) {
      const rel = Math.max(0, t - cursor);
      const transDur = Math.min(dur * 0.45, Math.max(0.2, slides[i].transitionDuration || 0.55));
      const isTransitioning = slides.length > 1 && rel < transDur && (i > 0 || timeSec >= totalDur * 0.99);
      const outgoingIndex = isTransitioning ? (i - 1 + slides.length) % slides.length : null;
      return {
        activeIndex: i,
        outgoingIndex,
        slide: slides[i],
        outgoingSlide: outgoingIndex !== null ? slides[outgoingIndex] : null,
        slideRelSec: rel,
        slideProgress: Math.max(0, Math.min(1, rel / dur)),
        transitionProgress: isTransitioning ? Math.max(0, Math.min(1, rel / transDur)) : 1,
        isTransitioning,
      };
    }
    cursor += dur;
  }
  return null;
}

function getMediaDims(media: SlideMediaElement): { w: number; h: number; ready: boolean } {
  if (!media) return { w: 0, h: 0, ready: false };
  if (typeof HTMLImageElement !== 'undefined' && media instanceof HTMLImageElement) {
    return { w: media.naturalWidth, h: media.naturalHeight, ready: media.complete && media.naturalWidth > 0 };
  }
  if (typeof HTMLVideoElement !== 'undefined' && media instanceof HTMLVideoElement) {
    return { w: media.videoWidth, h: media.videoHeight, ready: media.readyState >= 2 && media.videoWidth > 0 };
  }
  const c = media as HTMLCanvasElement | OffscreenCanvas;
  return { w: c.width, h: c.height, ready: c.width > 0 && c.height > 0 };
}

function drawRoundedRectSafe(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const sr = Math.max(0, Math.min(r, w / 2, h / 2));
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, sr);
    return;
  }
  ctx.moveTo(x + sr, y);
  ctx.lineTo(x + w - sr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + sr);
  ctx.lineTo(x + w, y + h - sr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - sr, y + h);
  ctx.lineTo(x + sr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - sr);
  ctx.lineTo(x, y + sr);
  ctx.quadraticCurveTo(x, y, x + sr, y);
  ctx.closePath();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

/**
 * Draws a rich procedural placeholder artwork when user hasn't replaced a slide photo yet,
 * tailored to the palette & seed index so every template looks crisp right out of the box.
 */
function drawMediaSlot(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  media: SlideMediaElement,
  slide: SlideItem,
  palette: [string, string, string],
  slotSeed: number,
  motionProgress: number,
  scaleRef: number,
  bass: number,
): void {
  const [bg, accent, fg] = palette;
  const dims = getMediaDims(media);

  ctx.save();
  ctx.beginPath();
  drawRoundedRectSafe(ctx, x, y, w, h, radius);
  ctx.clip();

  if (dims.ready && media) {
    const mot = computeSlideMotion(slide.motion, motionProgress, scaleRef, bass);
    const fitScale =
      slide.fit === 'contain'
        ? Math.min(w / dims.w, h / dims.h)
        : Math.max(w / dims.w, h / dims.h);
    const dw = dims.w * fitScale * mot.zoom;
    const dh = dims.h * fitScale * mot.zoom;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const offsetX = ((slide.cropX || 0) / 100) * w * 0.45 + mot.panX;
    const offsetY = ((slide.cropY || 0) / 100) * h * 0.45 + mot.panY;

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.translate(cx + offsetX, cy + offsetY);
    const rotRad = ((slide.rotation || 0) * Math.PI) / 180 + mot.rotRad;
    if (Math.abs(rotRad) > 0.001) ctx.rotate(rotRad);
    ctx.drawImage(media as CanvasImageSource, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  } else {
    // Rich atmospheric artistic backdrop for unreplaced template slots
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, bg);
    g.addColorStop(0.55, hexToRgba(accent, 0.42 + (slotSeed % 3) * 0.08));
    g.addColorStop(1, '#070B14');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    const orbX = x + w * (0.25 + ((slotSeed * 0.31) % 0.5));
    const orbY = y + h * (0.28 + ((slotSeed * 0.23) % 0.42));
    const orbR = Math.max(w, h) * (0.48 + Math.sin(motionProgress * Math.PI) * 0.06);
    const rg = ctx.createRadialGradient(orbX, orbY, 6, orbX, orbY, orbR);
    rg.addColorStop(0, hexToRgba(accent, 0.55));
    rg.addColorStop(0.6, hexToRgba(fg, 0.1));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x, y, w, h);

    // Subtle geometric horizon silhouette so slot feels photographic & editorial
    ctx.fillStyle = hexToRgba('#070B14', 0.28);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + h * (0.68 - (slotSeed % 2) * 0.08));
    ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.52, x + w, y + h * (0.72 + (slotSeed % 3) * 0.04));
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Subtle dashed frame prompt inside empty slot
    ctx.strokeStyle = hexToRgba(fg, 0.16);
    ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
    ctx.setLineDash([6 * scaleRef, 6 * scaleRef]);
    ctx.strokeRect(x + 12 * scaleRef, y + 12 * scaleRef, Math.max(20, w - 24 * scaleRef), Math.max(20, h - 24 * scaleRef));
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawBadgePill(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  bgColor: string,
  textColor: string,
  scaleRef: number,
  angle = 0,
): void {
  if (!label.trim()) return;
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  ctx.font = `800 ${Math.round(22 * scaleRef)}px "Outfit", "Noto Sans Devanagari", sans-serif`;
  const tw = ctx.measureText(label).width;
  const bw = tw + 30 * scaleRef;
  const bh = 42 * scaleRef;
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  drawRoundedRectSafe(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

function renderSingleSlideScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: SlideShowConfig,
  slideIdx: number,
  slideMedia: SlideMediaElement[],
  slideRelSec: number,
  motionProgress: number,
  scaleRef: number,
  analysis: AudioAnalysisFrame,
): void {
  const slide = config.slides[slideIdx];
  if (!slide) return;
  const [bg, accent, fg] = config.palette;
  const bass = config.beatSync ? analysis.bass : 0;
  const mediaPrimary = slideMedia[slideIdx] ?? null;
  const mediaSecond = slideMedia[(slideIdx + 1) % Math.max(1, config.slides.length)] ?? mediaPrimary;
  const mediaThird = slideMedia[(slideIdx + 2) % Math.max(1, config.slides.length)] ?? mediaPrimary;
  const mediaFourth = slideMedia[(slideIdx + 3) % Math.max(1, config.slides.length)] ?? mediaPrimary;

  // Base Canvas Backdrop
  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, bg);
  baseGrad.addColorStop(1, '#070B14');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  const layout = config.layoutPreset;

  // DISTINCT ORIGINAL LAYOUT COMPOSITIONS
  if (layout === 'fashion-sale-poster') {
    // Editorial full-bleed photo with bold angled discount badge & left poster scrim
    drawMediaSlot(ctx, width * 0.06, height * 0.08, width * 0.88, height * 0.72, 18 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 1, motionProgress, scaleRef, bass);
    const scrim = ctx.createLinearGradient(0, height * 0.48, 0, height);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, hexToRgba(bg, 0.92));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, 5 * scaleRef);
    ctx.strokeRect(width * 0.06, height * 0.08, width * 0.88, height * 0.72);
    if (config.badgeText) {
      drawBadgePill(ctx, config.badgeText, width * 0.72, height * 0.14, accent, '#FFFFFF', scaleRef, 0.08);
    }
    if (config.stickerLabel) {
      drawBadgePill(ctx, config.stickerLabel, width * 0.25, height * 0.89, '#FFFFFF', '#070B14', scaleRef);
    }
  } else if (layout === 'new-collection') {
    // Centered portrait card inside golden double hairline frame
    const padX = width * 0.11;
    const padY = height * 0.11;
    drawMediaSlot(ctx, padX, padY, width - padX * 2, height * 0.58, 12 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 2, motionProgress, scaleRef, bass);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.5, 2.5 * scaleRef);
    ctx.strokeRect(padX - 10 * scaleRef, padY - 10 * scaleRef, width - padX * 2 + 20 * scaleRef, height - padY * 2 + 20 * scaleRef);
    ctx.strokeStyle = hexToRgba(accent, 0.45);
    ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
    ctx.strokeRect(padX + 10 * scaleRef, padY + 10 * scaleRef, width - padX * 2 - 20 * scaleRef, height - padY * 2 - 20 * scaleRef);
    if (config.badgeText) {
      drawBadgePill(ctx, config.badgeText, width / 2, height * 0.08, accent, '#070B14', scaleRef);
    }
  } else if (layout === 'travel-vlog') {
    // Full-screen scenic canvas + top location pin bar + bottom gradient readability veil
    drawMediaSlot(ctx, 0, 0, width, height, 0, mediaPrimary, slide, config.palette, slideIdx + 3, motionProgress, scaleRef, bass);
    const veil = ctx.createLinearGradient(0, height * 0.45, 0, height);
    veil.addColorStop(0, 'rgba(0,0,0,0)');
    veil.addColorStop(1, 'rgba(4, 10, 20, 0.85)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
    if (config.locationLabel) {
      drawBadgePill(ctx, `⌖ ${config.locationLabel}`, width / 2, height * 0.1, 'rgba(7,11,20,0.72)', accent, scaleRef);
    }
    if (config.dateLabel) {
      drawBadgePill(ctx, config.dateLabel, width / 2, height * 0.89, hexToRgba(accent, 0.9), '#070B14', scaleRef);
    }
  } else if (layout === 'travel-adventure' || layout === 'collage-grid-3') {
    // Dynamic 3-photo collage + dashed route line
    drawMediaSlot(ctx, width * 0.05, height * 0.08, width * 0.54, height * 0.42, 16 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 1, motionProgress, scaleRef, bass);
    drawMediaSlot(ctx, width * 0.62, height * 0.14, width * 0.33, height * 0.28, 14 * scaleRef, mediaSecond, slide, config.palette, slideIdx + 2, motionProgress, scaleRef, bass);
    drawMediaSlot(ctx, width * 0.32, height * 0.46, width * 0.62, height * 0.22, 14 * scaleRef, mediaThird, slide, config.palette, slideIdx + 3, motionProgress, scaleRef, bass);
    if (layout === 'travel-adventure') {
      ctx.save();
      ctx.strokeStyle = hexToRgba(accent, 0.78);
      ctx.setLineDash([8 * scaleRef, 8 * scaleRef]);
      ctx.lineWidth = Math.max(2, 3 * scaleRef);
      ctx.beginPath();
      ctx.moveTo(width * 0.18, height * 0.56);
      ctx.quadraticCurveTo(width * 0.35, height * 0.4, width * 0.75, height * 0.44);
      ctx.stroke();
      ctx.restore();
    }
    if (config.locationLabel) {
      drawBadgePill(ctx, config.locationLabel, width * 0.74, height * 0.09, accent, '#070B14', scaleRef);
    }
  } else if (layout === 'pet-diary' || layout === 'polaroid-stack') {
    // Tilted polaroid white frame stack with soft shadow
    ctx.save();
    ctx.translate(width * 0.5, height * 0.42);
    ctx.rotate(-0.05 + Math.sin(motionProgress * Math.PI) * 0.02);
    const pw = width * 0.76;
    const ph = height * 0.52;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 24 * scaleRef;
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    drawRoundedRectSafe(ctx, -pw / 2, -ph / 2, pw, ph, 14 * scaleRef);
    ctx.fill();
    ctx.shadowBlur = 0;
    drawMediaSlot(ctx, -pw / 2 + 18 * scaleRef, -ph / 2 + 18 * scaleRef, pw - 36 * scaleRef, ph - 88 * scaleRef, 8 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 4, motionProgress, scaleRef, bass);
    ctx.restore();
    if (config.stickerLabel) {
      drawBadgePill(ctx, config.stickerLabel, width * 0.74, height * 0.16, accent, '#070B14', scaleRef, 0.12);
    }
  } else if (layout === 'graffiti-vlog' || layout === 'comic-funny') {
    // Angled street paint splashes behind bold framed photo
    ctx.save();
    ctx.fillStyle = hexToRgba(accent, 0.25);
    ctx.beginPath();
    ctx.arc(width * 0.18, height * 0.18, width * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexToRgba('#F43F5E', 0.22);
    ctx.beginPath();
    ctx.arc(width * 0.84, height * 0.76, width * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawMediaSlot(ctx, width * 0.07, height * 0.12, width * 0.86, height * 0.56, 20 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 5, motionProgress, scaleRef, bass);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(3, 6 * scaleRef);
    ctx.beginPath();
    drawRoundedRectSafe(ctx, width * 0.07, height * 0.12, width * 0.86, height * 0.56, 20 * scaleRef);
    ctx.stroke();
    if (config.stickerLabel) {
      drawBadgePill(ctx, config.stickerLabel, width * 0.26, height * 0.11, accent, '#070B14', scaleRef, -0.09);
    }
  } else if (layout === 'picnic-story' || layout === 'collage-grid-2') {
    // Warm stacked dual collage with tape accents
    drawMediaSlot(ctx, width * 0.07, height * 0.09, width * 0.86, height * 0.3, 18 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 1, motionProgress, scaleRef, bass);
    drawMediaSlot(ctx, width * 0.07, height * 0.41, width * 0.86, height * 0.26, 18 * scaleRef, mediaSecond, slide, config.palette, slideIdx + 2, motionProgress, scaleRef, bass);
    if (config.dateLabel) {
      drawBadgePill(ctx, config.dateLabel, width / 2, height * 0.06, accent, '#070B14', scaleRef);
    }
  } else if (layout === 'collage-grid-4') {
    // 2x2 Grid collage
    const gap = 14 * scaleRef;
    const cw = (width * 0.88 - gap) / 2;
    const ch = height * 0.26;
    const sx = width * 0.06;
    const sy = height * 0.1;
    drawMediaSlot(ctx, sx, sy, cw, ch, 14 * scaleRef, mediaPrimary, slide, config.palette, 1, motionProgress, scaleRef, bass);
    drawMediaSlot(ctx, sx + cw + gap, sy, cw, ch, 14 * scaleRef, mediaSecond, slide, config.palette, 2, motionProgress, scaleRef, bass);
    drawMediaSlot(ctx, sx, sy + ch + gap, cw, ch, 14 * scaleRef, mediaThird, slide, config.palette, 3, motionProgress, scaleRef, bass);
    drawMediaSlot(ctx, sx + cw + gap, sy + ch + gap, cw, ch, 14 * scaleRef, mediaFourth, slide, config.palette, 4, motionProgress, scaleRef, bass);
    if (config.badgeText) {
      drawBadgePill(ctx, config.badgeText, width / 2, sy + ch + gap / 2, accent, '#070B14', scaleRef);
    }
  } else if (layout === 'summer-music' || layout === 'neon-beats') {
    // Centered circular/arch music frame with radiating beat rings
    const cx = width / 2;
    const cy = height * 0.4;
    const r = Math.min(width, height) * (0.34 + bass * 0.035);
    ctx.strokeStyle = hexToRgba(accent, 0.42);
    ctx.lineWidth = Math.max(2, 4 * scaleRef);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 24 * scaleRef, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(accent, 0.22);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 48 * scaleRef, 0, Math.PI * 2);
    ctx.stroke();
    drawMediaSlot(ctx, cx - r, cy - r, r * 2, r * 2, r, mediaPrimary, slide, config.palette, slideIdx + 2, motionProgress, scaleRef, bass);
    // Beat mini-bars
    const barCount = 18;
    const barSpan = width * 0.62;
    const startX = (width - barSpan) / 2;
    for (let i = 0; i < barCount; i++) {
      const amp = 0.25 + ((analysis.frequencyData[i * 2] ?? 90) / 255) * 0.75;
      const bh = (12 + amp * 34) * scaleRef;
      ctx.fillStyle = hexToRgba(accent, 0.75);
      ctx.fillRect(startX + (i / barCount) * barSpan, height * 0.9 - bh, (barSpan / barCount) * 0.56, bh);
    }
  } else if (layout === 'minimalist-story') {
    // Clean gallery whitespace border + quiet centered typography
    drawMediaSlot(ctx, width * 0.1, height * 0.1, width * 0.8, height * 0.8, 6 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 3, motionProgress, scaleRef, bass);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.34)';
    ctx.fillRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    ctx.strokeStyle = hexToRgba(fg, 0.55);
    ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
    ctx.strokeRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    if (config.dateLabel) {
      drawBadgePill(ctx, config.dateLabel, width / 2, height * 0.16, 'rgba(0,0,0,0.45)', fg, scaleRef);
    }
  } else if (layout === 'memories-recap' || layout === 'film-strip') {
    // Authentic sprocket film strip bars left & right
    drawMediaSlot(ctx, width * 0.1, height * 0.08, width * 0.8, height * 0.58, 8 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 1, motionProgress, scaleRef, bass);
    ctx.fillStyle = hexToRgba(fg, 0.22);
    const holes = 12;
    for (let i = 0; i < holes; i++) {
      const hy = (i + 0.35) * (height / holes);
      ctx.fillRect(width * 0.025, hy, width * 0.042, 16 * scaleRef);
      ctx.fillRect(width * 0.933, hy, width * 0.042, 16 * scaleRef);
    }
    if (config.dateLabel) {
      drawBadgePill(ctx, config.dateLabel, width / 2, height * 0.89, hexToRgba(accent, 0.85), '#070B14', scaleRef);
    }
  } else if (layout === 'wedding-gold' || layout === 'birthday-frame' || layout === 'festival-spark') {
    // Ornate celebratory double gold arch frame
    const padX = width * 0.09;
    const padY = height * 0.1;
    drawMediaSlot(ctx, padX, padY, width - padX * 2, height * 0.58, (width - padX * 2) * 0.45, mediaPrimary, slide, config.palette, slideIdx + 2, motionProgress, scaleRef, bass);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2, 4 * scaleRef);
    ctx.beginPath();
    drawRoundedRectSafe(ctx, padX, padY, width - padX * 2, height * 0.58, (width - padX * 2) * 0.45);
    ctx.stroke();
    // Celebratory sparkles
    for (let i = 0; i < 16; i++) {
      const sx = (((i * 397) % 100) / 100) * width;
      const sy = (((i * 733) % 100) / 100) * height;
      const r = (2 + (i % 3) * 1.4) * scaleRef * (0.7 + 0.3 * Math.sin(motionProgress * Math.PI * 2 + i));
      ctx.fillStyle = hexToRgba(accent, 0.72);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (config.badgeText) {
      drawBadgePill(ctx, config.badgeText, width / 2, height * 0.07, accent, '#070B14', scaleRef);
    }
  } else if (layout === 'retro-ticket' || layout === 'daily-diary') {
    // Ticket / journal notched card border
    const tx = width * 0.08;
    const ty = height * 0.12;
    const tw = width * 0.84;
    const th = height * 0.74;
    ctx.fillStyle = '#F8F4EC';
    ctx.beginPath();
    drawRoundedRectSafe(ctx, tx, ty, tw, th, 16 * scaleRef);
    ctx.fill();
    drawMediaSlot(ctx, tx + 18 * scaleRef, ty + 20 * scaleRef, tw - 36 * scaleRef, th * 0.62, 10 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 3, motionProgress, scaleRef, bass);
    ctx.strokeStyle = hexToRgba(accent, 0.75);
    ctx.setLineDash([8 * scaleRef, 6 * scaleRef]);
    ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
    ctx.beginPath();
    ctx.moveTo(tx + 20 * scaleRef, ty + th * 0.67);
    ctx.lineTo(tx + tw - 20 * scaleRef, ty + th * 0.67);
    ctx.stroke();
    ctx.setLineDash([]);
    if (config.dateLabel) {
      drawBadgePill(ctx, config.dateLabel, width / 2, ty + 6 * scaleRef, accent, '#070B14', scaleRef);
    }
  } else if (layout === 'ai-cyber-card') {
    // Futuristic HUD corner brackets & grid lines
    drawMediaSlot(ctx, width * 0.08, height * 0.12, width * 0.84, height * 0.56, 12 * scaleRef, mediaPrimary, slide, config.palette, slideIdx + 1, motionProgress, scaleRef, bass);
    ctx.strokeStyle = hexToRgba(accent, 0.85);
    ctx.lineWidth = Math.max(2, 4 * scaleRef);
    const bl = 36 * scaleRef;
    const l = width * 0.06;
    const r = width * 0.94;
    const t = height * 0.1;
    const b = height * 0.7;
    ctx.beginPath();
    ctx.moveTo(l, t + bl); ctx.lineTo(l, t); ctx.lineTo(l + bl, t);
    ctx.moveTo(r - bl, t); ctx.lineTo(r, t); ctx.lineTo(r, t + bl);
    ctx.moveTo(l, b - bl); ctx.lineTo(l, b); ctx.lineTo(l + bl, b);
    ctx.moveTo(r - bl, b); ctx.lineTo(r, b); ctx.lineTo(r, b - bl);
    ctx.stroke();
    if (config.badgeText) {
      drawBadgePill(ctx, config.badgeText, width / 2, height * 0.07, accent, '#040D1A', scaleRef);
    }
  } else {
    // Magazine cover / Food menu / Split duotone / Thumbnail bold
    drawMediaSlot(ctx, 0, 0, width, height, 0, mediaPrimary, slide, config.palette, slideIdx + 1, motionProgress, scaleRef, bass);
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, hexToRgba(bg, 0.65));
    scrim.addColorStop(0.45, 'rgba(0,0,0,0.08)');
    scrim.addColorStop(1, hexToRgba(bg, 0.9));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
    if (config.badgeText) {
      drawBadgePill(ctx, config.badgeText, width / 2, height * 0.09, accent, '#070B14', scaleRef);
    }
    if (config.stickerLabel) {
      drawBadgePill(ctx, config.stickerLabel, width / 2, height * 0.89, '#FFFFFF', '#070B14', scaleRef);
    }
  }

  // Render every editable text layer on this slide with its own animation preset!
  for (const layer of slide.textLayers) {
    renderAnimatedTextLayer(ctx, width, height, layer, slideRelSec, scaleRef);
  }
}

export function renderOriginalSlideLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: SlideShowConfig,
  slideMedia: SlideMediaElement[],
  timeSec: number,
  scaleRef: number,
  analysis: AudioAnalysisFrame,
): void {
  const active = findActiveSlide(config, timeSec);
  if (!active) return;

  if (active.isTransitioning && active.outgoingIndex !== null && active.outgoingSlide) {
    const outIdx = active.outgoingIndex;
    const outDur = Math.max(0.8, active.outgoingSlide.duration || 3);
    applySlideTransition(
      ctx,
      width,
      height,
      active.slide.transition,
      active.transitionProgress,
      scaleRef,
      () =>
        renderSingleSlideScene(
          ctx,
          width,
          height,
          config,
          outIdx,
          slideMedia,
          outDur * 0.92,
          0.95,
          scaleRef,
          analysis,
        ),
      () =>
        renderSingleSlideScene(
          ctx,
          width,
          height,
          config,
          active.activeIndex,
          slideMedia,
          active.slideRelSec,
          active.slideProgress,
          scaleRef,
          analysis,
        ),
      config.palette[1],
    );
    return;
  }

  renderSingleSlideScene(
    ctx,
    width,
    height,
    config,
    active.activeIndex,
    slideMedia,
    active.slideRelSec,
    active.slideProgress,
    scaleRef,
    analysis,
  );
}

/**
 * Draws a live animated card preview for any HotSlideTemplate in the gallery.
 */
export function renderHotTemplateCardCanvas(
  canvas: HTMLCanvasElement,
  template: HotSlideTemplate,
  timeSec: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const config = createSlideShowFromTemplate(template);
  const scaleRef = Math.min(canvas.width, canvas.height) / 1080;
  const fakeAnalysis: AudioAnalysisFrame = {
    rms: 0.45,
    bass: 0.45 + 0.25 * Math.sin(timeSec * 5),
    mid: 0.4,
    treble: 0.35,
    frequencyData: new Uint8Array(64).map((_, i) => 90 + Math.round(90 * Math.sin(timeSec * 4 + i * 0.35))),
    timeDomainData: new Uint8Array(64).fill(128),
  };
  renderOriginalSlideLayout(ctx, canvas.width, canvas.height, config, [], timeSec, scaleRef, fakeAnalysis);
}
