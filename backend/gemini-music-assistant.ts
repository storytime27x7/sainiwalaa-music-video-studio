/**
 * SERVER-SIDE ONLY — SAINIWALAA Music Video Studio Gemini AI Engine.
 *
 * Uses the runtime's existing server-side `process.env.GEMINI_API_KEY` via `@google/genai`
 * Interactions API (`ai.interactions.create`). Never import this module from client/Vite code,
 * and never log, serialize, or return API keys.
 */

import { GoogleGenAI } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'gemini-helium';
export const DEFAULT_GEMINI_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const DEFAULT_DAILY_LIMIT = 40;
const MAX_AUDIO_BASE64_CHARS = 12_000_000; // ~9 MB raw audio clip cap

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac',
]);

export const ALLOWED_GENRES = [
  'Bhajan',
  'Devotional',
  'Desh Bhakti',
  'Rajasthani Songs',
  'Hindi Songs',
  'Shayari',
  'Folk',
  'Romantic',
  'Sad / Emotional',
  'Pop / Independent',
  'Instrumental',
  'Other',
] as const;

export const ALLOWED_LANGUAGES = ['hi', 'en', 'raj', 'hi-en', 'pa', 'other'] as const;

export const ALLOWED_TEMPLATE_IDS = [
  'static-album-cover',
  'static-minimal-poster',
  'static-lyrics-backdrop',
  'anim-stage-rays',
  'anim-circular-spectrum',
  'anim-moving-gradient',
  'anim-pulse-console',
  'patriotic-tricolor-cinematic',
  'patriotic-golden-india',
  'patriotic-soldier-tribute',
  'patriotic-pride-type',
  'patriotic-independence-day',
  'patriotic-republic-day',
  'bhajan-krishna-bansuri',
  'bhajan-shiv-trishul',
  'bhajan-ram-ayodhya',
  'bhajan-hanuman-chalisa',
  'bhajan-mata-rani',
  'bhajan-general-devotional',
  'raj-folk-music',
  'raj-desert-sunset',
  'raj-fort-palace',
  'raj-folk-patterns',
  'raj-culture-heritage',
  'raj-folk-dance',
  'hindi-cinematic-lyrics',
  'romantic-sunset-blush',
  'romantic-love-acoustic',
  'sad-rainy-midnight',
  'attitude-neon-bass',
] as const;

export const ALLOWED_COLOR_GRADES = [
  'none',
  'warm',
  'cool',
  'cinematic',
  'golden',
  'moody',
  'vibrant',
  'vintage',
  'dreamy',
  'royal-gold',
  'neon-night',
] as const;

export const ALLOWED_IMAGE_MOTIONS = [
  'none',
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'pan-up',
  'pan-down',
  'ken-burns',
  'crossfade',
  'slide',
  'blur',
] as const;

export const ALLOWED_VISUALIZERS = [
  'equalizer',
  'waveform',
  'circular',
  'spectrum',
  'pulse',
  'rings',
] as const;

export const ALLOWED_TEXT_ANIMATIONS = ['none', 'fade', 'slide', 'pulse'] as const;

export const ALLOWED_CARTOON_STYLES = [
  'cartoon-dancer',
  'cute-character',
  'animated-mascot',
  'music-beat-dance',
  'celebration-dance',
  'funny-dance',
  'festival-dance',
  'royal-folk-dance',
] as const;

export const ALLOWED_CARTOON_MOTIONS = [
  'dance',
  'walk-across',
  'jump-celebrate',
  'wave',
  'point-subscribe',
  'react-social',
  'ring-bell',
] as const;

export const ALLOWED_CARTOON_EXPRESSIONS = ['happy', 'excited', 'wink', 'cool'] as const;

export const ALLOWED_CARTOON_OVERLAYS = [
  'none',
  'like',
  'share',
  'comment',
  'subscribe',
  'bell',
  'channel-badge',
] as const;

export const ALLOWED_CARTOON_PLACEMENTS = ['left', 'center', 'right'] as const;

export const ALLOWED_EFFECT_PRESETS = [
  'cinematic-glow',
  'beat-flash',
  'smooth-zoom',
  'slow-motion',
  'light-particles',
  'sparkle',
  'color-pulse',
  'music-equalizer',
  'audio-waveform',
  'royal-golden-light',
  'festival-celebration',
  'cartoon-pop',
] as const;

export const ALLOWED_EFFECT_INTENSITIES = ['low', 'medium', 'high'] as const;

