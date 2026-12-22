/**
 * SERVER-SIDE ONLY — OpenAI ChatGPT AI Music Assistant Backend Scaffold.
 *
 * IMPORTANT:
 * - Do NOT import this file from browser/Vite frontend code.
 * - Do NOT expose OPENAI_API_KEY in VITE_* vars, browser storage, logs, or GitHub.
 * - A ChatGPT Plus/Pro subscription does NOT include OpenAI API usage; separate API billing is required.
 * - This scaffold is NOT deployed and does NOT enable billing or create paid services.
 *
 * Deployment checklist:
 * 1. Host on a secure Node.js / Cloud Run / Cloud Functions HTTPS endpoint.
 * 2. Configure server secrets: OPENAI_API_KEY, OPENAI_MODEL, OPENAI_DAILY_REQUEST_LIMIT, OPENAI_MAX_OUTPUT_TOKENS.
 * 3. Enforce authenticated user verification and strict Origin allowlist (never Access-Control-Allow-Origin: *).
 * 4. Optionally enable server-side audio transcription via OpenAI Audio Transcriptions API (Whisper) with file-size caps.
 */

export interface OpenAiServerConfig {
  apiKey: string;
  model: string;
  dailyRequestLimit: number;
  maxOutputTokens: number;
}

export interface SongMetadataRequestPayload {
  fileName?: string;
  songTitle?: string;
  artist?: string;
  album?: string;
  lyrics?: string;
  notes?: string;
  languageHint?: string;
  genreHint?: string;
  templateName?: string;
  durationSec?: number;
  format?: 'landscape' | 'shorts' | 'square';
}

export interface OpenAiGeneratedMetadata {
  youtubeTitle: string;
  youtubeDescription: string;
  youtubeTagsInput: string;
  hashtagsInput: string;
  thumbnailText: string;
  instagramCaption: string;
  suggestedCategoryId: string;
  detectedLanguage: 'hi' | 'en' | 'raj' | 'hi-en' | 'pa' | 'other';
  detectedGenre: string;
  uncertainties: string[];
  model: string;
  estimatedCostUsd: number;
}

const DEFAULT_MODEL = 'gpt-4o-mini';
const DEFAULT_DAILY_LIMIT = 25;
const DEFAULT_MAX_OUTPUT_TOKENS = 900;

/** Approximate public per-1M-token USD pricing for quick server-side cost visibility. */
const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4.1-mini': { input: 0.4, output: 1.6 },
  'gpt-4o': { input: 2.5, output: 10.0 },
};

const dailyUsageState = new Map<string, number>();

export function readOpenAiServerConfig(env: NodeJS.ProcessEnv = process.env): OpenAiServerConfig | null {
  const apiKey = (env.OPENAI_API_KEY || '').trim();
  if (!apiKey) return null;
  const parsedLimit = Number.parseInt(env.OPENAI_DAILY_REQUEST_LIMIT || '', 10);
  const parsedTokens = Number.parseInt(env.OPENAI_MAX_OUTPUT_TOKENS || '', 10);
  return {
    apiKey,
    model: (env.OPENAI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
    dailyRequestLimit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : DEFAULT_DAILY_LIMIT,
    maxOutputTokens: Number.isFinite(parsedTokens) && parsedTokens > 100 ? Math.min(parsedTokens, 1600) : DEFAULT_MAX_OUTPUT_TOKENS,
  };
}

export function estimateOpenAiRequestCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = MODEL_PRICING_PER_1M[model] ?? MODEL_PRICING_PER_1M[DEFAULT_MODEL];
  const cost = (Math.max(0, inputTokens) / 1_000_000) * pricing.input + (Math.max(0, outputTokens) / 1_000_000) * pricing.output;
  return Number(cost.toFixed(6));
}

export function checkAndConsumeServerDailyQuota(
  callerId: string,
  dailyLimit: number,
  now = new Date(),
): { allowed: boolean; usedToday: number; remaining: number } {
  const dateKey = now.toISOString().slice(0, 10);
  const bucketKey = `${dateKey}::${callerId || 'anonymous'}`;
  const used = dailyUsageState.get(bucketKey) ?? 0;
  if (used >= dailyLimit) {
    return { allowed: false, usedToday: used, remaining: 0 };
  }
  const next = used + 1;
  dailyUsageState.set(bucketKey, next);
  return { allowed: true, usedToday: next, remaining: Math.max(0, dailyLimit - next) };
}

