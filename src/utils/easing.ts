import type { EasingCurve, StudioLayer, StudioLayerKind } from '../types/studio';

export const EASING_OPTIONS: Array<{ id: EasingCurve; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'ease-in', label: 'Ease In' },
  { id: 'ease-out', label: 'Ease Out' },
  { id: 'ease-in-out', label: 'Ease In-Out' },
  { id: 'spring', label: 'Spring' },
  { id: 'bounce', label: 'Bounce' },
];

export const BLEND_MODE_OPTIONS: Array<{ id: StudioLayer['blendMode']; label: string }> = [
  { id: 'source-over', label: 'Normal' },
  { id: 'screen', label: 'Screen' },
  { id: 'lighter', label: 'Add (Glow)' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'soft-light', label: 'Soft Light' },
];

export function evaluateEasing(curve: EasingCurve, rawT: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(rawT) ? rawT : 0));
  switch (curve) {
    case 'linear':
      return t;
    case 'ease-in':
      return t * t * t;
    case 'ease-out':
      return 1 - Math.pow(1 - t, 3);
    case 'ease-in-out':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'spring': {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3.2;
      const val = Math.pow(2, -9 * t) * Math.sin((t * 9 - 0.75) * c4) + 1;
      return Math.max(0, Math.min(1.2, val));
    }
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (t < 1 / d1) {
        return n1 * t * t;
      } else if (t < 2 / d1) {
        const u = t - 1.5 / d1;
        return n1 * u * u + 0.75;
      } else if (t < 2.5 / d1) {
        const u = t - 2.25 / d1;
        return n1 * u * u + 0.9375;
      } else {
        const u = t - 2.625 / d1;
        return n1 * u * u + 0.984375;
      }
    }
    default:
      return t;
  }
}

export interface LayerTimingState {
  active: boolean;
  alpha: number;
  progress: number;
  enterProgress: number;
  exitProgress: number;
}

export function getLayerTimingState(
  layer: StudioLayer | undefined,
  timeSec: number,
): LayerTimingState {
  if (!layer) {
    return { active: true, alpha: 1, progress: 1, enterProgress: 1, exitProgress: 1 };
  }
  if (!layer.visible) {
    return { active: false, alpha: 0, progress: 0, enterProgress: 0, exitProgress: 0 };
  }

  const start = Math.max(0, Number.isFinite(layer.startTime) ? layer.startTime : 0);
  const end = Math.max(start + 0.1, Number.isFinite(layer.endTime) ? layer.endTime : 99999);
  if (timeSec < start || timeSec > end) {
    return { active: false, alpha: 0, progress: 0, enterProgress: 0, exitProgress: 0 };
  }

  const totalSpan = Math.max(0.1, end - start);
  const progress = Math.max(0, Math.min(1, (timeSec - start) / totalSpan));
  const animDur = Math.max(0.05, Math.min(layer.animationDuration || 0.4, totalSpan * 0.5));
  const rawEnter = Math.max(0, Math.min(1, (timeSec - start) / animDur));
  const rawExit = Math.max(0, Math.min(1, (end - timeSec) / animDur));
  const enterEased = Math.max(0, Math.min(1, evaluateEasing(layer.easing, rawEnter)));
  const exitEased = Math.max(0, Math.min(1, evaluateEasing('ease-out', rawExit)));
  const baseOpacity = Math.max(0, Math.min(1, Number.isFinite(layer.opacity) ? layer.opacity : 1));

  return {
    active: true,
    alpha: Math.max(0, Math.min(1, baseOpacity * Math.min(enterEased, exitEased))),
    progress,
    enterProgress: evaluateEasing(layer.easing, rawEnter),
    exitProgress: exitEased,
  };
}

