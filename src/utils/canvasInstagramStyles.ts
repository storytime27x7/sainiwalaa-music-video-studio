import type {
  EffectsConfig,
  InstagramReelTemplate,
  InstagramStyleId,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function drawRoundedRectPath(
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

// Fast cached deterministic film-grain tile (zero per-frame allocations)
let cachedGrainCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
function getGrainTile(): HTMLCanvasElement | OffscreenCanvas | null {
  if (cachedGrainCanvas) return cachedGrainCanvas;
  try {
    const size = 96;
    const c =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(size, size)
        : typeof document !== 'undefined'
          ? document.createElement('canvas')
          : null;
    if (!c) return null;
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!gctx) return null;
    const imgData = gctx.createImageData(size, size);
    const d = imgData.data;
    let seed = 1337;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 26;
    }
    gctx.putImageData(imgData, 0, 0);
    cachedGrainCanvas = c;
    return c;
  } catch {
    return null;
  }
}

export function computeCameraShakeOffset(
  effects: EffectsConfig,
  timeSec: number,
  scaleRef: number,
  analysis?: AudioAnalysisFrame,
): { x: number; y: number } {
  if (!effects.cameraShake) return { x: 0, y: 0 };
  const intensity = Math.max(0, Math.min(1, effects.cameraShakeIntensity ?? 0.3));
  const beat = effects.soundReactive && analysis ? 0.4 + analysis.bass * 1.1 : 0.7;
  const amp = 7 * scaleRef * intensity * beat;
  return {
    x: Math.sin(timeSec * 19.3) * amp + Math.cos(timeSec * 11.7) * amp * 0.45,
    y: Math.cos(timeSec * 17.1) * amp * 0.8 + Math.sin(timeSec * 13.9) * amp * 0.35,
  };
}

/**
 * Draws truly distinct procedural artwork for each Instagram 2026 visual style.
 * Called identically in live preview, template card previews, and exported MP4s.
 */
