import type {
  AffiliateReelConfig,
  ShayariReelConfig,
  StudioProject,
  StudioSettings,
  TimelineTrack,
} from '../types/studio';
import { isSafeMediaUrl, sanitizeMultilineText, sanitizeText } from './security';
import { normalizeHookConfig } from './hookEngine';
import { normalizeLayerOrder } from './easing';
import { sanitizeSlideShowForStorage } from './slideUtils';
import {
  DEFAULT_SHORT_FORM_DURATION_SEC,
  normalizeShortFormPreset,
} from './shortFormDuration';

const PROJECTS_KEY = 'sainiwalaa_studio_projects_v1';
const SETTINGS_KEY = 'sainiwalaa_studio_settings_v1';
const ACTIVE_PROJECT_KEY = 'sainiwalaa_studio_active_project_v1';
export const CURRENT_SCHEMA_VERSION = 2;

export interface SaveStorageResult {
  ok: boolean;
  quotaExceeded?: boolean;
  error?: string;
}

export function createDefaultTracks(duration = 180): TimelineTrack[] {
  const end = Math.max(0.5, Math.round(duration * 10) / 10);
  return [
    { id: 'audio', label: 'Audio Track', enabled: true, startTime: 0, endTime: end, color: '#F59E0B' },
    { id: 'background', label: 'Background', enabled: true, startTime: 0, endTime: end, color: '#38BDF8' },
    { id: 'visualizer', label: 'Visualizer', enabled: true, startTime: 0, endTime: end, color: '#FBBF24' },
    { id: 'effects', label: 'FX & Lighting', enabled: true, startTime: 0, endTime: end, color: '#A78BFA' },
    { id: 'logo', label: 'Studio Logo', enabled: true, startTime: 0, endTime: end, color: '#34D399' },
    { id: 'text', label: 'Title & Credits', enabled: true, startTime: 0, endTime: end, color: '#FB7185' },
    { id: 'lyrics', label: 'Lyrics / Captions', enabled: true, startTime: 0, endTime: end, color: '#60A5FA' },
  ];
}

export function createDefaultShayariConfig(): ShayariReelConfig {
  return {
    defaultFontFamily: 'Noto Sans Devanagari',
    defaultColor: '#FFFFFF',
    defaultAccentColor: '#FBBF24',
    defaultAnimation: 'fade',
    showSafeZoneGuides: true,
    authorTag: '@sainiwalaa',
    slides: [
      {
        id: 'sh_slide_1',
        text: 'दिल की बात जुबां पर आ ही जाती है,\nखामोशी भी कभी गीत बन जाती है।',
        author: 'SAINIWALAA',
        startTime: 0,
        endTime: 5,
        animation: 'fade',
        fontFamily: 'Noto Sans Devanagari',
        fontSize: 1.05,
        fontWeight: 600,
        color: '#FFFFFF',
        accentColor: '#FBBF24',
        align: 'center',
        shadow: true,
        stroke: false,
        gradientText: false,
        panelEnabled: true,
        panelOpacity: 0.45,
      },
      {
        id: 'sh_slide_2',
        text: 'Every quiet night carries a melody\nwaiting for the morning light.',
        author: 'SAINIWALAA',
        startTime: 5,
        endTime: 10,
        animation: 'slide-up',
        fontFamily: 'Outfit',
        fontSize: 1,
        fontWeight: 600,
        color: '#FEF3C7',
        accentColor: '#F59E0B',
        align: 'center',
        shadow: true,
        stroke: false,
        gradientText: true,
        panelEnabled: true,
        panelOpacity: 0.45,
      },
    ],
  };
}

