import type {
  StudioProject,
  TimelineTrack,
  TrackId,
} from '../types/studio';
import type { AudioAnalysisFrame } from './audioAnalysis';
import { findActiveCaption } from './srt';

export interface RenderResources {
  bgImage: HTMLImageElement | null;
  bgVideo: HTMLVideoElement | null;
  logoImage: HTMLImageElement | null;
  cachedBgCanvas?: HTMLCanvasElement | OffscreenCanvas | null;
}

export function canUseStaticBackgroundCache(project: StudioProject): boolean {
  const { background, effects, tracks } = project;
  if (background.mode === 'video') return false;
  const bgTrack = tracks.find((t) => t.id === 'background');
  if (bgTrack && (bgTrack.startTime > 0 || bgTrack.endTime < 99999)) {
    // Still safe when track spans entire duration, otherwise fall back to dynamic fade
    if (bgTrack.startTime > 0) return false;
  }
  const fxEnabled = tracks.find((t) => t.id === 'effects')?.enabled ?? true;
  if (fxEnabled && (effects.movingBg || effects.smoothZoom || (background.mode === 'gradient' && effects.gradientAnimation))) {
    return false;
  }
  return true;
}

export function renderBackgroundLayerToCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  project: StudioProject,
  bgImage: HTMLImageElement | null,
): void {
  const { background } = project;
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, width, height);

  if (background.mode === 'solid') {
    ctx.fillStyle = background.color1 || '#070B14';
    ctx.fillRect(0, 0, width, height);
  } else if (background.mode === 'gradient') {
    const rad = (background.gradientAngle * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.hypot(width, height) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * r,
      cy - Math.sin(rad) * r,
      cx + Math.cos(rad) * r,
      cy + Math.sin(rad) * r,
    );
    grad.addColorStop(0, background.color1 || '#070B14');
    grad.addColorStop(1, background.color2 || '#2A1806');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (background.mode === 'image' && bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    drawCoverImageOrVideo(
      ctx as CanvasRenderingContext2D,
      bgImage,
      bgImage.naturalWidth,
      bgImage.naturalHeight,
      width,
      height,
      background.fit,
      background.cropX,
      background.cropY,
      1,
      0,
      0,
    );
  } else {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.4,
      20,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8,
    );
    grad.addColorStop(0, '#131D35');
    grad.addColorStop(1, '#070B14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (background.dimOverlay > 0) {
    ctx.fillStyle = `rgba(5, 8, 16, ${Math.min(0.88, Math.max(0, background.dimOverlay))})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function isTrackActive(tracks: TimelineTrack[], id: TrackId, timeSec: number): boolean {
  const track = tracks.find((t) => t.id === id);
  if (!track) return true;
  if (!track.enabled) return false;
  return timeSec >= track.startTime && timeSec <= track.endTime;
}

function getTrackFadeAlpha(tracks: TimelineTrack[], id: TrackId, timeSec: number): number {
  const track = tracks.find((t) => t.id === id);
  if (!track) return 1;
  const fadeDur = 0.35;
  const inAlpha = Math.min(1, Math.max(0, (timeSec - track.startTime) / fadeDur));
  const outAlpha = Math.min(1, Math.max(0, (track.endTime - timeSec) / fadeDur));
  return Math.min(inAlpha, outAlpha);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | number[],
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radii);
    return;
  }
  const r = Array.isArray(radii) ? radii[0] : radii;
  const safeR = Math.max(0, Math.min(r, w / 2, h / 2));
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

function drawCoverImageOrVideo(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  mediaWidth: number,
  mediaHeight: number,
  width: number,
  height: number,
  fit: 'cover' | 'contain' | 'fill',
  cropX: number,
  cropY: number,
  zoomFactor: number,
  panX: number,
  panY: number,
) {
  if (!mediaWidth || !mediaHeight) return;

  ctx.save();
  ctx.translate(width / 2 + panX, height / 2 + panY);
  ctx.scale(zoomFactor, zoomFactor);

  if (fit === 'fill') {
    ctx.drawImage(media, -width / 2, -height / 2, width, height);
    ctx.restore();
    return;
  }

  const canvasRatio = width / height;
  const mediaRatio = mediaWidth / mediaHeight;

  let drawW = width;
  let drawH = height;

  if (fit === 'cover') {
    if (mediaRatio > canvasRatio) {
      drawH = height;
      drawW = height * mediaRatio;
    } else {
      drawW = width;
      drawH = width / mediaRatio;
    }
  } else {
    // contain
    if (mediaRatio > canvasRatio) {
      drawW = width;
      drawH = width / mediaRatio;
    } else {
      drawH = height;
      drawW = height * mediaRatio;
    }
  }

  const maxOffsetX = Math.max(0, (drawW - width) / 2);
  const maxOffsetY = Math.max(0, (drawH - height) / 2);
  const offsetX = (cropX / 50) * maxOffsetX;
  const offsetY = (cropY / 50) * maxOffsetY;

  ctx.drawImage(media, -drawW / 2 - offsetX, -drawH / 2 - offsetY, drawW, drawH);
  ctx.restore();
}

export function renderStudioFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  project: StudioProject,
  analysis: AudioAnalysisFrame,
  timeSec: number,
  resources: RenderResources,
): void {
  const { background, visualizer, effects, logo, textOverlay, captions, tracks } = project;
  const scaleRef = Math.min(width, height) / 1080;
  const bassBoost = effects.soundReactive ? 1 + analysis.bass * 0.35 * effects.intensity : 1;

  // 1. Background Track
  if (isTrackActive(tracks, 'background', timeSec)) {
    const bgAlpha = getTrackFadeAlpha(tracks, 'background', timeSec);
    if (resources.cachedBgCanvas && bgAlpha >= 0.99) {
      ctx.drawImage(resources.cachedBgCanvas, 0, 0);
    } else {
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = bgAlpha;

      const fxActive = isTrackActive(tracks, 'effects', timeSec);
      const zoom =
        fxActive && effects.smoothZoom
          ? 1.03 + Math.sin(timeSec * 0.28) * 0.03 + (effects.soundReactive ? analysis.bass * 0.035 * effects.intensity : 0)
          : 1;
      const panX = fxActive && effects.movingBg ? Math.sin(timeSec * 0.35) * 18 * scaleRef : 0;
      const panY = fxActive && effects.movingBg ? Math.cos(timeSec * 0.25) * 12 * scaleRef : 0;

      if (resources.cachedBgCanvas) {
        ctx.drawImage(resources.cachedBgCanvas, 0, 0);
      } else if (background.mode === 'solid') {
        ctx.fillStyle = background.color1 || '#070B14';
        ctx.fillRect(0, 0, width, height);
      } else if (background.mode === 'gradient') {
        const animAngle =
          fxActive && effects.gradientAnimation
            ? background.gradientAngle + timeSec * 18
            : background.gradientAngle;
        const rad = (animAngle * Math.PI) / 180;
        const cx = width / 2;
        const cy = height / 2;
        const r = Math.hypot(width, height) / 2;
        const grad = ctx.createLinearGradient(
          cx - Math.cos(rad) * r,
          cy - Math.sin(rad) * r,
          cx + Math.cos(rad) * r,
          cy + Math.sin(rad) * r,
        );
        grad.addColorStop(0, background.color1 || '#070B14');
        grad.addColorStop(1, background.color2 || '#2A1806');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else if (
        background.mode === 'video' &&
        resources.bgVideo &&
        resources.bgVideo.readyState >= 2
      ) {
        drawCoverImageOrVideo(
          ctx as CanvasRenderingContext2D,
          resources.bgVideo,
          resources.bgVideo.videoWidth,
          resources.bgVideo.videoHeight,
          width,
          height,
          background.fit,
          background.cropX,
          background.cropY,
          zoom,
          panX,
          panY,
        );
      } else if (background.mode === 'image' && resources.bgImage && resources.bgImage.complete && resources.bgImage.naturalWidth > 0) {
        drawCoverImageOrVideo(
          ctx as CanvasRenderingContext2D,
          resources.bgImage,
          resources.bgImage.naturalWidth,
          resources.bgImage.naturalHeight,
          width,
          height,
          background.fit,
          background.cropX,
          background.cropY,
          zoom,
          panX,
          panY,
        );
      } else {
        const grad = ctx.createRadialGradient(width * 0.5, height * 0.4, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
        grad.addColorStop(0, '#131D35');
        grad.addColorStop(1, '#070B14');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Dim scrim for readability (skip if already baked into cachedBgCanvas)
      if (!resources.cachedBgCanvas && background.dimOverlay > 0) {
        ctx.fillStyle = `rgba(5, 8, 16, ${Math.min(0.88, Math.max(0, background.dimOverlay))})`;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Effects Track (Light Rays & Particles behind visualizer)
  if (isTrackActive(tracks, 'effects', timeSec)) {
    const fxAlpha = getTrackFadeAlpha(tracks, 'effects', timeSec) * effects.intensity;
    ctx.save();

    if (effects.lightRays) {
      const rayCount = 5;
      for (let i = 0; i < rayCount; i++) {
        const angle = -0.35 + i * 0.18 + Math.sin(timeSec * 0.4 + i) * 0.06;
        const originX = width * (0.2 + i * 0.15);
        const rayWidth = width * (0.11 + analysis.mid * 0.06);
        const grad = ctx.createLinearGradient(originX, 0, originX + Math.sin(angle) * height, height);
        grad.addColorStop(0, `rgba(245, 158, 11, ${0.14 * fxAlpha * bassBoost})`);
        grad.addColorStop(0.6, `rgba(251, 191, 36, ${0.04 * fxAlpha})`);
        grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(originX - rayWidth * 0.25, 0);
        ctx.lineTo(originX + rayWidth * 0.25, 0);
        ctx.lineTo(originX + Math.sin(angle) * height + rayWidth, height);
        ctx.lineTo(originX + Math.sin(angle) * height - rayWidth, height);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (effects.particles) {
      const count = 42;
      for (let i = 0; i < count; i++) {
        // Deterministic pseudo-random per particle index
        const seed1 = ((i * 73856093) % 1000) / 1000;
        const seed2 = ((i * 19349663) % 1000) / 1000;
        const seed3 = ((i * 83492791) % 1000) / 1000;
        const speed = (0.04 + seed3 * 0.08) * (effects.soundReactive ? 1 + analysis.treble * 0.8 : 1);
        const px = ((seed1 + Math.sin(timeSec * 0.3 + i) * 0.025) % 1) * width;
        const py = ((1 - ((seed2 + timeSec * speed) % 1)) * height);
        const radius = (1.8 + seed3 * 3.5) * scaleRef * (effects.soundReactive ? 1 + analysis.rms * 0.5 : 1);
        const alpha = (0.2 + seed1 * 0.5) * Math.min(1, fxAlpha);

        ctx.fillStyle = i % 3 === 0 ? `rgba(253, 230, 138, ${alpha})` : `rgba(245, 158, 11, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (effects.musicBars) {
      const edgeBars = 28;
      const barW = width / (edgeBars * 2);
      ctx.fillStyle = `rgba(245, 158, 11, ${0.28 * Math.min(1, fxAlpha)})`;
      for (let i = 0; i < edgeBars; i++) {
        const freqIdx = Math.floor((i / edgeBars) * (analysis.frequencyData.length * 0.7));
        const amp = (analysis.frequencyData[freqIdx] || 0) / 255;
        const h = (8 + amp * 42 * bassBoost) * scaleRef;
        const x = (i / edgeBars) * width;
        ctx.fillRect(x, height - h, barW, h);
      }
    }

    ctx.restore();
  }

  // 3. Visualizer Track
  if (visualizer.enabled && isTrackActive(tracks, 'visualizer', timeSec)) {
    const visAlpha = getTrackFadeAlpha(tracks, 'visualizer', timeSec);
    ctx.save();
    ctx.globalAlpha = visAlpha;

    if (effects.glow && isTrackActive(tracks, 'effects', timeSec)) {
      ctx.shadowColor = visualizer.primaryColor;
      ctx.shadowBlur = (16 + analysis.bass * 24) * scaleRef * effects.intensity;
    }

    const centerY = (visualizer.positionY / 100) * height;
    const freq = analysis.frequencyData;
    const td = analysis.timeDomainData;
    const sens = visualizer.sensitivity;
    const vScale = visualizer.scale;

    if (visualizer.type === 'equalizer') {
      const bars = visualizer.barCount;
      const totalWidth = width * 0.78 * Math.min(1.15, vScale);
      const startX = (width - totalWidth) / 2;
      const slotW = totalWidth / bars;
      const barW = Math.max(2, slotW * 0.64);
      const maxH = height * 0.28 * vScale;

      const grad = ctx.createLinearGradient(0, centerY - maxH, 0, centerY + 10);
      grad.addColorStop(0, visualizer.secondaryColor);
      grad.addColorStop(1, visualizer.primaryColor);
      ctx.fillStyle = grad;

      for (let i = 0; i < bars; i++) {
        const bin = Math.min(freq.length - 1, Math.floor((i / bars) * (freq.length * 0.78)));
        const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
        const barH = Math.max(6 * scaleRef, val * maxH);
        const x = startX + i * slotW + (slotW - barW) / 2;
        const y = centerY - barH;
        const radius = Math.min(barW / 2, 4 * scaleRef);
        ctx.beginPath();
        drawRoundedRect(ctx, x, y, barW, barH, [radius, radius, 2, 2]);
        ctx.fill();
      }
    } else if (visualizer.type === 'waveform') {
      const spanW = width * 0.82 * Math.min(1.15, vScale);
      const startX = (width - spanW) / 2;
      const ampH = height * 0.16 * vScale * sens;

      ctx.strokeStyle = visualizer.primaryColor;
      ctx.lineWidth = Math.max(2.5, 4 * scaleRef);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < td.length; i++) {
        const x = startX + (i / (td.length - 1)) * spanW;
        const norm = (td[i] - 128) / 128;
        const y = centerY + norm * ampH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Mirror subtle secondary ribbon
      ctx.strokeStyle = visualizer.secondaryColor;
      ctx.globalAlpha = visAlpha * 0.4;
      ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
      ctx.beginPath();
      for (let i = 0; i < td.length; i++) {
        const x = startX + (i / (td.length - 1)) * spanW;
        const norm = (td[i] - 128) / 128;
        const y = centerY - norm * ampH * 0.65;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (visualizer.type === 'circular') {
      const cx = width / 2;
      const cy = centerY;
      const baseR = Math.min(width, height) * 0.16 * vScale * (1 + analysis.bass * 0.08);
      const bars = visualizer.barCount;
      const maxLen = Math.min(width, height) * 0.16 * vScale;

      ctx.strokeStyle = visualizer.primaryColor;
      ctx.lineWidth = Math.max(2, 3.5 * scaleRef);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
        const bin = Math.min(freq.length - 1, Math.floor((i / bars) * (freq.length * 0.72)));
        const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
        const len = 8 * scaleRef + val * maxLen;
        const x1 = cx + Math.cos(angle) * (baseR + 6 * scaleRef);
        const y1 = cy + Math.sin(angle) * (baseR + 6 * scaleRef);
        const x2 = cx + Math.cos(angle) * (baseR + 6 * scaleRef + len);
        const y2 = cy + Math.sin(angle) * (baseR + 6 * scaleRef + len);

        ctx.strokeStyle = i % 2 === 0 ? visualizer.primaryColor : visualizer.secondaryColor;
        ctx.lineWidth = Math.max(2, (baseR * 2 * Math.PI) / (bars * 1.9));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    } else if (visualizer.type === 'spectrum') {
      const spanW = width * 0.84 * Math.min(1.15, vScale);
      const startX = (width - spanW) / 2;
      const maxH = height * 0.25 * vScale;
      const bins = Math.min(80, freq.length);

      const fillGrad = ctx.createLinearGradient(0, centerY - maxH, 0, centerY);
      fillGrad.addColorStop(0, visualizer.secondaryColor);
      fillGrad.addColorStop(0.5, visualizer.primaryColor);
      fillGrad.addColorStop(1, 'rgba(245, 158, 11, 0.05)');

      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      for (let i = 0; i < bins; i++) {
        const x = startX + (i / (bins - 1)) * spanW;
        const val = Math.min(1, ((freq[i] || 0) / 255) * sens);
        const y = centerY - val * maxH;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(startX + spanW, centerY);
      ctx.closePath();
      ctx.fillStyle = fillGrad;
      ctx.fill();

      ctx.strokeStyle = visualizer.secondaryColor;
      ctx.lineWidth = Math.max(2, 3 * scaleRef);
      ctx.beginPath();
      for (let i = 0; i < bins; i++) {
        const x = startX + (i / (bins - 1)) * spanW;
        const val = Math.min(1, ((freq[i] || 0) / 255) * sens);
        const y = centerY - val * maxH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (visualizer.type === 'pulse') {
      const cx = width / 2;
      const cy = centerY;
      const energy = Math.min(1, (analysis.bass * 0.65 + analysis.rms * 0.5) * sens);
      const baseR = Math.min(width, height) * 0.11 * vScale;
      const r = baseR * (1 + energy * 0.65);

      const radial = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.9);
      radial.addColorStop(0, visualizer.secondaryColor);
      radial.addColorStop(0.45, visualizer.primaryColor);
      radial.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = radial;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = visualizer.secondaryColor;
      ctx.lineWidth = 3 * scaleRef;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (visualizer.type === 'rings') {
      const cx = width / 2;
      const cy = centerY;
      const ringCount = 5;
      const maxR = Math.min(width, height) * 0.3 * vScale;

      for (let i = 0; i < ringCount; i++) {
        const bin = Math.min(freq.length - 1, i * 10 + 2);
        const val = Math.min(1, ((freq[bin] || 0) / 255) * sens);
        const phase = ((timeSec * 0.45 + i / ringCount) % 1);
        const radius = maxR * (0.2 + phase * 0.8) * (0.85 + val * 0.35);
        const alpha = (1 - phase) * 0.85 * visAlpha;

        ctx.strokeStyle = i % 2 === 0 ? visualizer.primaryColor : visualizer.secondaryColor;
        ctx.globalAlpha = Math.max(0.08, alpha);
        ctx.lineWidth = (2 + val * 4) * scaleRef;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // 4. Logo Track
  if (
    logo.dataUrl &&
    resources.logoImage &&
    resources.logoImage.complete &&
    resources.logoImage.naturalWidth > 0 &&
    isTrackActive(tracks, 'logo', timeSec)
  ) {
    const logoAlpha = getTrackFadeAlpha(tracks, 'logo', timeSec) * logo.opacity;
    const targetW = (logo.size / 100) * width;
    const ratio = resources.logoImage.naturalHeight / resources.logoImage.naturalWidth;
    const targetH = targetW * ratio;
    const margin = logo.margin * scaleRef;

    let lx = margin;
    let ly = margin;
    if (logo.placement === 'top-right') {
      lx = width - targetW - margin;
      ly = margin;
    } else if (logo.placement === 'bottom-left') {
      lx = margin;
      ly = height - targetH - margin;
    } else if (logo.placement === 'bottom-right') {
      lx = width - targetW - margin;
      ly = height - targetH - margin;
    } else if (logo.placement === 'center') {
      lx = (width - targetW) / 2;
      ly = (height - targetH) / 2;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, logoAlpha));
    ctx.drawImage(resources.logoImage, lx, ly, targetW, targetH);
    ctx.restore();
  }

  // 5. Title & Text Overlay Track
  if (isTrackActive(tracks, 'text', timeSec)) {
    const textTrack = tracks.find((t) => t.id === 'text');
    const relTime = Math.max(0, timeSec - (textTrack?.startTime ?? 0));
    let alpha = getTrackFadeAlpha(tracks, 'text', timeSec);
    let offsetY = 0;
    let scaleAnim = 1;

    if (textOverlay.animation === 'fade') {
      alpha *= Math.min(1, relTime / 0.8);
    } else if (textOverlay.animation === 'slide') {
      const p = Math.min(1, relTime / 0.7);
      const ease = 1 - Math.pow(1 - p, 3);
      offsetY = (1 - ease) * 32 * scaleRef;
      alpha *= p;
    } else if (textOverlay.animation === 'pulse') {
      scaleAnim = 1 + analysis.bass * 0.045;
    }

    if (textOverlay.title || textOverlay.artist || textOverlay.album || textOverlay.subtitle || textOverlay.customText) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let baseY = height * 0.22;
      if (textOverlay.position === 'center') baseY = height * 0.46;
      else if (textOverlay.position === 'bottom') baseY = height * 0.78;

      ctx.translate(width / 2, baseY + offsetY);
      ctx.scale(scaleAnim, scaleAnim);

      const fontFace =
        textOverlay.fontFamily === 'Georgia'
          ? 'Georgia, serif'
          : `"${textOverlay.fontFamily}", sans-serif`;

      const titlePx = Math.round(58 * scaleRef * textOverlay.size);
      const artistPx = Math.round(28 * scaleRef * textOverlay.size);
      const subPx = Math.round(20 * scaleRef * textOverlay.size);

      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 18 * scaleRef;

      if (textOverlay.subtitle) {
        ctx.font = `600 ${subPx}px ${fontFace}`;
        ctx.fillStyle = textOverlay.accentColor;
        ctx.fillText(textOverlay.subtitle, 0, -titlePx * 0.95);
      }

      if (textOverlay.title) {
        ctx.font = `700 ${titlePx}px ${fontFace}`;
        ctx.fillStyle = textOverlay.color;
        ctx.fillText(textOverlay.title, 0, 0);
      }

      const metaParts = [textOverlay.artist, textOverlay.album].filter(Boolean);
      if (metaParts.length > 0) {
        ctx.font = `500 ${artistPx}px ${fontFace}`;
        ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
        ctx.fillText(metaParts.join('  ·  '), 0, titlePx * 0.78);
      }

      if (textOverlay.customText) {
        ctx.font = `400 ${Math.round(subPx * 0.95)}px ${fontFace}`;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.fillText(textOverlay.customText, 0, titlePx * 1.35);
      }

      ctx.restore();
    }
  }

  // 6. Lyrics / Captions Track
  if (isTrackActive(tracks, 'lyrics', timeSec)) {
    const activeCue = findActiveCaption(captions, timeSec);
    if (activeCue) {
      const cueFadeIn = Math.min(1, (timeSec - activeCue.startTime) / 0.2);
      const cueFadeOut = Math.min(1, (activeCue.endTime - timeSec) / 0.2);
      const cueAlpha = Math.max(0, Math.min(1, Math.min(cueFadeIn, cueFadeOut))) * getTrackFadeAlpha(tracks, 'lyrics', timeSec);

      ctx.save();
      ctx.globalAlpha = cueAlpha;
      const lyricFontSize = Math.round(34 * scaleRef * Math.max(0.85, textOverlay.size * 0.95));
      const fontFace =
        textOverlay.fontFamily === 'Georgia'
          ? 'Georgia, serif'
          : `"${textOverlay.fontFamily}", sans-serif`;
      ctx.font = `600 ${lyricFontSize}px ${fontFace}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const lines = activeCue.text.split('\n').slice(0, 3);
      const lineHeight = lyricFontSize * 1.35;
      const lyricY = textOverlay.position === 'bottom' ? height * 0.56 : height * 0.87;

      // Measure box for clean readable scrim behind lyric line
      let maxLineW = 0;
      for (const line of lines) {
        maxLineW = Math.max(maxLineW, ctx.measureText(line).width);
      }

      const padX = 28 * scaleRef;
      const padY = 14 * scaleRef;
      const boxW = Math.min(width * 0.9, maxLineW + padX * 2);
      const boxH = lines.length * lineHeight + padY * 1.5;

      ctx.fillStyle = 'rgba(7, 11, 20, 0.68)';
      ctx.beginPath();
      drawRoundedRect(ctx, (width - boxW) / 2, lyricY - boxH / 2, boxW, boxH, 10 * scaleRef);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8 * scaleRef;
      const startLineY = lyricY - ((lines.length - 1) * lineHeight) / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, startLineY + idx * lineHeight, width * 0.86);
      });

      ctx.restore();
    }
  }
}