const TEMPLATE_DISPLAY_NAMES: Record<string, string> = {
  'static-album-cover': 'Album-Cover Gold',
  'static-minimal-poster': 'Minimal Music Poster',
  'static-lyrics-backdrop': 'Lyrics Studio Backdrop',
  'anim-stage-rays': 'Stage Rays Equalizer',
  'anim-circular-spectrum': 'Circular Amber Spectrum',
  'anim-moving-gradient': 'Moving Navy & Gold Gradient',
  'anim-pulse-console': 'Studio Pulse Horizon',
  'patriotic-tricolor-cinematic': 'Indian Tricolor Cinematic',
  'patriotic-golden-india': 'Golden India Glow',
  'patriotic-soldier-tribute': 'Soldier Tribute',
  'patriotic-pride-type': 'National Pride Typography',
  'patriotic-independence-day': 'Independence Day Special',
  'patriotic-republic-day': 'Republic Day Parade Glow',
  'bhajan-krishna-bansuri': 'Krishna Bhajan',
  'bhajan-shiv-trishul': 'Shiv Bhajan',
  'bhajan-ram-ayodhya': 'Ram Bhajan',
  'bhajan-hanuman-chalisa': 'Hanuman Bhajan',
  'bhajan-mata-rani': 'Mata Rani Bhajan',
  'bhajan-general-devotional': 'General Devotional Temple Glow',
  'raj-folk-music': 'Rajasthan Folk Music',
  'raj-desert-sunset': 'Desert Sunset',
  'raj-fort-palace': 'Fort & Palace Royal',
  'raj-folk-patterns': 'Traditional Folk Patterns',
  'raj-culture-heritage': 'Rajasthani Culture',
  'raj-folk-dance': 'Folk Dance Motion',
  'hindi-cinematic-lyrics': 'Cinematic Hindi Lyrics',
  'romantic-sunset-blush': 'Romantic Sunset Glow',
  'romantic-love-acoustic': 'Love Acoustic Session',
  'sad-rainy-midnight': 'Sad Midnight Rain',
  'attitude-neon-bass': 'Attitude Neon Bass',
};

export interface GeminiAudioProfileInput {
  durationSec?: number;
  estimatedBpm?: number | null;
  energyLevel?: 'low' | 'medium' | 'high';
  peakRms?: number;
  avgRms?: number;
  dynamicRange?: 'calm' | 'moderate' | 'punchy';
}

export interface GeminiMusicAnalyzePayload {
  fileName?: string;
  songTitle?: string;
  artist?: string;
  album?: string;
  lyrics?: string;
  lyricsSource?: 'provided' | 'transcribed' | 'unavailable';
  notes?: string;
  languageHint?: string;
  genreHint?: string;
  format?: 'landscape' | 'shorts' | 'square';
  audioProfile?: GeminiAudioProfileInput | null;
}

export interface GeminiSeoResearchPayload {
  songTitle?: string;
  genre?: string;
  language?: string;
  artist?: string;
  notes?: string;
}

export interface GeminiTranscribePayload {
  audioBase64?: string;
  mimeType?: string;
  fileName?: string;
  languageHint?: string;
}

export interface GeminiEditingPlan {
  templateId: string;
  templateName: string;
  colorGrade: string;
  imageMotion: string;
  visualizerType: string;
  textAnimation: string;
  headlineTitle: string;
  subtitleText: string;
  ctaText: string;
  hookEnabled: boolean;
  cartoonEnabled: boolean;
  cartoonStyle: string;
  cartoonMotion: string;
  cartoonExpression: string;
  cartoonOverlay: string;
  cartoonPlacement: string;
  videoEffectPresets: string[];
  videoEffectIntensity: string;
  mood: string;
  energyLevel: 'low' | 'medium' | 'high';
  estimatedBpm: number | null;
  reasoning: string;
  timingNotes: string;
}

export interface GeminiSeoSource {
  url: string;
  title?: string;
}

export interface GeminiSeoResearchOutput {
  query: string;
  verifiedSignals: string[];
  relatedQueries: string[];
  recommendedKeywords: string[];
  relevantHashtags: string[];
  generalSeoRecommendations: string[];
  sources: GeminiSeoSource[];
  disclaimer: string;
  generatedAt: string;
  source: 'gemini-grounded';
  model: string;
}

export class GeminiServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.status = status;
    this.code = code;
  }
}

let sharedAiClient: GoogleGenAI | null = null;
let sharedAudioAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

const dailyQuotaMap = new Map<string, number>();

function getEnvApiKey(env: NodeJS.ProcessEnv = process.env): string {
  return (env.GEMINI_API_KEY || '').trim();
}