export function createDefaultAffiliateConfig(): AffiliateReelConfig {
  return {
    photos: [],
    productName: 'Premium Studio Edition Product',
    price: '₹499',
    mrp: '₹999',
    discountBadge: '50% OFF',
    offerText: 'Limited Time Festive Offer',
    ctaText: 'COMMENT FOR ORDER',
    ctaEnabled: true,
    ctaKeywords: ['YES', 'PP', 'ORDER', 'LINK'],
    ctaAnimation: 'pulse',
    title: 'Must-Have Deal Today!',
    caption: 'Best value find! Comment YES / PP / ORDER / LINK to get details in DM.',
    tags: 'affiliate, product, deal, offer, reels',
    hashtags: '#TrendingDeal #MustHave #BestOffer #OrderNow #ReelsIndia',
    affiliateLink: '',
    includeDisclosure: true,
    disclosureText: 'Disclosure: Contains affiliate link (#ad).',
    showSafeZoneGuides: true,
    badgeColor: '#F59E0B',
    accentColor: '#FDE68A',
  };
}

export function createNewProject(name = 'Untitled Music Video'): StudioProject {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    mode: 'music-video',
    name: sanitizeText(name, 80) || 'Untitled Music Video',
    createdAt: now,
    updatedAt: now,
    format: 'landscape',
    fps: 30,
    activeTemplateId: 'anim-stage-rays',
    audioMeta: null,
    logo: {
      dataUrl: null,
      fileName: null,
      placement: 'top-right',
      size: 12,
      opacity: 0.9,
      margin: 48,
    },
    watermark: {
      enabled: false,
      username: '',
      placement: 'bottom-right',
      opacity: 0.85,
      scale: 1,
    },
    background: {
      mode: 'image',
      imageUrl: '/src/assets/images/template_neon_stage_1797249419939.jpg',
      imageName: 'Stage Rays Backdrop',
      videoUrl: null,
      videoName: null,
      color1: '#070B14',
      color2: '#1A1307',
      gradientAngle: 135,
      fit: 'cover',
      cropX: 0,
      cropY: 0,
      dimOverlay: 0.35,
    },
    visualizer: {
      enabled: true,
      type: 'equalizer',
      primaryColor: '#F59E0B',
      secondaryColor: '#FDE68A',
      sensitivity: 1.25,
      barCount: 56,
      positionY: 72,
      scale: 1,
    },
    effects: {
      glow: true,
      particles: true,
      lightRays: true,
      musicBars: false,
      movingBg: true,
      smoothZoom: true,
      gradientAnimation: false,
      soundReactive: true,
      intensity: 0.85,
      vignette: 0.25,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      blur: 0,
      colorGrade: 'none',
      fxColor: '#F59E0B',
      fxSpeed: 1,
      fxOpacity: 0.85,
      imageMotion: 'ken-burns',
      motionDuration: 12,
    },
    textOverlay: {
      title: 'Midnight Echoes',
      artist: 'SAINIWALAA Studio Session',
      album: 'Acoustic Sessions Vol. I',
      subtitle: 'Official Visualizer',
      customText: '',
      fontFamily: 'Outfit',
      color: '#F8FAFC',
      accentColor: '#F59E0B',
      size: 1,
      position: 'top',
      animation: 'fade',
    },
    captions: [
      { id: 'cue-demo-1', startTime: 1, endTime: 4.5, text: 'Turn up the studio lights and feel the pulse' },
      { id: 'cue-demo-2', startTime: 5, endTime: 9, text: 'Every frequency mapped in golden motion' },
    ],
    tracks: createDefaultTracks(180),
    exportSettings: {
      resolution: '1080p',
      quality: 'balanced',
      ffmpegPreset: 'ultrafast',
    },
  };
}

