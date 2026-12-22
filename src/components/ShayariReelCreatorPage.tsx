import { useEffect, useState } from 'react';
import {
  Feather,
  Film,
  Music2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ExportLifecycleStatus,
  ExportedVideoResult,
  LibrarySong,
  LogoPlacement,
  ShayariAnimation,
  ShayariSlide,
  StudioFontFamily,
  StudioProject,
} from '../types/studio';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import { loadMusicLibrary } from '../utils/libraryStorage';
import { loadCategorizedMedia } from '../utils/mediaStorage';
import { createDefaultShayariConfig } from '../utils/projectStorage';
import { sanitizeMultilineText, sanitizeText } from '../utils/security';
import { formatTime } from '../utils/srt';
import { ExportPanel } from './ExportPanel';
import { ShortFormDurationBar } from './ShortFormDurationBar';
import { applyShortFormDurationToProject } from '../utils/shortFormDuration';
import type { ShortFormDurationPreset } from '../types/studio';
import { PreviewStage } from './PreviewStage';

interface ShayariReelCreatorPageProps {
  project: StudioProject;
  audioEngine: AudioStudioEngine;
  hasAudioBuffer: boolean;
  timelineTimeSec: number;
  isPlaying: boolean;
  defaultLowMemory: boolean;
  onStartNewShayari: () => void;
  onUploadAudio: (file: File) => Promise<void>;
  onUpdateTrim: (start: number, end: number) => void;
  onPlayPause: () => void;
  onStop: () => void;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onExportComplete: (res: ExportedVideoResult) => void;
  onExportLifecycleChange?: (status: ExportLifecycleStatus, message?: string) => void;
  onSendToYouTube: (res: ExportedVideoResult) => void;
}

const SHAYARI_ANIMATIONS: Array<{ id: ShayariAnimation; label: string }> = [
  { id: 'fade', label: 'Soft Fade' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'typewriter', label: 'Typewriter (हिंदी Safe)' },
  { id: 'blur-in', label: 'Blur In' },
  { id: 'zoom-fade', label: 'Zoom Fade' },
];

