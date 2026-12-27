import type {
  VideoEffectIntensity,
  VideoEffectPresetId,
  VideoEffectPresetsConfig,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';

export interface VideoEffectPresetDef {
  id: VideoEffectPresetId;
  name: string;
  hindiLabel: string;
  shortDesc: string;
  category: 'light' | 'motion' | 'audio' | 'celebration';
  accentColor: string;
}

export const VIDEO_EFFECT_INTENSITY_SCALE: Record<VideoEffectIntensity, number> = {
  low: 0.45,
  medium: 0.8,
  high: 1.15,
};

export const VIDEO_EFFECT_PRESETS: VideoEffectPresetDef[] = [
  {
    id: 'cinematic-glow',
    name: 'Cinematic Glow',
    hindiLabel: 'सिनेमैटिक ग्लो',
    shortDesc: 'Soft ambient edge light that frames the video warmly',
    category: 'light',
    accentColor: '#F59E0B',
  },
  {
    id: 'beat-flash',
    name: 'Beat Flash',
    hindiLabel: 'बीट फ्लैश',
    shortDesc: 'Subtle bass-synced light pulse on strong beats',
    category: 'light',
    accentColor: '#FDE68A',
  },
  {
    id: 'smooth-zoom',
    name: 'Smooth Zoom',
    hindiLabel: 'स्मूद ज़ूम',
    shortDesc: 'Gentle breathing camera zoom in and out',
    category: 'motion',
    accentColor: '#38BDF8',
  },
  {
    id: 'slow-motion',
    name: 'Slow Motion',
    hindiLabel: 'स्लो मोशन (विज़ुअल)',
    shortDesc: 'Dreamy visual motion drift (keeps audio perfectly synced)',
    category: 'motion',
    accentColor: '#A78BFA',
  },
  {
    id: 'light-particles',
    name: 'Light Particles',
    hindiLabel: 'लाइट पार्टिकल्स',
    shortDesc: 'Soft floating bokeh motes drifting smoothly upward',
    category: 'light',
    accentColor: '#FBBF24',
  },
  {
    id: 'sparkle',
    name: 'Sparkle',
    hindiLabel: 'स्पार्कल',
    shortDesc: 'Twinkling star sparkles placed delicately near frame edges',
    category: 'light',
    accentColor: '#FEF08A',
  },
  {
    id: 'color-pulse',
    name: 'Color Pulse',
    hindiLabel: 'कलर पल्स',
    shortDesc: 'Soft beat-driven color wash shifting around the edges',
    category: 'light',
    accentColor: '#F472B6',
  },
  {
    id: 'music-equalizer',
    name: 'Music Equalizer',
    hindiLabel: 'म्यूज़िक इक्वलाइज़र',
    shortDesc: 'Clean reactive stereo equalizer bars along bottom edge',
    category: 'audio',
    accentColor: '#22D3EE',
  },
  {
    id: 'audio-waveform',
    name: 'Audio Waveform',
    hindiLabel: 'ऑडियो वेवफॉर्म',
    shortDesc: 'Smooth glowing ribbon waveform reacting to the track',
    category: 'audio',
    accentColor: '#34D399',
  },
  {
    id: 'royal-golden-light',
    name: 'Royal Golden Light',
    hindiLabel: 'रॉयल गोल्डन लाइट',
    shortDesc: 'Warm diagonal golden rays and delicate floating gold dust',
    category: 'celebration',
    accentColor: '#F59E0B',
  },
  {
    id: 'festival-celebration',
    name: 'Festival Celebration',
    hindiLabel: 'फेस्टिवल सेलिब्रेशन',
    shortDesc: 'Colorful marigold, amber & rose confetti drifting cleanly',
    category: 'celebration',
    accentColor: '#FB923C',
  },
  {
    id: 'cartoon-pop',
    name: 'Cartoon Pop Effect',
    hindiLabel: 'कार्टून पॉप',
    shortDesc: 'Playful bouncy beat pop, comic corner bursts & music notes',
    category: 'celebration',
    accentColor: '#EC4899',
  },
];

export function createDefaultVideoEffectPresetsConfig(): VideoEffectPresetsConfig {
  return {
    activePresets: [],
    intensity: 'medium',
  };
}

export interface VideoEffectCameraAdjust {
  zoom: number;
  panX: number;
  panY: number;
  rotate: number;
}

/**
 * Pure camera motion adjustment for Smooth Zoom, Slow Motion (visual drift only — audio stays synced),
 * and Cartoon Pop beat bounce. Identical across preview and MP4 export.
 */
export function computeVideoEffectCameraAdjust(
  config: VideoEffectPresetsConfig | undefined,
  timeSec: number,
  bassEnergy = 0,
): VideoEffectCameraAdjust {
  if (!config || !config.activePresets || config.activePresets.length === 0) {
    return { zoom: 1, panX: 0, panY: 0, rotate: 0 };
  }
  const mul = VIDEO_EFFECT_INTENSITY_SCALE[config.intensity] ?? 0.8;
  const set = new Set(config.activePresets);
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let rotate = 0;

  if (set.has('smooth-zoom')) {
    zoom *= 1 + (0.045 + Math.sin(timeSec * 0.42) * 0.032) * mul;
  }
  if (set.has('slow-motion')) {
    // Visual dreamy drift — does NOT alter audio playback speed or video duration
    zoom *= 1 + (0.03 + Math.sin(timeSec * 0.16) * 0.025) * mul;
    panX += Math.sin(timeSec * 0.14) * 14 * mul;
    panY += Math.cos(timeSec * 0.11) * 9 * mul;
    rotate += Math.sin(timeSec * 0.12) * 0.006 * mul;
  }
  if (set.has('cartoon-pop')) {
    zoom *= 1 + Math.max(0, bassEnergy - 0.18) * 0.048 * mul;
  }

  return { zoom, panX, panY, rotate };
}

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Renders all selected Video Effect Presets with tasteful intensity scaling so
 * the core video subject, photos, and lyrics remain clean and easy to watch.
 */
export function renderVideoEffectPresetsOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: VideoEffectPresetsConfig | undefined,
  timeSec: number,
  scaleRef: number,
  analysis: AudioAnalysisFrame,
): void {
  if (!config || !Array.isArray(config.activePresets) || config.activePresets.length === 0) return;
  const mul = VIDEO_EFFECT_INTENSITY_SCALE[config.intensity] ?? 0.8;
  const active = new Set(config.activePresets);
  const bass = Math.max(0, Math.min(1, analysis.bass));

  // 1. Cinematic Glow (warm radial perimeter halo)
  if (active.has('cinematic-glow')) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const r = Math.max(width, height) * 0.7;
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.5, r * 0.25, width * 0.5, height * 0.5, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.7, `rgba(251,191,36,${(0.06 * mul).toFixed(3)})`);
    grad.addColorStop(1, `rgba(245,158,11,${(0.22 * mul).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 2. Beat Flash (subtle bass-triggered light bloom, capped so never blinding)
  if (active.has('beat-flash') && bass > 0.24) {
    ctx.save();
    const strength = Math.min(0.24, (bass - 0.24) * 0.34 * mul);
    const grad = ctx.createRadialGradient(width / 2, height / 2, width * 0.1, width / 2, height / 2, Math.max(width, height) * 0.68);
    grad.addColorStop(0, `rgba(255,250,235,${(strength * 0.55).toFixed(3)})`);
    grad.addColorStop(1, `rgba(251,191,36,${strength.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 3. Slow Motion subtle dreamy vignette veil (accompanies camera drift)
  if (active.has('slow-motion')) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.34,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(139,92,246,${(0.14 * mul).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 4. Light Particles (floating bokeh orbs)
  if (active.has('light-particles')) {
    const count = Math.round(18 + mul * 16);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < count; i++) {
      const rx = pseudoRand(i * 3.1 + 1);
      const speed = 0.04 + pseudoRand(i * 5.7) * 0.05;
      const yNorm = 1 - ((timeSec * speed + pseudoRand(i * 9.3)) % 1);
      const x = rx * width + Math.sin(timeSec * 0.7 + i) * 24 * scaleRef;
      const y = yNorm * height;
      const radius = (4 + pseudoRand(i * 2.3) * 10) * scaleRef * (0.85 + mul * 0.25);
      const alpha = Math.sin(yNorm * Math.PI) * (0.28 + bass * 0.18) * mul;
      ctx.fillStyle = i % 2 === 0 ? `rgba(253,230,138,${Math.min(0.55, alpha).toFixed(3)})` : `rgba(255,255,255,${Math.min(0.45, alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. Sparkle (twinkling 4-point stars near edges so center stays clean)
  if (active.has('sparkle')) {
    const count = Math.round(10 + mul * 10);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < count; i++) {
      const edgeBand = i % 2 === 0 ? pseudoRand(i * 4.2) * 0.24 : 0.76 + pseudoRand(i * 4.2) * 0.24;
      const x = edgeBand * width;
      const y = (0.08 + pseudoRand(i * 7.8) * 0.84) * height;
      const twinkle = Math.max(0, Math.sin(timeSec * (2.6 + pseudoRand(i) * 2.2) + i * 1.7));
      if (twinkle < 0.15) continue;
      const size = (6 + twinkle * 12) * scaleRef * (0.7 + mul * 0.35);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = Math.min(0.85, twinkle * 0.7 * mul);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const rad = p % 2 === 0 ? size : size * 0.22;
        const a = (p * Math.PI) / 4;
        if (p === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 6. Color Pulse (subtle edge wash shifting smoothly)
  if (active.has('color-pulse')) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const hue = (timeSec * 36) % 360;
    const edgeAlpha = (0.08 + bass * 0.16) * mul;
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, `hsla(${hue.toFixed(0)}, 85%, 60%, ${edgeAlpha.toFixed(3)})`);
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `hsla(${((hue + 140) % 360).toFixed(0)}, 85%, 60%, ${edgeAlpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 7. Royal Golden Light (soft diagonal corner beams + warm gold motes)
  if (active.has('royal-golden-light')) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayAlpha = (0.07 + Math.sin(timeSec * 0.5) * 0.025 + bass * 0.04) * mul;
    const grad = ctx.createLinearGradient(0, 0, width * 0.72, height * 0.78);
    grad.addColorStop(0, `rgba(251,191,36,${Math.min(0.24, rayAlpha * 2).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(245,158,11,${rayAlpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width * 0.42, 0);
    ctx.lineTo(width * 0.85, height);
    ctx.lineTo(width * 0.2, height);
    ctx.closePath();
    ctx.fill();

    // Subtle floating gold dust
    for (let i = 0; i < 12; i++) {
      const gx = ((pseudoRand(i * 11.1) + timeSec * 0.015) % 1) * width;
      const gy = (pseudoRand(i * 6.3) * 0.85 + 0.05) * height;
      ctx.fillStyle = `rgba(253,224,71,${(0.35 * mul).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(gx, gy, (2.2 + pseudoRand(i * 2.9) * 3.5) * scaleRef, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 8. Festival Celebration (marigold, amber & rose confetti ribbons)
  if (active.has('festival-celebration')) {
    const palette = ['#F59E0B', '#FB923C', '#EC4899', '#FDE047', '#34D399'];
    const count = Math.round(16 + mul * 16);
    ctx.save();
    for (let i = 0; i < count; i++) {
      const speed = 0.08 + pseudoRand(i * 3.7) * 0.07;
      const yNorm = (timeSec * speed + pseudoRand(i * 8.1)) % 1;
      const x = pseudoRand(i * 2.7) * width + Math.sin(timeSec * 2 + i) * 28 * scaleRef;
      const y = yNorm * height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(timeSec * 2.4 + i);
      ctx.globalAlpha = Math.sin(yNorm * Math.PI) * Math.min(0.8, 0.58 * mul);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(-5 * scaleRef, -2.5 * scaleRef, 10 * scaleRef, 5 * scaleRef);
      ctx.restore();
    }
    ctx.restore();
  }

  // 9. Music Equalizer (compact sleek bottom-edge stereo equalizer)
  if (active.has('music-equalizer')) {
    const bars = 28;
    const totalW = width * 0.72;
    const startX = (width - totalW) / 2;
    const slotW = totalW / bars;
    const barW = Math.max(2, slotW * 0.58);
    const baseY = height * 0.94;
    const maxH = height * 0.085 * Math.min(1.15, mul + 0.15);
    const freq = analysis.frequencyData;

    ctx.save();
    const grad = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
    grad.addColorStop(0, '#22D3EE');
    grad.addColorStop(1, '#FBBF24');
    ctx.fillStyle = grad;
    ctx.globalAlpha = Math.min(0.85, 0.62 * mul + 0.18);
    for (let i = 0; i < bars; i++) {
      const bin = Math.min(freq.length - 1, Math.floor((Math.abs(i - bars / 2) / (bars / 2)) * freq.length * 0.6));
      const v = freq.length > 0 ? (freq[bin] || 0) / 255 : Math.abs(Math.sin(timeSec * 6 + i * 0.6)) * 0.5;
      const h = Math.max(4 * scaleRef, (v * 0.85 + 0.1) * maxH);
      const x = startX + i * slotW + (slotW - barW) / 2;
      ctx.fillRect(x, baseY - h, barW, h);
    }
    ctx.restore();
  }

  // 10. Audio Waveform (clean luminous ribbon near lower edge)
  if (active.has('audio-waveform')) {
    const td = analysis.timeDomainData;
    const spanW = width * 0.84;
    const startX = (width - spanW) / 2;
    const centerY = height * 0.89;
    const amp = height * 0.045 * mul;

    ctx.save();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = Math.max(2, 3.2 * scaleRef);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = Math.min(0.88, 0.65 * mul + 0.18);
    ctx.beginPath();
    const len = td.length > 1 ? td.length : 64;
    for (let i = 0; i < len; i++) {
      const x = startX + (i / (len - 1)) * spanW;
      const norm = td.length > 1 ? (td[i] - 128) / 128 : Math.sin(timeSec * 8 + i * 0.35) * 0.35;
      const y = centerY + norm * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 11. Cartoon Pop Effect (corner comic burst arcs & subtle edge bounce dots)
  if (active.has('cartoon-pop')) {
    ctx.save();
    const pulse = 1 + bass * 0.25 * mul;
    ctx.strokeStyle = `rgba(236,72,153,${Math.min(0.75, 0.45 * mul).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, 4 * scaleRef);
    ctx.lineCap = 'round';
    const corners: Array<[number, number, number]> = [
      [width * 0.06, height * 0.08, 0.4],
      [width * 0.94, height * 0.08, Math.PI - 0.4],
      [width * 0.06, height * 0.92, -0.4],
      [width * 0.94, height * 0.92, Math.PI + 0.4],
    ];
    for (const [cx, cy, baseAngle] of corners) {
      for (let k = -1; k <= 1; k++) {
        const a = baseAngle + k * 0.35;
        const r0 = 14 * scaleRef * pulse;
        const r1 = 30 * scaleRef * pulse;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
