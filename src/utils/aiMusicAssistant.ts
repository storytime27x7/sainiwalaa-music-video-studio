import type {
  AiEditingPlan,
  AiMetadataDraft,
  AiMusicGenre,
  AiMusicLanguage,
  AiSeoResearchResult,
  AiUsageBudget,
  AudioProfileSummary,
  CartoonDancePlacementPreset,
  CartoonDanceStyleId,
  CartoonExpressionId,
  CartoonPromoMotionId,
  CartoonPromoOverlayId,
  ColorGradePreset,
  ImageMotionType,
  StudioProject,
  TextAnimation,
  VideoEffectIntensity,
  VideoEffectPresetId,
  VideoTemplate,
  VisualizerType,
  YouTubeUploadHistoryItem,
} from '../types/studio';
import { createDefaultHookConfig, inferHookCategoryFromTemplate } from './hookEngine';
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
  'Instrumental',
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
  lyricsSource?: 'provided' | 'transcribed' | 'unavailable';
  notes?: string;
  languageHint?: AiMusicLanguage | '';
  genreHint?: AiMusicGenre | '';
  audioProfile?: AudioProfileSummary | null;
}

export interface GeminiBackendStatus {
  configured: boolean;
  model: string;
  transcribeModel: string;
  dailyLimit: number;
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
  if (/\binstrumental\b|\bflute\b|\bbansuri\b|\bpiano\b|\bguitar\b|\bsitar\b|\bviolin\b|\bbgm\b|\bbackground\s*music\b|\bno\s*vocals\b|\bkaroke\b|\bkaraoke\b|\bambient\b/.test(sample)) {
    return 'Instrumental';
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
    Instrumental: ['instrumental music', 'relaxing instrumental', 'background music', 'music visualizer'],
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
    Instrumental: ['#Instrumental', '#InstrumentalMusic', '#RelaxingMusic'],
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
    case 'Instrumental':
      return `Pure instrumental audio presentation of "${title}"${byline} — curated for peaceful focus, relaxation, and visual listening.`;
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
    case 'Instrumental':
      return 'Save this instrumental track for study, meditation, or calm listening and subscribe for more.';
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
  } else if (genre === 'Instrumental') {
    candidates.push(
      `${resolvedTitle}${artistPart} | Instrumental Visualizer${shortsTag}`,
      `Relaxing Instrumental: ${resolvedTitle}${artistPart}${shortsTag}`,
      `${resolvedTitle} (Audio Visual)${artistPart}${shortsTag}`,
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

export function stripLegacyPlaceholderValue(value?: string | null): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (/^(midnight echoes|sainiwalaa studio session|acoustic sessions vol\. i|artist name|independent|unknown)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

/**
 * Safe, zero-cost local analyzer that never invents singer credits, lyrics, facts, or copyright permissions.
 */
export function buildLocalMusicMetadataDraft(input: SongAnalysisInput): AiMetadataDraft {
  const { project } = input;
  const uncertainties: string[] = [];

  const userTitle = sanitizeText(stripLegacyPlaceholderValue(input.titleOverride ?? project.textOverlay.title), 90);
  const fileHint = extractSongFilenameHints(project.audioMeta?.fileName);
  const cleanProjectName = /^midnight echoes/i.test((project.name || '').trim()) ? '' : sanitizeText(project.name, 70);
  const resolvedTitle =
    userTitle ||
    fileHint ||
    cleanProjectName ||
    'Untitled Music Video';

  if (!userTitle && fileHint) {
    uncertainties.push(`Song title inferred from filename ("${project.audioMeta?.fileName}") — verify exact spelling.`);
  } else if (!userTitle && !fileHint) {
    uncertainties.push('Song title missing — edit before uploading.');
  }

  const rawArtist = sanitizeText(stripLegacyPlaceholderValue(input.artistOverride ?? project.textOverlay.artist), 70);
  const hasRealArtist = Boolean(rawArtist);
  if (!hasRealArtist) {
    uncertainties.push('Singer / artist credit not provided — left blank instead of guessing.');
  }

  const rawAlbum = sanitizeText(stripLegacyPlaceholderValue(input.albumOverride ?? project.textOverlay.album), 80);
  const album = rawAlbum;
  const lyricsFromProject = (project.captions ?? [])
    .filter((c) => !c.id.startsWith('cue-demo-'))
    .map((c) => c.text)
    .join('\n')
    .trim();
  const lyrics = sanitizeMultilineText(input.lyricsOverride ?? lyricsFromProject, 3500).trim();
  const hasLyrics = Boolean(lyrics);

  if (!hasLyrics) {
    uncertainties.push('No lyrics or SRT captions provided; use opt-in Gemini audio transcription or paste lyrics/SRT for higher accuracy.');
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
                : detectedGenre === 'Instrumental'
                  ? 'Instrumental'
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
                : detectedGenre === 'Instrumental'
                  ? 'Relaxing instrumental audio — save & share.'
                  : 'Watch & share this music reel.',
    hashtags.join(' '),
  ];

  const resolvedLyricsConfidence: AiMetadataDraft['lyricsConfidence'] = !hasLyrics
    ? 'unavailable'
    : input.lyricsSource === 'transcribed'
      ? 'transcribed'
      : 'provided';

  const editingPlan = buildLocalEditingPlan(
    project,
    detectedGenre,
    resolvedTitle,
    ctaText,
    input.audioProfile ?? null,
  );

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
    mood: editingPlan.mood,
    lyricsConfidence: resolvedLyricsConfidence,
    uncertainties,
    editingPlan,
    audioProfile: input.audioProfile ?? undefined,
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
        'Safe local draft generated ($0 API cost). Built-in Gemini runs automatically when connected to the Studio server.',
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
    throw new Error(`Custom AI backend returned HTTP ${res.status}. Verify server configuration, auth, and CORS allowlist.`);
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
    notice: `Generated via configured server-side AI backend (${data.model || 'custom-model'}, est. $${cost.toFixed(4)}). Review and approve before uploading.`,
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

// ---------------------------------------------------------------------------
// Local Audio Profiling & Opt-in Transcription WAV Snippet Encoder
// ---------------------------------------------------------------------------

/**
 * Computes a lightweight local audio profile (RMS, energy, dynamic range, rough BPM estimate)
 * directly in the browser without uploading any audio bytes.
 */
export function analyzeAudioBufferProfile(buffer: AudioBuffer | null | undefined): AudioProfileSummary | null {
  if (!buffer || buffer.length === 0 || buffer.sampleRate <= 0) return null;

  const channelData = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const durationSec = Math.round(buffer.duration * 10) / 10;

  const windowSize = Math.max(256, Math.round(sampleRate * 0.05)); // 50ms windows
  const numWindows = Math.floor(channelData.length / windowSize);
  if (numWindows === 0) {
    return {
      durationSec,
      estimatedBpm: null,
      energyLevel: 'low',
      peakRms: 0,
      avgRms: 0,
      dynamicRange: 'calm',
    };
  }

  // Cap sampling across long files to keep UI instantaneous
  const step = Math.max(1, Math.floor(numWindows / 1200));
  const energies: number[] = [];
  let sumRms = 0;
  let peakRms = 0;

  for (let w = 0; w < numWindows; w += step) {
    const start = w * windowSize;
    let sumSq = 0;
    for (let i = start; i < start + windowSize; i += 4) {
      const s = channelData[i];
      sumSq += s * s;
    }
    const sampledCount = Math.max(1, Math.ceil(windowSize / 4));
    const rms = Math.sqrt(sumSq / sampledCount);
    energies.push(rms);
    sumRms += rms;
    if (rms > peakRms) peakRms = rms;
  }

  const avgRms = energies.length > 0 ? sumRms / energies.length : 0;
  const energyLevel: AudioProfileSummary['energyLevel'] =
    avgRms >= 0.2 ? 'high' : avgRms >= 0.09 ? 'medium' : 'low';

  const crest = avgRms > 0.001 ? peakRms / avgRms : 1;
  const dynamicRange: AudioProfileSummary['dynamicRange'] =
    crest >= 2.6 ? 'punchy' : crest >= 1.75 ? 'moderate' : 'calm';

  // Estimate BPM using simple onset autocorrelation over the first 60s of energy envelope
  let estimatedBpm: number | null = null;
  if (step === 1 && energies.length >= 120) {
    const onsets: number[] = [];
    for (let i = 1; i < Math.min(energies.length, 1200); i++) {
      onsets.push(Math.max(0, energies[i] - energies[i - 1]));
    }
    const fps = sampleRate / windowSize; // ~20 Hz
    const minLag = Math.max(4, Math.floor((60 / 165) * fps));
    const maxLag = Math.min(onsets.length - 1, Math.ceil((60 / 65) * fps));
    let bestLag = -1;
    let bestScore = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let score = 0;
      for (let i = 0; i + lag < onsets.length; i++) {
        score += onsets[i] * onsets[i + lag];
      }
      if (score > bestScore) {
        bestScore = score;
        bestLag = lag;
      }
    }
    if (bestLag > 0 && bestScore > 0.002) {
      const bpm = Math.round((60 * fps) / bestLag);
      if (bpm >= 65 && bpm <= 165) {
        estimatedBpm = bpm;
      }
    }
  }

  return {
    durationSec,
    estimatedBpm,
    energyLevel,
    peakRms: Math.round(peakRms * 1000) / 1000,
    avgRms: Math.round(avgRms * 1000) / 1000,
    dynamicRange,
  };
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }
  return '';
}

/**
 * Downsamples up to `maxDurationSec` of an AudioBuffer to 16 kHz mono 16-bit PCM WAV
 * strictly for opt-in Gemini lyric transcription (~1.4 MB max for 45 seconds).
 */
export function encodeAudioSnippetToBase64Wav(
  buffer: AudioBuffer,
  maxDurationSec = 45,
): { base64: string; mimeType: string; durationSec: number } {
  const targetRate = 16000;
  const clipDuration = Math.min(buffer.duration, Math.max(5, maxDurationSec));
  const outLength = Math.max(1, Math.floor(clipDuration * targetRate));
  const ratio = buffer.sampleRate / targetRate;
  const numChannels = Math.max(1, buffer.numberOfChannels);

  const pcm = new Int16Array(outLength);
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  for (let i = 0; i < outLength; i++) {
    const srcIdx = Math.min(buffer.length - 1, Math.floor(i * ratio));
    let sample = 0;
    for (let c = 0; c < numChannels; c++) {
      sample += channels[c][srcIdx];
    }
    sample = Math.max(-1, Math.min(1, sample / numChannels));
    pcm[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }

  const headerSize = 44;
  const dataSize = pcm.byteLength;
  const wavBuffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(wavBuffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  new Uint8Array(wavBuffer, headerSize).set(new Uint8Array(pcm.buffer));

  return {
    base64: uint8ToBase64(new Uint8Array(wavBuffer)),
    mimeType: 'audio/wav',
    durationSec: Math.round(clipDuration * 10) / 10,
  };
}

// ---------------------------------------------------------------------------
// Local Fallback Editing Plan & SEO Research Builders
// ---------------------------------------------------------------------------

export function buildLocalEditingPlan(
  project: StudioProject,
  genre: AiMusicGenre,
  title: string,
  ctaText: string,
  audioProfile?: AudioProfileSummary | null,
): AiEditingPlan {
  const energy = audioProfile?.energyLevel ?? 'medium';
  const bpm = audioProfile?.estimatedBpm ?? null;

  let templateId = 'anim-circular-spectrum';
  let templateName = 'Circular Spectrum';
  let colorGrade: ColorGradePreset = 'cinematic';
  let imageMotion: ImageMotionType = 'ken-burns';
  let visualizerType: VisualizerType = 'circular';
  let textAnimation: TextAnimation = 'fade';
  let mood = 'Balanced & Engaging';
  let cartoonEnabled = false;
  let cartoonStyle: CartoonDanceStyleId = 'animated-mascot';
  let cartoonMotion: CartoonPromoMotionId = 'dance';
  let cartoonExpression: CartoonExpressionId = 'happy';
  let cartoonOverlay: CartoonPromoOverlayId = 'none';
  let cartoonPlacement: CartoonDancePlacementPreset = 'right';
  let videoEffectPresets: VideoEffectPresetId[] = ['cinematic-glow', 'music-equalizer'];
  let videoEffectIntensity: VideoEffectIntensity = energy === 'high' ? 'high' : energy === 'low' ? 'low' : 'medium';

  switch (genre) {
    case 'Bhajan':
      templateId = 'bhajan-general-devotional';
      templateName = 'General Devotional Gold';
      colorGrade = 'royal-gold';
      imageMotion = 'zoom-in';
      visualizerType = 'rings';
      textAnimation = 'fade';
      mood = 'Devotional & Peaceful';
      videoEffectPresets = ['royal-golden-light', 'light-particles'];
      videoEffectIntensity = 'low';
      break;
    case 'Devotional':
      templateId = 'bhajan-krishna-bansuri';
      templateName = 'Krishna Bansuri Glow';
      colorGrade = 'golden';
      imageMotion = 'ken-burns';
      visualizerType = 'rings';
      textAnimation = 'fade';
      mood = 'Spiritual & Calm';
      videoEffectPresets = ['royal-golden-light', 'cinematic-glow'];
      videoEffectIntensity = 'low';
      break;
    case 'Desh Bhakti':
      templateId = 'patriotic-tricolor-cinematic';
      templateName = 'Tricolor Cinematic';
      colorGrade = 'vibrant';
      imageMotion = 'zoom-in';
      visualizerType = 'equalizer';
      textAnimation = 'slide';
      mood = 'Patriotic & Inspiring';
      videoEffectPresets = ['cinematic-glow', 'festival-celebration', 'beat-flash'];
      videoEffectIntensity = 'medium';
      break;
    case 'Rajasthani Songs':
      templateId = 'raj-folk-music';
      templateName = 'Rajasthani Folk Vibes';
      colorGrade = 'warm';
      imageMotion = 'pan-right';
      visualizerType = 'equalizer';
      textAnimation = 'pulse';
      mood = 'Festive & Cultural';
      cartoonEnabled = true;
      cartoonStyle = 'royal-folk-dance';
      cartoonMotion = 'dance';
      cartoonExpression = 'excited';
      cartoonOverlay = 'channel-badge';
      videoEffectPresets = ['festival-celebration', 'sparkle', 'music-equalizer'];
      videoEffectIntensity = energy === 'high' ? 'high' : 'medium';
      break;
    case 'Folk':
      templateId = 'raj-culture-heritage';
      templateName = 'Culture & Heritage';
      colorGrade = 'royal-gold';
      imageMotion = 'ken-burns';
      visualizerType = 'waveform';
      textAnimation = 'fade';
      mood = 'Traditional & Warm';
      videoEffectPresets = ['royal-golden-light', 'light-particles'];
      break;
    case 'Shayari':
      templateId = 'hindi-cinematic-lyrics';
      templateName = 'Hindi Cinematic Lyrics';
      colorGrade = 'moody';
      imageMotion = 'zoom-out';
      visualizerType = 'waveform';
      textAnimation = 'fade';
      mood = 'Poetic & Reflective';
      videoEffectPresets = ['cinematic-glow', 'slow-motion'];
      videoEffectIntensity = 'low';
      break;
    case 'Romantic':
      templateId = 'romantic-sunset-blush';
      templateName = 'Romantic Sunset Blush';
      colorGrade = 'dreamy';
      imageMotion = 'ken-burns';
      visualizerType = 'circular';
      textAnimation = 'fade';
      mood = 'Romantic & Dreamy';
      videoEffectPresets = ['cinematic-glow', 'sparkle'];
      videoEffectIntensity = 'low';
      break;
    case 'Sad / Emotional':
      templateId = 'sad-rainy-midnight';
      templateName = 'Sad Midnight Rain';
      colorGrade = 'cool';
      imageMotion = 'zoom-out';
      visualizerType = 'waveform';
      textAnimation = 'fade';
      mood = 'Emotional & Melancholic';
      videoEffectPresets = ['slow-motion', 'cinematic-glow'];
      videoEffectIntensity = 'low';
      break;
    case 'Pop / Independent':
      templateId = 'attitude-neon-bass';
      templateName = 'Attitude Neon Bass';
      colorGrade = 'neon-night';
      imageMotion = 'zoom-in';
      visualizerType = 'spectrum';
      textAnimation = 'pulse';
      mood = 'Energetic & Modern';
      cartoonEnabled = project.format === 'shorts';
      cartoonStyle = 'music-beat-dance';
      cartoonMotion = 'jump-celebrate';
      cartoonExpression = 'excited';
      cartoonOverlay = 'subscribe';
      videoEffectPresets = ['beat-flash', 'color-pulse', 'music-equalizer'];
      videoEffectIntensity = energy === 'high' ? 'high' : 'medium';
      break;
    case 'Instrumental':
      templateId = 'anim-moving-gradient';
      templateName = 'Moving Gradient';
      colorGrade = 'dreamy';
      imageMotion = 'ken-burns';
      visualizerType = 'rings';
      textAnimation = 'fade';
      mood = 'Ambient & Instrumental';
      videoEffectPresets = ['light-particles', 'audio-waveform'];
      videoEffectIntensity = 'low';
      break;
    default:
      break;
  }

  return {
    templateId,
    templateName,
    colorGrade,
    imageMotion,
    visualizerType,
    textAnimation,
    headlineTitle: sanitizeText(title || project.textOverlay.title || 'Music Video', 70),
    subtitleText: sanitizeText(`${genre} · ${mood}`, 90),
    ctaText: sanitizeText(ctaText || 'Subscribe for more music videos', 120),
    hookEnabled: project.format === 'shorts' || energy === 'high',
    cartoonEnabled,
    cartoonStyle,
    cartoonMotion,
    cartoonExpression,
    cartoonOverlay,
    cartoonPlacement,
    videoEffectPresets,
    videoEffectIntensity,
    mood,
    energyLevel: energy,
    estimatedBpm: bpm,
    reasoning: `Local preset matched to "${genre}" mood with ${energy} energy${bpm ? ` (~${bpm} BPM)` : ''}. Review every option before applying.`,
    timingNotes: 'Beat-synced visual intensity and motion use live audio amplitude. Preview and MP4 export render identically; phoneme lip-sync is not claimed.',
  };
}

export function buildLocalSeoFallback(
  title: string,
  genre: AiMusicGenre,
  language: AiMusicLanguage,
): AiSeoResearchResult {
  const cleanTitle = sanitizeText(title, 70) || 'New Music';
  const tags = buildGenreTags(genre, language).slice(0, 8);
  const hashtags = buildGenreHashtags(genre, language, false);
  return {
    query: `${cleanTitle} ${genre} YouTube SEO`,
    verifiedSignals: [],
    relatedQueries: [
      `${cleanTitle} ${genre}`,
      `${genre.toLowerCase()} ${language === 'raj' ? 'rajasthani' : language === 'hi' || language === 'hi-en' ? 'hindi' : 'music'}`,
    ],
    recommendedKeywords: tags,
    relevantHashtags: hashtags,
    generalSeoRecommendations: [
      'Place the main song title and genre inside the first 60 characters of the YouTube title.',
      'Write 2–3 natural search phrases describing the mood and occasion in the first two description lines.',
      'Keep hashtags relevant to the actual genre (3–6 max) and avoid unrelated viral tags.',
      'Add verified singer, composer, and lyricist credits only after confirming exact spelling.',
    ],
    sources: [],
    disclaimer:
      'Local general SEO recommendations only ($0, no live web search performed). Exact private YouTube search volume and guaranteed rankings are unavailable and never invented.',
    generatedAt: new Date().toISOString(),
    source: 'local-fallback',
    model: 'local-rule-engine',
  };
}

// ---------------------------------------------------------------------------
// Server-Side Gemini Backend Client Wrappers
// ---------------------------------------------------------------------------

export async function checkGeminiBackendStatus(
  fetchFn: typeof fetch = fetch,
): Promise<GeminiBackendStatus> {
  try {
    const res = await fetchFn('/api/gemini/status', { method: 'GET', cache: 'no-store' });
    if (!res.ok) {
      return { configured: false, model: 'gemini-helium', transcribeModel: 'gemini-3.5-transcribe', dailyLimit: DEFAULT_AI_DAILY_LIMIT };
    }
    const data = (await res.json()) as Partial<GeminiBackendStatus>;
    return {
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' && data.model ? data.model : 'gemini-helium',
      transcribeModel: typeof data.transcribeModel === 'string' && data.transcribeModel ? data.transcribeModel : 'gemini-3.5-transcribe',
      dailyLimit: Number(data.dailyLimit) > 0 ? Number(data.dailyLimit) : DEFAULT_AI_DAILY_LIMIT,
    };
  } catch {
    return { configured: false, model: 'gemini-helium', transcribeModel: 'gemini-3.5-transcribe', dailyLimit: DEFAULT_AI_DAILY_LIMIT };
  }
}

export async function requestGeminiMusicAnalysis(
  input: SongAnalysisInput,
  options?: {
    signal?: AbortSignal;
    fetchFn?: typeof fetch;
    dailyLimit?: number;
  },
): Promise<AiGenerationResponse> {
  const fetchFn = options?.fetchFn ?? fetch;
  const fallback = buildLocalMusicMetadataDraft(input);
  const lyricsText =
    input.lyricsOverride ??
    (input.project.captions ?? [])
      .filter((c) => !c.id.startsWith('cue-demo-'))
      .map((c) => c.text)
      .join('\n')
      .slice(0, 3500);

  const payload = {
    fileName: input.project.audioMeta?.fileName || '',
    songTitle: stripLegacyPlaceholderValue(input.titleOverride ?? input.project.textOverlay.title),
    artist: stripLegacyPlaceholderValue(input.artistOverride ?? input.project.textOverlay.artist),
    album: stripLegacyPlaceholderValue(input.albumOverride ?? input.project.textOverlay.album),
    lyrics: lyricsText,
    lyricsSource: lyricsText.trim()
      ? input.lyricsSource === 'transcribed'
        ? 'transcribed'
        : 'provided'
      : 'unavailable',
    notes: input.notes || '',
    languageHint: input.languageHint || '',
    genreHint: input.genreHint || '',
    format: input.project.format,
    audioProfile: input.audioProfile ?? null,
  };

  try {
    const res = await fetchFn('/api/gemini/music-analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: options?.signal,
    });

    if (!res.ok) {
      let errText = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) errText = body.error;
      } catch {
        // ignore JSON parse failure
      }
      return {
        draft: fallback,
        notice: `Gemini unavailable (${errText}). Safe local draft generated ($0) instead.`,
      };
    }

    const data = (await res.json()) as Partial<AiMetadataDraft>;
    recordAiUsage(0, options?.dailyLimit ?? DEFAULT_AI_DAILY_LIMIT);

    const altTitles =
      Array.isArray(data.alternativeTitles) && data.alternativeTitles.length > 0
        ? data.alternativeTitles.map((t) => sanitizeText(String(t), 100)).filter(Boolean).slice(0, 5)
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
        suggestedCategoryId: /^\d+$/.test(String(data.suggestedCategoryId || ''))
          ? String(data.suggestedCategoryId)
          : fallback.suggestedCategoryId,
        detectedLanguage: data.detectedLanguage || fallback.detectedLanguage,
        detectedGenre: (data.detectedGenre as AiMusicGenre) || fallback.detectedGenre,
        mood: data.mood ? sanitizeText(data.mood, 40) : fallback.mood,
        lyricsConfidence: data.lyricsConfidence || fallback.lyricsConfidence,
        uncertainties:
          Array.isArray(data.uncertainties) && data.uncertainties.length > 0
            ? data.uncertainties.map((u) => sanitizeText(String(u), 220)).filter(Boolean)
            : fallback.uncertainties,
        editingPlan: data.editingPlan ?? fallback.editingPlan,
        audioProfile: input.audioProfile ?? fallback.audioProfile,
        source: 'gemini-backend',
        model: typeof data.model === 'string' && data.model ? data.model : 'gemini-helium',
        estimatedCostUsd: 0,
        generatedAt: new Date().toISOString(),
        approved: false,
      },
      notice: `Analyzed with server-side Gemini (${typeof data.model === 'string' ? data.model : 'gemini-helium'}). Review metadata and approve the editing plan before applying.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return {
      draft: fallback,
      notice: `Could not reach Gemini backend (${msg}). Safe local draft generated ($0) instead.`,
    };
  }
}

export async function requestGeminiSeoResearch(
  payload: {
    songTitle: string;
    genre: AiMusicGenre;
    language: AiMusicLanguage;
    artist?: string;
    notes?: string;
  },
  options?: { signal?: AbortSignal; fetchFn?: typeof fetch },
): Promise<{ result: AiSeoResearchResult; notice: string }> {
  const fetchFn = options?.fetchFn ?? fetch;
  const fallback = buildLocalSeoFallback(payload.songTitle, payload.genre, payload.language);
  try {
    const res = await fetchFn('/api/gemini/seo-research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: options?.signal,
    });
    if (!res.ok) {
      let errText = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) errText = body.error;
      } catch {
        // ignore
      }
      return {
        result: fallback,
        notice: `Live SEO research unavailable (${errText}). Showing general SEO recommendations instead.`,
      };
    }
    const data = (await res.json()) as AiSeoResearchResult;
    return {
      result: {
        ...fallback,
        ...data,
        verifiedSignals: Array.isArray(data.verifiedSignals) ? data.verifiedSignals : [],
        relatedQueries: Array.isArray(data.relatedQueries) ? data.relatedQueries : [],
        recommendedKeywords: Array.isArray(data.recommendedKeywords) ? data.recommendedKeywords : fallback.recommendedKeywords,
        relevantHashtags: Array.isArray(data.relevantHashtags) ? data.relevantHashtags : fallback.relevantHashtags,
        generalSeoRecommendations: Array.isArray(data.generalSeoRecommendations)
          ? data.generalSeoRecommendations
          : fallback.generalSeoRecommendations,
        sources: Array.isArray(data.sources) ? data.sources : [],
        source: 'gemini-grounded',
      },
      notice:
        Array.isArray(data.sources) && data.sources.length > 0
          ? `Grounded SEO research complete with ${data.sources.length} source link${data.sources.length === 1 ? '' : 's'}.`
          : 'SEO research complete. No external source links were returned; review general recommendations below.',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return {
      result: fallback,
      notice: `Could not reach SEO research backend (${msg}). Showing general SEO recommendations instead.`,
    };
  }
}

export async function requestGeminiTranscription(
  snippet: { base64: string; mimeType: string; fileName?: string },
  languageHint?: string,
  options?: { signal?: AbortSignal; fetchFn?: typeof fetch },
): Promise<{ transcript: string; model: string }> {
  const fetchFn = options?.fetchFn ?? fetch;
  const res = await fetchFn('/api/gemini/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64: snippet.base64,
      mimeType: snippet.mimeType,
      fileName: snippet.fileName || '',
      languageHint: languageHint || '',
    }),
    signal: options?.signal,
  });

  if (!res.ok) {
    let errText = `Transcription failed (HTTP ${res.status}).`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) errText = body.error;
    } catch {
      // ignore
    }
    throw new Error(errText);
  }

  const data = (await res.json()) as { transcript?: string; model?: string };
  if (!data.transcript?.trim()) {
    throw new Error('No transcript text was returned for this audio snippet.');
  }
  return {
    transcript: data.transcript.trim(),
    model: data.model || 'gemini-3.5-transcribe',
  };
}

// ---------------------------------------------------------------------------
// Approval-Gated Project Editing Plan Applier
// ---------------------------------------------------------------------------

/**
 * Purely applies an approved AiEditingPlan onto a StudioProject without modifying
 * uploaded audio, background music, logo, OAuth settings, or saved history.
 */
export function applyEditingPlanToProject(
  project: StudioProject,
  plan: AiEditingPlan,
  templates: VideoTemplate[] = [],
): StudioProject {
  const tpl = templates.find((t) => t.id === plan.templateId);
  const nextAccent = tpl?.themeColors?.[0] || tpl?.visualizer?.primaryColor || project.textOverlay.accentColor;

  const existingCartoon = project.cartoonDanceConfig;
  const placementCoords: Record<CartoonDancePlacementPreset, { x: number; y: number }> = {
    right: { x: 82, y: 74 },
    left: { x: 18, y: 74 },
    center: { x: 50, y: 66 },
  };
  const coords = placementCoords[plan.cartoonPlacement] ?? placementCoords.right;
  const inferredHookCategory = inferHookCategoryFromTemplate(plan.templateId);

  const nextHook = project.hookConfig
    ? {
        ...project.hookConfig,
        enabled: plan.hookEnabled,
        hookHeadline: plan.headlineTitle || project.hookConfig.hookHeadline,
        revealSubtitle: plan.subtitleText || project.hookConfig.revealSubtitle,
        categoryStyle: inferredHookCategory,
      }
    : {
        ...createDefaultHookConfig(inferredHookCategory, plan.hookEnabled),
        hookHeadline: plan.headlineTitle || project.textOverlay.title || 'Listen Now',
        revealSubtitle: plan.subtitleText || project.textOverlay.subtitle || '',
      };

  return {
    ...project,
    activeTemplateId: plan.templateId,
    background: tpl
      ? {
          ...project.background,
          color1: tpl.background.color1 ?? project.background.color1,
          color2: tpl.background.color2 ?? project.background.color2,
          color3: tpl.background.color3 ?? project.background.color3,
          gradientAngle: tpl.background.gradientAngle ?? project.background.gradientAngle,
          mode: tpl.background.mode ?? project.background.mode,
        }
      : project.background,
    visualizer: {
      ...project.visualizer,
      enabled: true,
      type: plan.visualizerType,
      primaryColor: nextAccent,
    },
    effects: {
      ...project.effects,
      colorGrade: plan.colorGrade,
      imageMotion: plan.imageMotion,
    },
    textOverlay: {
      ...project.textOverlay,
      title: project.textOverlay.title?.trim() ? project.textOverlay.title : plan.headlineTitle,
      subtitle: plan.subtitleText || project.textOverlay.subtitle,
      customText: plan.ctaText || project.textOverlay.customText,
      accentColor: nextAccent,
      animation: plan.textAnimation,
    },
    hookConfig: nextHook,
    cartoonDanceConfig: {
      enabled: plan.cartoonEnabled,
      style: plan.cartoonStyle,
      size: existingCartoon?.size ?? 0.9,
      positionX: coords.x,
      positionY: coords.y,
      placement: plan.cartoonPlacement,
      opacity: existingCartoon?.opacity ?? 0.95,
      startTime: existingCartoon?.startTime ?? 0,
      endTime: existingCartoon?.endTime ?? null,
      beatSync: true,
      motion: plan.cartoonMotion,
      expression: plan.cartoonExpression,
      promoOverlay: plan.cartoonOverlay,
      channelLabel: existingCartoon?.channelLabel ?? '',
    },
    videoEffectPresets: {
      activePresets: plan.videoEffectPresets,
      intensity: plan.videoEffectIntensity,
    },
    updatedAt: new Date().toISOString(),
  };
}
