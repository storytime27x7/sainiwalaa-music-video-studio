import type {
  AiMetadataDraft,
  AiMusicGenre,
  AiMusicLanguage,
  AiUsageBudget,
  StudioProject,
  YouTubeUploadHistoryItem,
} from '../types/studio';
import { sanitizeHashtags, sanitizeMultilineText, sanitizeTags, sanitizeText } from './security';

const AI_USAGE_STORAGE_KEY = 'sainiwalaa_ai_usage_budget_v1';
export const DEFAULT_AI_DAILY_LIMIT = 25;
export const ESTIMATED_LOCAL_COST_USD = 0;
export const ESTIMATED_OPENAI_MINI_COST_USD = 0.0006;

export const AI_MUSIC_GENRES: AiMusicGenre[] = [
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
  'Other',
];

export const AI_LANGUAGE_LABELS: Record<AiMusicLanguage, string> = {
  hi: 'Hindi (हिन्दी)',
  en: 'English',
  raj: 'Rajasthani (राजस्थानी)',
  'hi-en': 'Hindi + English (Mixed)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  other: 'Other / Mixed',
};

export interface SongAnalysisInput {
  project: StudioProject;
  titleOverride?: string;
  artistOverride?: string;
  albumOverride?: string;
  lyricsOverride?: string;
  notes?: string;
  languageHint?: AiMusicLanguage | '';
  genreHint?: AiMusicGenre | '';
}

export interface AiGenerationResponse {
  draft: AiMetadataDraft;
  notice: string;
}

