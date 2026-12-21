import type {
  SlideMediaMotion,
  SlideTextLayer,
  SlideTransitionId,
  StudioFontFamily,
  TextSlideAnimationId,
} from '../types/studio';
import { evaluateEasing } from './easing';

export interface TextAnimationOption {
  id: TextSlideAnimationId;
  label: string;
}

export const TEXT_SLIDE_ANIMATION_OPTIONS: TextAnimationOption[] = [
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'smooth-reveal', label: 'Smooth Reveal' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'word-by-word', label: 'Word-by-Word' },
  { id: 'letter-by-letter', label: 'Letter-by-Letter' },
  { id: 'kinetic', label: 'Kinetic Typography' },
  { id: 'flip-3d', label: '3D Text Flip' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'bounce', label: 'Text Bounce' },
  { id: 'mask-reveal', label: 'Mask Reveal' },
  { id: 'split-text', label: 'Split Text' },
  { id: 'rotating', label: 'Rotating Text' },
  { id: 'floating', label: 'Floating Text' },
  { id: 'glitch', label: 'Glitch Text' },
  { id: 'neon-reveal', label: 'Neon Reveal' },
  { id: 'golden-shine', label: 'Golden Shine' },
  { id: 'liquid-reveal', label: 'Liquid Reveal' },
  { id: 'outline-to-fill', label: 'Outline-to-Fill' },
  { id: 'motion-blur', label: 'Text Motion Blur' },
];

export interface SlideTransitionOption {
  id: SlideTransitionId;
  label: string;
}

export const SLIDE_TRANSITION_OPTIONS: SlideTransitionOption[] = [
  { id: 'smooth-slide', label: 'Smooth Slide' },
  { id: 'cube-3d', label: '3D Cube' },
  { id: 'spin', label: 'Spin' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'swipe-reveal', label: 'Swipe Reveal' },
  { id: 'film-burn', label: 'Film Burn' },
  { id: 'light-leak', label: 'Light Leak' },
  { id: 'flash', label: 'Flash (Soft)' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'blur', label: 'Blur' },
  { id: 'mask-reveal', label: 'Mask Reveal' },
  { id: 'camera-push', label: 'Camera Push' },
  { id: 'parallax', label: 'Parallax' },
  { id: 'split-screen', label: 'Split Screen' },
  { id: 'shape-wipe', label: 'Shape Wipe' },
  { id: 'motion-blur', label: 'Motion Blur' },
];

