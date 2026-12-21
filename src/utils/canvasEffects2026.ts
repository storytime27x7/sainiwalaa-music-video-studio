import type { EffectsConfig } from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';

export type Advanced2026EffectKey =
  | 'holographic3dText'
  | 'liquidChrome'
  | 'volumetricGodRays'
  | 'cinematicLightTrails'
  | 'depthParallax3d'
  | 'energyRingExplosion'
  | 'prismRainbowRefraction'
  | 'realisticSmokeEmbers'
  | 'dynamicCameraOrbit'
  | 'beatSyncedFlashZoom'
  | 'particleTypography'
  | 'filmBurnTransition'
  | 'motionTypographyMask'
  | 'multiLayerGlass'
  | 'goldenEnergyBurst'
  | 'rgbSplitReveal'
  | 'neonLightTunnel'
  | 'cinematicMaskReveal'
  | 'lensFlareImpact'
  | 'liquidLightTransition';

export interface Advanced2026EffectMeta {
  key: Advanced2026EffectKey;
  label: string;
  group: 'Lighting' | 'Atmosphere' | 'Motion' | 'Typography' | 'Transition';
  description: string;
}

export const ADVANCED_2026_EFFECT_LIST: Advanced2026EffectMeta[] = [
  { key: 'holographic3dText', label: 'Holographic 3D Text', group: 'Typography', description: 'Iridescent extruded title depth glow' },
  { key: 'liquidChrome', label: 'Liquid Chrome Animation', group: 'Atmosphere', description: 'Fluid metallic wave ribbons' },
  { key: 'volumetricGodRays', label: 'Volumetric God Rays', group: 'Lighting', description: 'Dramatic diagonal atmospheric shafts' },
  { key: 'cinematicLightTrails', label: 'Cinematic Light Trails', group: 'Lighting', description: 'Sweeping neon motion ribbons' },
  { key: 'depthParallax3d', label: '3D Depth Parallax', group: 'Motion', description: 'Multi-plane drifting depth frame' },
  { key: 'energyRingExplosion', label: 'Energy Ring Explosion', group: 'Motion', description: 'Beat-pulsing shockwave rings' },
  { key: 'prismRainbowRefraction', label: 'Prism Rainbow Refraction', group: 'Lighting', description: 'Refracted spectral dispersion edges' },
  { key: 'realisticSmokeEmbers', label: 'Realistic Smoke & Embers', group: 'Atmosphere', description: 'Layered haze and rising glowing sparks' },
  { key: 'dynamicCameraOrbit', label: 'Dynamic Camera Orbit', group: 'Motion', description: 'Smooth subtle orbital perspective drift' },
  { key: 'beatSyncedFlashZoom', label: 'Beat-Synced Flash & Zoom', group: 'Motion', description: 'Soft bass flash pulse (anti-strobe capped)' },
  { key: 'particleTypography', label: 'Particle Typography', group: 'Typography', description: 'Sparkling orbital dust around headline' },
  { key: 'filmBurnTransition', label: 'Film Burn Transitions', group: 'Transition', description: 'Warm amber-orange organic light burn' },
  { key: 'motionTypographyMask', label: 'Motion Typography Mask', group: 'Typography', description: 'Kinetic horizontal reveal bars for text' },
  { key: 'multiLayerGlass', label: 'Multi-Layer Glass Effects', group: 'Atmosphere', description: 'Frosted floating translucent glass panels' },
  { key: 'goldenEnergyBurst', label: 'Golden Energy Burst', group: 'Lighting', description: 'Radial golden rays from frame center' },
  { key: 'rgbSplitReveal', label: 'RGB Split Reveal', group: 'Transition', description: 'Subtle chromatic cyan/rose edge split' },
  { key: 'neonLightTunnel', label: 'Neon Light Tunnel', group: 'Lighting', description: 'Perspective concentric glowing frames' },
  { key: 'cinematicMaskReveal', label: 'Cinematic Mask Reveal', group: 'Transition', description: 'Smooth letterbox aperture reveal' },
  { key: 'lensFlareImpact', label: 'Lens Flare Impact', group: 'Lighting', description: 'Anamorphic streak flare with bokeh ghosts' },
  { key: 'liquidLightTransition', label: 'Liquid Light Transition', group: 'Transition', description: 'Flowing caustic light wave veil' },
];