export function createShayariProject(name = 'New Shayari Reel'): StudioProject {
  const proj = createNewProject(name);
  proj.mode = 'shayari-reel';
  proj.format = 'shorts';
  proj.fps = 30;
  proj.activeTemplateId = 'shayari-golden-night';
  proj.background = {
    ...proj.background,
    mode: 'gradient',
    imageUrl: null,
    imageName: null,
    color1: '#0A0F1F',
    color2: '#2B1609',
    gradientAngle: 145,
    dimOverlay: 0.22,
  };
  proj.visualizer = {
    ...proj.visualizer,
    enabled: true,
    type: 'waveform',
    primaryColor: '#FBBF24',
    secondaryColor: '#FDE68A',
    positionY: 82,
    scale: 0.72,
  };
  proj.effects = {
    ...proj.effects,
    glow: true,
    particles: true,
    bokeh: true,
    softGlow: true,
    lightRays: false,
    vignette: 0.4,
    gradientAnimation: true,
    intensity: 0.75,
  };
  proj.textOverlay = {
    ...proj.textOverlay,
    title: '',
    artist: '',
    album: '',
    subtitle: '',
    customText: '',
    fontFamily: 'Noto Sans Devanagari',
  };
  proj.watermark = {
    enabled: true,
    username: '@sainiwalaa',
    placement: 'bottom-right',
    opacity: 0.85,
    scale: 1,
  };
  proj.shayariConfig = createDefaultShayariConfig();
  proj.shortFormDurationSec = DEFAULT_SHORT_FORM_DURATION_SEC;
  return proj;
}

export function createAffiliateProject(name = 'New Affiliate Product Reel'): StudioProject {
  const proj = createNewProject(name);
  proj.mode = 'affiliate-reel';
  proj.format = 'shorts';
  proj.fps = 30;
  proj.activeTemplateId = 'affiliate-gold-showcase';
  proj.background = {
    ...proj.background,
    mode: 'gradient',
    imageUrl: null,
    imageName: null,
    color1: '#0B1120',
    color2: '#1F1507',
    gradientAngle: 160,
    dimOverlay: 0.18,
  };
  proj.visualizer = {
    ...proj.visualizer,
    enabled: false,
  };
  proj.effects = {
    ...proj.effects,
    glow: true,
    goldenGlow: true,
    particles: true,
    spotlight: true,
    vignette: 0.28,
    intensity: 0.75,
  };
  proj.watermark = {
    enabled: true,
    username: '@sainiwalaa',
    placement: 'top-left',
    opacity: 0.9,
    scale: 1,
  };
  proj.affiliateConfig = createDefaultAffiliateConfig();
  proj.shortFormDurationSec = DEFAULT_SHORT_FORM_DURATION_SEC;
  return proj;
}

/**
 * Safely migrates legacy v1 saved projects to schema v2 without losing any data.
 */