export function extractSongFilenameHints(fileName?: string | null): string {
  if (!fileName) return '';
  return sanitizeText(
    fileName
      .replace(/\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i, '')
      .replace(/[_]+/g, ' ')
      .replace(/[()[\]{}]+/g, ' ')
      .replace(/^\d+[\s.-]+/, '')
      .replace(/\b(128|192|256|320)\s*kbps\b/gi, '')
      .replace(/\b(official|audio|video|hd|hq|4k|lyrics|lyrical|mp3|full\s*song)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim(),
    90,
  );
}

export function detectMusicLanguage(text: string): AiMusicLanguage {
  const sample = (text || '').toLowerCase();
  if (!sample.trim()) return 'other';

  const hasRajasthani =
    /मारवाड़ी|राजस्थानी|केसरिया|घूमर|बन्नी|बन्ना|म्हारो|म्हारी|थारो|थारी|तेजाजी|खाटू श्याम|रामदेव|पधारो|साजनिया|rajasthani|marwari|mewari|ghoomar|kesariya|banni|banna|padharo|tejaji|ramdevji/.test(
      sample,
    );
  if (hasRajasthani) return 'raj';

  const hasPunjabi = /[\u0A00-\u0A7F]|\b(punjabi|gurbani|shabad|bhangra)\b/.test(sample);
  if (hasPunjabi) return 'pa';

  const hasDevanagari = /[\u0900-\u097F]/.test(sample);
  const hasLatin = /[a-z]{3,}/i.test(sample);
  const hasRomanHindi =
    /\b(bhajan|aarti|arti|chalisa|mantra|shyam|krishna|ram|mahadev|shiv|hanuman|mata|desh\s*bhakti|vande\s*mataram|tiranga|bharat|shayari|ghazal|pyar|dil|yaad|bewafa|geet|gana|gaana|song\s+hindi)\b/i.test(
      sample,
    );

  if (hasDevanagari && hasLatin) return 'hi-en';
  if (hasDevanagari || hasRomanHindi) return hasLatin && hasRomanHindi && !hasDevanagari ? 'hi-en' : 'hi';
  if (hasLatin) return 'en';
  return 'other';
}

export function detectMusicGenre(
  text: string,
  templateId?: string | null,
  mode?: StudioProject['mode'],
): AiMusicGenre {
  if (mode === 'shayari-reel') return 'Shayari';
  const sample = `${text || ''} ${templateId || ''}`.toLowerCase();

  if (/\bdesh\s*bhakti\b|देश\s*भक्ति|\bpatriotic\b|\bvande\b|\btiranga\b|तिरंगा|\bbharat\b|भारत|\brepublic\b|\bindependence\b|\bfauji\b|\barmy\b|\bshaheed\b|शहीद/.test(sample)) {
    return 'Desh Bhakti';
  }
  if (/\bbhajan\b|भजन|\bkirtan\b|कीर्तन|\baarti\b|आरती|\bchalisa\b|चालीसा|\bshyam\b|श्याम|\bkrishna\b|कृष्ण|\bmahadev\b|महादेव|\bbhole\b|भोले|\bshiv\b|शिव|\bhanuman\b|हनुमान|\bram\b|राम|ramdev|रामदेव/.test(sample)) {
    return 'Bhajan';
  }
  if (/\bdevotional\b|भक्ति|\bbhakti\b|\bmantra\b|मंत्र|\bstotra\b|स्तोत्र|\bmandir\b|मंदिर|\bgod\b|\bgoddess\b|\bmata\b|माता|\bdurga\b|\bganesh\b|गणेश/.test(sample)) {
    return 'Devotional';
  }
  if (/\brajasthani\b|राजस्थानी|\bmarwari\b|मारवाड़ी|\bmewari\b|घूमर|\bghoomar\b|\bbandhani\b|\bbanni\b|\bbanna\b|\bkesariya\b|केसरिया|\bthar\b|तेजाजी|\btejaji\b|\bpadharo\b|पधारो/.test(sample)) {
    return 'Rajasthani Songs';
  }
  if (/\bshayari\b|शायरी|\bghazal\b|गजल|ग़ज़ल|\bpoetry\b|कविता|\bnazm\b|नज़्म/.test(sample)) {
    return 'Shayari';
  }
  if (/\bfolk\b|लोक|lok\s*geet|लोकगीत|\bgarba\b|गरबा|\bdandiya\b|\bbhojpuri\b|\bharyanvi\b/.test(sample)) {
    return 'Folk';
  }
  if (/\bsad\b|दर्द|जुदाई|\bbewafa\b|बेवफा|\bheartbreak\b|\bemotional\b|\balvida\b/.test(sample)) {
    return 'Sad / Emotional';
  }
  if (/\bromantic\b|प्यार|इश्क|मोहब्बत|\blove\b|\bishq\b|\bmohabbat\b|\bdil\b|दिल|\bsaajan\b|\bvalentine\b/.test(sample)) {
    return 'Romantic';
  }
  if (/\bhindi\b|हिन्दी|हिंदी|\bbollywood\b|\bgaana\b|\bgeet\b|गीत/.test(sample)) {
    return 'Hindi Songs';
  }
  if (/\bpop\b|\bedm\b|\brap\b|\bhip\s*hop\b|\bremix\b|\bbeat\b|\blofi\b|\blo-fi\b|\bindependent\b/.test(sample)) {
    return 'Pop / Independent';
  }
  return 'Other';
}

function getSuggestedCategoryId(genre: AiMusicGenre, mode?: StudioProject['mode']): string {
  if (mode === 'affiliate-reel') return '22'; // People & Blogs
  if (genre === 'Shayari') return '24'; // Entertainment
  if (genre === 'Desh Bhakti') return '10'; // Music
  return '10'; // Music default
}

function buildGenreTags(genre: AiMusicGenre, lang: AiMusicLanguage): string[] {
  const map: Record<AiMusicGenre, string[]> = {
    Bhajan: ['bhajan', 'hindi bhajan', 'devotional song', 'bhakti geet', 'morning bhajan'],
    Devotional: ['devotional music', 'bhakti song', 'spiritual song', 'peaceful mantra'],
    'Desh Bhakti': ['desh bhakti song', 'patriotic song', 'indian patriotic music', 'tiranga song'],
    'Rajasthani Songs': ['rajasthani song', 'marwari song', 'rajasthani folk', 'folk music'],
    'Hindi Songs': ['hindi song', 'official music video', 'indian music', 'lyrical video'],
    Shayari: ['hindi shayari', 'shayari reel', 'poetry video', 'status video'],
    Folk: ['indian folk song', 'lok geet', 'traditional music', 'regional song'],
    Romantic: ['romantic song', 'love song', 'melodic music', 'music video'],
    'Sad / Emotional': ['sad song', 'emotional song', 'heart touching music', 'lyrical video'],
    'Pop / Independent': ['independent music', 'original song', 'official audio', 'music video'],
    Other: ['music video', 'official audio', 'visualizer video'],
  };
  const langTags =
    lang === 'raj'
      ? ['rajasthani', 'marwari']
      : lang === 'hi' || lang === 'hi-en'
        ? ['hindi']
        : lang === 'pa'
          ? ['punjabi']
          : [];
  return [...map[genre], ...langTags, 'sainiwalaa studio'];
}

function buildGenreHashtags(genre: AiMusicGenre, lang: AiMusicLanguage, isShorts: boolean): string[] {
  const map: Record<AiMusicGenre, string[]> = {
    Bhajan: ['#Bhajan', '#BhaktiSong', '#Devotional'],
    Devotional: ['#Devotional', '#Bhakti', '#SpiritualMusic'],
    'Desh Bhakti': ['#DeshBhakti', '#PatrioticSong', '#India'],
    'Rajasthani Songs': ['#RajasthaniSong', '#Marwari', '#RajasthaniMusic'],
    'Hindi Songs': ['#HindiSong', '#MusicVideo', '#OfficialAudio'],
    Shayari: ['#Shayari', '#HindiShayari', '#PoetryReels'],
    Folk: ['#FolkSong', '#IndianFolk', '#LokGeet'],
    Romantic: ['#RomanticSong', '#LoveSong', '#Music'],
    'Sad / Emotional': ['#SadSong', '#EmotionalMusic', '#Lyrics'],
    'Pop / Independent': ['#IndieMusic', '#NewMusic', '#MusicVideo'],
    Other: ['#MusicVideo', '#OfficialAudio'],
  };
  const list = [...map[genre]];
  if (lang === 'raj' && !list.includes('#Rajasthani')) list.push('#Rajasthani');
  if (isShorts) list.push('#Shorts');
  list.push('#SAINIWALAA');
  return Array.from(new Set(list)).slice(0, 6);
}

function buildGenreDescriptionLead(
  genre: AiMusicGenre,
  title: string,
  hasRealArtist: boolean,
  artist: string,
  lang: AiMusicLanguage,
): string {
  const byline = hasRealArtist ? ` by ${artist}` : '';
  switch (genre) {
    case 'Bhajan':
      return lang === 'hi' || lang === 'raj'
        ? `भक्ति और शांति से भरपूर भजन "${title}"${byline}। सुबह की प्रार्थना और सत्संग के लिए सुनें।`
        : `Soulful devotional bhajan "${title}"${byline} — curated for peaceful prayer, morning listening, and spiritual moments.`;
    case 'Devotional':
      return `Sacred devotional presentation of "${title}"${byline}, designed for calm reflection and daily bhakti listening.`;
    case 'Desh Bhakti':
      return `Patriotic tribute featuring "${title}"${byline}, celebrating pride, unity, and national spirit.`;
    case 'Rajasthani Songs':
      return `Vibrant Rajasthani musical presentation of "${title}"${byline} — bringing desert heritage and folk energy to your screen.`;
    case 'Shayari':
      return `Expressive poetry & shayari reel featuring "${title}"${byline}. Listen to every line and feel the mood.`;
    case 'Folk':
      return `Traditional folk music presentation of "${title}"${byline}, preserving regional rhythm and cultural warmth.`;
    case 'Romantic':
      return `Heartfelt romantic track "${title}"${byline}, set to a smooth visual backdrop made for dedicated listening.`;
    case 'Sad / Emotional':
      return `Deep emotional music video for "${title}"${byline}, crafted for late-night reflection and quiet moments.`;
    case 'Pop / Independent':
      return `Independent music release "${title}"${byline} with a beat-synced visual presentation.`;
    case 'Hindi Songs':
      return `Hindi music video presentation for "${title}"${byline}, paired with clean visuals ready for YouTube & Reels.`;
    default:
      return `Audio-reactive music video presentation for "${title}"${byline}.`;
  }
}

function buildGenreCta(genre: AiMusicGenre, lang: AiMusicLanguage): string {
  const isIndic = lang === 'hi' || lang === 'raj';
  switch (genre) {
    case 'Bhajan':
    case 'Devotional':
      return isIndic
        ? 'भजन पसंद आया हो तो Like करें, कमेंट में जय श्री राम/श्याम लिखें और अपनों संग शेयर करें।'
        : 'Like, share this devotional track with family, and subscribe for more bhajans.';
    case 'Desh Bhakti':
      return isIndic
        ? 'इस देशभक्ति गीत को शेयर करें और कमेंट में जय हिंद लिखें।'
        : 'Share this patriotic track and subscribe for more Desh Bhakti releases.';
    case 'Rajasthani Songs':
      return 'Like & share with Rajasthani music lovers — subscribe for more regional releases.';
    case 'Shayari':
      return 'Save this shayari reel, share with someone who relates, and subscribe for more poetry.';
    case 'Folk':
      return 'Support traditional folk music — like, comment your favourite line, and share.';
    case 'Romantic':
      return 'Share this song with someone special and subscribe for more melodic videos.';
    case 'Sad / Emotional':
      return 'Drop a comment if this melody resonates with you and subscribe for more emotional tracks.';
    default:
      return 'Like, comment your favourite part, and subscribe for more music videos.';
  }
}

function buildAlternativeTitles(
  resolvedTitle: string,
  genre: AiMusicGenre,
  hasRealArtist: boolean,
  artist: string,
  isShorts: boolean,
  primaryTitle: string,
): string[] {
  const shortsTag = isShorts ? ' #Shorts' : '';
  const artistPart =
    hasRealArtist && !resolvedTitle.toLowerCase().includes(artist.toLowerCase())
      ? ` — ${artist}`
      : '';
  const candidates: string[] = [];

  if (genre === 'Bhajan' || genre === 'Devotional') {
    candidates.push(
      `${resolvedTitle}${artistPart} | Peaceful ${genre}${shortsTag}`,
      `Morning ${genre}: ${resolvedTitle}${artistPart}${shortsTag}`,
      `${resolvedTitle} (Visual Audio)${artistPart}${shortsTag}`,
    );
  } else if (genre === 'Desh Bhakti') {
    candidates.push(
      `${resolvedTitle}${artistPart} | Patriotic Tribute${shortsTag}`,
      `Desh Bhakti Special: ${resolvedTitle}${artistPart}${shortsTag}`,
      `${resolvedTitle} (Music Video)${artistPart}${shortsTag}`,
    );
  } else if (genre === 'Rajasthani Songs') {
    candidates.push(
      `${resolvedTitle}${artistPart} | Rajasthani Folk${shortsTag}`,
      `New Rajasthani Track: ${resolvedTitle}${artistPart}${shortsTag}`,
      `${resolvedTitle} (Visual Audio)${artistPart}${shortsTag}`,
    );
  } else if (genre === 'Shayari') {
    candidates.push(
      `${resolvedTitle}${artistPart} | Heartfelt Shayari${shortsTag}`,
      `Hindi Poetry Reel: ${resolvedTitle}${artistPart}${shortsTag}`,
      `${resolvedTitle} (Shayari Status)${artistPart}${shortsTag}`,
    );
  } else {
    candidates.push(
      `${resolvedTitle}${artistPart} | ${genre}${shortsTag}`,
      `${resolvedTitle} (Official Visualizer)${artistPart}${shortsTag}`,
      `Listen Now: ${resolvedTitle}${artistPart}${shortsTag}`,
    );
  }

  const seen = new Set<string>([primaryTitle.trim().toLowerCase()]);
  const unique: string[] = [];
  for (const c of candidates) {
    const cleaned = sanitizeText(c, 100);
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    unique.push(cleaned);
    if (unique.length >= 3) break;
  }
  return unique;
}

/**
 * Safe, zero-cost local analyzer that never invents singer credits, lyrics, facts, or copyright permissions.
 */
export function buildLocalMusicMetadataDraft(input: SongAnalysisInput): AiMetadataDraft {
  const { project } = input;
  const uncertainties: string[] = [];

  const userTitle = sanitizeText(input.titleOverride ?? project.textOverlay.title ?? '', 90);
  const fileHint = extractSongFilenameHints(project.audioMeta?.fileName);
  const resolvedTitle =
    userTitle ||
    fileHint ||
    sanitizeText(project.name, 70) ||
    'Untitled Music Video';

  if (!userTitle && fileHint) {
    uncertainties.push(`Song title inferred from filename ("${project.audioMeta?.fileName}") — verify exact spelling.`);
  } else if (!userTitle && !fileHint) {
    uncertainties.push('Song title missing — edit before uploading.');
  }

  const rawArtist = sanitizeText(input.artistOverride ?? project.textOverlay.artist ?? '', 70);
  const hasRealArtist =
    Boolean(rawArtist) &&
    !/^(artist name|independent|unknown)$/i.test(rawArtist);
  if (!hasRealArtist) {
    uncertainties.push('Singer / artist credit not provided — left blank instead of guessing.');
  }

  const rawAlbum = sanitizeText(input.albumOverride ?? project.textOverlay.album ?? '', 80);
  const album = /^acoustic sessions vol\. i$/i.test(rawAlbum) ? '' : rawAlbum;
  const lyricsFromProject = (project.captions ?? [])
    .filter((c) => !c.id.startsWith('cue-demo-'))
    .map((c) => c.text)
    .join('\n')
    .trim();
  const lyrics = sanitizeMultilineText(input.lyricsOverride ?? lyricsFromProject, 3500).trim();
  const hasLyrics = Boolean(lyrics);

  if (!hasLyrics) {
    uncertainties.push('No lyrics or SRT captions provided; automatic audio transcription requires a server-side OpenAI Whisper backend.');
  }

  uncertainties.push('Confirm music, lyrics, and visual copyright permissions before publishing.');

  const combinedText = [
    resolvedTitle,
    rawArtist,
    album,
    lyrics.slice(0, 600),
    input.notes || '',
    project.audioMeta?.fileName || '',
    project.name,
  ]
    .filter(Boolean)
    .join(' ');

  const detectedLanguage: AiMusicLanguage =
    input.languageHint || detectMusicLanguage(combinedText);
  const detectedGenre: AiMusicGenre =
    input.genreHint || detectMusicGenre(combinedText, project.activeTemplateId, project.mode);
  const isShorts = project.format === 'shorts';
  const categoryId = getSuggestedCategoryId(detectedGenre, project.mode);

  const genreLabelSuffix =
    detectedGenre === 'Bhajan'
      ? 'Bhajan'
      : detectedGenre === 'Desh Bhakti'
        ? 'Desh Bhakti Song'
        : detectedGenre === 'Rajasthani Songs'
          ? 'Rajasthani Song'
          : detectedGenre === 'Shayari'
            ? 'Shayari'
            : detectedGenre === 'Folk'
              ? 'Folk Song'
              : detectedGenre === 'Devotional'
                ? 'Devotional Song'
                : 'Music Video';

  const artistSuffix = hasRealArtist && !resolvedTitle.toLowerCase().includes(rawArtist.toLowerCase())
    ? ` | ${rawArtist}`
    : '';
  const suffix = isShorts ? ` | ${genreLabelSuffix} #Shorts` : ` | ${genreLabelSuffix}`;
  const youtubeTitle = sanitizeText(`${resolvedTitle}${artistSuffix}${suffix}`, 100);

  const ctaText = buildGenreCta(detectedGenre, detectedLanguage);
  const descLead = buildGenreDescriptionLead(
    detectedGenre,
    resolvedTitle,
    hasRealArtist,
    rawArtist,
    detectedLanguage,
  );
  const alternativeTitles = buildAlternativeTitles(
    resolvedTitle,
    detectedGenre,
    hasRealArtist,
    rawArtist,
    isShorts,
    youtubeTitle,
  );

  const descLines: string[] = [
    descLead,
    '',
    `${resolvedTitle}${hasRealArtist ? ` — ${rawArtist}` : ''}`,
    `Genre: ${detectedGenre} | Language: ${AI_LANGUAGE_LABELS[detectedLanguage]}`,
  ];
  if (album) descLines.push(`Album / Session: ${album}`);
  if (input.notes?.trim()) {
    descLines.push('', sanitizeMultilineText(input.notes, 500));
  }
  if (hasLyrics) {
    const excerpt = lyrics
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 4)
      .join('\n');
    if (excerpt) {
      descLines.push('', 'Lyrics Preview:', excerpt);
    }
  }
  descLines.push(
    '',
    ctaText,
    '',
    hasRealArtist
      ? `Credits: ${rawArtist} (verify full composer/lyricist credits before publishing).`
      : 'Credits: [Add verified singer, lyricist & music credits before publishing].',
    'Created with SAINIWALAA Music Video Studio.',
  );

  const hashtags = buildGenreHashtags(detectedGenre, detectedLanguage, isShorts);
  const baseTags = buildGenreTags(detectedGenre, detectedLanguage);
  if (resolvedTitle.length <= 40) baseTags.unshift(resolvedTitle.toLowerCase());
  if (hasRealArtist) baseTags.push(rawArtist.toLowerCase());

  const tags: string[] = [];
  let tagChars = 0;
  for (const t of sanitizeTags(baseTags.join(', '), 25)) {
    const add = t.length + (tags.length > 0 ? 1 : 0);
    if (tagChars + add > 460) break;
    tags.push(t);
    tagChars += add;
  }

  const thumbWords = resolvedTitle.split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
  const thumbnailText = sanitizeText(
    thumbWords.length > 2 ? thumbWords.toUpperCase() : genreLabelSuffix.toUpperCase(),
    36,
  );

  const igLines = [
    `${resolvedTitle}${hasRealArtist ? ` · ${rawArtist}` : ''}`,
    detectedGenre === 'Bhajan' || detectedGenre === 'Devotional'
      ? 'सुनिए और अपनों के साथ शेयर करें।'
      : detectedGenre === 'Desh Bhakti'
        ? 'देशभक्ति की इस धुन को शेयर करें।'
        : detectedGenre === 'Rajasthani Songs'
          ? 'राजस्थानी संगीत की खास प्रस्तुति।'
          : detectedGenre === 'Shayari'
            ? 'दिल छू जाने वाली शायरी।'
            : detectedGenre === 'Romantic'
              ? 'Save & share this melody with someone special.'
              : detectedGenre === 'Sad / Emotional'
                ? 'Quiet melody for late-night listening.'
                : 'Watch & share this music reel.',
    hashtags.join(' '),
  ];

  return {
    youtubeTitle,
    alternativeTitles,
    youtubeDescription: sanitizeMultilineText(descLines.join('\n'), 5000),
    youtubeTagsInput: tags.join(', '),
    hashtagsInput: sanitizeHashtags(hashtags.join(' '), 12).join(' '),
    thumbnailText,
    ctaText: sanitizeText(ctaText, 240),
    instagramCaption: sanitizeMultilineText(igLines.join('\n\n'), 2200),
    suggestedCategoryId: categoryId,
    detectedLanguage,
    detectedGenre,
    lyricsConfidence: hasLyrics ? 'provided' : 'unavailable',
    uncertainties,
    source: 'local-analyzer',
    model: 'local-rule-engine',
    estimatedCostUsd: ESTIMATED_LOCAL_COST_USD,
    generatedAt: new Date().toISOString(),
    approved: false,
  };
}

