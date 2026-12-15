import type { CaptionCue } from '../types/studio';
import { sanitizeMultilineText } from './security';

export function formatTime(seconds: number, includeTenths = false): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  const base = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return includeTenths ? `${base}.${tenths}` : base;
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe % 1) * 1000) % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function parseSrtTimestamp(raw: string): number | null {
  const match = raw
    .trim()
    .match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!match) return null;
  const hrs = Number(match[1]);
  const mins = Number(match[2]);
  const secs = Number(match[3]);
  const ms = Number(match[4].padEnd(3, '0'));
  if (mins > 59 || secs > 59) return null;
  return hrs * 3600 + mins * 60 + secs + ms / 1000;
}

export function parseSrtContent(content: string): CaptionCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: CaptionCue[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i]
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    if (lines.length < 2) continue;

    let timeLineIdx = 0;
    if (/^\d+$/.test(lines[0].trim()) && lines.length >= 3) {
      timeLineIdx = 1;
    }

    const timeLine = lines[timeLineIdx];
    const parts = timeLine.split('-->');
    if (parts.length !== 2) continue;

    const startTime = parseSrtTimestamp(parts[0]);
    const endTime = parseSrtTimestamp(parts[1].trim().split(/\s+/)[0]);
    if (startTime === null || endTime === null || endTime <= startTime) continue;

    const text = sanitizeMultilineText(lines.slice(timeLineIdx + 1).join('\n'), 300).trim();
    if (!text) continue;

    cues.push({
      id: `cue-${i + 1}-${Math.round(startTime * 1000)}`,
      startTime,
      endTime,
      text,
    });
  }

  return cues.sort((a, b) => a.startTime - b.startTime);
}

export function parseLrcOrTimedLyrics(content: string, defaultDuration = 4): CaptionCue[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const rawCues: { startTime: number; text: string }[] = [];

  for (const line of lines) {
    const match = line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.+)$/);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const frac = match[3] ? Number(match[3].padEnd(3, '0')) / 1000 : 0;
    const text = sanitizeMultilineText(match[4], 240).trim();
    if (!text) continue;
    rawCues.push({ startTime: mins * 60 + secs + frac, text });
  }

  rawCues.sort((a, b) => a.startTime - b.startTime);

  return rawCues.map((cue, idx) => {
    const nextStart = rawCues[idx + 1]?.startTime;
    const endTime = nextStart && nextStart > cue.startTime
      ? Math.min(nextStart - 0.05, cue.startTime + 8)
      : cue.startTime + defaultDuration;
    return {
      id: `lrc-${idx + 1}-${Math.round(cue.startTime * 1000)}`,
      startTime: cue.startTime,
      endTime: Math.max(cue.startTime + 0.5, endTime),
      text: cue.text,
    };
  });
}

export function serializeToSrt(cues: CaptionCue[]): string {
  const sorted = [...cues].sort((a, b) => a.startTime - b.startTime);
  return sorted
    .map(
      (cue, index) =>
        `${index + 1}\n${formatSrtTimestamp(cue.startTime)} --> ${formatSrtTimestamp(cue.endTime)}\n${cue.text}`,
    )
    .join('\n\n');
}

export function findActiveCaption(cues: CaptionCue[], currentTime: number): CaptionCue | null {
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (currentTime >= cue.startTime && currentTime <= cue.endTime) {
      return cue;
    }
  }
  return null;
}

export function parseVttTimestamp(raw: string): number | null {
  const trimmed = raw.trim();
  // WebVTT supports MM:SS.mmm or HH:MM:SS.mmm
  const hms = trimmed.match(/^(\d{1,2}):(\d{2}):(\d{2})\.(\d{3})$/);
  if (hms) {
    const hrs = Number(hms[1]);
    const mins = Number(hms[2]);
    const secs = Number(hms[3]);
    const ms = Number(hms[4]);
    if (mins > 59 || secs > 59) return null;
    return hrs * 3600 + mins * 60 + secs + ms / 1000;
  }
  const msOnly = trimmed.match(/^(\d{1,2}):(\d{2})\.(\d{3})$/);
  if (msOnly) {
    const mins = Number(msOnly[1]);
    const secs = Number(msOnly[2]);
    const ms = Number(msOnly[3]);
    if (mins > 59 || secs > 59) return null;
    return mins * 60 + secs + ms / 1000;
  }
  return null;
}

export function validateSubtitleFormat(
  content: string,
  expectedFormat: 'srt' | 'vtt',
): { valid: boolean; format: 'srt' | 'vtt'; cueCount: number; error?: string } {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { valid: false, format: expectedFormat, cueCount: 0, error: 'Subtitle file is empty.' };
  }

  if (expectedFormat === 'srt') {
    if (/^WEBVTT\b/i.test(normalized)) {
      return {
        valid: false,
        format: 'srt',
        cueCount: 0,
        error: 'This file has a WEBVTT header, not SRT. Rename it to .vtt or upload a valid .srt file.',
      };
    }
    const cues = parseSrtContent(normalized);
    if (cues.length === 0) {
      return {
        valid: false,
        format: 'srt',
        cueCount: 0,
        error: 'Invalid SRT format: expected numbered cues with "00:00:00,000 --> 00:00:03,000" timestamps.',
      };
    }
    return { valid: true, format: 'srt', cueCount: cues.length };
  }

  // WebVTT validation
  if (!/^WEBVTT(?:\s|$)/m.test(normalized.split('\n')[0] || '')) {
    return {
      valid: false,
      format: 'vtt',
      cueCount: 0,
      error: 'Invalid WebVTT file: must start with "WEBVTT" on the first line.',
    };
  }

  const blocks = normalized.split(/\n{2,}/).slice(1);
  let cueCount = 0;
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    if (lines.length === 0) continue;
    if (/^(NOTE|STYLE|REGION)\b/.test(lines[0])) continue;

    const arrowIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowIdx === -1) continue;
    const parts = lines[arrowIdx].split('-->');
    if (parts.length !== 2) continue;

    const start = parseVttTimestamp(parts[0]);
    const end = parseVttTimestamp(parts[1].trim().split(/\s+/)[0]);
    const textBody = lines.slice(arrowIdx + 1).join('\n').trim();
    if (start !== null && end !== null && end > start && textBody.length > 0) {
      cueCount++;
    }
  }

  if (cueCount === 0) {
    return {
      valid: false,
      format: 'vtt',
      cueCount: 0,
      error: 'Invalid WebVTT format: no valid timed subtitle cues (e.g. "00:00.000 --> 00:03.000") found.',
    };
  }

  return { valid: true, format: 'vtt', cueCount };
}