export function normalizeProject(raw: Partial<StudioProject> & { id: string; name: string }): StudioProject {
  const base = createNewProject(raw.name);
  const mergedEffects = {
    ...base.effects,
    ...(raw.effects ?? {}),
  };
  const mergedBg = {
    ...base.background,
    ...(raw.background ?? {}),
  };
  const mergedText = {
    ...base.textOverlay,
    ...(raw.textOverlay ?? {}),
  };
  const mergedWatermark = raw.watermark
    ? { ...base.watermark!, ...raw.watermark }
    : base.watermark;

  const mergedFormat = raw.format ?? base.format;
  const mergedMode = raw.mode ?? 'music-video';
  const mergedSlideShow = sanitizeSlideShowForStorage(raw.slideShowConfig);
  const looksShortForm =
    mergedMode === 'affiliate-reel' ||
    mergedMode === 'shayari-reel' ||
    Boolean(raw.instagramStyleId) ||
    mergedFormat === 'shorts' ||
    Boolean(mergedSlideShow?.enabled && mergedFormat !== 'landscape');

  const normalizedShortDur = looksShortForm
    ? normalizeShortFormPreset(raw.shortFormDurationSec ?? DEFAULT_SHORT_FORM_DURATION_SEC)
    : raw.shortFormDurationSec
      ? normalizeShortFormPreset(raw.shortFormDurationSec)
      : undefined;

  // Prevent legacy saved short-form projects (e.g. Affiliate Reel 2 with trimEnd: 258.9s)
  // from carrying an unclamped 4:18 audio trim into timeline or MP4 export.
  const normalizedAudioMeta =
    raw.audioMeta && looksShortForm && normalizedShortDur
      ? {
          ...raw.audioMeta,
          trimEnd: Math.max(
            raw.audioMeta.trimStart + 0.5,
            Math.min(raw.audioMeta.duration || raw.audioMeta.trimEnd, raw.audioMeta.trimStart + normalizedShortDur),
          ),
        }
      : (raw.audioMeta ?? null);

  return {
    ...base,
    ...raw,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    mode: mergedMode,
    format: mergedFormat,
    audioMeta: normalizedAudioMeta,
    background: mergedBg,
    effects: mergedEffects,
    textOverlay: mergedText,
    visualizer: { ...base.visualizer, ...(raw.visualizer ?? {}) },
    logo: { ...base.logo, ...(raw.logo ?? {}) },
    watermark: mergedWatermark,
    captions: Array.isArray(raw.captions) ? raw.captions : base.captions,
    tracks: Array.isArray(raw.tracks) && raw.tracks.length > 0 ? raw.tracks : base.tracks,
    shayariConfig: raw.shayariConfig
      ? {
          ...createDefaultShayariConfig(),
          ...raw.shayariConfig,
          slides: Array.isArray(raw.shayariConfig.slides)
            ? raw.shayariConfig.slides
            : createDefaultShayariConfig().slides,
        }
      : undefined,
    affiliateConfig: raw.affiliateConfig
      ? {
          ...createDefaultAffiliateConfig(),
          ...raw.affiliateConfig,
          photos: Array.isArray(raw.affiliateConfig.photos)
            ? raw.affiliateConfig.photos
            : [],
          ctaKeywords: Array.isArray(raw.affiliateConfig.ctaKeywords)
            ? raw.affiliateConfig.ctaKeywords
            : createDefaultAffiliateConfig().ctaKeywords,
          features: Array.isArray(raw.affiliateConfig.features)
            ? raw.affiliateConfig.features
            : undefined,
          scenes: Array.isArray(raw.affiliateConfig.scenes)
            ? raw.affiliateConfig.scenes
            : undefined,
        }
      : undefined,
    layers: Array.isArray(raw.layers) && raw.layers.length > 0
      ? normalizeLayerOrder(raw.layers)
      : undefined,
    hookConfig: raw.hookConfig ? normalizeHookConfig(raw.hookConfig) : undefined,
    slideShowConfig: mergedSlideShow,
    shortFormDurationSec: normalizedShortDur,
    exportSettings: raw.exportSettings
      ? { ...base.exportSettings!, ...raw.exportSettings }
      : base.exportSettings,
    mainAudioMuted: typeof raw.mainAudioMuted === 'boolean' ? raw.mainAudioMuted : undefined,
    bgMusicConfig: raw.bgMusicConfig ? { ...raw.bgMusicConfig } : undefined,
    sfxConfig: raw.sfxConfig ? { ...raw.sfxConfig } : undefined,
    cartoonDanceConfig: raw.cartoonDanceConfig
      ? { ...raw.cartoonDanceConfig }
      : undefined,
    videoEffectPresets: raw.videoEffectPresets
      ? {
          activePresets: Array.isArray(raw.videoEffectPresets.activePresets)
            ? raw.videoEffectPresets.activePresets
            : [],
          intensity:
            raw.videoEffectPresets.intensity === 'low' ||
            raw.videoEffectPresets.intensity === 'high'
              ? raw.videoEffectPresets.intensity
              : 'medium',
        }
      : undefined,
  };
}

/**
 * Ensures active Background Music, SFX, and Cartoon Dance layers appear cleanly
 * on the multi-track timeline without dropping existing user track toggles/ranges.
 */
