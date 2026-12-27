import type {
  CartoonDanceConfig,
  CartoonDancePlacementPreset,
  CartoonDanceStyleId,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';

export interface CartoonDanceStyleDef {
  id: CartoonDanceStyleId;
  name: string;
  hindiLabel: string;
  shortDesc: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const CARTOON_PLACEMENT_PRESETS: Record<CartoonDancePlacementPreset, number> = {
  left: 22,
  center: 50,
  right: 78,
};

export const CARTOON_DANCE_STYLES: CartoonDanceStyleDef[] = [
  {
    id: 'cartoon-dancer',
    name: 'Cartoon Dancer',
    hindiLabel: 'कार्टून डांसर',
    shortDesc: 'Groovy original street dancer with wave arms & sneaker bounce',
    primaryColor: '#FBBF24',
    secondaryColor: '#38BDF8',
    accentColor: '#F472B6',
  },
  {
    id: 'cute-character',
    name: 'Cute Dancing Character',
    hindiLabel: 'क्यूट कैरेक्टर',
    shortDesc: 'Smiling chibi buddy hopping to the beat with floating notes',
    primaryColor: '#FB7185',
    secondaryColor: '#FDE68A',
    accentColor: '#F472B6',
  },
  {
    id: 'animated-mascot',
    name: 'Animated Mascot Dance',
    hindiLabel: 'मैस्कॉट डांस',
    shortDesc: 'Cheerful golden star mascot with flowing cape & sparkle glow',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF08A',
    accentColor: '#38BDF8',
  },
  {
    id: 'music-beat-dance',
    name: 'Music Beat Dance',
    hindiLabel: 'बीट डांस',
    shortDesc: 'Headphone DJ jumper pulsing with soundwave rings',
    primaryColor: '#38BDF8',
    secondaryColor: '#A78BFA',
    accentColor: '#FBBF24',
  },
  {
    id: 'celebration-dance',
    name: 'Celebration Dance',
    hindiLabel: 'सेलिब्रेशन डांस',
    shortDesc: 'Party hat dancer with joyful claps & rising confetti',
    primaryColor: '#34D399',
    secondaryColor: '#FBBF24',
    accentColor: '#FB7185',
  },
  {
    id: 'funny-dance',
    name: 'Funny Dance',
    hindiLabel: 'फनी डांस',
    shortDesc: 'Wobbly noodle-arm comedy dancer with goofy glasses & shimmy',
    primaryColor: '#A78BFA',
    secondaryColor: '#FBBF24',
    accentColor: '#22D3EE',
  },
  {
    id: 'festival-dance',
    name: 'Festival Dance',
    hindiLabel: 'फेस्टिवल डांस',
    shortDesc: 'Festive kurta & flowing dupatta groove with diya sparkle glow',
    primaryColor: '#FB923C',
    secondaryColor: '#FBBF24',
    accentColor: '#EC4899',
  },
  {
    id: 'royal-folk-dance',
    name: 'Royal Folk Dance',
    hindiLabel: 'रॉयल फोक डांस',
    shortDesc: 'Royal folk spinner with turban/crown & swirling golden skirt',
    primaryColor: '#E11D48',
    secondaryColor: '#F59E0B',
    accentColor: '#FDE68A',
  },
];

export function createDefaultCartoonDanceConfig(
  enabled = false,
  style: CartoonDanceStyleId = 'cartoon-dancer',
): CartoonDanceConfig {
  return {
    enabled,
    style,
    size: 1,
    positionX: CARTOON_PLACEMENT_PRESETS.right,
    positionY: 74,
    placement: 'right',
    opacity: 0.96,
    startTime: 0,
    endTime: null,
    beatSync: true,
  };
}

export function getCartoonDanceStyleDef(style: CartoonDanceStyleId): CartoonDanceStyleDef {
  return (
    CARTOON_DANCE_STYLES.find((s) => s.id === style) ?? CARTOON_DANCE_STYLES[0]
  );
}

export interface CartoonDancePose {
  bounceY: number;
  hipSwayX: number;
  bodyTilt: number;
  leftArmAngle: number;
  rightArmAngle: number;
  leftLegAngle: number;
  rightLegAngle: number;
  headBob: number;
  blink: boolean;
  scaleX: number;
  scaleY: number;
  beatBoost: number;
}

/**
 * Deterministic pose generator used by both preview and exported MP4 frames
 * (and directly unit-tested to guarantee real motion and beat reactivity).
 */
export function computeCartoonDancePose(
  style: CartoonDanceStyleId,
  timeSec: number,
  bassEnergy = 0,
  beatSync = true,
): CartoonDancePose {
  const safeBass = beatSync ? Math.max(0, Math.min(1, bassEnergy)) : 0;
  const speedMap: Record<CartoonDanceStyleId, number> = {
    'cartoon-dancer': 4.4,
    'cute-character': 5.0,
    'animated-mascot': 3.8,
    'music-beat-dance': 5.8,
    'celebration-dance': 6.0,
    'funny-dance': 6.6,
    'festival-dance': 4.8,
    'royal-folk-dance': 3.4,
  };
  const freq = speedMap[style] ?? 4.5;
  const phase = timeSec * freq;
  const beatBoost = safeBass * 0.45;
  const hop = Math.abs(Math.sin(phase));
  const sway = Math.sin(phase * 0.5);

  const blinkCycle = timeSec % 3.4;
  const blink = blinkCycle > 3.22;

  switch (style) {
    case 'funny-dance':
      return {
        bounceY: -(hop * 14 + beatBoost * 18),
        hipSwayX: sway * 16,
        bodyTilt: Math.sin(phase) * 0.24,
        leftArmAngle: -1.1 + Math.sin(phase * 1.9) * 1.15,
        rightArmAngle: 1.1 + Math.cos(phase * 1.9) * 1.15,
        leftLegAngle: Math.sin(phase) * 0.55,
        rightLegAngle: -Math.sin(phase) * 0.55,
        headBob: Math.sin(phase * 2) * 0.22,
        blink,
        scaleX: 1 + safeBass * 0.08 - hop * 0.06,
        scaleY: 1 - safeBass * 0.05 + hop * 0.08,
        beatBoost,
      };
    case 'royal-folk-dance':
      return {
        bounceY: -(hop * 8 + beatBoost * 12),
        hipSwayX: sway * 10,
        bodyTilt: Math.sin(phase * 0.8) * 0.1,
        leftArmAngle: -1.9 + Math.sin(phase) * 0.55,
        rightArmAngle: 1.9 - Math.sin(phase) * 0.55,
        leftLegAngle: Math.sin(phase) * 0.28,
        rightLegAngle: -Math.sin(phase) * 0.28,
        headBob: Math.cos(phase) * 0.08,
        blink,
        scaleX: 1 + Math.sin(phase * 0.5) * 0.06 + safeBass * 0.04,
        scaleY: 1 + hop * 0.04 + safeBass * 0.05,
        beatBoost,
      };
    case 'celebration-dance':
      return {
        bounceY: -(hop * 22 + beatBoost * 22),
        hipSwayX: sway * 12,
        bodyTilt: sway * 0.15,
        leftArmAngle: -2.4 + Math.sin(phase * 1.5) * 0.45,
        rightArmAngle: 2.4 - Math.sin(phase * 1.5) * 0.45,
        leftLegAngle: Math.sin(phase) * 0.42,
        rightLegAngle: -Math.sin(phase) * 0.42,
        headBob: Math.sin(phase) * 0.1,
        blink,
        scaleX: 1 + safeBass * 0.09,
        scaleY: 1 + hop * 0.06 + safeBass * 0.06,
        beatBoost,
      };
    case 'music-beat-dance':
      return {
        bounceY: -(hop * 16 + beatBoost * 24),
        hipSwayX: sway * 9,
        bodyTilt: sway * 0.12,
        leftArmAngle: -1.6 + Math.cos(phase) * 0.9,
        rightArmAngle: 1.6 + Math.sin(phase) * 0.9,
        leftLegAngle: Math.sin(phase) * 0.35,
        rightLegAngle: -Math.sin(phase) * 0.35,
        headBob: Math.sin(phase * 2) * (0.14 + safeBass * 0.16),
        blink,
        scaleX: 1 + safeBass * 0.1,
        scaleY: 1 - safeBass * 0.04 + hop * 0.05,
        beatBoost,
      };
    case 'cute-character':
      return {
        bounceY: -(hop * 18 + beatBoost * 16),
        hipSwayX: sway * 11,
        bodyTilt: sway * 0.14,
        leftArmAngle: -1.5 + Math.sin(phase * 1.4) * 0.7,
        rightArmAngle: 1.5 - Math.cos(phase * 1.4) * 0.7,
        leftLegAngle: Math.sin(phase) * 0.32,
        rightLegAngle: -Math.sin(phase) * 0.32,
        headBob: sway * 0.12,
        blink,
        scaleX: 1 + safeBass * 0.08 - hop * 0.04,
        scaleY: 1 + hop * 0.06,
        beatBoost,
      };
    case 'animated-mascot':
      return {
        bounceY: -(hop * 14 + beatBoost * 20),
        hipSwayX: sway * 10,
        bodyTilt: Math.sin(phase * 0.7) * 0.12,
        leftArmAngle: -1.4 + Math.sin(phase * 1.2) * 0.85,
        rightArmAngle: 1.4 + Math.sin(phase * 1.2) * 0.85,
        leftLegAngle: Math.sin(phase) * 0.3,
        rightLegAngle: -Math.sin(phase) * 0.3,
        headBob: Math.sin(phase) * 0.08,
        blink,
        scaleX: 1 + safeBass * 0.09,
        scaleY: 1 + safeBass * 0.09,
        beatBoost,
      };
    case 'festival-dance':
      return {
        bounceY: -(hop * 15 + beatBoost * 18),
        hipSwayX: sway * 13,
        bodyTilt: sway * 0.13,
        leftArmAngle: -2.0 + Math.sin(phase) * 0.75,
        rightArmAngle: 1.8 - Math.cos(phase) * 0.75,
        leftLegAngle: Math.sin(phase) * 0.38,
        rightLegAngle: -Math.sin(phase) * 0.38,
        headBob: Math.sin(phase * 1.5) * 0.09,
        blink,
        scaleX: 1 + safeBass * 0.06,
        scaleY: 1 + hop * 0.05 + safeBass * 0.04,
        beatBoost,
      };
    default: // 'cartoon-dancer'
      return {
        bounceY: -(hop * 16 + beatBoost * 20),
        hipSwayX: sway * 12,
        bodyTilt: sway * 0.14,
        leftArmAngle: -1.35 + Math.sin(phase * 1.25) * 0.95,
        rightArmAngle: 1.35 - Math.cos(phase * 1.25) * 0.95,
        leftLegAngle: Math.sin(phase) * 0.4,
        rightLegAngle: -Math.sin(phase) * 0.4,
        headBob: Math.sin(phase) * 0.1,
        blink,
        scaleX: 1 + safeBass * 0.07 - hop * 0.04,
        scaleY: 1 + hop * 0.06 + safeBass * 0.03,
        beatBoost,
      };
  }
}

export function isCartoonDanceActiveAtTime(
  config: CartoonDanceConfig | undefined,
  timeSec: number,
  totalDurationSec?: number,
): boolean {
  if (!config || !config.enabled) return false;
  const start = Math.max(0, config.startTime || 0);
  if (timeSec < start) return false;
  const end =
    config.endTime !== null && config.endTime > start
      ? config.endTime
      : totalDurationSec ?? Number.POSITIVE_INFINITY;
  return timeSec <= end;
}

function drawLimb(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
  thickness: number,
  color: string,
  shoeOrHandColor?: string,
  wobbly = false,
  timeSec = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  if (wobbly) {
    const wave = Math.sin(timeSec * 12) * length * 0.28;
    ctx.quadraticCurveTo(wave, length * 0.5, 0, length);
  } else {
    ctx.lineTo(0, length);
  }
  ctx.stroke();

  if (shoeOrHandColor) {
    ctx.fillStyle = shoeOrHandColor;
    ctx.beginPath();
    ctx.arc(0, length, thickness * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  headRadius: number,
  blink: boolean,
  style: CartoonDanceStyleId,
  accentColor: string,
) {
  const eyeX = headRadius * 0.32;
  const eyeY = -headRadius * 0.08;

  // Rosy cheeks for cute / mascot / celebration / festival
  if (
    style === 'cute-character' ||
    style === 'animated-mascot' ||
    style === 'celebration-dance' ||
    style === 'festival-dance'
  ) {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
    ctx.beginPath();
    ctx.arc(-headRadius * 0.52, headRadius * 0.22, headRadius * 0.16, 0, Math.PI * 2);
    ctx.arc(headRadius * 0.52, headRadius * 0.22, headRadius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.5, headRadius * 0.11);
  ctx.lineCap = 'round';
  if (blink) {
    ctx.beginPath();
    ctx.moveTo(-eyeX - headRadius * 0.13, eyeY);
    ctx.lineTo(-eyeX + headRadius * 0.13, eyeY);
    ctx.moveTo(eyeX - headRadius * 0.13, eyeY);
    ctx.lineTo(eyeX + headRadius * 0.13, eyeY);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, headRadius * 0.13, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, headRadius * 0.13, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-eyeX + headRadius * 0.04, eyeY - headRadius * 0.04, headRadius * 0.045, 0, Math.PI * 2);
    ctx.arc(eyeX + headRadius * 0.04, eyeY - headRadius * 0.04, headRadius * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Goofy glasses for funny-dance
  if (style === 'funny-dance') {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.max(2, headRadius * 0.1);
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, headRadius * 0.23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, headRadius * 0.23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-eyeX + headRadius * 0.23, eyeY);
    ctx.lineTo(eyeX - headRadius * 0.23, eyeY);
    ctx.stroke();
  }

  // Happy smile
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.8, headRadius * 0.1);
  ctx.beginPath();
  if (style === 'celebration-dance' || style === 'funny-dance') {
    ctx.fillStyle = '#0F172A';
    ctx.arc(0, headRadius * 0.24, headRadius * 0.24, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, headRadius * 0.34, headRadius * 0.12, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.arc(0, headRadius * 0.16, headRadius * 0.28, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
}

function drawFloatingNoteOrSpark(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  kind: 'note' | 'spark' | 'confetti' | 'heart',
  rot: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  if (kind === 'confetti') {
    ctx.fillRect(-size * 0.7, -size * 0.32, size * 1.4, size * 0.64);
  } else if (kind === 'spark') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : size * 0.32;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'heart') {
    const s = size * 0.6;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.8, -s * 1.5, 0, -s * 0.4);
    ctx.bezierCurveTo(s * 0.8, -s * 1.5, s * 1.6, -s * 0.2, 0, s * 0.9);
    ctx.fill();
  } else {
    // Musical note
    ctx.beginPath();
    ctx.ellipse(-size * 0.25, size * 0.35, size * 0.38, size * 0.28, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(size * 0.05, -size * 0.65, size * 0.16, size * 1.0);
    ctx.fillRect(size * 0.05, -size * 0.65, size * 0.55, size * 0.22);
  }
  ctx.restore();
}

function drawStarPolygon(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  radiusOuter: number,
  radiusInner: number,
  points = 5,
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? radiusOuter : radiusInner;
    const a = (i * Math.PI) / points - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

/**
 * Renders an original, transparent, beat-synchronized procedural Cartoon Dance character
 * identically in live preview AND exported MP4 frames.
 */
export function renderCartoonDanceOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  config: CartoonDanceConfig | undefined,
  timeSec: number,
  scaleRef: number,
  analysis: AudioAnalysisFrame,
  totalDurationSec?: number,
): void {
  if (!config || !isCartoonDanceActiveAtTime(config, timeSec, totalDurationSec)) return;

  const def = getCartoonDanceStyleDef(config.style);
  const baseOpacity = Math.max(0.1, Math.min(1, config.opacity ?? 0.96));
  const start = Math.max(0, config.startTime || 0);
  const fadeIn = Math.min(1, Math.max(0, (timeSec - start) / 0.45));
  const end =
    config.endTime !== null && config.endTime > start ? config.endTime : totalDurationSec;
  const fadeOut =
    end !== undefined ? Math.min(1, Math.max(0, (end - timeSec) / 0.45)) : 1;
  const alpha = baseOpacity * Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;

  const pose = computeCartoonDancePose(
    config.style,
    timeSec,
    analysis.bass,
    config.beatSync,
  );

  const posX = (Math.max(8, Math.min(92, config.positionX)) / 100) * width;
  const posY = (Math.max(18, Math.min(92, config.positionY)) / 100) * height;
  const unit = Math.min(width, height) * 0.145 * Math.max(0.4, Math.min(1.8, config.size));

  ctx.save();
  ctx.globalAlpha = alpha;

  // Ground shadow / beat pulse ring
  const shadowScale = Math.max(0.6, 1 + pose.bounceY / 60);
  ctx.save();
  ctx.translate(posX + pose.hipSwayX * scaleRef * 0.35, posY + unit * 0.62);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 0, unit * 0.56 * shadowScale, unit * 0.14 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (config.style === 'music-beat-dance' || config.style === 'cartoon-dancer' || config.style === 'festival-dance') {
    const ringPulse = (timeSec * 1.4) % 1;
    ctx.strokeStyle = def.secondaryColor;
    ctx.globalAlpha = alpha * (1 - ringPulse) * (0.45 + pose.beatBoost * 0.6);
    ctx.lineWidth = Math.max(2, unit * 0.045);
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      unit * (0.55 + ringPulse * 0.55),
      unit * (0.14 + ringPulse * 0.14),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();

  // Floating decorative particles around dancer
  const orbitCount = config.style === 'celebration-dance' || config.style === 'festival-dance' ? 6 : 4;
  for (let i = 0; i < orbitCount; i++) {
    const cycle = (timeSec * 0.8 + i * 0.27) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const px =
      posX +
      side * unit * (0.62 + Math.sin(timeSec * 2 + i * 1.9) * 0.22 + cycle * 0.18);
    const py = posY - unit * (0.2 + cycle * 1.15);
    const pColor = i % 3 === 0 ? def.primaryColor : i % 3 === 1 ? def.secondaryColor : def.accentColor;
    const kind =
      config.style === 'celebration-dance'
        ? 'confetti'
        : config.style === 'cute-character' && i % 2 === 0
          ? 'heart'
          : config.style === 'animated-mascot' || config.style === 'royal-folk-dance' || config.style === 'festival-dance'
            ? 'spark'
            : 'note';
    ctx.save();
    ctx.globalAlpha = alpha * Math.sin(cycle * Math.PI) * (0.7 + pose.beatBoost * 0.4);
    drawFloatingNoteOrSpark(ctx, px, py, unit * 0.14, pColor, kind, timeSec * 2 + i);
    ctx.restore();
  }

  // Main articulated character transform
  ctx.save();
  ctx.translate(
    posX + pose.hipSwayX * scaleRef * 0.7,
    posY + pose.bounceY * scaleRef * 0.85,
  );
  ctx.rotate(pose.bodyTilt);
  ctx.scale(pose.scaleX, pose.scaleY);

  const limbThick = Math.max(3, unit * 0.13);
  const wobbly = config.style === 'funny-dance';

  // Soft outer glow halo for mascot / festival / royal styles
  if (config.style === 'animated-mascot' || config.style === 'festival-dance' || config.style === 'royal-folk-dance') {
    const grad = ctx.createRadialGradient(0, -unit * 0.15, unit * 0.1, 0, -unit * 0.15, unit * 1.05);
    grad.addColorStop(0, `${def.secondaryColor}55`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -unit * 0.15, unit * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flowing back scarf/cape for animated-mascot & festival-dance
  if (config.style === 'animated-mascot' || config.style === 'festival-dance') {
    const wave = Math.sin(timeSec * 6.5) * unit * 0.25;
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.moveTo(-unit * 0.22, -unit * 0.2);
    ctx.quadraticCurveTo(-unit * 0.55 + wave, unit * 0.12, -unit * 0.48 + wave * 1.3, unit * 0.5);
    ctx.lineTo(unit * 0.18, unit * 0.35);
    ctx.closePath();
    ctx.fill();
  }

  // Legs
  drawLimb(ctx, -unit * 0.15, unit * 0.16, unit * 0.42, pose.leftLegAngle, limbThick, '#1E293B', def.primaryColor, wobbly, timeSec);
  drawLimb(ctx, unit * 0.15, unit * 0.16, unit * 0.42, pose.rightLegAngle, limbThick, '#1E293B', def.primaryColor, wobbly, timeSec + 0.5);

  // Arms behind/side
  drawLimb(ctx, -unit * 0.28, -unit * 0.18, unit * 0.44, pose.leftArmAngle, limbThick * 0.9, def.secondaryColor, '#FDE68A', wobbly, timeSec + 0.2);
  drawLimb(ctx, unit * 0.28, -unit * 0.18, unit * 0.44, pose.rightArmAngle, limbThick * 0.9, def.secondaryColor, '#FDE68A', wobbly, timeSec + 0.7);

  // Torso (style-distinct silhouettes)
  if (config.style === 'royal-folk-dance') {
    // Swirling layered ghaghra/royal robe
    const flare = 1 + Math.abs(Math.sin(timeSec * 3.4)) * 0.25;
    ctx.fillStyle = def.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-unit * 0.19, -unit * 0.24);
    ctx.lineTo(unit * 0.19, -unit * 0.24);
    ctx.quadraticCurveTo(unit * 0.48 * flare, unit * 0.12, unit * 0.55 * flare, unit * 0.42);
    ctx.quadraticCurveTo(0, unit * 0.5, -unit * 0.55 * flare, unit * 0.42);
    ctx.quadraticCurveTo(-unit * 0.48 * flare, unit * 0.12, -unit * 0.19, -unit * 0.24);
    ctx.closePath();
    ctx.fill();
    // Gold ornamental border
    ctx.strokeStyle = def.secondaryColor;
    ctx.lineWidth = Math.max(2, unit * 0.055);
    ctx.beginPath();
    ctx.moveTo(-unit * 0.52 * flare, unit * 0.36);
    ctx.quadraticCurveTo(0, unit * 0.45, unit * 0.52 * flare, unit * 0.36);
    ctx.stroke();
  } else if (config.style === 'animated-mascot') {
    // Star-shaped mascot body
    ctx.save();
    ctx.translate(0, -unit * 0.05);
    ctx.fillStyle = def.primaryColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, unit * 0.05);
    drawStarPolygon(ctx, unit * 0.56, unit * 0.34, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (config.style === 'cute-character') {
    // Soft plush rounded body
    ctx.fillStyle = def.primaryColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, unit * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, -unit * 0.02, unit * 0.36, unit * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Belly patch
    ctx.fillStyle = def.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, unit * 0.04, unit * 0.2, unit * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic rounded cartoon torso with outfit stripe
    ctx.fillStyle = def.primaryColor;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(2, unit * 0.04);
    ctx.beginPath();
    const w = unit * 0.52;
    const h = unit * 0.52;
    const r = unit * 0.18;
    ctx.moveTo(-w / 2 + r, -unit * 0.26);
    ctx.lineTo(w / 2 - r, -unit * 0.26);
    ctx.quadraticCurveTo(w / 2, -unit * 0.26, w / 2, -unit * 0.26 + r);
    ctx.lineTo(w / 2, -unit * 0.26 + h - r);
    ctx.quadraticCurveTo(w / 2, -unit * 0.26 + h, w / 2 - r, -unit * 0.26 + h);
    ctx.lineTo(-w / 2 + r, -unit * 0.26 + h);
    ctx.quadraticCurveTo(-w / 2, -unit * 0.26 + h, -w / 2, -unit * 0.26 + h - r);
    ctx.lineTo(-w / 2, -unit * 0.26 + r);
    ctx.quadraticCurveTo(-w / 2, -unit * 0.26, -w / 2 + r, -unit * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent diagonal / festive sash
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = Math.max(2, unit * 0.06);
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, -unit * 0.18);
    ctx.lineTo(w * 0.36, unit * 0.16);
    ctx.stroke();
  }

  // Head
  const headR = config.style === 'cute-character' ? unit * 0.38 : unit * 0.31;
  const headY = config.style === 'animated-mascot' ? -unit * 0.05 : -unit * 0.56;
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(pose.headBob);

  if (config.style !== 'animated-mascot') {
    // Cute round ears for cute-character
    if (config.style === 'cute-character') {
      ctx.fillStyle = def.primaryColor;
      ctx.beginPath();
      ctx.arc(-headR * 0.72, -headR * 0.68, headR * 0.3, 0, Math.PI * 2);
      ctx.arc(headR * 0.72, -headR * 0.68, headR * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = config.style === 'cute-character' ? '#FFF1F2' : '#FDE68A';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(2, unit * 0.04);
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawFace(ctx, headR, pose.blink, config.style, def.accentColor);

  // Head accessories per character
  if (config.style === 'cartoon-dancer') {
    // Stylish backward snapback cap
    ctx.fillStyle = def.secondaryColor;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.16, headR * 1.02, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-headR * 1.25, -headR * 0.25, headR * 0.85, headR * 0.18);
  } else if (config.style === 'music-beat-dance') {
    // Studio headphones pulsing with bass
    ctx.strokeStyle = def.secondaryColor;
    ctx.lineWidth = Math.max(3, headR * 0.2);
    ctx.beginPath();
    ctx.arc(0, -headR * 0.08, headR * 1.08, Math.PI * 1.02, -0.02);
    ctx.stroke();
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.ellipse(-headR * 1.05, 0, headR * 0.22, headR * 0.34 * (1 + pose.beatBoost * 0.25), 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 1.05, 0, headR * 0.22, headR * 0.34 * (1 + pose.beatBoost * 0.25), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.style === 'celebration-dance') {
    // Party hat
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.62, -headR * 0.68);
    ctx.lineTo(0, -headR * 1.78);
    ctx.lineTo(headR * 0.62, -headR * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.secondaryColor;
    ctx.beginPath();
    ctx.arc(0, -headR * 1.82, headR * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.style === 'royal-folk-dance' || config.style === 'festival-dance') {
    // Festive royal turban / crown
    ctx.fillStyle = def.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.72, headR * 1.05, headR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.9, headR * 0.22, 0, Math.PI * 2);
    ctx.fill();
    // Turban feather plume
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, headR * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, -headR * 1.05);
    ctx.quadraticCurveTo(headR * 0.45, -headR * 1.65, headR * 0.15, -headR * 1.9);
    ctx.stroke();
  } else if (config.style === 'funny-dance') {
    // Bouncy antenna tuft
    const wag = Math.sin(timeSec * 14) * headR * 0.3;
    ctx.strokeStyle = def.secondaryColor;
    ctx.lineWidth = Math.max(2, headR * 0.11);
    ctx.beginPath();
    ctx.moveTo(0, -headR * 0.95);
    ctx.quadraticCurveTo(wag, -headR * 1.45, wag * 1.3, -headR * 1.65);
    ctx.stroke();
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.arc(wag * 1.3, -headR * 1.65, headR * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
  ctx.restore();
}
