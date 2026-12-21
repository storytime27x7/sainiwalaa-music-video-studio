import type { StudioFontFamily } from '../types/studio';

const loadedFonts = new Set<string>();

export const CINEMATIC_FONT_STACKS = {
  luxurySerif: '"Playfair Display", "Cormorant Garamond", Georgia, "Noto Sans Devanagari", serif',
  editorialSerif: '"Cormorant Garamond", "Playfair Display", Georgia, "Noto Sans Devanagari", serif',
  techSans: '"Montserrat", "Outfit", "Noto Sans Devanagari", sans-serif',
  modernSans: '"Outfit", "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif',
  cleanBody: '"Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif',
  mono: '"JetBrains Mono", monospace',
  festiveDevanagari: '"Rozha One", "Noto Sans Devanagari", "Playfair Display", serif',
  devanagariBody: '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif',
} as const;

export const ALL_STUDIO_FONT_FAMILIES = [
  'Outfit',
  'Plus Jakarta Sans',
  'JetBrains Mono',
  'Noto Sans Devanagari',
  'Playfair Display',
  'Cormorant Garamond',
  'Montserrat',
  'Rozha One',
] as const;

/**
 * Ensures Google Fonts (Latin display + Devanagari weights 400..800) are loaded
 * before Canvas rendering or MP4 export so preview and exported frames match.
 * Never blocks indefinitely offline.
 */
export async function ensureStudioFontsLoaded(
  families: Array<StudioFontFamily | string> = [...ALL_STUDIO_FONT_FAMILIES],
  timeoutMs = 4000,
): Promise<{ loaded: string[]; timedOut: boolean }> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.load) {
    return { loaded: [], timedOut: false };
  }

  const expanded = new Set<string>();
  for (const raw of families) {
    const clean = (raw || '').trim().replace(/^['"]+|['"]+$/g, '');
    if (clean && clean !== 'Georgia') expanded.add(clean);
  }
  // Always ensure Devanagari fallback is ready
  expanded.add('Noto Sans Devanagari');

  const pending = Array.from(expanded).filter((f) => !loadedFonts.has(f));
  if (pending.length === 0) {
    return { loaded: Array.from(loadedFonts), timedOut: false };
  }

  let timedOut = false;
  const loadTask = Promise.allSettled(
    pending.flatMap((fam) => [
      document.fonts.load(`400 32px "${fam}"`),
      document.fonts.load(`500 32px "${fam}"`),
      document.fonts.load(`600 36px "${fam}"`),
      document.fonts.load(`700 48px "${fam}"`),
      document.fonts.load(`800 52px "${fam}"`),
    ]),
  ).then(() => {
    for (const fam of pending) {
      loadedFonts.add(fam);
    }
  });

  const timeoutTask = new Promise<void>((resolve) => {
    setTimeout(() => {
      timedOut = true;
      resolve();
    }, timeoutMs);
  });

  await Promise.race([loadTask, timeoutTask]);
  return { loaded: Array.from(loadedFonts), timedOut };
}