function clampString(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

export function buildMusicAssistantSystemPrompt(): string {
  return [
    'You are the SAINIWALAA Music Video Studio Metadata Assistant.',
    'Generate accurate, SEO-friendly YouTube and Instagram metadata in Hindi, English, Rajasthani, or mixed language matching the input.',
    'Recognize genres accurately: Bhajan, Devotional, Desh Bhakti, Rajasthani Songs, Hindi Songs, Shayari, Folk, Romantic, Sad / Emotional, Pop / Independent, Other.',
    'STRICT TRUTHFULNESS RULES:',
    '1. NEVER invent singer names, artist credits, lyricist/composer credits, release years, lyrics, facts, or copyright permissions.',
    '2. If artist, lyrics, album, language, or rights confirmation are missing or inferred only from a filename, list them explicitly in "uncertainties".',
    '3. Keep youtubeTitle <= 100 chars, youtubeDescription <= 5000 chars, combined comma-separated youtubeTagsInput <= 480 chars, thumbnailText 2–5 punchy words.',
    '4. Return ONLY valid JSON matching the exact requested keys.',
  ].join('\n');
}

export function sanitizePayloadForOpenAi(raw: SongMetadataRequestPayload): SongMetadataRequestPayload {
  return {
    fileName: clampString(raw.fileName, 160),
    songTitle: clampString(raw.songTitle, 120),
    artist: clampString(raw.artist, 100),
    album: clampString(raw.album, 100),
    lyrics: clampString(raw.lyrics, 3500),
    notes: clampString(raw.notes, 600),
    languageHint: clampString(raw.languageHint, 24),
    genreHint: clampString(raw.genreHint, 40),
    templateName: clampString(raw.templateName, 80),
    durationSec: typeof raw.durationSec === 'number' && Number.isFinite(raw.durationSec) ? Math.max(0, Math.round(raw.durationSec)) : undefined,
    format: raw.format === 'shorts' || raw.format === 'square' ? raw.format : 'landscape',
  };
}

/**
 * Calls OpenAI Chat Completions API securely from the server using process.env.OPENAI_API_KEY.
 * Caller MUST authenticate the user and enforce CORS allowlist BEFORE invoking this function.
 */
export async function generateMetadataViaOpenAi(
  rawPayload: SongMetadataRequestPayload,
  callerId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<OpenAiGeneratedMetadata> {
  const cfg = readOpenAiServerConfig(env);
  if (!cfg) {
    throw new Error('OPENAI_API_KEY is not configured on the server.');
  }

  const quota = checkAndConsumeServerDailyQuota(callerId, cfg.dailyRequestLimit);
  if (!quota.allowed) {
    throw new Error(`Daily AI request limit reached (${cfg.dailyRequestLimit}/day). Try again tomorrow.`);
  }

  const payload = sanitizePayloadForOpenAi(rawPayload);
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: cfg.maxOutputTokens,
      temperature: 0.45,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildMusicAssistantSystemPrompt() },
        { role: 'user', content: JSON.stringify(payload) },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => 'Unknown upstream error');
    throw new Error(`OpenAI API request failed (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    model?: string;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI returned an empty response.');
  }

  const parsed = JSON.parse(content) as Partial<OpenAiGeneratedMetadata>;
  const actualModel = data.model || cfg.model;
  const inputTokens = data.usage?.prompt_tokens ?? 450;
  const outputTokens = data.usage?.completion_tokens ?? 450;

  return {
    youtubeTitle: clampString(parsed.youtubeTitle, 100),
    youtubeDescription: clampString(parsed.youtubeDescription, 5000),
    youtubeTagsInput: clampString(parsed.youtubeTagsInput, 480),
    hashtagsInput: clampString(parsed.hashtagsInput, 300),
    thumbnailText: clampString(parsed.thumbnailText, 60),
    instagramCaption: clampString(parsed.instagramCaption, 2200),
    suggestedCategoryId: /^\d+$/.test(String(parsed.suggestedCategoryId || '')) ? String(parsed.suggestedCategoryId) : '10',
    detectedLanguage:
      parsed.detectedLanguage === 'hi' ||
      parsed.detectedLanguage === 'en' ||
      parsed.detectedLanguage === 'raj' ||
      parsed.detectedLanguage === 'hi-en' ||
      parsed.detectedLanguage === 'pa'
        ? parsed.detectedLanguage
        : 'other',
    detectedGenre: clampString(parsed.detectedGenre, 40) || 'Other',
    uncertainties: Array.isArray(parsed.uncertainties)
      ? parsed.uncertainties.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 180)).slice(0, 8)
      : [],
    model: actualModel,
    estimatedCostUsd: estimateOpenAiRequestCost(actualModel, inputTokens, outputTokens),
  };
}

/**
 * Scaffold placeholder for optional server-side audio transcription (OpenAI Whisper).
 * Not active until a backend upload route with strict file-size and cost caps is deployed.
 */
export async function transcribeAudioWithWhisperScaffold(): Promise<never> {
  throw new Error(
    'Audio transcription requires a deployed server-side OpenAI Audio API endpoint (OPENAI_API_KEY + file-size cap). Provide lyrics or SRT manually for now.',
  );
}