export function syncDynamicTimelineTracks(
  project: StudioProject,
  durationSec: number,
): TimelineTrack[] {
  const safeEnd = Math.max(0.5, Math.round(durationSec * 10) / 10);
  const existing = project.tracks ?? createDefaultTracks(safeEnd);
  const byId = new Map(existing.map((t) => [t.id, t]));
  const result = existing.filter(
    (t) => t.id !== 'bgMusic' && t.id !== 'sfx' && t.id !== 'cartoon',
  );

  const insertAfter = (afterId: TimelineTrack['id'], track: TimelineTrack) => {
    const idx = result.findIndex((t) => t.id === afterId);
    if (idx >= 0) result.splice(idx + 1, 0, track);
    else result.push(track);
  };

  if (project.bgMusicConfig) {
    const prev = byId.get('bgMusic');
    insertAfter('audio', {
      id: 'bgMusic',
      label: 'BG Music',
      enabled: project.bgMusicConfig.enabled && !project.bgMusicConfig.muted,
      startTime: prev ? Math.min(safeEnd - 0.5, Math.max(0, prev.startTime)) : 0,
      endTime: prev ? Math.max(0.5, Math.min(safeEnd, prev.endTime)) : safeEnd,
      color: '#10B981',
    });
  }

  if (project.sfxConfig) {
    const start = Math.max(0, Math.min(safeEnd - 0.5, project.sfxConfig.startTime || 0));
    const end = Math.max(start + 0.5, Math.min(safeEnd, start + (project.sfxConfig.duration || 2)));
    insertAfter(project.bgMusicConfig ? 'bgMusic' : 'audio', {
      id: 'sfx',
      label: 'Sound FX',
      enabled: project.sfxConfig.enabled && !project.sfxConfig.muted,
      startTime: start,
      endTime: end,
      color: '#22D3EE',
    });
  }

  if (project.cartoonDanceConfig?.enabled) {
    const cStart = Math.max(0, Math.min(safeEnd - 0.5, project.cartoonDanceConfig.startTime || 0));
    const rawEnd = project.cartoonDanceConfig.endTime;
    const cEnd = rawEnd && rawEnd > cStart ? Math.min(safeEnd, rawEnd) : safeEnd;
    insertAfter('effects', {
      id: 'cartoon',
      label: 'Cartoon Dance',
      enabled: project.cartoonDanceConfig.enabled,
      startTime: cStart,
      endTime: Math.max(cStart + 0.5, cEnd),
      color: '#F472B6',
    });
  }

  return result;
}

export function getDefaultSettings(): StudioSettings {
  const envClientId =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID
      ? (import.meta as unknown as { env: Record<string, string> }).env.VITE_GOOGLE_CLIENT_ID
      : '';
  return {
    defaultFormat: 'landscape',
    defaultFps: 30,
    lowMemoryMode: false,
    autoSaveLocal: true,
    googleClientId: envClientId || '',
    creatorUiMode: 'simple',
    defaultUsername: '',
    instagramBackendUrl: '',
    aiBackendUrl: '',
    aiDailyLimit: 25,
  };
}

const MAX_INLINE_DATA_URL_CHARS = 65536;

function sanitizePersistedUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('blob:')) return null;
  if (url.startsWith('data:') && url.length > MAX_INLINE_DATA_URL_CHARS) return null;
  return url;
}