function getModelName(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  // Block deprecated models safely
  if (/^(gemini-1\.5|gemini-2\.0|gemini-pro)/i.test(raw)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return raw || DEFAULT_GEMINI_MODEL;
}

function getTranscribeModelName(env: NodeJS.ProcessEnv = process.env): string {
  return (env.GEMINI_TRANSCRIBE_MODEL || DEFAULT_GEMINI_TRANSCRIBE_MODEL).trim() || DEFAULT_GEMINI_TRANSCRIBE_MODEL;
}

function getDailyLimit(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number.parseInt(env.GEMINI_DAILY_REQUEST_LIMIT || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 500) : DEFAULT_DAILY_LIMIT;
}

function getClients(env: NodeJS.ProcessEnv = process.env): {
  ai: GoogleGenAI;
  audioAi: GoogleGenAI;
  model: string;
  transcribeModel: string;
} {
  const apiKey = getEnvApiKey(env);
  if (!apiKey) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Using local draft fallback.',
      503,
      'MISSING_KEY',
    );
  }
  if (!sharedAiClient || !sharedAudioAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    sharedAudioAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return {
    ai: sharedAiClient,
    audioAi: sharedAudioAiClient,
    model: getModelName(env),
    transcribeModel: getTranscribeModelName(env),
  };
}

export function checkGeminiServerStatus(env: NodeJS.ProcessEnv = process.env): {
  configured: boolean;
  model: string;
  transcribeModel: string;
  dailyLimit: number;
} {
  return {
    configured: Boolean(getEnvApiKey(env)),
    model: getModelName(env),
    transcribeModel: getTranscribeModelName(env),
    dailyLimit: getDailyLimit(env),
  };
}

