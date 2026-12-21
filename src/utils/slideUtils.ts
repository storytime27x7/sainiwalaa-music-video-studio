import {
  MAX_SLIDE_ITEMS,
  type HotSlideTemplate,
  type SlideItem,
  type SlideShowConfig,
  type SlideTextLayer,
  type SlideTransitionId,
  type TextSlideAnimationId,
} from '../types/studio';

export function makeSlideId(prefix = 'slide'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 10000)}`;
}

export function createSlideTextLayer(
  text: string,
  opts: Partial<SlideTextLayer> = {},
): SlideTextLayer {
  return {
    id: opts.id ?? makeSlideId('txt'),
    text,
    fontFamily: opts.fontFamily ?? 'Outfit',
    fontSize: opts.fontSize ?? 1.0,
    color: opts.color ?? '#FFFFFF',
    accentColor: opts.accentColor ?? '#F59E0B',
    positionX: opts.positionX ?? 50,
    positionY: opts.positionY ?? 72,
    align: opts.align ?? 'center',
    outline: opts.outline ?? false,
    shadow: opts.shadow ?? true,
    opacity: opts.opacity ?? 1,
    speed: opts.speed ?? 1,
    startTime: opts.startTime ?? 0,
    endTime: opts.endTime ?? 3,
    animation: opts.animation ?? 'smooth-reveal',
    bold: opts.bold ?? true,
    uppercase: opts.uppercase ?? false,
  };
}

export function createSlideItem(
  opts: Partial<SlideItem> = {},
): SlideItem {
  const duration = Math.max(0.8, Math.min(30, Number(opts.duration) || 3));
  return {
    id: opts.id ?? makeSlideId('slide'),
    mediaType: opts.mediaType ?? 'placeholder',
    mediaKey: opts.mediaKey ?? null,
    previewUrl: opts.previewUrl ?? null,
    fileName: opts.fileName ?? null,
    duration,
    motion: opts.motion ?? 'ken-burns',
    fit: opts.fit ?? 'cover',
    cropX: opts.cropX ?? 0,
    cropY: opts.cropY ?? 0,
    rotation: opts.rotation ?? 0,
    transition: opts.transition ?? 'smooth-slide',
    transitionDuration: Math.max(0.25, Math.min(1.5, Number(opts.transitionDuration) || 0.55)),
    textLayers:
      Array.isArray(opts.textLayers) && opts.textLayers.length > 0
        ? opts.textLayers
        : [
            createSlideTextLayer('Your Headline', {
              fontSize: 1.1,
              positionY: 72,
              endTime: duration,
              animation: 'slide-up',
            }),
          ],
  };
}

export function createSlideShowFromTemplate(template: HotSlideTemplate): SlideShowConfig {
  const [, accent, textCol] = template.palette;
  const slides: SlideItem[] = template.defaultSlides.slice(0, MAX_SLIDE_ITEMS).map((s, idx) => {
    const dur = Math.max(1, Math.min(30, s.duration || 3));
    const textAnim: TextSlideAnimationId = s.textAnimation ?? template.defaultTextAnimation;
    const transition: SlideTransitionId = s.transition ?? template.defaultTransition;
    const layers: SlideTextLayer[] = [
      createSlideTextLayer(s.headline, {
        id: `txt-head-${idx}`,
        fontFamily: /[\u0900-\u097F]/.test(s.headline) ? 'Noto Sans Devanagari' : 'Outfit',
        fontSize: idx === 0 ? 1.25 : 1.08,
        color: textCol || '#FFFFFF',
        accentColor: accent || '#F59E0B',
        positionX: 50,
        positionY: template.layoutPreset === 'minimalist-story' ? 50 : template.layoutPreset === 'magazine-cover' ? 24 : 72,
        align: template.layoutPreset === 'fashion-sale-poster' ? 'left' : 'center',
        outline: template.layoutPreset === 'graffiti-vlog' || template.layoutPreset === 'thumbnail-bold' || template.layoutPreset === 'comic-funny',
        shadow: true,
        startTime: 0,
        endTime: dur,
        animation: textAnim,
        bold: true,
        uppercase: template.layoutPreset === 'fashion-sale-poster' || template.layoutPreset === 'magazine-cover' || template.layoutPreset === 'thumbnail-bold',
      }),
    ];
    if (s.subtitle.trim()) {
      layers.push(
        createSlideTextLayer(s.subtitle, {
          id: `txt-sub-${idx}`,
          fontFamily: /[\u0900-\u097F]/.test(s.subtitle) ? 'Noto Sans Devanagari' : 'Plus Jakarta Sans',
          fontSize: 0.62,
          color: accent || '#FDE68A',
          accentColor: '#FFFFFF',
          positionX: 50,
          positionY: template.layoutPreset === 'minimalist-story' ? 60 : template.layoutPreset === 'magazine-cover' ? 80 : 81,
          align: template.layoutPreset === 'fashion-sale-poster' ? 'left' : 'center',
          outline: false,
          shadow: true,
          startTime: 0.15,
          endTime: dur,
          animation: 'smooth-reveal',
          bold: false,
        }),
      );
    }
    return createSlideItem({
      id: `${template.id}-s${idx + 1}`,
      duration: dur,
      motion: s.motion,
      transition,
      transitionDuration: 0.55,
      textLayers: layers,
    });
  });

  return {
    enabled: true,
    templateId: template.id,
    layoutPreset: template.layoutPreset,
    palette: template.palette,
    beatSync: Boolean(template.bpmHint && template.bpmHint >= 90),
    bpmHint: template.bpmHint ?? 120,
    badgeText: template.badgeText,
    stickerLabel: template.stickerLabel,
    locationLabel: template.locationLabel,
    dateLabel: template.dateLabel,
    frameStyle: template.frameStyle,
    slides,
  };
}

export function getSlideShowTotalDuration(config: SlideShowConfig | undefined): number {
  if (!config || !Array.isArray(config.slides) || config.slides.length === 0) return 0;
  return config.slides.reduce((sum, s) => sum + Math.max(0.8, Number(s.duration) || 3), 0);
}

export function reorderSlides(slides: SlideItem[], fromIdx: number, toIdx: number): SlideItem[] {
  if (
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= slides.length ||
    toIdx >= slides.length ||
    fromIdx === toIdx
  ) {
    return slides;
  }
  const copy = [...slides];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

export function duplicateSlide(slides: SlideItem[], id: string): SlideItem[] {
  if (slides.length >= MAX_SLIDE_ITEMS) return slides;
  const idx = slides.findIndex((s) => s.id === id);
  if (idx === -1) return slides;
  const src = slides[idx];
  const dup: SlideItem = {
    ...src,
    id: makeSlideId('slide'),
    textLayers: src.textLayers.map((t) => ({ ...t, id: makeSlideId('txt') })),
  };
  const copy = [...slides];
  copy.splice(idx + 1, 0, dup);
  return copy;
}

export function deleteSlide(slides: SlideItem[], id: string): SlideItem[] {
  if (slides.length <= 1) return slides;
  return slides.filter((s) => s.id !== id);
}

export function applyBeatSyncTiming(
  slides: SlideItem[],
  bpm = 120,
  beatsPerSlide = 4,
): SlideItem[] {
  const safeBpm = Math.max(60, Math.min(200, Number(bpm) || 120));
  const beatSec = 60 / safeBpm;
  const slideDur = Math.max(1, Math.round(beatSec * beatsPerSlide * 100) / 100);
  return slides.map((s) => ({
    ...s,
    duration: slideDur,
    transitionDuration: Math.min(0.65, slideDur * 0.28),
    textLayers: s.textLayers.map((t) => ({
      ...t,
      endTime: slideDur,
    })),
  }));
}

export function autoBuildSlideshowFromFiles(
  existingSlides: SlideItem[],
  files: Array<{ fileName: string; mediaKey: string; previewUrl: string; mediaType: 'image' | 'video' }>,
  defaultDuration = 3,
): SlideItem[] {
  const result = [...existingSlides];
  // Fill placeholder slots first, then append up to MAX_SLIDE_ITEMS
  for (const file of files) {
    const emptyIdx = result.findIndex((s) => s.mediaType === 'placeholder' && !s.previewUrl && !s.mediaKey);
    if (emptyIdx !== -1) {
      result[emptyIdx] = {
        ...result[emptyIdx],
        mediaType: file.mediaType,
        mediaKey: file.mediaKey,
        previewUrl: file.previewUrl,
        fileName: file.fileName,
      };
    } else if (result.length < MAX_SLIDE_ITEMS) {
      result.push(
        createSlideItem({
          mediaType: file.mediaType,
          mediaKey: file.mediaKey,
          previewUrl: file.previewUrl,
          fileName: file.fileName,
          duration: defaultDuration,
          motion: result.length % 2 === 0 ? 'zoom-in' : 'pan-right',
          transition: result.length % 2 === 0 ? 'smooth-slide' : 'zoom',
        }),
      );
    }
  }
  return result.slice(0, MAX_SLIDE_ITEMS);
}

export function sanitizeSlideShowForStorage(config?: SlideShowConfig): SlideShowConfig | undefined {
  if (!config) return undefined;
  return {
    ...config,
    slides: (config.slides ?? []).slice(0, MAX_SLIDE_ITEMS).map((s) => ({
      ...s,
      // Never persist ephemeral blob: URLs; mediaKey reloads them from IndexedDB
      previewUrl: s.previewUrl && s.previewUrl.startsWith('blob:') ? null : s.previewUrl,
    })),
  };
}