export function createDefaultLayers(durationSec = 30): StudioLayer[] {
  const safeEnd = Math.max(10, Math.round(durationSec * 10) / 10);
  const defs: Array<{ id: string; name: string; kind: StudioLayerKind; easing: EasingCurve; blendMode: StudioLayer['blendMode'] }> = [
    { id: 'layer-bg', name: 'Background Canvas', kind: 'background', easing: 'linear', blendMode: 'source-over' },
    { id: 'layer-image', name: 'Photo / Artwork', kind: 'image', easing: 'ease-out', blendMode: 'source-over' },
    { id: 'layer-video', name: 'Video Backdrop', kind: 'video', easing: 'ease-out', blendMode: 'source-over' },
    { id: 'layer-lighting', name: 'Volumetric Lighting', kind: 'lighting', easing: 'ease-in-out', blendMode: 'screen' },
    { id: 'layer-particles', name: 'Atmosphere & Particles', kind: 'particles', easing: 'ease-out', blendMode: 'lighter' },
    { id: 'layer-effects', name: '2026 Visual FX', kind: 'effects', easing: 'ease-in-out', blendMode: 'source-over' },
    { id: 'layer-visualizer', name: 'Audio Visualizer', kind: 'visualizer', easing: 'spring', blendMode: 'source-over' },
    { id: 'layer-text', name: 'Title & Text Overlay', kind: 'text', easing: 'spring', blendMode: 'source-over' },
    { id: 'layer-lyrics', name: 'Lyrics & Captions', kind: 'lyrics', easing: 'ease-out', blendMode: 'source-over' },
  ];

  return defs.map((item, idx) => ({
    id: item.id,
    name: item.name,
    kind: item.kind,
    visible: true,
    locked: item.kind === 'background',
    opacity: 1,
    blendMode: item.blendMode,
    startTime: 0,
    endTime: safeEnd,
    animationDuration: 0.45,
    easing: item.easing,
    order: idx,
  }));
}

export function normalizeLayerOrder(layers: StudioLayer[]): StudioLayer[] {
  return [...layers]
    .sort((a, b) => a.order - b.order)
    .map((layer, idx) => ({ ...layer, order: idx }));
}

export function reorderLayers(
  layers: StudioLayer[],
  fromIndex: number,
  toIndex: number,
): StudioLayer[] {
  const ordered = normalizeLayerOrder(layers);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ordered.length ||
    toIndex >= ordered.length ||
    fromIndex === toIndex
  ) {
    return ordered;
  }
  const source = ordered[fromIndex];
  if (!source || source.locked) return ordered;
  const [moved] = ordered.splice(fromIndex, 1);
  ordered.splice(toIndex, 0, moved);
  return ordered.map((layer, idx) => ({ ...layer, order: idx }));
}

export function moveLayer(
  layers: StudioLayer[],
  id: string,
  direction: 'up' | 'down',
): StudioLayer[] {
  const ordered = normalizeLayerOrder(layers);
  const idx = ordered.findIndex((l) => l.id === id);
  if (idx === -1 || ordered[idx].locked) return ordered;
  const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return ordered;
  return reorderLayers(ordered, idx, targetIdx);
}

export function duplicateLayer(layers: StudioLayer[], id: string): StudioLayer[] {
  const ordered = normalizeLayerOrder(layers);
  const idx = ordered.findIndex((l) => l.id === id);
  if (idx === -1) return ordered;
  const source = ordered[idx];
  const copy: StudioLayer = {
    ...source,
    id: `layer-${source.kind}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`,
    name: `${source.name} Copy`,
    locked: false,
  };
  ordered.splice(idx + 1, 0, copy);
  return ordered.map((layer, order) => ({ ...layer, order }));
}

export function deleteLayer(layers: StudioLayer[], id: string): StudioLayer[] {
  const ordered = normalizeLayerOrder(layers);
  if (ordered.length <= 1) return ordered;
  const target = ordered.find((l) => l.id === id);
  if (!target || target.locked) return ordered;
  return ordered
    .filter((l) => l.id !== id)
    .map((layer, order) => ({ ...layer, order }));
}
