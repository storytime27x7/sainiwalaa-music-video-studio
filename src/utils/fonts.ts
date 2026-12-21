import type { StudioFontFamily } from '../types/studio';

const loadedFonts = new Set<string>();

/**
 * Safely ensures Google Fonts (especially Noto Sans Devanagari for Hindi matras & conjuncts)
 * are loaded before Canvas rendering or MP4 export. Never blocks forever offline.
 */
export async function ensureStudioFontsLoaded(
  families: Array<StudioFontFamily | string> = ['Noto Sans Devanagari', 'Outfit', 'Plus Jakarta Sans'],
  timeoutMs = 3500,
): Promise<{ loaded: string[]; timedOut: boolean }> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.load) {
    return { loaded: [], timedOut: false };
  }

  const pending: string[] = [];
  for (const raw of families) {
    const clean = raw.trim();
    if (!clean || clean === 'Georgia' || loadedFonts.has(clean)) continue;
    pending.push(clean);
  }

  if (pending.length === 0) {
    return { loaded: Array.from(loadedFonts), timedOut: false };
  }

  let timedOut = false;
  const loadTask = Promise.allSettled(
    pending.flatMap((fam) => [
      document.fonts.load(`400 32px "${fam}"`),
      document.fonts.load(`700 48px "${fam}"`),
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