export function checkAndConsumeGeminiDailyQuota(
  callerId: string,
  dailyLimit = DEFAULT_DAILY_LIMIT,
  now = new Date(),
): { allowed: boolean; usedToday: number; remaining: number } {
  const dateKey = now.toISOString().slice(0, 10);
  const bucketKey = `${dateKey}::${callerId || 'default'}`;
  const used = dailyQuotaMap.get(bucketKey) ?? 0;
  if (used >= dailyLimit) {
    return { allowed: false, usedToday: used, remaining: 0 };
  }
  const next = used + 1;
  dailyQuotaMap.set(bucketKey, next);
  return { allowed: true, usedToday: next, remaining: Math.max(0, dailyLimit - next) };
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const sliced = trimmed.slice(0, maxLen);
  const lastSentence = Math.max(sliced.lastIndexOf('. '), sliced.lastIndexOf('। '));
  if (lastSentence >= Math.floor(maxLen * 0.55)) {
    return sliced.slice(0, lastSentence + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace >= Math.floor(maxLen * 0.65)) {
    return `${sliced.slice(0, lastSpace).trim()}…`;
  }
  return sliced.trim();
}

function stripLegacyPlaceholder(value: unknown, maxLen: number): string {
  const cleaned = clampString(value, maxLen);
  if (/^(midnight echoes|sainiwalaa studio session|acoustic sessions vol\. i|artist name|unknown)$/i.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function pickAllowed<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T[number];
  }
  return fallback;
}

export function isSafeWebUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;
  const obj = typeof err === 'object' && err !== null ? (err as { status?: unknown; code?: unknown; message?: unknown }) : null;
  const statusNum = typeof obj?.status === 'number' ? obj.status : typeof obj?.code === 'number' ? obj.code : 0;
  const msg = err instanceof Error ? err.message : typeof obj?.message === 'string' ? obj.message : String(err || 'Gemini request failed');
  const lower = `${statusNum} ${msg}`.toLowerCase();
  if (statusNum === 429 || lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return new GeminiServiceError(
      'Gemini API rate limit or quota reached (429). Please retry shortly or use the Local Draft fallback.',
      429,
      'RATE_LIMIT',
    );
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return new GeminiServiceError(
      'Gemini API key permission denied or invalid. Check GEMINI_API_KEY in Settings > Secrets.',
      403,
      'AUTH_ERROR',
    );
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return new GeminiServiceError(
      'Configured Gemini model was not found (404). Verify model configuration on the server.',
      404,
      'MODEL_NOT_FOUND',
    );
  }
  if (lower.includes('timeout') || lower.includes('fetch failed') || lower.includes('econnreset')) {
    return new GeminiServiceError(
      'Network issue contacting Gemini API. Falling back to safe Local Draft.',
      503,
      'NETWORK_ERROR',
    );
  }
  return new GeminiServiceError(
    'Gemini service encountered an unexpected error. Falling back to safe Local Draft.',
    502,
    'UPSTREAM_ERROR',
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const normalized = normalizeGeminiError(err);
      // Do NOT retry 429 quota/rate-limit errors — retrying immediately wastes quota and slows fallback
      const retryable = normalized.status === 503;
      if (!retryable || attempt === maxAttempts) {
        throw normalized;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw normalizeGeminiError(lastErr);
}

function defaultTemplateForGenre(genre: string): string {
  switch (genre) {
    case 'Bhajan':
    case 'Devotional':
      return 'bhajan-general-devotional';
    case 'Desh Bhakti':
      return 'patriotic-tricolor-cinematic';
    case 'Rajasthani Songs':
      return 'raj-desert-sunset';
    case 'Folk':
      return 'raj-folk-music';
    case 'Romantic':
      return 'romantic-sunset-blush';
    case 'Sad / Emotional':
      return 'sad-rainy-midnight';
    case 'Shayari':
      return 'hindi-cinematic-lyrics';
    case 'Pop / Independent':
      return 'attitude-neon-bass';
    case 'Instrumental':
      return 'anim-moving-gradient';
    default:
      return 'anim-circular-spectrum';
  }
}

export function validateEditingPlan(
  raw: Record<string, unknown> | undefined,
  context: { genre: string; title: string; ctaFallback: string; audioProfile?: GeminiAudioProfileInput | null },
): GeminiEditingPlan {
  const input = raw ?? {};
  const fallbackTemplate = defaultTemplateForGenre(context.genre);
  const templateId = pickAllowed(input.templateId, ALLOWED_TEMPLATE_IDS, fallbackTemplate as (typeof ALLOWED_TEMPLATE_IDS)[number]);
  const colorGrade = pickAllowed(input.colorGrade, ALLOWED_COLOR_GRADES, 'cinematic');
  const imageMotion = pickAllowed(input.imageMotion, ALLOWED_IMAGE_MOTIONS, 'ken-burns');
  const visualizerType = pickAllowed(input.visualizerType, ALLOWED_VISUALIZERS, 'equalizer');
  const textAnimation = pickAllowed(input.textAnimation, ALLOWED_TEXT_ANIMATIONS, 'fade');
  const cartoonStyle = pickAllowed(input.cartoonStyle, ALLOWED_CARTOON_STYLES, 'cartoon-dancer');
  const cartoonMotion = pickAllowed(input.cartoonMotion, ALLOWED_CARTOON_MOTIONS, 'dance');
  const cartoonExpression = pickAllowed(input.cartoonExpression, ALLOWED_CARTOON_EXPRESSIONS, 'happy');
  const cartoonOverlay = pickAllowed(input.cartoonOverlay, ALLOWED_CARTOON_OVERLAYS, 'subscribe');
  const cartoonPlacement = pickAllowed(input.cartoonPlacement, ALLOWED_CARTOON_PLACEMENTS, 'right');
  const videoEffectIntensity = pickAllowed(input.videoEffectIntensity, ALLOWED_EFFECT_INTENSITIES, 'medium');

  const rawEffects = Array.isArray(input.videoEffectPresets) ? input.videoEffectPresets : [];
  const validEffects = Array.from(
    new Set(
      rawEffects.filter(
        (id): id is (typeof ALLOWED_EFFECT_PRESETS)[number] =>
          typeof id === 'string' && (ALLOWED_EFFECT_PRESETS as readonly string[]).includes(id),
      ),
    ),
  ).slice(0, 4);

  const energy =
    input.energyLevel === 'low' || input.energyLevel === 'medium' || input.energyLevel === 'high'
      ? input.energyLevel
      : context.audioProfile?.energyLevel === 'low' ||
          context.audioProfile?.energyLevel === 'medium' ||
          context.audioProfile?.energyLevel === 'high'
        ? context.audioProfile.energyLevel
        : 'medium';

  const bpm =
    typeof context.audioProfile?.estimatedBpm === 'number' && Number.isFinite(context.audioProfile.estimatedBpm)
      ? Math.round(context.audioProfile.estimatedBpm)
      : null;

  return {
    templateId,
    templateName: TEMPLATE_DISPLAY_NAMES[templateId] ?? templateId,
    colorGrade,
    imageMotion,
    visualizerType,
    textAnimation,
    headlineTitle: clampString(input.headlineTitle, 90) || clampString(context.title, 90) || 'Music Video',
    subtitleText: clampString(input.subtitleText, 90),
    ctaText: clampString(input.ctaText, 120) || context.ctaFallback,
    hookEnabled: typeof input.hookEnabled === 'boolean' ? input.hookEnabled : energy === 'high',
    cartoonEnabled: typeof input.cartoonEnabled === 'boolean' ? input.cartoonEnabled : false,
    cartoonStyle,
    cartoonMotion,
    cartoonExpression,
    cartoonOverlay,
    cartoonPlacement,
    videoEffectPresets: validEffects.length > 0 ? validEffects : ['cinematic-glow', 'light-particles'],
    videoEffectIntensity,
    mood: clampString(input.mood, 40) || 'Balanced',
    energyLevel: energy,
    estimatedBpm: bpm,
    reasoning:
      clampString(input.reasoning, 650) ||
      `Matched ${context.genre} visual tone with ${TEMPLATE_DISPLAY_NAMES[templateId] ?? templateId} and ${colorGrade} color grading.`,
    timingNotes: (() => {
      const safeDefault = 'Preview and MP4 export use the exact same Canvas layers and beat-reactive effects (no phoneme lip-sync).';
      const rawNote = clampString(input.timingNotes, 420);
      if (!rawNote) return safeDefault;
      if (/phoneme\s+lip[-\s]?sync/i.test(rawNote) && !/\bno\s+phoneme\s+lip[-\s]?sync|not\s+(?:a\s+)?phoneme\s+lip[-\s]?sync/i.test(rawNote)) {
        return safeDefault;
      }
      return rawNote;
    })(),
  };
}

export function extractUrlCitationsFromInteraction(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): GeminiSeoSource[] {
  const seen = new Set<string>();
  const sources: GeminiSeoSource[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block.type !== 'text') continue;
      for (const ann of block.annotations ?? []) {
        if (ann.type === 'url_citation' && isSafeWebUrl(ann.url)) {
          const cleanUrl = ann.url.trim();
          if (seen.has(cleanUrl)) continue;
          seen.add(cleanUrl);
          sources.push({
            url: cleanUrl,
            title: clampString(ann.title, 120) || undefined,
          });
        }
      }
    }
  }
  return sources.slice(0, 10);
}

function sanitizeJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export function buildGeminiMusicSystemInstruction(): string {
  return [
    'You are the SAINIWALAA Music Video Studio AI Assistant.',
    'Analyze the provided song details, audio profile (duration, RMS energy, estimated BPM), and any provided/transcribed lyrics.',
    'Support Hindi, English, Rajasthani, Punjabi, and mixed-language songs naturally.',
    'Recognize genres accurately: Bhajan, Devotional, Desh Bhakti, Rajasthani Songs, Hindi Songs, Shayari, Folk, Romantic, Sad / Emotional, Pop / Independent, Instrumental, Other.',
    'STRICT TRUTHFULNESS RULES:',
    '1. NEVER invent singer names, artist credits, lyricist/composer credits, release years, lyrics, copyright claims, or fake search rankings.',
    '2. If artist, lyrics, album, or rights confirmation are missing, list them honestly in "uncertainties".',
    '3. Keep youtubeTitle <= 100 chars, provide 3 to 5 distinct alternativeTitles (each <= 100 chars), youtubeDescription <= 4500 chars, comma-separated youtubeTagsInput <= 460 chars, 3 to 6 relevant hashtags ONLY (no unrelated viral spam).',
    '4. Choose editingPlan fields ONLY from the allowed Studio IDs provided in the prompt.',
    '5. Never claim phoneme lip-sync for cartoon characters; cartoon animations are beat-synced promo/dance motions with Canvas overlays.',
    '6. Return valid JSON matching the schema.',
  ].join('\n');
}