export function loadAiUsageBudget(dailyLimit = DEFAULT_AI_DAILY_LIMIT, now = new Date()): AiUsageBudget {
  const dateKey = now.toISOString().slice(0, 10);
  const safeLimit = Math.max(1, Math.min(500, Math.round(dailyLimit || DEFAULT_AI_DAILY_LIMIT)));
  try {
    if (typeof localStorage === 'undefined') {
      return { dailyLimit: safeLimit, usedToday: 0, dateKey, totalEstimatedCostUsd: 0 };
    }
    const raw = localStorage.getItem(AI_USAGE_STORAGE_KEY);
    if (!raw) return { dailyLimit: safeLimit, usedToday: 0, dateKey, totalEstimatedCostUsd: 0 };
    const parsed = JSON.parse(raw) as Partial<AiUsageBudget>;
    if (parsed.dateKey !== dateKey) {
      return { dailyLimit: safeLimit, usedToday: 0, dateKey, totalEstimatedCostUsd: 0 };
    }
    return {
      dailyLimit: safeLimit,
      usedToday: Math.max(0, Number(parsed.usedToday) || 0),
      dateKey,
      totalEstimatedCostUsd: Math.max(0, Number(parsed.totalEstimatedCostUsd) || 0),
    };
  } catch {
    return { dailyLimit: safeLimit, usedToday: 0, dateKey, totalEstimatedCostUsd: 0 };
  }
}

