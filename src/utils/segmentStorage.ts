import type { ExportSegmentResult } from '../types/studio';
import {
  deleteCategorizedMedia,
  loadCategorizedMedia,
  saveCategorizedMedia,
} from './mediaStorage';

const MANIFEST_STORAGE_KEY = 'sainiwalaa_render_segment_manifest_v1';

export interface SavedSegmentMetadata {
  index: number;
  total: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  fileName: string;
  sizeBytes: number;
  engine: 'webcodecs' | 'ffmpeg-wasm';
  mediaKey: string;
  completedAt: number;
}

export interface RenderSegmentManifest {
  configKey: string;
  projectId: string;
  totalSegments: number;
  updatedAt: number;
  segments: SavedSegmentMetadata[];
}

export interface DesktopMergeHelpers {
  concatListText: string;
  ffmpegCommand: string;
  windowsBatScript: string;
  unixShScript: string;
}

function makeSegmentRefId(configKey: string, index: number): string {
  const safeKey = configKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
  return `rseg_${safeKey}_${String(index).padStart(3, '0')}`;
}

function readAllManifests(): Record<string, RenderSegmentManifest> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(MANIFEST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, RenderSegmentManifest>)
      : {};
  } catch {
    return {};
  }
}

function writeAllManifests(manifests: Record<string, RenderSegmentManifest>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MANIFEST_STORAGE_KEY, JSON.stringify(manifests));
  } catch {
    // ignore storage quota errors; in-memory fallback remains available
  }
}

export function loadRenderSegmentManifest(configKey: string): RenderSegmentManifest | null {
  const all = readAllManifests();
  const entry = all[configKey];
  if (!entry || !Array.isArray(entry.segments)) return null;
  return entry;
}

export async function saveRenderSegmentBlob(
  configKey: string,
  projectId: string,
  segment: ExportSegmentResult,
): Promise<boolean> {
  const refId = makeSegmentRefId(configKey, segment.index);
  const mediaKey = await saveCategorizedMedia(
    'temp',
    refId,
    segment.blob,
    segment.fileName,
  );
  if (!mediaKey) return false;

  const all = readAllManifests();
  const existing = all[configKey] ?? {
    configKey,
    projectId,
    totalSegments: segment.total,
    updatedAt: Date.now(),
    segments: [],
  };
  const meta: SavedSegmentMetadata = {
    index: segment.index,
    total: segment.total,
    startSec: segment.startSec,
    endSec: segment.endSec,
    durationSec: segment.durationSec,
    fileName: segment.fileName,
    sizeBytes: segment.sizeBytes,
    engine: segment.engine,
    mediaKey,
    completedAt: Date.now(),
  };
  const filtered = existing.segments.filter((s) => s.index !== segment.index);
  filtered.push(meta);
  filtered.sort((a, b) => a.index - b.index);

  all[configKey] = {
    ...existing,
    totalSegments: segment.total,
    updatedAt: Date.now(),
    segments: filtered,
  };
  writeAllManifests(all);
  return true;
}

export async function hydrateSavedRenderSegments(
  configKey: string,
): Promise<ExportSegmentResult[]> {
  const manifest = loadRenderSegmentManifest(configKey);
  if (!manifest || manifest.segments.length === 0) return [];

  const hydrated: ExportSegmentResult[] = [];
  for (const meta of manifest.segments) {
    const rec = await loadCategorizedMedia(meta.mediaKey);
    if (!rec || !rec.blob || rec.blob.size <= 0) continue;
    const url =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(rec.blob)
        : '';
    hydrated.push({
      index: meta.index,
      total: meta.total,
      startSec: meta.startSec,
      endSec: meta.endSec,
      durationSec: meta.durationSec,
      blob: rec.blob,
      url,
      fileName: meta.fileName,
      sizeBytes: rec.blob.size,
      engine: meta.engine,
    });
  }
  hydrated.sort((a, b) => a.index - b.index);
  return hydrated;
}

export async function clearSavedRenderSegments(configKey: string): Promise<void> {
  const manifest = loadRenderSegmentManifest(configKey);
  if (manifest) {
    await Promise.all(
      manifest.segments.map((meta) => deleteCategorizedMedia(meta.mediaKey)),
    );
  }
  const all = readAllManifests();
  if (configKey in all) {
    delete all[configKey];
    writeAllManifests(all);
  }
}

function escapeSingleQuotedFileName(fileName: string): string {
  return fileName.replace(/'/g, "'\\''");
}

function sanitizeOutputName(outputFileName: string): string {
  return outputFileName.replace(/["<>|:*?\\/]+/g, '_').trim() || 'sainiwalaa_merged.mp4';
}

/**
 * Generates lossless FFmpeg concat helpers (list file, CLI command, Windows .bat, macOS/Linux .sh)
 * so very large exports (e.g., 53:45–120 min 1080p HQ) can be merged instantly without re-encoding.
 */
export function buildDesktopMergeHelpers(
  segmentFileNames: string[],
  outputFileName: string,
): DesktopMergeHelpers {
  const safeOut = sanitizeOutputName(outputFileName);
  const concatListText = segmentFileNames
    .map((name) => `file '${escapeSingleQuotedFileName(name)}'`)
    .join('\n');

  const ffmpegCommand = `ffmpeg -f concat -safe 0 -i concat_list.txt -c copy -fflags +genpts -avoid_negative_ts make_zero -movflags +faststart "${safeOut}"`;

  const windowsBatScript = [
    '@echo off',
    'setlocal',
    'where ffmpeg >nul 2>nul',
    'if errorlevel 1 (',
    '  echo FFmpeg not found. Install FFmpeg from https://ffmpeg.org/download.html and add it to PATH.',
    '  pause',
    '  exit /b 1',
    ')',
    'if not exist "concat_list.txt" (',
    '  echo Place concat_list.txt and all downloaded MP4 part files in the same folder as this script.',
    '  pause',
    '  exit /b 1',
    ')',
    `echo Merging ${segmentFileNames.length} segments into "${safeOut}" (lossless, no re-encoding)...`,
    ffmpegCommand,
    'if errorlevel 1 (',
    '  echo Merge failed. Check that all downloaded part files are present.',
    '  pause',
    '  exit /b 1',
    ')',
    `echo Done! Created "${safeOut}"`,
    'pause',
  ].join('\r\n');

  const unixShScript = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'if ! command -v ffmpeg >/dev/null 2>&1; then',
    '  echo "FFmpeg not found. Install it with: brew install ffmpeg (macOS) or sudo apt install ffmpeg (Linux)."',
    '  exit 1',
    'fi',
    'if [ ! -f "concat_list.txt" ]; then',
    '  echo "Place concat_list.txt and all downloaded MP4 part files in the same folder as this script."',
    '  exit 1',
    'fi',
    `echo "Merging ${segmentFileNames.length} segments into \\"${safeOut}\\" (lossless, no re-encoding)..."`,
    ffmpegCommand,
    `echo "Done! Created \\"${safeOut}\\""`,
  ].join('\n');

  return {
    concatListText,
    ffmpegCommand,
    windowsBatScript,
    unixShScript,
  };
}
