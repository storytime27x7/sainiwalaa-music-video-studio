import type {
  StudioProject,
  StudioSettings,
  TimelineTrack,
} from '../types/studio';
import { sanitizeMultilineText, sanitizeText } from './security';

const PROJECTS_KEY = 'sainiwalaa_studio_projects_v1';
const SETTINGS_KEY = 'sainiwalaa_studio_settings_v1';
const ACTIVE_PROJECT_KEY = 'sainiwalaa_studio_active_project_v1';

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

export function createNewProject(name = 'Untitled Music Video'): StudioProject {
  const now = new Date().toISOString();
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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
  };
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
  };
}

const MAX_INLINE_DATA_URL_CHARS = 65536;

function sanitizePersistedUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('blob:')) return null;
  // Large uploaded images/logos are stored in IndexedDB instead of localStorage
  if (url.startsWith('data:') && url.length > MAX_INLINE_DATA_URL_CHARS) return null;
  return url;
}

function stripTransientFields(project: StudioProject): StudioProject {
  // Never store blob: object URLs or large media binaries in localStorage;
  // IndexedDB handles audio, video, and high-res image persistence separately.
  const cleanBg = {
    ...project.background,
    videoUrl: sanitizePersistedUrl(project.background.videoUrl),
    imageUrl: sanitizePersistedUrl(project.background.imageUrl),
  };

  const cleanLogo = {
    ...project.logo,
    dataUrl: sanitizePersistedUrl(project.logo.dataUrl),
  };

  return {
    ...project,
    name: sanitizeText(project.name, 80) || 'Untitled Music Video',
    background: cleanBg,
    logo: cleanLogo,
    textOverlay: {
      ...project.textOverlay,
      title: sanitizeText(project.textOverlay.title, 120),
      artist: sanitizeText(project.textOverlay.artist, 120),
      album: sanitizeText(project.textOverlay.album, 120),
      subtitle: sanitizeText(project.textOverlay.subtitle, 160),
      customText: sanitizeMultilineText(project.textOverlay.customText, 300),
    },
    updatedAt: new Date().toISOString(),
  };
}

export function loadProjectsFromStorage(): StudioProject[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string');
  } catch {
    return [];
  }
}

export function saveProjectsToStorage(projects: StudioProject[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const sanitized = projects.map(stripTransientFields);
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore quota exceeded gracefully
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
      schema: 'sainiwalaa-music-video-studio/v1',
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

  const base = createNewProject(typeof obj.name === 'string' ? `${obj.name} (Imported)` : 'Imported Project');
  return stripTransientFields({
    ...base,
    ...obj,
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: sanitizeText(obj.name || 'Imported Project', 80),
    audioMeta: null, // Audio binary is never stored inside JSON
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}