function stripTransientFields(project: StudioProject): StudioProject {
  const cleanBg = {
    ...project.background,
    videoUrl: sanitizePersistedUrl(project.background.videoUrl),
    imageUrl: sanitizePersistedUrl(project.background.imageUrl),
  };

  const cleanLogo = {
    ...project.logo,
    dataUrl: sanitizePersistedUrl(project.logo.dataUrl),
  };

  const cleanAffiliate = project.affiliateConfig
    ? {
        ...project.affiliateConfig,
        productName: sanitizeText(project.affiliateConfig.productName, 120),
        price: sanitizeText(project.affiliateConfig.price, 32),
        mrp: sanitizeText(project.affiliateConfig.mrp, 32),
        discountBadge: sanitizeText(project.affiliateConfig.discountBadge, 32),
        offerText: sanitizeText(project.affiliateConfig.offerText, 120),
        ctaText: sanitizeText(project.affiliateConfig.ctaText, 60),
        affiliateLink:
          project.affiliateConfig.affiliateLink &&
          isSafeMediaUrl(project.affiliateConfig.affiliateLink) &&
          /^https:\/\//i.test(project.affiliateConfig.affiliateLink.trim())
            ? project.affiliateConfig.affiliateLink.trim()
            : '',
        photos: project.affiliateConfig.photos.map((ph) => ({
          ...ph,
          previewUrl: sanitizePersistedUrl(ph.previewUrl),
        })),
        brandName: project.affiliateConfig.brandName
          ? sanitizeText(project.affiliateConfig.brandName, 60)
          : undefined,
        brandWebsite: project.affiliateConfig.brandWebsite
          ? sanitizeText(project.affiliateConfig.brandWebsite, 80)
          : undefined,
        brandPrimaryColor: project.affiliateConfig.brandPrimaryColor || undefined,
        brandAccentColor: project.affiliateConfig.brandAccentColor || undefined,
        features: Array.isArray(project.affiliateConfig.features)
          ? project.affiliateConfig.features.map((f) => ({
              ...f,
              label: sanitizeText(f.label, 40),
            }))
          : undefined,
      }
    : undefined;

  return {
    ...project,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    name: sanitizeText(project.name, 80) || 'Untitled Music Video',
    background: cleanBg,
    logo: cleanLogo,
    affiliateConfig: cleanAffiliate,
    textOverlay: {
      ...project.textOverlay,
      title: sanitizeText(project.textOverlay.title, 120),
      artist: sanitizeText(project.textOverlay.artist, 120),
      album: sanitizeText(project.textOverlay.album, 120),
      subtitle: sanitizeText(project.textOverlay.subtitle, 160),
      customText: sanitizeMultilineText(project.textOverlay.customText, 300),
    },
    updatedAt: project.updatedAt || new Date().toISOString(),
  };
}

export function loadProjectsFromStorage(): StudioProject[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
      .map((p) => normalizeProject(p));
  } catch {
    return [];
  }
}

export function saveProjectsToStorage(projects: StudioProject[]): SaveStorageResult {
  try {
    if (typeof localStorage === 'undefined') return { ok: true };
    const sanitized = projects.map(stripTransientFields);
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(sanitized));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      quotaExceeded: isQuota,
      error: isQuota
        ? 'Browser localStorage quota exceeded. Open Storage Manager to free space or shorten inline data.'
        : err instanceof Error
          ? err.message
          : 'Failed to save projects locally.',
    };
  }
}

export function getActiveProjectId(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // ignore
  }
}

function sanitizeClientIdSetting(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /^GOCSPX-/i.test(trimmed) || /client_secret/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export function loadSettingsFromStorage(): StudioSettings {
  const defaults = getDefaultSettings();
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const storedClientId = sanitizeClientIdSetting(parsed.googleClientId);
    return {
      ...defaults,
      ...parsed,
      googleClientId: storedClientId || sanitizeClientIdSetting(defaults.googleClientId),
    };
  } catch {
    return defaults;
  }
}

export function saveSettingsToStorage(settings: StudioSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const clean: StudioSettings = {
      ...settings,
      googleClientId: sanitizeClientIdSetting(settings.googleClientId),
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
}

export function exportProjectToJson(project: StudioProject): string {
  const clean = stripTransientFields(project);
  return JSON.stringify(
    {
      schema: 'sainiwalaa-music-video-studio/v2',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      project: clean,
    },
    null,
    2,
  );
}

export function importProjectFromJson(rawJson: string): StudioProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid project export.');
  }

  const candidate =
    parsed && typeof parsed === 'object' && 'project' in parsed
      ? (parsed as { project: unknown }).project
      : parsed;

  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Project file is missing required project structure.');
  }

  const obj = candidate as Partial<StudioProject>;
  if (!obj.textOverlay || !obj.visualizer || !obj.background) {
    throw new Error('Project JSON is missing visualizer, background, or text settings.');
  }

  const base = createNewProject(typeof obj.name === 'string' ? obj.name : 'Imported Project');
  return stripTransientFields(
    normalizeProject({
      ...base,
      ...obj,
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: sanitizeText(obj.name || 'Imported Project', 80),
      audioMeta: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
  );
}