export function hasAny2026Effect(effects: EffectsConfig): boolean {
  return ADVANCED_2026_EFFECT_LIST.some((fx) => Boolean(effects[fx.key]));
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#F59E0B').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(245, 158, 11, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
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

export function renderAdvanced2026Effects(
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
  if (!hasAny2026Effect(effects)) return;

  const power = Math.max(0.1, Math.min(1.5, effects.fx2026Intensity ?? 0.9));
  const a = Math.max(0, Math.min(1, fxAlpha * power));
  const speed = Math.max(0.3, Math.min(2.5, effects.fxSpeed ?? 1));
  const accent = effects.fxColor || '#F59E0B';
  const bass = effects.soundReactive ? analysis.bass : 0.25;
  const minDim = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;

  ctx.save();

  // 1. Volumetric God Rays
  if (effects.volumetricGodRays) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const topX = width * (0.1 + i * 0.2 + Math.sin(timeSec * 0.28 * speed + i * 1.1) * 0.06);
      const spread = width * 0.16;
      const g = ctx.createLinearGradient(topX, 0, topX + width * 0.18, height);
      g.addColorStop(0, hexToRgba('#FEF3C7', 0.14 * a * (1 + bass * 0.35)));
      g.addColorStop(0.55, hexToRgba(accent, 0.06 * a));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(topX - spread * 0.2, 0);
      ctx.lineTo(topX + spread * 0.2, 0);
      ctx.lineTo(topX + spread * 1.15, height);
      ctx.lineTo(topX - spread * 0.55, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Neon Light Tunnel
  if (effects.neonLightTunnel) {
    ctx.save();
    const frames = 7;
    for (let i = 0; i < frames; i++) {
      const phase = ((timeSec * 0.48 * speed + i / frames) % 1);
      const fw = width * (0.12 + phase * 0.96);
      const fh = height * (0.12 + phase * 0.96);
      ctx.strokeStyle = i % 2 === 0 ? hexToRgba(accent, (1 - phase) * 0.38 * a) : hexToRgba('#38BDF8', (1 - phase) * 0.34 * a);
      ctx.lineWidth = Math.max(1.5, (2 + phase * 3.5) * scaleRef);
      ctx.beginPath();
      drawRoundedRectSafe(ctx, cx - fw / 2, cy - fh / 2, fw, fh, 26 * scaleRef * phase);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Liquid Chrome Animation
  if (effects.liquidChrome) {
    ctx.save();
    for (let band = 0; band < 3; band++) {
      const baseY = height * (0.28 + band * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const x = (s / steps) * width;
        const y =
          baseY +
          Math.sin(s * 0.55 + timeSec * 1.4 * speed + band * 1.9) * 34 * scaleRef +
          Math.cos(s * 0.3 - timeSec * 0.9 * speed) * 18 * scaleRef;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = band === 1 ? hexToRgba('#E2E8F0', 0.22 * a) : hexToRgba('#94A3B8', 0.16 * a);
      ctx.lineWidth = (18 + band * 6) * scaleRef;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Multi-Layer Glass Effects
  if (effects.multiLayerGlass) {
    ctx.save();
    const panels = [
      { x: 0.08, y: 0.14, w: 0.34, h: 0.18, r: 22 },
      { x: 0.6, y: 0.62, w: 0.32, h: 0.2, r: 24 },
      { x: 0.16, y: 0.68, w: 0.26, h: 0.13, r: 18 },
    ];
    panels.forEach((p, idx) => {
      const driftX = Math.sin(timeSec * 0.45 * speed + idx * 1.7) * 14 * scaleRef;
      const driftY = Math.cos(timeSec * 0.38 * speed + idx * 1.3) * 12 * scaleRef;
      const px = p.x * width + driftX;
      const py = p.y * height + driftY;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.055 * a})`;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 * a})`;
      ctx.lineWidth = Math.max(1, 1.8 * scaleRef);
      ctx.beginPath();
      drawRoundedRectSafe(ctx, px, py, p.w * width, p.h * height, p.r * scaleRef);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  // 5. 3D Depth Parallax (floating horizon planes)
  if (effects.depthParallax3d) {
    ctx.save();
    for (let layer = 1; layer <= 3; layer++) {
      const ox = Math.sin(timeSec * 0.42 * speed * layer * 0.6) * 16 * layer * scaleRef;
      const oy = Math.cos(timeSec * 0.34 * speed * layer * 0.6) * 10 * layer * scaleRef;
      ctx.strokeStyle = hexToRgba(accent, 0.1 * a * (4 - layer) * 0.5);
      ctx.lineWidth = Math.max(1, 1.5 * scaleRef);
      const inset = (28 * layer) * scaleRef;
      ctx.strokeRect(inset + ox, inset + oy, width - inset * 2, height - inset * 2);
    }
    ctx.restore();
  }

  // 6. Dynamic Camera Orbit (subtle orbital frame vignette guide)
  if (effects.dynamicCameraOrbit) {
    ctx.save();
    const ox = cx + Math.sin(timeSec * 0.55 * speed) * width * 0.14;
    const oy = cy + Math.cos(timeSec * 0.45 * speed) * height * 0.1;
    const og = ctx.createRadialGradient(ox, oy, 10, ox, oy, minDim * 0.68);
    og.addColorStop(0, hexToRgba(accent, 0.14 * a));
    og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 7. Cinematic Light Trails
  if (effects.cinematicLightTrails) {
    ctx.save();
    for (let t = 0; t < 4; t++) {
      const yBase = height * (0.2 + t * 0.2);
      const headX = ((timeSec * 0.52 * speed + t * 0.29) % 1.4 - 0.2) * width;
      const trailLen = width * 0.36;
      const tg = ctx.createLinearGradient(headX - trailLen, yBase, headX, yBase);
      const col = t % 2 === 0 ? accent : '#38BDF8';
      tg.addColorStop(0, hexToRgba(col, 0));
      tg.addColorStop(0.85, hexToRgba(col, 0.42 * a));
      tg.addColorStop(1, hexToRgba('#FFFFFF', 0.65 * a));
      ctx.strokeStyle = tg;
      ctx.lineWidth = (3 + (t % 2) * 2) * scaleRef;
      ctx.beginPath();
      ctx.moveTo(headX - trailLen, yBase + Math.sin(timeSec + t) * 24 * scaleRef);
      ctx.quadraticCurveTo(
        headX - trailLen * 0.5,
        yBase - Math.cos(timeSec * 1.2 + t) * 40 * scaleRef,
        headX,
        yBase + Math.sin(timeSec * 0.9 + t) * 18 * scaleRef,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // 8. Realistic Smoke & Fire Embers
  if (effects.realisticSmokeEmbers) {
    ctx.save();
    // Low drifting smoke puffs
    for (let i = 0; i < 6; i++) {
      const sx = ((i * 0.19 + timeSec * 0.03 * speed) % 1.2 - 0.1) * width;
      const sy = height * (0.76 + Math.sin(timeSec * 0.3 + i) * 0.06);
      const sr = minDim * (0.24 + (i % 3) * 0.07);
      const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, sr);
      sg.addColorStop(0, `rgba(226, 232, 240, ${0.1 * a})`);
      sg.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rising fiery embers
    for (let i = 0; i < 24; i++) {
      const s1 = ((i * 6131) % 1000) / 1000;
      const s2 = ((i * 8741) % 1000) / 1000;
      const px = ((s1 + Math.sin(timeSec * 0.9 * speed + i) * 0.04) % 1) * width;
      const py = ((1 - ((s2 + timeSec * 0.16 * speed * (0.7 + s1)) % 1)) * height);
      const r = (1.6 + (i % 4) * 1.1) * scaleRef;
      ctx.fillStyle = i % 2 === 0 ? hexToRgba('#FB923C', 0.72 * a) : hexToRgba('#FDE68A', 0.62 * a);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. Energy Ring Explosion
  if (effects.energyRingExplosion) {
    ctx.save();
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const phase = ((timeSec * 0.65 * speed + rIdx / 3) % 1);
      const rad = minDim * (0.06 + phase * 0.62) * (1 + bass * 0.12);
      ctx.strokeStyle = rIdx % 2 === 0 ? hexToRgba(accent, (1 - phase) * 0.55 * a) : hexToRgba('#FFFBEB', (1 - phase) * 0.42 * a);
      ctx.lineWidth = Math.max(1.5, (6 * (1 - phase) + 1) * scaleRef);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 10. Golden Energy Burst
  if (effects.goldenEnergyBurst) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(timeSec * 0.12 * speed);
    const rays = 14;
    const len = Math.max(width, height) * 0.7;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2;
      const g = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      g.addColorStop(0, hexToRgba('#FDE68A', 0.2 * a * (1 + bass * 0.4)));
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - 0.06) * len, Math.sin(ang - 0.06) * len);
      ctx.lineTo(Math.cos(ang + 0.06) * len, Math.sin(ang + 0.06) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 11. Prism Rainbow Refraction
  if (effects.prismRainbowRefraction) {
    ctx.save();
    const pg = ctx.createLinearGradient(0, 0, width, height);
    pg.addColorStop(0, `rgba(244, 63, 94, ${0.1 * a})`);
    pg.addColorStop(0.28, `rgba(251, 191, 36, ${0.08 * a})`);
    pg.addColorStop(0.54, `rgba(52, 211, 153, ${0.08 * a})`);
    pg.addColorStop(0.78, `rgba(56, 189, 248, ${0.1 * a})`);
    pg.addColorStop(1, `rgba(168, 85, 247, ${0.12 * a})`);
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 12. Lens Flare Impact
  if (effects.lensFlareImpact) {
    ctx.save();
    const fx = width * (0.5 + Math.sin(timeSec * 0.35 * speed) * 0.28);
    const fy = height * 0.26;
    const streak = ctx.createLinearGradient(0, fy, width, fy);
    streak.addColorStop(0, 'rgba(255,255,255,0)');
    streak.addColorStop(0.5, hexToRgba('#FEF3C7', 0.36 * a));
    streak.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(0, fy - 12 * scaleRef, width, 24 * scaleRef);

    for (let g = 1; g <= 3; g++) {
      const gx = width - fx + (g - 2) * 80 * scaleRef;
      const gy = height - fy - (g - 2) * 55 * scaleRef;
      ctx.fillStyle = hexToRgba(g % 2 === 0 ? '#38BDF8' : accent, 0.14 * a);
      ctx.beginPath();
      ctx.arc(gx, gy, (18 + g * 12) * scaleRef, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 13. Holographic 3D Text halo (subtle accent behind headline)
  if (effects.holographic3dText && headlineText && headlineText.trim()) {
    ctx.save();
    const ty = height * 0.22;
    const txt = headlineText.trim();
    ctx.font = `800 ${Math.round(58 * scaleRef)}px "Outfit", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shift = Math.sin(timeSec * 1.8 * speed) * 6 * scaleRef;
    ctx.fillStyle = hexToRgba('#38BDF8', 0.22 * a);
    ctx.fillText(txt, cx - shift, ty + 4 * scaleRef, width * 0.86);
    ctx.fillStyle = hexToRgba('#F472B6', 0.22 * a);
    ctx.fillText(txt, cx + shift, ty - 4 * scaleRef, width * 0.86);
    ctx.restore();
  }

  // 14. Particle Typography (orbiting sparkles around center title zone)
  if (effects.particleTypography) {
    ctx.save();
    const count = 20;
    const ry = height * 0.22;
    for (let i = 0; i < count; i++) {
      const ang = timeSec * 0.85 * speed + (i / count) * Math.PI * 2;
      const px = cx + Math.cos(ang) * width * 0.34;
      const py = ry + Math.sin(ang) * 44 * scaleRef;
      ctx.fillStyle = i % 2 === 0 ? hexToRgba(accent, 0.55 * a) : hexToRgba('#FFFFFF', 0.5 * a);
      ctx.beginPath();
      ctx.arc(px, py, (2 + (i % 3)) * scaleRef, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 15. Motion Typography Mask (kinetic framing accent bars)
  if (effects.motionTypographyMask) {
    ctx.save();
    const barW = width * (0.28 + Math.sin(timeSec * 1.4 * speed) * 0.14);
    const ty = height * 0.22;
    ctx.fillStyle = hexToRgba(accent, 0.38 * a);
    ctx.fillRect(cx - barW / 2, ty - 48 * scaleRef, barW, 4 * scaleRef);
    ctx.fillRect(cx - barW / 2, ty + 48 * scaleRef, barW, 4 * scaleRef);
    ctx.restore();
  }

  // 16. RGB Split Reveal (chromatic edge accents)
  if (effects.rgbSplitReveal) {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.2 * speed);
    const edgeW = (6 + pulse * 10) * scaleRef;
    ctx.fillStyle = `rgba(244, 63, 94, ${0.18 * a * pulse})`;
    ctx.fillRect(0, 0, edgeW, height);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.18 * a * pulse})`;
    ctx.fillRect(width - edgeW, 0, edgeW, height);
    ctx.restore();
  }

  // 17. Film Burn Transition (warm organic edge burn)
  if (effects.filmBurnTransition) {
    ctx.save();
    const bx = width * (0.12 + 0.76 * ((Math.sin(timeSec * 0.32 * speed) + 1) / 2));
    const bg = ctx.createRadialGradient(bx, height * 0.08, 12, bx, height * 0.12, minDim * 0.65);
    bg.addColorStop(0, `rgba(251, 146, 60, ${0.32 * a})`);
    bg.addColorStop(0.45, `rgba(239, 68, 68, ${0.14 * a})`);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 18. Liquid Light Transition (flowing caustic veil)
  if (effects.liquidLightTransition) {
    ctx.save();
    const lx = width * (0.2 + 0.6 * ((Math.cos(timeSec * 0.45 * speed) + 1) / 2));
    const ly = height * (0.3 + 0.4 * ((Math.sin(timeSec * 0.38 * speed) + 1) / 2));
    const lg = ctx.createRadialGradient(lx, ly, 16, lx, ly, minDim * 0.52);
    lg.addColorStop(0, hexToRgba(accent, 0.2 * a));
    lg.addColorStop(0.55, hexToRgba('#38BDF8', 0.09 * a));
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 19. Cinematic Mask Reveal (subtle top/bottom aperture bars)
  if (effects.cinematicMaskReveal) {
    ctx.save();
    const barH = Math.min(height * 0.09, Math.max(height * 0.025, height * (0.07 - Math.min(1, timeSec / 4) * 0.04)));
    ctx.fillStyle = `rgba(5, 8, 16, ${0.58 * a})`;
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
    ctx.restore();
  }

  // 20. Beat-Synced Flash & Zoom (softly capped alpha <= 0.24 to prevent harsh strobing)
  if (effects.beatSyncedFlashZoom) {
    const flashAlpha = Math.min(0.24, Math.max(0, (bass - 0.38) * 0.55) * a);
    if (flashAlpha > 0.01) {
      ctx.fillStyle = hexToRgba('#FFFBEB', flashAlpha);
      ctx.fillRect(0, 0, width, height);
    }
  }

  ctx.restore();
}