export function recordAiUsage(estimatedCostUsd: number, dailyLimit = DEFAULT_AI_DAILY_LIMIT): AiUsageBudget {
  const current = loadAiUsageBudget(dailyLimit);
  const next: AiUsageBudget = {
    ...current,
    usedToday: current.usedToday + 1,
    totalEstimatedCostUsd: Number((current.totalEstimatedCostUsd + Math.max(0, estimatedCostUsd)).toFixed(6)),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AI_USAGE_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore quota errors
  }
  return next;
}

export function isValidAiBackendUrl(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
  } catch {
    return false;
  }
}

/**
 * Generates editable AI music metadata.
 * - Uses the user's configured secure HTTPS backend (OpenAI API) when available and under the daily limit.
 * - Otherwise produces an honest, zero-cost local draft and states the exact missing server prerequisite.
 */
export async function requestAiMusicMetadata(
  input: SongAnalysisInput,
  options?: {
    aiBackendUrl?: string;
    dailyLimit?: number;
    signal?: AbortSignal;
    forceLocalDraft?: boolean;
  },
): Promise<AiGenerationResponse> {
  const limit = options?.dailyLimit ?? DEFAULT_AI_DAILY_LIMIT;
  const backendReady = !options?.forceLocalDraft && isValidAiBackendUrl(options?.aiBackendUrl);

  if (!backendReady) {
    return {
      draft: buildLocalMusicMetadataDraft(input),
      notice:
        'Safe local draft generated ($0 API cost). Live ChatGPT/OpenAI generation requires a secure backend endpoint with OPENAI_API_KEY configured on the server.',
    };
  }

  const budget = loadAiUsageBudget(limit);
  if (budget.usedToday >= budget.dailyLimit) {
    throw new Error(`Daily AI request limit reached (${budget.usedToday}/${budget.dailyLimit}). Increase the limit in Settings or edit the local draft manually.`);
  }

  const payload = {
    fileName: input.project.audioMeta?.fileName || '',
    songTitle: input.titleOverride ?? input.project.textOverlay.title ?? '',
    artist: input.artistOverride ?? input.project.textOverlay.artist ?? '',
    album: input.albumOverride ?? input.project.textOverlay.album ?? '',
    lyrics:
      input.lyricsOverride ??
      (input.project.captions ?? [])
        .filter((c) => !c.id.startsWith('cue-demo-'))
        .map((c) => c.text)
        .join('\n')
        .slice(0, 3500),
    notes: input.notes || '',
    languageHint: input.languageHint || '',
    genreHint: input.genreHint || '',
    templateName: input.project.activeTemplateId || input.project.instagramStyleId || '',
    durationSec: input.project.audioMeta?.duration ?? undefined,
    format: input.project.format,
  };

  const res = await fetch(options!.aiBackendUrl!.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: options?.signal,
  });

  if (!res.ok) {
    throw new Error(`AI backend returned HTTP ${res.status}. Verify server OPENAI_API_KEY, auth, and CORS allowlist.`);
  }

  const data = (await res.json()) as Partial<AiMetadataDraft>;
  const cost = Number(data.estimatedCostUsd) || ESTIMATED_OPENAI_MINI_COST_USD;
  recordAiUsage(cost, limit);

  const fallback = buildLocalMusicMetadataDraft(input);
  const altTitles =
    Array.isArray(data.alternativeTitles) && data.alternativeTitles.length > 0
      ? data.alternativeTitles.map((t) => sanitizeText(String(t), 100)).filter(Boolean).slice(0, 4)
      : fallback.alternativeTitles;
  return {
    draft: {
      youtubeTitle: sanitizeText(data.youtubeTitle || fallback.youtubeTitle, 100),
      alternativeTitles: altTitles,
      youtubeDescription: sanitizeMultilineText(data.youtubeDescription || fallback.youtubeDescription, 5000),
      youtubeTagsInput: sanitizeText(data.youtubeTagsInput || fallback.youtubeTagsInput, 480),
      hashtagsInput: sanitizeHashtags(data.hashtagsInput || fallback.hashtagsInput, 15).join(' '),
      thumbnailText: sanitizeText(data.thumbnailText || fallback.thumbnailText, 60),
      ctaText: sanitizeText(data.ctaText || fallback.ctaText || '', 240) || fallback.ctaText,
      instagramCaption: sanitizeMultilineText(data.instagramCaption || fallback.instagramCaption, 2200),
      suggestedCategoryId: /^\d+$/.test(String(data.suggestedCategoryId || '')) ? String(data.suggestedCategoryId) : fallback.suggestedCategoryId,
      detectedLanguage: data.detectedLanguage || fallback.detectedLanguage,
      detectedGenre: (data.detectedGenre as AiMusicGenre) || fallback.detectedGenre,
      lyricsConfidence: data.lyricsConfidence || fallback.lyricsConfidence,
      uncertainties: Array.isArray(data.uncertainties) && data.uncertainties.length > 0 ? data.uncertainties : fallback.uncertainties,
      source: 'openai-backend',
      model: data.model || 'gpt-4o-mini',
      estimatedCostUsd: cost,
      generatedAt: new Date().toISOString(),
      approved: false,
    },
    notice: `Generated via secure server-side OpenAI backend (${data.model || 'gpt-4o-mini'}, est. $${cost.toFixed(4)}). Review and approve before uploading.`,
  };
}