export function ShayariReelCreatorPage({
  project,
  audioEngine,
  hasAudioBuffer,
  timelineTimeSec,
  isPlaying,
  defaultLowMemory,
  onStartNewShayari,
  onUploadAudio,
  onUpdateTrim,
  onPlayPause,
  onStop,
  onUpdateProject,
  onExportComplete,
  onExportLifecycleChange,
  onSendToYouTube,
}: ShayariReelCreatorPageProps) {
  const [librarySongs, setLibrarySongs] = useState<LibrarySong[]>([]);
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setLibrarySongs(loadMusicLibrary());
  }, []);

  const isShayariMode = project.mode === 'shayari-reel';
  const config = project.shayariConfig ?? createDefaultShayariConfig();
  const activeSlide =
    config.slides.find((s) => s.id === selectedSlideId) ?? config.slides[0] ?? null;

  const updateConfig = (updater: (prev: typeof config) => typeof config) => {
    onUpdateProject((p) => {
      const current = p.shayariConfig ?? createDefaultShayariConfig();
      return {
        ...p,
        mode: 'shayari-reel',
        format: 'shorts',
        shayariConfig: updater(current),
      };
    });
  };

  const handleLoadLibrarySong = async (song: LibrarySong) => {
    setStatusMsg('Loading song from Music Library...');
    try {
      const rec = await loadCategorizedMedia(song.mediaKey);
      if (!rec?.blob) {
        setStatusMsg('Audio file not found in browser storage. Please upload an MP3/WAV.');
        return;
      }
      const file = new File([rec.blob], song.fileName, { type: song.mimeType || 'audio/mpeg' });
      await onUploadAudio(file);
      setStatusMsg(`Loaded "${song.name}" from Music Library.`);
    } catch {
      setStatusMsg('Could not load song from Music Library.');
    }
  };

  const handleAddSlide = () => {
    const last = config.slides[config.slides.length - 1];
    const start = last ? last.endTime : 0;
    const newSlide: ShayariSlide = {
      id: `sh_slide_${Date.now()}`,
      text: 'नई शायरी लाइन यहाँ लिखें...\nWrite your next line here.',
      author: config.authorTag || 'SAINIWALAA',
      startTime: start,
      endTime: start + 5,
      animation: config.defaultAnimation || 'fade',
      fontFamily: config.defaultFontFamily || 'Noto Sans Devanagari',
      fontSize: 1.05,
      fontWeight: 600,
      color: config.defaultColor || '#FFFFFF',
      accentColor: config.defaultAccentColor || '#FBBF24',
      align: 'center',
      shadow: true,
      stroke: false,
      gradientText: false,
      panelEnabled: true,
      panelOpacity: 0.45,
    };
    updateConfig((prev) => ({ ...prev, slides: [...prev.slides, newSlide] }));
    setSelectedSlideId(newSlide.id);
  };

  const updateSlide = (id: string, patch: Partial<ShayariSlide>) => {
    updateConfig((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeSlide = (id: string) => {
    if (config.slides.length <= 1) return;
    updateConfig((prev) => ({
      ...prev,
      slides: prev.slides.filter((s) => s.id !== id),
    }));
  };

  if (!isShayariMode) {
    return (
      <div className="p-4 sm:p-8 max-w-3xl mx-auto">
        <div className="p-6 sm:p-8 rounded-2xl bg-[#0D1322] border border-white/[0.08] text-center space-y-4">
          <div className="h-12 w-12 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center mx-auto">
            <Feather className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold text-white">
            Shayari Reel Creator (9:16 हिंदी & English)
          </h1>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Create vertical 9:16 Instagram Reels and YouTube Shorts with Hindi Devanagari typography, timed slides, smooth typewriter/fade animations, background lighting, and music from your library.
          </p>
          <button
            type="button"
            onClick={onStartNewShayari}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm hover:bg-amber-300 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Create New Shayari Reel Project
          </button>
        </div>
      </div>
    );
  }

  const trimStart = project.audioMeta?.trimStart ?? 0;
  const trimEnd = project.audioMeta?.trimEnd ?? audioEngine.getBuffer()?.duration ?? 15;

  return (
    <div className="p-3.5 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-white flex items-center gap-2">
            <Feather className="h-5 w-5 text-amber-400" />
            Shayari Reel Creator
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Hindi & English timed slides · Noto Sans Devanagari · 9:16 Reels MP4 export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              updateConfig((prev) => ({
                ...prev,
                showSafeZoneGuides: !prev.showSafeZoneGuides,
              }))
            }
            className={`px-3 py-2 rounded-lg text-xs font-medium border ${
              config.showSafeZoneGuides
                ? 'bg-amber-400/15 text-amber-300 border-amber-400/40'
                : 'bg-[#0D1322] text-slate-300 border-white/[0.08]'
            }`}
          >
            Safe-Zone Guide: {config.showSafeZoneGuides ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => setShowExport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
          >
            <Film className="h-4 w-4" />
            {showExport ? 'Back to Editor' : 'Export 9:16 MP4'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      {showExport ? (
        <div className="p-4 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08]">
          <ExportPanel
            project={project}
            audioBuffer={audioEngine.getBuffer()}
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
            onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
            onChangeShortFormDuration={(preset: ShortFormDurationPreset) => {
              onUpdateProject((p) =>
                applyShortFormDurationToProject(p, preset, audioEngine.getBuffer()?.duration),
              );
              setStatusMsg(`Shayari Reel set to ${preset}s — slides distributed after Hook Intro.`);
            }}
            onExportComplete={onExportComplete}
            onExportLifecycleChange={onExportLifecycleChange}
            onSendToYouTube={onSendToYouTube}
            onBackToPreview={() => setShowExport(false)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Live 9:16 Preview */}
          <div className="xl:col-span-5 space-y-4">
            <PreviewStage
              project={project}
              audioEngine={audioEngine}
              timelineTimeSec={timelineTimeSec}
              isPlaying={isPlaying}
              onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
              onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
              onRenameProject={(name) =>
                onUpdateProject((p) => ({ ...p, name: sanitizeText(name, 80) || 'Shayari Reel' }))
              }
              onPlayPause={onPlayPause}
              onStop={onStop}
            />

            {/* Background Gradient & Watermark Quick Controls */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
              <h2 className="text-xs font-semibold text-white">Backdrop & @Username Watermark</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-slate-400 block">Gradient Color 1</span>
                  <input
                    type="color"
                    value={project.background.color1}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        background: { ...p.background, mode: 'gradient', color1: e.target.value },
                      }))
                    }
                    className="w-full h-8 rounded bg-[#080C17] border border-white/[0.1]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">Gradient Color 2</span>
                  <input
                    type="color"
                    value={project.background.color2}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        background: { ...p.background, mode: 'gradient', color2: e.target.value },
                      }))
                    }
                    className="w-full h-8 rounded bg-[#080C17] border border-white/[0.1]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-slate-400 block">Watermark @Handle</span>
                  <input
                    type="text"
                    value={project.watermark?.username ?? ''}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        watermark: {
                          enabled: Boolean(e.target.value.trim()),
                          username: sanitizeText(e.target.value, 50),
                          placement: p.watermark?.placement ?? 'bottom-right',
                          opacity: p.watermark?.opacity ?? 0.85,
                          scale: p.watermark?.scale ?? 1,
                        },
                      }))
                    }
                    placeholder="@yourchannel"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">Watermark Position</span>
                  <select
                    value={project.watermark?.placement ?? 'bottom-right'}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        watermark: {
                          enabled: p.watermark?.enabled ?? true,
                          username: p.watermark?.username ?? '',
                          placement: e.target.value as LogoPlacement,
                          opacity: p.watermark?.opacity ?? 0.85,
                          scale: p.watermark?.scale ?? 1,
                        },
                      }))
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="top-left">Top Left</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(['bokeh', 'softGlow', 'diyaGlow', 'dustParticles', 'lightLeaks'] as const).map((fx) => (
                  <button
                    key={fx}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        effects: { ...p.effects, [fx]: !p.effects[fx] },
                      }))
                    }
                    className={`px-2.5 py-1 rounded text-[11px] border ${
                      project.effects[fx]
                        ? 'bg-amber-400/20 border-amber-400/40 text-amber-200'
                        : 'bg-[#080C17] border-white/[0.08] text-slate-400'
                    }`}
                  >
                    {fx}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Slides & Audio Controls */}
          <div className="xl:col-span-7 space-y-4">
            <ShortFormDurationBar
              project={project}
              sourceAudioDurationSec={audioEngine.getBuffer()?.duration}
              onSelectDuration={(preset: ShortFormDurationPreset) => {
                onUpdateProject((p) =>
                  applyShortFormDurationToProject(p, preset, audioEngine.getBuffer()?.duration),
                );
                setStatusMsg(`Shayari Reel set to ${preset}s — slides distributed after Hook Intro.`);
              }}
              label="Shayari Reel Duration"
            />

            {/* Audio Picker */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Music2 className="h-4 w-4 text-amber-400" />
                  Background Music (MP3 / WAV)
                </h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-white cursor-pointer border border-white/[0.1]">
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  Upload Audio
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadAudio(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {librarySongs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {librarySongs.map((song) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => void handleLoadLibrarySong(song)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] bg-[#080C17] border border-white/[0.08] hover:border-amber-400/50 text-slate-200"
                    >
                      {song.name} ({formatTime(song.duration)})
                    </button>
                  ))}
                </div>
              )}

              {hasAudioBuffer && project.audioMeta && (
                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <label className="space-y-1">
                    <span className="text-slate-400">Trim Start ({formatTime(trimStart, true)})</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, trimEnd - 1)}
                      step={0.5}
                      value={trimStart}
                      onChange={(e) => onUpdateTrim(Math.max(0, Number(e.target.value)), trimEnd)}
                      className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Trim End ({formatTime(trimEnd, true)})</span>
                    <input
                      type="number"
                      min={trimStart + 1}
                      max={project.audioMeta.duration}
                      step={0.5}
                      value={trimEnd}
                      onChange={(e) =>
                        onUpdateTrim(
                          trimStart,
                          Math.min(project.audioMeta!.duration, Math.max(trimStart + 1, Number(e.target.value))),
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Slides Strip */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-white">
                  Shayari Slides ({config.slides.length})
                </h2>
                <button
                  type="button"
                  onClick={handleAddSlide}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slide
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {config.slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSlideId(s.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                      activeSlide?.id === s.id
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#080C17] border-white/[0.08] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    Slide {idx + 1} · {s.startTime}s–{s.endTime}s
                  </button>
                ))}
              </div>

              {activeSlide && (
                <div className="pt-2 border-t border-white/[0.06] space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-300">Editing Selected Slide</span>
                    {config.slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSlide(activeSlide.id)}
                        className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={3}
                    value={activeSlide.text}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        text: sanitizeMultilineText(e.target.value, 400),
                      })
                    }
                    placeholder="हिंदी या English शायरी लिखें..."
                    className="w-full px-3 py-2.5 rounded-lg bg-[#080C17] border border-white/[0.1] text-sm text-white focus:border-amber-400 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Start (s)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={activeSlide.startTime}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            startTime: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">End (s)</span>
                      <input
                        type="number"
                        min={activeSlide.startTime + 0.5}
                        step={0.5}
                        value={activeSlide.endTime}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            endTime: Math.max(activeSlide.startTime + 0.5, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Animation</span>
                      <select
                        value={activeSlide.animation}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            animation: e.target.value as ShayariAnimation,
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                      >
                        {SHAYARI_ANIMATIONS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Font</span>
                      <select
                        value={activeSlide.fontFamily}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            fontFamily: e.target.value as StudioFontFamily,
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                      >
                        <option value="Noto Sans Devanagari">Noto Sans Devanagari (हिंदी)</option>
                        <option value="Outfit">Outfit</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Georgia">Georgia Serif</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Author / Tag</span>
                      <input
                        type="text"
                        value={activeSlide.author ?? ''}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { author: sanitizeText(e.target.value, 60) })
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Align</span>
                      <select
                        value={activeSlide.align}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            align: e.target.value as 'left' | 'center' | 'right',
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#080C17] border border-white/[0.1] text-white"
                      >
                        <option value="center">Center</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Text Color</span>
                      <input
                        type="color"
                        value={activeSlide.color}
                        onChange={(e) => updateSlide(activeSlide.id, { color: e.target.value })}
                        className="w-full h-8 rounded bg-[#080C17] border border-white/[0.1]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Accent / Glow</span>
                      <input
                        type="color"
                        value={activeSlide.accentColor}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { accentColor: e.target.value })
                        }
                        className="w-full h-8 rounded bg-[#080C17] border border-white/[0.1]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {(
                      [
                        ['shadow', 'Shadow'],
                        ['stroke', 'Outline Stroke'],
                        ['gradientText', 'Gradient Text'],
                        ['panelEnabled', 'Backdrop Card'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={Boolean(activeSlide[key])}
                          onChange={(e) => updateSlide(activeSlide.id, { [key]: e.target.checked })}
                          className="accent-amber-400"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