export async function generateMusicAnalysisWithGemini(
  rawPayload: GeminiMusicAnalyzePayload,
  callerId: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const { ai, model } = getClients(env);
  const limit = getDailyLimit(env);
  const quota = checkAndConsumeGeminiDailyQuota(callerId, limit);
  if (!quota.allowed) {
    throw new GeminiServiceError(
      `Daily AI request limit reached (${limit}/day). Use Local Draft fallback or try again tomorrow.`,
      429,
      'DAILY_LIMIT',
    );
  }

  const sanitizedInput = {
    fileName: clampString(rawPayload.fileName, 160),
    songTitle: stripLegacyPlaceholder(rawPayload.songTitle, 120),
    artist: stripLegacyPlaceholder(rawPayload.artist, 100),
    album: stripLegacyPlaceholder(rawPayload.album, 100),
    lyrics: clampString(rawPayload.lyrics, 3500),
    lyricsSource:
      rawPayload.lyricsSource === 'provided' || rawPayload.lyricsSource === 'transcribed'
        ? rawPayload.lyricsSource
        : 'unavailable',
    notes: clampString(rawPayload.notes, 600),
    languageHint: clampString(rawPayload.languageHint, 24),
    genreHint: clampString(rawPayload.genreHint, 40),
    format: rawPayload.format === 'shorts' || rawPayload.format === 'square' ? rawPayload.format : 'landscape',
    audioProfile: rawPayload.audioProfile
      ? {
          durationSec:
            typeof rawPayload.audioProfile.durationSec === 'number' && Number.isFinite(rawPayload.audioProfile.durationSec)
              ? Math.max(0, Math.round(rawPayload.audioProfile.durationSec))
              : undefined,
          estimatedBpm:
            typeof rawPayload.audioProfile.estimatedBpm === 'number' && Number.isFinite(rawPayload.audioProfile.estimatedBpm)
              ? Math.round(rawPayload.audioProfile.estimatedBpm)
              : null,
          energyLevel:
            rawPayload.audioProfile.energyLevel === 'low' ||
            rawPayload.audioProfile.energyLevel === 'medium' ||
            rawPayload.audioProfile.energyLevel === 'high'
              ? rawPayload.audioProfile.energyLevel
              : 'medium',
          dynamicRange:
            rawPayload.audioProfile.dynamicRange === 'calm' ||
            rawPayload.audioProfile.dynamicRange === 'moderate' ||
            rawPayload.audioProfile.dynamicRange === 'punchy'
              ? rawPayload.audioProfile.dynamicRange
              : 'moderate',
        }
      : null,
  };

  const allowedCatalog = {
    templateIds: ALLOWED_TEMPLATE_IDS,
    colorGrades: ALLOWED_COLOR_GRADES,
    imageMotions: ALLOWED_IMAGE_MOTIONS,
    visualizerTypes: ALLOWED_VISUALIZERS,
    textAnimations: ALLOWED_TEXT_ANIMATIONS,
    cartoonStyles: ALLOWED_CARTOON_STYLES,
    cartoonMotions: ALLOWED_CARTOON_MOTIONS,
    cartoonExpressions: ALLOWED_CARTOON_EXPRESSIONS,
    cartoonOverlays: ALLOWED_CARTOON_OVERLAYS,
    cartoonPlacements: ALLOWED_CARTOON_PLACEMENTS,
    videoEffectPresets: ALLOWED_EFFECT_PRESETS,
    videoEffectIntensities: ALLOWED_EFFECT_INTENSITIES,
  };

  const prompt = [
    'Analyze this song and generate complete YouTube/Instagram metadata plus a tailored Studio editingPlan.',
    `Song data: ${JSON.stringify(sanitizedInput)}`,
    `Allowed Studio editing IDs (use strictly values from here): ${JSON.stringify(allowedCatalog)}`,
  ].join('\n\n');

  const responseSchema = {
    type: 'object',
    properties: {
      youtubeTitle: { type: 'string' },
      alternativeTitles: { type: 'array', items: { type: 'string' } },
      youtubeDescription: { type: 'string' },
      youtubeTagsInput: { type: 'string' },
      hashtagsInput: { type: 'string' },
      thumbnailText: { type: 'string' },
      ctaText: { type: 'string' },
      instagramCaption: { type: 'string' },
      suggestedCategoryId: { type: 'string' },
      detectedLanguage: { type: 'string', enum: [...ALLOWED_LANGUAGES] },
      detectedGenre: { type: 'string', enum: [...ALLOWED_GENRES] },
      mood: { type: 'string' },
      uncertainties: { type: 'array', items: { type: 'string' } },
      editingPlan: {
        type: 'object',
        properties: {
          templateId: { type: 'string' },
          colorGrade: { type: 'string' },
          imageMotion: { type: 'string' },
          visualizerType: { type: 'string' },
          textAnimation: { type: 'string' },
          headlineTitle: { type: 'string' },
          subtitleText: { type: 'string' },
          ctaText: { type: 'string' },
          hookEnabled: { type: 'boolean' },
          cartoonEnabled: { type: 'boolean' },
          cartoonStyle: { type: 'string' },
          cartoonMotion: { type: 'string' },
          cartoonExpression: { type: 'string' },
          cartoonOverlay: { type: 'string' },
          cartoonPlacement: { type: 'string' },
          videoEffectPresets: { type: 'array', items: { type: 'string' } },
          videoEffectIntensity: { type: 'string' },
          mood: { type: 'string' },
          energyLevel: { type: 'string', enum: ['low', 'medium', 'high'] },
          reasoning: { type: 'string' },
          timingNotes: { type: 'string' },
        },
        required: ['templateId', 'colorGrade', 'visualizerType', 'reasoning'],
      },
    },
    required: [
      'youtubeTitle',
      'alternativeTitles',
      'youtubeDescription',
      'youtubeTagsInput',
      'hashtagsInput',
      'thumbnailText',
      'ctaText',
      'instagramCaption',
      'detectedLanguage',
      'detectedGenre',
      'editingPlan',
    ],
  };

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model,
      system_instruction: buildGeminiMusicSystemInstruction(),
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: responseSchema,
      },
    }),
  );

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new GeminiServiceError('Gemini returned an empty response.', 502, 'EMPTY_RESPONSE');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(sanitizeJsonText(rawText)) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError('Gemini returned invalid JSON.', 502, 'INVALID_JSON');
  }

  const detectedGenre = pickAllowed(parsed.detectedGenre, ALLOWED_GENRES, 'Other');
  const detectedLanguage = pickAllowed(parsed.detectedLanguage, ALLOWED_LANGUAGES, 'other');
  const youtubeTitle = clampString(parsed.youtubeTitle, 100);
  const altTitles = Array.isArray(parsed.alternativeTitles)
    ? Array.from(
        new Set(
          parsed.alternativeTitles
            .map((t) => clampString(t, 100))
            .filter((t) => t && t.toLowerCase() !== youtubeTitle.toLowerCase()),
        ),
      ).slice(0, 5)
    : [];
  const ctaText = clampString(parsed.ctaText, 240);
  const editingPlan = validateEditingPlan(
    typeof parsed.editingPlan === 'object' && parsed.editingPlan !== null
      ? (parsed.editingPlan as Record<string, unknown>)
      : undefined,
    {
      genre: detectedGenre,
      title: sanitizedInput.songTitle || youtubeTitle,
      ctaFallback: ctaText || 'Like, comment, and subscribe for more music videos.',
      audioProfile: sanitizedInput.audioProfile,
    },
  );

  return {
    youtubeTitle,
    alternativeTitles: altTitles,
    youtubeDescription: clampString(parsed.youtubeDescription, 5000),
    youtubeTagsInput: clampString(parsed.youtubeTagsInput, 480),
    hashtagsInput: clampString(parsed.hashtagsInput, 300),
    thumbnailText: clampString(parsed.thumbnailText, 60),
    ctaText,
    instagramCaption: clampString(parsed.instagramCaption, 2200),
    suggestedCategoryId: /^\d+$/.test(String(parsed.suggestedCategoryId || ''))
      ? String(parsed.suggestedCategoryId)
      : '10',
    detectedLanguage,
    detectedGenre,
    mood: clampString(parsed.mood, 40) || editingPlan.mood,
    lyricsConfidence: sanitizedInput.lyrics ? sanitizedInput.lyricsSource : 'unavailable',
    uncertainties: Array.isArray(parsed.uncertainties)
      ? parsed.uncertainties.map((u) => clampString(u, 220)).filter(Boolean).slice(0, 8)
      : [],
    editingPlan,
    model,
    quotaRemaining: quota.remaining,
  };
}