export function formatAiMetadataForCopy(draft: AiMetadataDraft): string {
  const sections = [`Title:\n${draft.youtubeTitle}`];
  if (draft.alternativeTitles && draft.alternativeTitles.length > 0) {
    sections.push(`Alternative Titles:\n${draft.alternativeTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
  }
  sections.push(
    `Description:\n${draft.youtubeDescription}`,
    `Tags:\n${draft.youtubeTagsInput}`,
    `Hashtags:\n${draft.hashtagsInput}`,
    `Thumbnail Text:\n${draft.thumbnailText}`,
  );
  if (draft.ctaText) {
    sections.push(`CTA:\n${draft.ctaText}`);
  }
  sections.push(`Instagram Caption:\n${draft.instagramCaption}`);
  return sections.join('\n\n');
}

export function findDuplicateYouTubeUpload(
  history: YouTubeUploadHistoryItem[],
  fileName: string,
  fileSize: number,
): YouTubeUploadHistoryItem | null {
  if (!fileName || fileSize <= 0 || !Array.isArray(history) || history.length === 0) {
    return null;
  }
  const normalizedName = fileName.trim().toLowerCase();
  return (
    history.find(
      (item) =>
        item.fileName.trim().toLowerCase() === normalizedName &&
        Math.abs((item.fileSize || 0) - fileSize) === 0,
    ) ?? null
  );
}