export function renderInstagramStyleArtwork(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  styleId: InstagramStyleId,
  accent: string,
  secondary: string,
  timeSec: number,
  scaleRef: number,
  analysis?: AudioAnalysisFrame,
): void {
  const bass = analysis ? analysis.bass : 0.35 + 0.15 * Math.sin(timeSec * 3.5);
  const cx = width / 2;
  const cy = height / 2;
  ctx.save();

  switch (styleId) {
    case 'neon-cyber-pulse': {
      // Perspective neon grid at bottom + twin glowing cyber arcs
      const horizonY = height * 0.6;
      ctx.strokeStyle = hexToRgba(accent, 0.24);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      const rows = 8;
      const offset = (timeSec * 0.45) % 1;
      for (let i = 0; i < rows; i++) {
        const p = Math.pow((i + offset) / rows, 1.7);
        const y = horizonY + p * (height - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * width * 0.04, horizonY);
        ctx.lineTo(cx + i * width * 0.24, height);
        ctx.stroke();
      }
      // Twin cyber arcs
      ctx.strokeStyle = hexToRgba('#E879F9', 0.42 + bass * 0.22);
      ctx.lineWidth = 3 * scaleRef;
      ctx.beginPath();
      ctx.arc(cx, height * 0.36, Math.min(width, height) * 0.3 + bass * 12 * scaleRef, timeSec * 0.6, timeSec * 0.6 + Math.PI * 1.15);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(accent, 0.5);
      ctx.beginPath();
      ctx.arc(cx, height * 0.36, Math.min(width, height) * 0.24, -timeSec * 0.5, -timeSec * 0.5 + Math.PI * 0.9);
      ctx.stroke();
      break;
    }

    case 'luxury-gold-motion':
    case 'shayari-luxury-gold': {
      // Sweeping diagonal champagne sheen + double editorial gold frame
      const sweep = ((timeSec * 0.14) % 1.6) - 0.3;
      const sx = sweep * width;
      const grad = ctx.createLinearGradient(sx - width * 0.3, 0, sx + width * 0.3, height);
      grad.addColorStop(0, 'rgba(253, 230, 138, 0)');
      grad.addColorStop(0.5, 'rgba(253, 230, 138, 0.14)');
      grad.addColorStop(1, 'rgba(253, 230, 138, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const m = 34 * scaleRef;
      ctx.strokeStyle = hexToRgba(accent, 0.55);
      ctx.lineWidth = Math.max(1, 2 * scaleRef);
      ctx.strokeRect(m, m * 2.2, width - m * 2, height - m * 4.4);
      const m2 = m + 10 * scaleRef;
      ctx.strokeStyle = hexToRgba(accent, 0.25);
      ctx.lineWidth = Math.max(1, 1 * scaleRef);
      ctx.strokeRect(m2, m2 * 2.2, width - m2 * 2, height - m2 * 4.4);
      // Corner diamonds
      const corners = [
        [m, m * 2.2],
        [width - m, m * 2.2],
        [m, height - m * 2.2],
        [width - m, height - m * 2.2],
      ];
      ctx.fillStyle = accent;
      for (const [x, y] of corners) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5 * scaleRef, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'cinematic-teal-orange': {
      // Subtle top/bottom letterbox framing + opposing teal & orange light pools
      const tg = ctx.createRadialGradient(width * 0.15, height * 0.22, 10, width * 0.15, height * 0.22, width * 0.9);
      tg.addColorStop(0, 'rgba(6, 182, 212, 0.24)');
      tg.addColorStop(1, 'rgba(6, 182, 212, 0)');
      ctx.fillStyle = tg;
      ctx.fillRect(0, 0, width, height);
      const og = ctx.createRadialGradient(width * 0.85, height * 0.78, 10, width * 0.85, height * 0.78, width * 0.9);
      og.addColorStop(0, 'rgba(251, 146, 60, 0.26)');
      og.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = og;
      ctx.fillRect(0, 0, width, height);
      const barH = height * 0.055;
      ctx.fillStyle = 'rgba(2, 5, 10, 0.72)';
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);
      break;
    }

    case 'aurora-dreams': {
      // Flowing multi-band aurora ribbons
      const cols = ['#2DD4BF', '#A855F7', '#F472B6'];
      cols.forEach((col, band) => {
        ctx.beginPath();
        const baseY = height * (0.28 + band * 0.16);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= width; x += Math.max(12, width / 24)) {
          const y = baseY + Math.sin(x * 0.008 + timeSec * (0.7 + band * 0.15) + band) * 48 * scaleRef;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, baseY + 140 * scaleRef);
        ctx.lineTo(0, baseY + 140 * scaleRef);
        ctx.closePath();
        const ag = ctx.createLinearGradient(0, baseY - 30 * scaleRef, 0, baseY + 140 * scaleRef);
        ag.addColorStop(0, hexToRgba(col, 0.02));
        ag.addColorStop(0.5, hexToRgba(col, 0.22));
        ag.addColorStop(1, hexToRgba(col, 0));
        ctx.fillStyle = ag;
        ctx.fill();
      });
      break;
    }

    case 'dark-red-bass':
    case 'rajasthani-dhol': {
      // Concentric beat-reactive shockwave rings
      for (let i = 0; i < 4; i++) {
        const phase = ((timeSec * 0.65 + i * 0.25) % 1);
        const r = phase * Math.max(width, height) * 0.52 + bass * 20 * scaleRef;
        ctx.strokeStyle = hexToRgba(accent, (1 - phase) * 0.38);
        ctx.lineWidth = Math.max(2, (5 - phase * 3) * scaleRef);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'glassmorphism-motion': {
      // Floating translucent glass panels with crisp inner highlights
      const cards = [
        { x: width * 0.08, y: height * 0.18, w: width * 0.55, h: height * 0.18, d: 0 },
        { x: width * 0.36, y: height * 0.62, w: width * 0.56, h: height * 0.19, d: 1.8 },
      ];
      for (const c of cards) {
        const dy = Math.sin(timeSec * 0.7 + c.d) * 10 * scaleRef;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.beginPath();
        drawRoundedRectPath(ctx, c.x, c.y + dy, c.w, c.h, 24 * scaleRef);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
        ctx.stroke();
      }
      const orb = ctx.createRadialGradient(width * 0.28, height * 0.28, 6, width * 0.28, height * 0.28, width * 0.38);
      orb.addColorStop(0, hexToRgba(accent, 0.3));
      orb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orb;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case 'chrome-3d-motion': {
      // Reflective metallic chrome horizon planes
      for (let i = 0; i < 6; i++) {
        const y = height * (0.2 + i * 0.12) + Math.sin(timeSec * 0.5 + i) * 8 * scaleRef;
        const mg = ctx.createLinearGradient(0, y, width, y + 18 * scaleRef);
        mg.addColorStop(0, 'rgba(148, 163, 184, 0)');
        mg.addColorStop(0.5, `rgba(226, 232, 240, ${0.18 + (i % 2) * 0.1})`);
        mg.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = mg;
        ctx.fillRect(0, y, width, 16 * scaleRef);
      }
      break;
    }

    case 'retro-film-glow':
    case 'shayari-typewriter': {
      // Subtle analog film sprocket margins on left/right
      const holeW = 14 * scaleRef;
      const holeH = 22 * scaleRef;
      ctx.fillStyle = 'rgba(255, 243, 199, 0.12)';
      const scroll = (timeSec * 24 * scaleRef) % (52 * scaleRef);
      for (let y = -52 * scaleRef + scroll; y < height + 52 * scaleRef; y += 52 * scaleRef) {
        ctx.beginPath();
        drawRoundedRectPath(ctx, 10 * scaleRef, y, holeW, holeH, 3 * scaleRef);
        ctx.fill();
        ctx.beginPath();
        drawRoundedRectPath(ctx, width - 10 * scaleRef - holeW, y, holeW, holeH, 3 * scaleRef);
        ctx.fill();
      }
      break;
    }

    case 'dreamy-pastel': {
      // Overlapping soft pastel silk orbs
      const orbs = [
        { x: 0.25, y: 0.24, r: 0.42, col: '#F9A8D4' },
        { x: 0.78, y: 0.36, r: 0.38, col: '#C4B5FD' },
        { x: 0.48, y: 0.72, r: 0.45, col: '#FDBA74' },
      ];
      orbs.forEach((o, i) => {
        const ox = width * (o.x + Math.sin(timeSec * 0.35 + i * 2) * 0.05);
        const oy = height * (o.y + Math.cos(timeSec * 0.28 + i) * 0.04);
        const r = Math.min(width, height) * o.r;
        const g = ctx.createRadialGradient(ox, oy, 4, ox, oy, r);
        g.addColorStop(0, hexToRgba(o.col, 0.26));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      });
      break;
    }

    case 'electric-green-energy': {
      // Diagonal emerald/lime laser energy slashes
      for (let i = 0; i < 4; i++) {
        const xOff = ((timeSec * 0.3 + i * 0.25) % 1) * width * 1.4 - width * 0.2;
        ctx.strokeStyle = hexToRgba(i % 2 === 0 ? '#34D399' : '#A3E635', 0.28);
        ctx.lineWidth = (3 + i) * scaleRef;
        ctx.beginPath();
        ctx.moveTo(xOff, 0);
        ctx.lineTo(xOff - width * 0.35, height);
        ctx.stroke();
      }
      break;
    }

    case 'cosmic-galaxy': {
      // Twinkling starfield + soft indigo nebula rings
      for (let i = 0; i < 55; i++) {
        const sx = (((i * 7919) % 1000) / 1000) * width;
        const sy = (((i * 15401) % 1000) / 1000) * height;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * (1.2 + (i % 5) * 0.3) + i));
        ctx.fillStyle = `rgba(248, 250, 252, ${tw * 0.68})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (0.9 + (i % 3) * 0.7) * scaleRef, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = hexToRgba('#A78BFA', 0.22);
      ctx.lineWidth = 2 * scaleRef;
      ctx.beginPath();
      ctx.ellipse(cx, cy * 0.9, width * 0.4, height * 0.14, -0.35 + Math.sin(timeSec * 0.2) * 0.08, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'minimal-typography':
    case 'shayari-elegant-hindi': {
      // Clean editorial hairline rule & corner accents
      const pad = 42 * scaleRef;
      ctx.strokeStyle = hexToRgba(accent, 0.35);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      const len = 36 * scaleRef;
      // Top-left L
      ctx.beginPath();
      ctx.moveTo(pad, pad * 2.2 + len);
      ctx.lineTo(pad, pad * 2.2);
      ctx.lineTo(pad + len, pad * 2.2);
      // Bottom-right L
      ctx.moveTo(width - pad, height - pad * 2.4 - len);
      ctx.lineTo(width - pad, height - pad * 2.4);
      ctx.lineTo(width - pad - len, height - pad * 2.4);
      ctx.stroke();
      break;
    }

    case 'desh-bhakti-tricolor':
    case 'desh-bhakti-rays':
    case 'desh-bhakti-type': {
      // Flowing saffron, white, and emerald silk ribbons
      const bands: Array<[string, number]> = [
        ['#FF9933', 0.24],
        ['#F8FAFC', 0.5],
        ['#138808', 0.76],
      ];
      bands.forEach(([col, yFrac], i) => {
        ctx.beginPath();
        const baseY = height * yFrac;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= width; x += Math.max(12, width / 20)) {
          ctx.lineTo(x, baseY + Math.sin(x * 0.01 + timeSec * 1.1 + i * 1.3) * 24 * scaleRef);
        }
        ctx.lineTo(width, baseY + 72 * scaleRef);
        ctx.lineTo(0, baseY + 72 * scaleRef);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(col, i === 1 ? 0.09 : 0.22);
        ctx.fill();
      });
      // Subtle 24-spoke chakra emblem hint
      const r = Math.min(width, height) * 0.14;
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.26)';
      ctx.lineWidth = Math.max(1, 2 * scaleRef);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + timeSec * 0.15;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        ctx.stroke();
      }
      break;
    }

    case 'desh-bhakti-india-map': {
      // Abstract luminous saffron-white-emerald diamond aura representing the nation
      const grad = ctx.createLinearGradient(cx, height * 0.14, cx, height * 0.86);
      grad.addColorStop(0, 'rgba(255, 153, 51, 0.34)');
      grad.addColorStop(0.5, 'rgba(248, 250, 252, 0.16)');
      grad.addColorStop(1, 'rgba(19, 136, 8, 0.34)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.18);
      ctx.lineTo(cx + width * 0.22, height * 0.42);
      ctx.lineTo(cx + width * 0.34, height * 0.46);
      ctx.lineTo(cx + width * 0.14, height * 0.62);
      ctx.lineTo(cx, height * 0.82);
      ctx.lineTo(cx - width * 0.14, height * 0.58);
      ctx.lineTo(cx - width * 0.3, height * 0.44);
      ctx.lineTo(cx - width * 0.16, height * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 2 * scaleRef;
      ctx.stroke();
      break;
    }

    case 'desh-bhakti-soldier': {
      // Respectful memorial arch with candle flame glow
      const archW = width * 0.62;
      const archH = height * 0.56;
      const archY = height * 0.24;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
      ctx.lineWidth = 2.5 * scaleRef;
      ctx.beginPath();
      ctx.moveTo(cx - archW / 2, archY + archH);
      ctx.lineTo(cx - archW / 2, archY + archW / 2);
      ctx.arc(cx, archY + archW / 2, archW / 2, Math.PI, 0, false);
      ctx.lineTo(cx + archW / 2, archY + archH);
      ctx.stroke();
      // Subtle flame
      const fg = ctx.createRadialGradient(cx, height * 0.72, 2, cx, height * 0.72, 68 * scaleRef);
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.6)');
      fg.addColorStop(0.5, 'rgba(249, 115, 22, 0.24)');
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx, height * 0.72, 68 * scaleRef, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bhajan-krishna-peacock': {
      // Peacock feather-inspired layered iridescent arcs
      const ringColors = ['#FBBF24', '#0EA5E9', '#0D9488', '#1D4ED8'];
      ringColors.forEach((col, i) => {
        const r = Math.min(width, height) * (0.14 + i * 0.085) + Math.sin(timeSec * 0.9 + i) * 6 * scaleRef;
        ctx.strokeStyle = hexToRgba(col, 0.42 - i * 0.06);
        ctx.lineWidth = (4 - i * 0.6) * scaleRef;
        ctx.beginPath();
        ctx.arc(cx, height * 0.42, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      break;
    }

    case 'bhajan-mahadev-silver': {
      // Glowing silver crescent moon aura
      ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
      ctx.beginPath();
      ctx.arc(cx, height * 0.26, 56 * scaleRef, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070E20';
      ctx.beginPath();
      ctx.arc(cx + 18 * scaleRef, height * 0.24, 48 * scaleRef, 0, Math.PI * 2);
      ctx.fill();
      // Subtle horizon glow
      const hg = ctx.createRadialGradient(cx, height * 0.78, 10, cx, height * 0.78, width * 0.75);
      hg.addColorStop(0, 'rgba(96, 165, 250, 0.25)');
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    case 'bhajan-ram-diya':
    case 'bhajan-hanuman-energy':
    case 'bhajan-mata-rani': {
      // Sacred temple mandala aura + warm arched dome silhouette
      const rays = 12;
      ctx.strokeStyle = hexToRgba(accent, 0.24);
      ctx.lineWidth = 2 * scaleRef;
      const rOuter = Math.min(width, height) * 0.36 + bass * 10 * scaleRef;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + timeSec * 0.12;
        ctx.beginPath();
        ctx.arc(cx, height * 0.44, rOuter * 0.65, a, a + 0.34);
        ctx.stroke();
      }
      ctx.strokeStyle = hexToRgba(accent, 0.45);
      ctx.beginPath();
      ctx.arc(cx, height * 0.44, rOuter * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'bhajan-floral-peace': {
      // Gentle falling marigold/rose-gold petals
      for (let i = 0; i < 16; i++) {
        const px = (((i * 3917) % 1000) / 1000) * width + Math.sin(timeSec * 0.6 + i) * 20 * scaleRef;
        const py = ((((i * 6823) % 1000) / 1000 + timeSec * 0.045) % 1) * height;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(timeSec * 0.5 + i);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.38)' : 'rgba(253, 186, 116, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9 * scaleRef, 4.5 * scaleRef, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'rajasthani-marwari':
    case 'rajasthani-palace': {
      // Royal Rajputana cusped arch frame
      const ax = cx;
      const topY = height * 0.16;
      const aw = width * 0.72;
      ctx.strokeStyle = hexToRgba(accent, 0.48);
      ctx.lineWidth = 2.5 * scaleRef;
      ctx.beginPath();
      ctx.moveTo(ax - aw / 2, height * 0.82);
      ctx.lineTo(ax - aw / 2, topY + aw * 0.35);
      ctx.quadraticCurveTo(ax - aw / 2, topY + 20 * scaleRef, ax, topY);
      ctx.quadraticCurveTo(ax + aw / 2, topY + 20 * scaleRef, ax + aw / 2, topY + aw * 0.35);
      ctx.lineTo(ax + aw / 2, height * 0.82);
      ctx.stroke();
      break;
    }

    case 'rajasthani-thar-sunset': {
      // Sunset orb + layered Thar dunes
      const sunY = height * 0.46;
      const sg = ctx.createRadialGradient(cx, sunY, 10, cx, sunY, width * 0.28);
      sg.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
      sg.addColorStop(0.55, 'rgba(249, 115, 22, 0.36)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, sunY, width * 0.28, 0, Math.PI * 2);
      ctx.fill();
      [0.64, 0.72, 0.8].forEach((yf, i) => {
        ctx.fillStyle = i === 0 ? 'rgba(67, 20, 7, 0.55)' : i === 1 ? 'rgba(43, 12, 5, 0.72)' : 'rgba(23, 7, 4, 0.88)';
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(0, height * yf);
        ctx.quadraticCurveTo(width * 0.3, height * (yf - 0.06), width * 0.6, height * (yf + 0.02));
        ctx.quadraticCurveTo(width * 0.85, height * (yf + 0.06), width, height * (yf - 0.03));
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    case 'rajasthani-ghoomar': {
      // Swirling layered skirt arcs rotating gracefully
      const colors = ['#EC4899', '#F59E0B', '#FDE047'];
      colors.forEach((col, i) => {
        const r = Math.min(width, height) * (0.18 + i * 0.09);
        ctx.strokeStyle = hexToRgba(col, 0.36);
        ctx.lineWidth = (4 - i * 0.8) * scaleRef;
        ctx.setLineDash([28 * scaleRef, 14 * scaleRef]);
        ctx.beginPath();
        ctx.arc(cx, cy, r, timeSec * (0.4 + i * 0.15), timeSec * (0.4 + i * 0.15) + Math.PI * 1.7);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      break;
    }

    case 'rajasthani-bandhani': {
      // Tie-dye diamond dot matrix
      const step = 54 * scaleRef;
      ctx.fillStyle = hexToRgba(accent, 0.34);
      for (let y = step * 0.5; y < height; y += step) {
        for (let x = step * 0.5; x < width; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, 2.5 * scaleRef, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = hexToRgba('#EC4899', 0.22);
      ctx.lineWidth = 1.5 * scaleRef;
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.18);
      ctx.lineTo(width * 0.82, cy);
      ctx.lineTo(cx, height * 0.82);
      ctx.lineTo(width * 0.18, cy);
      ctx.closePath();
      ctx.stroke();
      break;
    }

    case 'hindi-rainy-blue': {
      // Gentle falling diagonal rain streaks
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = Math.max(1, 1.3 * scaleRef);
      for (let i = 0; i < 36; i++) {
        const rx = (((i * 3191) % 1000) / 1000) * width;
        const ry = ((((i * 5711) % 1000) / 1000 + timeSec * (0.55 + (i % 4) * 0.1)) % 1) * height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 8 * scaleRef, ry + 34 * scaleRef);
        ctx.stroke();
      }
      break;
    }

    case 'hindi-friendship': {
      // Floating Polaroid-inspired tilted frame outline
      ctx.save();
      ctx.translate(cx, cy * 0.88);
      ctx.rotate(-0.08 + Math.sin(timeSec * 0.4) * 0.02);
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.32)';
      ctx.lineWidth = 2.5 * scaleRef;
      ctx.strokeRect(-width * 0.3, -height * 0.2, width * 0.6, height * 0.38);
      ctx.restore();
      break;
    }

    case 'hindi-attitude-neon':
    case 'promo-flash-drop': {
      // Bold kinetic corner slashes
      ctx.strokeStyle = hexToRgba(accent, 0.6);
      ctx.lineWidth = 3.5 * scaleRef;
      ctx.beginPath();
      ctx.moveTo(width * 0.08, height * 0.24);
      ctx.lineTo(width * 0.34, height * 0.16);
      ctx.moveTo(width * 0.66, height * 0.84);
      ctx.lineTo(width * 0.92, height * 0.76);
      ctx.stroke();
      break;
    }

    case 'shayari-moonlight': {
      // Luminous moon glow circle at top
      const mg = ctx.createRadialGradient(width * 0.72, height * 0.22, 10, width * 0.72, height * 0.22, width * 0.34);
      mg.addColorStop(0, 'rgba(224, 242, 254, 0.58)');
      mg.addColorStop(0.35, 'rgba(147, 197, 253, 0.22)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(width * 0.72, height * 0.22, width * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'promo-product-showcase': {
      // Studio rim pedestal ring
      ctx.strokeStyle = hexToRgba(accent, 0.42);
      ctx.lineWidth = 2.5 * scaleRef;
      ctx.beginPath();
      ctx.ellipse(cx, height * 0.68, width * 0.36, height * 0.06, 0, 0, Math.PI * 2);
      ctx.stroke();
      const sg = ctx.createRadialGradient(cx, height * 0.46, 10, cx, height * 0.46, width * 0.52);
      sg.addColorStop(0, hexToRgba(secondary || accent, 0.22));
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, width, height);
      break;
    }

    default: {
      // Soft atmospheric dual glow fallback
      const g = ctx.createRadialGradient(cx, height * 0.42, 10, cx, height * 0.42, Math.max(width, height) * 0.55);
      g.addColorStop(0, hexToRgba(accent, 0.22));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders the Instagram 2026 advanced atmospheric FX layers (smoke, sparks, embers,
 * fireflies, anamorphic streaks, neon edge glow, RGB split edge accents, motion blur hints, film grain).
 */
export function renderInstagramAdvancedFx(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  effects: EffectsConfig,
  analysis: AudioAnalysisFrame,
  timeSec: number,
  scaleRef: number,
  fxAlpha: number,
): void {
  const speed = Math.max(0.3, Math.min(2.5, effects.fxSpeed ?? 1));
  const density = Math.max(0.2, Math.min(2, effects.particleDensity ?? 1));
  const pColor = effects.particleColor || effects.fxColor || '#F59E0B';
  const a = Math.max(0, Math.min(1, fxAlpha * (effects.fxOpacity ?? 0.85)));

  // Smoke / Mist clouds
  if (effects.smokeMist) {
    for (let i = 0; i < 4; i++) {
      const mx = width * (0.2 + ((i * 0.28 + timeSec * 0.025 * speed) % 0.8));
      const my = height * (0.62 + (i % 2) * 0.22);
      const mr = Math.min(width, height) * (0.42 + (i % 2) * 0.12);
      const mg = ctx.createRadialGradient(mx, my, 10, mx, my, mr);
      mg.addColorStop(0, `rgba(226, 232, 240, ${0.1 * a})`);
      mg.addColorStop(1, 'rgba(226, 232, 240, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Anamorphic Lens Streak (horizontal cinema streak)
  if (effects.anamorphicStreak) {
    const sy = height * (0.28 + Math.sin(timeSec * 0.22 * speed) * 0.06);
    const ag = ctx.createLinearGradient(0, sy, width, sy);
    ag.addColorStop(0, 'rgba(0,0,0,0)');
    ag.addColorStop(0.5, hexToRgba(effects.fxColor || '#38BDF8', 0.34 * a));
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, sy - 6 * scaleRef, width, 12 * scaleRef);
  }

  // Sparks & Embers (rising glowing trajectories)
  if (effects.sparks || effects.embers) {
    const count = Math.round((effects.embers ? 22 : 14) * density);
    for (let i = 0; i < count; i++) {
      const seed1 = ((i * 5189) % 1000) / 1000;
      const seed2 = ((i * 9311) % 1000) / 1000;
      const prog = (seed2 + timeSec * (effects.sparks ? 0.18 : 0.09) * speed * (0.6 + seed1 * 0.7)) % 1;
      const px = seed1 * width + Math.sin(timeSec * 2 + i) * 18 * scaleRef;
      const py = height * (1 - prog);
      const r = (effects.sparks ? 2.2 : 3.2) * scaleRef * (1 - prog * 0.5);
      ctx.fillStyle = hexToRgba(effects.embers ? '#FB923C' : pColor, (1 - prog) * 0.7 * a);
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gentle Fireflies
  if (effects.fireflies) {
    const count = Math.round(14 * density);
    for (let i = 0; i < count; i++) {
      const bx = (((i * 6133) % 1000) / 1000) * width;
      const by = (((i * 8741) % 1000) / 1000) * height;
      const px = bx + Math.sin(timeSec * 0.7 * speed + i * 1.9) * 36 * scaleRef;
      const py = by + Math.cos(timeSec * 0.55 * speed + i * 2.3) * 28 * scaleRef;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 1.8 + i));
      const r = 6.5 * scaleRef;
      const fg = ctx.createRadialGradient(px, py, 0.5, px, py, r);
      fg.addColorStop(0, `rgba(254, 249, 195, ${pulse * 0.85 * a})`);
      fg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Motion Blur directional light trails (lightweight canvas hint)
  if (effects.motionBlur) {
    const mbInt = Math.max(0.1, Math.min(1, effects.motionBlurIntensity ?? 0.35));
    ctx.strokeStyle = hexToRgba(pColor, 0.14 * mbInt * a);
    ctx.lineWidth = Math.max(1, 2 * scaleRef);
    for (let i = 0; i < 6; i++) {
      const y = (((i * 179 + timeSec * 120 * speed) % height));
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width * 0.35, y);
      ctx.stroke();
    }
  }

  // Neon Edge Glow inner rounded frame
  if (effects.neonEdgeGlow) {
    const pad = 16 * scaleRef;
    ctx.save();
    ctx.strokeStyle = hexToRgba(effects.fxColor || '#22D3EE', (0.38 + analysis.bass * 0.18) * a);
    ctx.lineWidth = Math.max(2, 3 * scaleRef);
    ctx.shadowColor = effects.fxColor || '#22D3EE';
    ctx.shadowBlur = 18 * scaleRef;
    ctx.beginPath();
    drawRoundedRectPath(ctx, pad, pad, width - pad * 2, height - pad * 2, 26 * scaleRef);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle RGB Split / Chromatic Aberration edge accents (no harsh flashing)
  if (effects.rgbSplit) {
    const amt = Math.max(0.05, Math.min(1, effects.rgbSplitIntensity ?? 0.3));
    const shift = (3 + amt * 8) * scaleRef;
    ctx.save();
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.28 * amt * a})`;
    ctx.lineWidth = 3 * scaleRef;
    ctx.strokeRect(shift, 0, width - shift * 2, height);
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.28 * amt * a})`;
    ctx.strokeRect(shift * 0.3, shift * 0.4, width - shift * 0.6, height - shift * 0.8);
    ctx.restore();
  }

  // Film Grain overlay (cached 96x96 tile)
  if (effects.filmGrain) {
    const grain = getGrainTile();
    if (grain) {
      const gi = Math.max(0.1, Math.min(1, effects.filmGrainIntensity ?? 0.35));
      ctx.save();
      ctx.globalAlpha = gi * 0.65;
      const pattern = ctx.createPattern(grain as CanvasImageSource, 'repeat');
      if (pattern) {
        const ox = Math.floor(Math.sin(timeSec * 23) * 24);
        const oy = Math.floor(Math.cos(timeSec * 19) * 24);
        ctx.translate(ox, oy);
        ctx.fillStyle = pattern;
        ctx.fillRect(-ox, -oy, width, height);
      }
      ctx.restore();
    }
  }
}

/**
 * Renders a crisp, distinct 9:16 visual preview for an Instagram 2026 template card
 * directly from its actual colors, styleId, FX, and Hindi/English typography.
 */
export function renderInstagramTemplateCardCanvas(
  canvas: HTMLCanvasElement,
  tpl: InstagramReelTemplate,
  timeSec = 1.6,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const scaleRef = w / 1080;

  // 3-color gradient background
  const rad = ((tpl.background.gradientAngle ?? 150) * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createLinearGradient(
    cx - Math.cos(rad) * r,
    cy - Math.sin(rad) * r,
    cx + Math.cos(rad) * r,
    cy + Math.sin(rad) * r,
  );
  g.addColorStop(0, tpl.background.color1 || tpl.colorPalette[0]);
  g.addColorStop(0.5, tpl.background.color2 || tpl.colorPalette[1]);
  g.addColorStop(1, tpl.background.color3 || tpl.colorPalette[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Actual style artwork
  renderInstagramStyleArtwork(
    ctx,
    w,
    h,
    tpl.instagramStyleId,
    tpl.textStyle.accentColor || tpl.colorPalette[2],
    tpl.colorPalette[1],
    timeSec,
    scaleRef,
  );

  // Key FX preview
  renderInstagramAdvancedFx(
    ctx,
    w,
    h,
    tpl.effects,
    {
      frequencyData: new Uint8Array(64),
      timeDomainData: new Uint8Array(64),
      rms: 0.45,
      bass: 0.55,
      mid: 0.4,
      treble: 0.3,
    },
    timeSec,
    scaleRef,
    0.85,
  );

  // Visualizer mini preview if enabled
  if (tpl.visualizer.enabled) {
    const barCount = 18;
    const barW = w * 0.022;
    const gap = w * 0.016;
    const totalW = barCount * barW + (barCount - 1) * gap;
    const baseY = h * 0.77;
    ctx.fillStyle = tpl.visualizer.primaryColor;
    for (let i = 0; i < barCount; i++) {
      const amp = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.55 + timeSec * 1.4));
      const bh = amp * h * 0.075;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(cx - totalW / 2 + i * (barW + gap), baseY - bh / 2, barW, bh);
    }
    ctx.globalAlpha = 1;
  }

  // Distinct Hindi or English sample headline
  const sample = tpl.sampleHindiText || tpl.sampleEnglishText || tpl.name;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 12 * scaleRef;
  ctx.fillStyle = '#FFFFFF';
  const fontFam = tpl.sampleHindiText
    ? '"Noto Sans Devanagari", "Outfit", sans-serif'
    : `"${tpl.textStyle.fontFamily || 'Outfit'}", sans-serif`;
  ctx.font = `700 ${Math.round((tpl.sampleHindiText ? 104 : 92) * scaleRef)}px ${fontFam}`;
  ctx.fillText(sample, cx, h * 0.46, w * 0.84);

  ctx.font = `500 ${Math.round(38 * scaleRef)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = tpl.textStyle.accentColor || '#FDE68A';
  ctx.fillText(tpl.animationStyle, cx, h * 0.55, w * 0.82);
  ctx.restore();
}