export async function researchTrendingSeoWithGemini(
  rawPayload: GeminiSeoResearchPayload,
  callerId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<GeminiSeoResearchOutput> {
  const { ai, model } = getClients(env);
  const limit = getDailyLimit(env);
  const quota = checkAndConsumeGeminiDailyQuota(callerId, limit);
  if (!quota.allowed) {
    throw new GeminiServiceError(
      `Daily AI request limit reached (${limit}/day). Showing general SEO tips instead.`,
      429,
      'DAILY_LIMIT',
    );
  }

  const songTitle = clampString(rawPayload.songTitle, 100);
  const genre = clampString(rawPayload.genre, 40) || 'Music';
  const language = clampString(rawPayload.language, 24) || 'hi';
  const artist = clampString(rawPayload.artist, 80);
  const notes = clampString(rawPayload.notes, 300);

  const query = [songTitle, genre, artist, 'YouTube music'].filter(Boolean).join(' ').trim();

  const prompt = [
    `Use Google Search to research real current YouTube/web search signals, related queries, and relevant keyword ideas for this music video:`,
    `- Title/Topic: ${songTitle || 'Untitled Music Video'}`,
    `- Genre: ${genre}`,
    `- Language: ${language}`,
    artist ? `- Artist (user supplied): ${artist}` : '',
    notes ? `- Extra notes: ${notes}` : '',
    '',
    'STRICT RULES:',
    '1. Do NOT invent numeric search volumes, CPC, or guaranteed ranking positions.',
    '2. Keep "verifiedSignals" strictly to observations grounded in search results returned by Google Search.',
    '3. Keep "generalSeoRecommendations" strictly for evergreen YouTube SEO best practices.',
    '4. Only suggest relevant hashtags directly tied to this song/genre/language (no unrelated viral spam).',
    '5. Respond ONLY with valid JSON with keys: verifiedSignals (string[]), relatedQueries (string[]), recommendedKeywords (string[]), relevantHashtags (string[]), generalSeoRecommendations (string[]).',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model,
      input: prompt,
      tools: [{ type: 'google_search' }],
      store: false,
    }),
  );

  const sources = extractUrlCitationsFromInteraction(interaction);
  const rawText = interaction.output_text?.trim() || '{}';
  let parsed: Record<string, unknown> = {};
  try {
    const cleaned = sanitizeJsonText(rawText);
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned) as Record<string, unknown>;
  } catch {
    parsed = {
      verifiedSignals: sources.length > 0 ? [clampString(rawText, 300)] : [],
      generalSeoRecommendations: [
        'Use the main song title and genre early in the first 60 characters of your YouTube title.',
        'Include 2-3 natural search phrases in the first two lines of the description.',
      ],
    };
  }

  const toStringList = (val: unknown, maxItems: number, maxLen: number): string[] =>
    Array.isArray(val)
      ? Array.from(new Set(val.map((item) => clampString(item, maxLen)).filter(Boolean))).slice(0, maxItems)
      : [];

  return {
    query,
    verifiedSignals: toStringList(parsed.verifiedSignals, 6, 220),
    relatedQueries: toStringList(parsed.relatedQueries, 8, 90),
    recommendedKeywords: toStringList(parsed.recommendedKeywords, 12, 60),
    relevantHashtags: toStringList(parsed.relevantHashtags, 6, 40).map((h) =>
      h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`,
    ),
    generalSeoRecommendations: toStringList(parsed.generalSeoRecommendations, 6, 200),
    sources,
    disclaimer:
      'Grounded web/YouTube signals are listed separately from general SEO tips. Exact private YouTube search volume and guaranteed rankings are not available and are never invented.',
    generatedAt: new Date().toISOString(),
    source: 'gemini-grounded',
    model,
  };
}

export async function transcribeAudioWithGemini(
  rawPayload: GeminiTranscribePayload,
  callerId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ transcript: string; model: string; quotaRemaining: number }> {
  const { audioAi, transcribeModel } = getClients(env);
  const base64 = typeof rawPayload.audioBase64 === 'string' ? rawPayload.audioBase64.trim() : '';
  const mimeType = clampString(rawPayload.mimeType, 40).toLowerCase();

  if (!base64) {
    throw new GeminiServiceError('No audio snippet provided for transcription.', 400, 'INVALID_AUDIO');
  }
  if (base64.length > MAX_AUDIO_BASE64_CHARS) {
    throw new GeminiServiceError('Audio snippet exceeds the safe transcription size limit (max ~9 MB).', 413, 'AUDIO_TOO_LARGE');
  }
  if (!ALLOWED_AUDIO_MIME_TYPES.has(mimeType)) {
    throw new GeminiServiceError(`Unsupported audio MIME type for transcription: ${mimeType || 'unknown'}.`, 400, 'INVALID_MIME');
  }

  const limit = getDailyLimit(env);
  const quota = checkAndConsumeGeminiDailyQuota(callerId, limit);
  if (!quota.allowed) {
    throw new GeminiServiceError(
      `Daily AI request limit reached (${limit}/day). Paste lyrics or SRT manually instead.`,
      429,
      'DAILY_LIMIT',
    );
  }

  const normalizedMime = mimeType === 'audio/mpeg' ? 'audio/mp3' : mimeType;
  const langNote = clampString(rawPayload.languageHint, 40);
  const instruction = langNote
    ? `Transcribe the sung or spoken lyrics verbatim in the original language (hint: ${langNote}). If the audio is purely instrumental with no vocals, respond with exactly: [INSTRUMENTAL]. Do not invent lyrics.`
    : 'Transcribe the sung or spoken lyrics verbatim in the original language (Hindi, Rajasthani, English, Punjabi, or mixed). If the audio is purely instrumental with no vocals, respond with exactly: [INSTRUMENTAL]. Do not invent lyrics.';

  const interaction = await withRetry(() =>
    audioAi.interactions.create({
      model: transcribeModel,
      input: [
        {
          type: 'audio',
          data: base64,
          mime_type: normalizedMime,
        },
        {
          type: 'text',
          text: instruction,
        },
      ],
      store: false,
    }),
  );

  const transcript = clampString(interaction.output_text, 4000);
  if (!transcript) {
    throw new GeminiServiceError('No transcript text was returned for this audio snippet.', 502, 'EMPTY_TRANSCRIPT');
  }

  return {
    transcript,
    model: transcribeModel,
    quotaRemaining: quota.remaining,
  };
}