function resolveFont(family: StudioFontFamily | string): string {
  if (family === 'Georgia') return 'Georgia, "Noto Sans Devanagari", serif';
  if (family === 'Noto Sans Devanagari') {
    return '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  }
  return `"${family}", "Noto Sans Devanagari", sans-serif`;
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter('hi', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

export function computeSlideMotion(
  motion: SlideMediaMotion,
  progress: number,
  scaleRef: number,
  bass = 0,
): { zoom: number; panX: number; panY: number; rotRad: number } {
  const p = Math.max(0, Math.min(1, progress));
  const smooth = evaluateEasing('ease-in-out', p);
  const b = bass * 0.025;
  switch (motion) {
    case 'zoom-in':
      return { zoom: 1 + smooth * 0.14 + b, panX: 0, panY: 0, rotRad: 0 };
    case 'zoom-out':
      return { zoom: 1.16 - smooth * 0.14 + b, panX: 0, panY: 0, rotRad: 0 };
    case 'pan-left':
      return { zoom: 1.14 + b, panX: (0.5 - smooth) * 48 * scaleRef, panY: 0, rotRad: 0 };
    case 'pan-right':
      return { zoom: 1.14 + b, panX: (smooth - 0.5) * 48 * scaleRef, panY: 0, rotRad: 0 };
    case 'rotate':
      return { zoom: 1.16 + b, panX: 0, panY: 0, rotRad: (smooth - 0.5) * 0.09 };
    case 'parallax':
      return {
        zoom: 1.12 + b,
        panX: Math.sin(p * Math.PI * 2) * 28 * scaleRef,
        panY: Math.cos(p * Math.PI * 2) * 18 * scaleRef,
        rotRad: Math.sin(p * Math.PI) * 0.015,
      };
    case 'ken-burns':
      return {
        zoom: 1.04 + smooth * 0.12 + b,
        panX: (smooth - 0.5) * 28 * scaleRef,
        panY: (0.5 - smooth) * 18 * scaleRef,
        rotRad: 0,
      };
    case 'none':
    default:
      return { zoom: 1 + b * 0.4, panX: 0, panY: 0, rotRad: 0 };
  }
}

export function renderAnimatedTextLayer(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  layer: SlideTextLayer,
  slideRelSec: number,
  scaleRef: number,
): void {
  const rawText = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  if (!rawText.trim()) return;
  if (slideRelSec < layer.startTime || slideRelSec > layer.endTime) return;

  const span = Math.max(0.2, layer.endTime - layer.startTime);
  const rel = Math.max(0, slideRelSec - layer.startTime);
  const speed = Math.max(0.3, Math.min(2.5, layer.speed || 1));
  const inDur = Math.max(0.25, Math.min(0.95 / speed, span * 0.45));
  const outDur = Math.max(0.2, Math.min(0.45, span * 0.25));
  const pIn = Math.max(0, Math.min(1, rel / inDur));
  const pOut = Math.max(0, Math.min(1, (layer.endTime - slideRelSec) / outDur));
  const eOut = evaluateEasing('ease-out', pIn);
  const eBounce = evaluateEasing('bounce', pIn);
  const eSpring = evaluateEasing('spring', pIn);

  const fontSize = Math.round(56 * scaleRef * Math.max(0.5, Math.min(2.2, layer.fontSize || 1)));
  const fontFace = resolveFont(layer.fontFamily);
  const baseX =
    layer.align === 'left'
      ? Math.max(width * 0.08, (layer.positionX / 100) * width - width * 0.34)
      : layer.align === 'right'
        ? Math.min(width * 0.92, (layer.positionX / 100) * width + width * 0.34)
        : (layer.positionX / 100) * width;
  const baseY = (layer.positionY / 100) * height;
  const maxW = width * 0.84;

  let tx = 0;
  let ty = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let alpha = Math.max(0, Math.min(1, layer.opacity * Math.min(1, pIn * 1.4) * pOut));
  let display = rawText;
  let clipMask: number | null = null;
  let blurPx = 0;
  let splitGap = 0;
  let useOutlineOnly = false;
  let drawShine = false;
  let drawNeon = false;
  let drawGlitch = false;

  switch (layer.animation) {
    case 'slide-left':
      tx = (1 - eOut) * width * 0.32;
      break;
    case 'slide-right':
      tx = -(1 - eOut) * width * 0.32;
      break;
    case 'slide-up':
      ty = (1 - eOut) * 68 * scaleRef;
      break;
    case 'slide-down':
      ty = -(1 - eOut) * 68 * scaleRef;
      break;
    case 'smooth-reveal':
      ty = (1 - eOut) * 20 * scaleRef;
      break;
    case 'typewriter': {
      const chars = splitGraphemes(rawText);
      const count = Math.max(1, Math.floor(Math.min(1, rel / Math.max(0.5, span * 0.65 / speed)) * chars.length));
      display = chars.slice(0, count).join('');
      alpha = layer.opacity * pOut;
      break;
    }
    case 'word-by-word': {
      const words = rawText.split(/\s+/).filter(Boolean);
      const count = Math.max(1, Math.floor(Math.min(1, rel / Math.max(0.5, span * 0.65 / speed)) * words.length));
      display = words.slice(0, count).join(' ');
      ty = (1 - eOut) * 14 * scaleRef;
      alpha = layer.opacity * pOut;
      break;
    }
    case 'letter-by-letter': {
      const chars = splitGraphemes(rawText);
      const count = Math.max(1, Math.floor(Math.min(1, rel / Math.max(0.45, span * 0.55 / speed)) * chars.length));
      display = chars.slice(0, count).join('');
      sx = 0.92 + 0.08 * eOut;
      alpha = layer.opacity * pOut;
      break;
    }
    case 'kinetic':
      sx = 0.8 + eSpring * 0.24 + Math.sin(rel * 4 * speed) * 0.025;
      sy = 1.15 - eOut * 0.15;
      ty = Math.sin(rel * 3.5 * speed) * 5 * scaleRef;
      break;
    case 'flip-3d':
      sy = Math.max(0.06, Math.abs(Math.sin((eOut * Math.PI) / 2)));
      break;
    case 'zoom-in':
      sx = 0.55 + eOut * 0.45;
      sy = sx;
      break;
    case 'zoom-out':
      sx = 1.48 - eOut * 0.48;
      sy = sx;
      break;
    case 'bounce':
      ty = -(1 - eBounce) * 76 * scaleRef;
      break;
    case 'mask-reveal':
      clipMask = eOut;
      break;
    case 'split-text':
      splitGap = (1 - eOut) * 32 * scaleRef;
      break;
    case 'rotating':
      rot = (1 - eOut) * -0.22;
      sx = 0.82 + eOut * 0.18;
      sy = sx;
      break;
    case 'floating':
      ty = Math.sin(rel * 2.2 * speed) * 10 * scaleRef;
      tx = Math.cos(rel * 1.4 * speed) * 5 * scaleRef;
      break;
    case 'glitch':
      drawGlitch = true;
      break;
    case 'neon-reveal':
      drawNeon = true;
      break;
    case 'golden-shine':
      drawShine = true;
      break;
    case 'liquid-reveal':
      clipMask = evaluateEasing('ease-in-out', pIn);
      ty = Math.sin(rel * 3.2 * speed) * 4 * scaleRef;
      break;
    case 'outline-to-fill':
      useOutlineOnly = pIn < 0.65;
      break;
    case 'motion-blur':
      tx = (1 - eOut) * width * 0.25;
      blurPx = (1 - eOut) * 7;
      break;
    default:
      break;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(baseX + tx, baseY + ty);
  if (Math.abs(rot) > 0.001) ctx.rotate(rot);
  ctx.scale(sx, sy);

  if (blurPx > 0.3 && 'filter' in ctx) {
    (ctx as CanvasRenderingContext2D).filter = `blur(${blurPx.toFixed(1)}px)`;
  }

  ctx.font = `${layer.bold !== false ? 800 : 500} ${fontSize}px ${fontFace}`;
  ctx.textAlign = layer.align;
  ctx.textBaseline = 'middle';

  const lines = display.split('\n').slice(0, 3);
  const lh = fontSize * 1.24;
  const totalH = lines.length * lh;

  if (clipMask !== null) {
    ctx.beginPath();
    ctx.rect(-width * 0.5, -totalH, width * clipMask, totalH * 2);
    ctx.clip();
  }

  if (drawNeon) {
    ctx.shadowColor = layer.accentColor || '#38BDF8';
    ctx.shadowBlur = (22 + Math.sin(rel * 5) * 6) * scaleRef;
  } else if (layer.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.82)';
    ctx.shadowBlur = 16 * scaleRef;
  }

  lines.forEach((line, idx) => {
    const ly = -totalH / 2 + lh / 2 + idx * lh;

    if (drawGlitch) {
      const jitter = Math.sin(rel * 38) * (1 - pIn * 0.65) * 7 * scaleRef;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.fillText(line, -jitter, ly, maxW);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.72)';
      ctx.fillText(line, jitter, ly, maxW);
    }

    if (splitGap > 0.5 && line.length > 2) {
      const mid = Math.ceil(line.length / 2);
      const left = line.slice(0, mid);
      const right = line.slice(mid);
      ctx.fillStyle = layer.color || '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.fillText(left, -splitGap, ly, maxW * 0.48);
      ctx.textAlign = 'left';
      ctx.fillText(right, splitGap, ly, maxW * 0.48);
      ctx.textAlign = layer.align;
      return;
    }

    if (layer.outline || useOutlineOnly) {
      ctx.strokeStyle = useOutlineOnly ? layer.accentColor || layer.color : 'rgba(5, 8, 16, 0.9)';
      ctx.lineWidth = Math.max(2, (useOutlineOnly ? 3.5 : 5.5) * scaleRef);
      ctx.strokeText(line, 0, ly, maxW);
    }

    if (!useOutlineOnly) {
      if (drawShine) {
        const shinePos = ((rel * 0.85 * speed) % 1.4) - 0.2;
        const grad = ctx.createLinearGradient(-width * 0.35, 0, width * 0.35, 0);
        grad.addColorStop(0, layer.color || '#F59E0B');
        grad.addColorStop(Math.max(0.05, Math.min(0.95, shinePos)), '#FFFBEB');
        grad.addColorStop(1, layer.accentColor || '#D97706');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = layer.color || '#FFFFFF';
      }
      ctx.fillText(line, 0, ly, maxW);
    }
  });

  ctx.restore();
}

export function applySlideTransition(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  transition: SlideTransitionId,
  rawProgress: number,
  scaleRef: number,
  drawOutgoing: () => void,
  drawIncoming: () => void,
  accentColor = '#F59E0B',
): void {
  const p = evaluateEasing('ease-in-out', Math.max(0, Math.min(1, rawProgress)));
  const inv = 1 - p;

  if (p <= 0.005) {
    drawOutgoing();
    return;
  }
  if (p >= 0.995) {
    drawIncoming();
    return;
  }

  switch (transition) {
    case 'smooth-slide': {
      ctx.save();
      ctx.translate(-width * p, 0);
      drawOutgoing();
      ctx.restore();
      ctx.save();
      ctx.translate(width * inv, 0);
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'cube-3d': {
      // Simulated perspective horizontal cube fold
      ctx.save();
      ctx.translate(0, height / 2);
      ctx.scale(Math.max(0.04, inv), 1 - p * 0.14);
      ctx.translate(0, -height / 2);
      ctx.globalAlpha = 0.35 + inv * 0.65;
      drawOutgoing();
      ctx.restore();

      ctx.save();
      ctx.translate(width * inv, height / 2);
      ctx.scale(Math.max(0.04, p), 1 - inv * 0.14);
      ctx.translate(0, -height / 2);
      ctx.globalAlpha = 0.35 + p * 0.65;
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'spin': {
      ctx.save();
      ctx.globalAlpha = inv;
      ctx.translate(width / 2, height / 2);
      ctx.rotate(p * Math.PI * 0.65);
      ctx.scale(1 - p * 0.35, 1 - p * 0.35);
      ctx.translate(-width / 2, -height / 2);
      drawOutgoing();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = p;
      ctx.translate(width / 2, height / 2);
      ctx.rotate(-inv * Math.PI * 0.65);
      ctx.scale(0.65 + p * 0.35, 0.65 + p * 0.35);
      ctx.translate(-width / 2, -height / 2);
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'zoom':
    case 'camera-push': {
      const outScale = transition === 'camera-push' ? 1 + p * 0.55 : 1 + p * 0.32;
      ctx.save();
      ctx.globalAlpha = inv;
      ctx.translate(width / 2, height / 2);
      ctx.scale(outScale, outScale);
      ctx.translate(-width / 2, -height / 2);
      drawOutgoing();
      ctx.restore();

      const inScale = transition === 'camera-push' ? 0.68 + p * 0.32 : 0.8 + p * 0.2;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.translate(width / 2, height / 2);
      ctx.scale(inScale, inScale);
      ctx.translate(-width / 2, -height / 2);
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'swipe-reveal': {
      drawOutgoing();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width * p, height);
      ctx.clip();
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'split-screen': {
      drawOutgoing();
      const halfH = (height / 2) * p;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, halfH);
      ctx.rect(0, height - halfH, width, halfH);
      ctx.clip();
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'shape-wipe': {
      drawOutgoing();
      ctx.save();
      const maxR = Math.hypot(width, height) * 0.62;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Math.max(1, maxR * p), 0, Math.PI * 2);
      ctx.clip();
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'mask-reveal': {
      drawOutgoing();
      ctx.save();
      const bandW = width * p;
      ctx.beginPath();
      ctx.rect((width - bandW) / 2, 0, bandW, height);
      ctx.clip();
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'film-burn': {
      if (p < 0.5) drawOutgoing();
      else drawIncoming();
      const peak = Math.sin(p * Math.PI);
      const grad = ctx.createRadialGradient(width * p, height * 0.25, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
      grad.addColorStop(0, `rgba(255, 237, 213, ${peak * 0.52})`);
      grad.addColorStop(0.5, `rgba(249, 115, 22, ${peak * 0.36})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'light-leak': {
      ctx.save();
      ctx.globalAlpha = inv;
      drawOutgoing();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = p;
      drawIncoming();
      ctx.restore();
      const peak = Math.sin(p * Math.PI);
      ctx.fillStyle = hexToRgba(accentColor, peak * 0.34);
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'flash': {
      if (p < 0.5) drawOutgoing();
      else drawIncoming();
      // Anti-strobe capped soft flash <= 0.26
      const peak = Math.min(0.26, Math.sin(p * Math.PI) * 0.26);
      ctx.fillStyle = `rgba(255, 251, 235, ${peak})`;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'glitch': {
      if (p < 0.5) drawOutgoing();
      else drawIncoming();
      const peak = Math.sin(p * Math.PI);
      const shift = peak * 18 * scaleRef;
      ctx.fillStyle = `rgba(244, 63, 94, ${peak * 0.22})`;
      ctx.fillRect(0, height * 0.28, width - shift, 24 * scaleRef);
      ctx.fillStyle = `rgba(56, 189, 248, ${peak * 0.22})`;
      ctx.fillRect(shift, height * 0.62, width, 18 * scaleRef);
      break;
    }
    case 'blur':
    case 'motion-blur': {
      const peak = Math.sin(p * Math.PI);
      ctx.save();
      if ('filter' in ctx) {
        (ctx as CanvasRenderingContext2D).filter = `blur(${(peak * 6).toFixed(1)}px)`;
      }
      if (transition === 'motion-blur') {
        ctx.translate(-width * p * 0.22, 0);
      }
      ctx.globalAlpha = inv;
      drawOutgoing();
      ctx.restore();

      ctx.save();
      if ('filter' in ctx) {
        (ctx as CanvasRenderingContext2D).filter = `blur(${(peak * 6).toFixed(1)}px)`;
      }
      if (transition === 'motion-blur') {
        ctx.translate(width * inv * 0.22, 0);
      }
      ctx.globalAlpha = p;
      drawIncoming();
      ctx.restore();
      break;
    }
    case 'parallax':
    default: {
      ctx.save();
      ctx.translate(-width * p * 0.42, 0);
      ctx.globalAlpha = inv;
      drawOutgoing();
      ctx.restore();
      ctx.save();
      ctx.translate(width * inv * 0.65, 0);
      ctx.globalAlpha = p;
      drawIncoming();
      ctx.restore();
      break;
    }
  }
}
