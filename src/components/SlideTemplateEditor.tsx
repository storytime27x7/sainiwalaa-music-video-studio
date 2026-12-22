import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  Film,
  ImagePlus,
  Music2,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import {
  MAX_SLIDE_ITEMS,
  type AspectFormat,
  type ShortFormDurationPreset,
  type SlideItem,
  type SlideMediaMotion,
  type SlideShowConfig,
  type SlideTextLayer,
  type StudioFontFamily,
  type StudioProject,
} from '../types/studio';
import { applyShortFormDurationToProject } from '../utils/shortFormDuration';
import { ShortFormDurationBar } from './ShortFormDurationBar';
import { saveCategorizedMedia } from '../utils/mediaStorage';
import {
  SLIDE_TRANSITION_OPTIONS,
  TEXT_SLIDE_ANIMATION_OPTIONS,
} from '../utils/slideAnimations';
import {
  applyBeatSyncTiming,
  autoBuildSlideshowFromFiles,
  createSlideItem,
  createSlideTextLayer,
  deleteSlide,
  duplicateSlide,
  getSlideShowTotalDuration,
  reorderSlides,
} from '../utils/slideUtils';

interface SlideTemplateEditorProps {
  project: StudioProject;
  sourceAudioDurationSec?: number;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onJumpToMusic: () => void;
  onJumpToPreview: () => void;
  onJumpToExport: () => void;
  onJumpToWatermark: () => void;
}

const FONT_OPTIONS: StudioFontFamily[] = [
  'Outfit',
  'Plus Jakarta Sans',
  'Noto Sans Devanagari',
  'Georgia',
  'JetBrains Mono',
];

const MOTION_OPTIONS: Array<{ id: SlideMediaMotion; label: string }> = [
  { id: 'ken-burns', label: 'Ken Burns' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'pan-left', label: 'Pan Left' },
  { id: 'pan-right', label: 'Pan Right' },
  { id: 'rotate', label: 'Gentle Rotate' },
  { id: 'parallax', label: 'Parallax Drift' },
  { id: 'none', label: 'Static' },
];

export const SlideTemplateEditor: React.FC<SlideTemplateEditorProps> = ({
  project,
  sourceAudioDurationSec,
  onUpdateProject,
  onJumpToMusic,
  onJumpToPreview,
  onJumpToExport,
  onJumpToWatermark,
}) => {
  const cfg = project.slideShowConfig;
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'media' | 'text' | 'style' | 'timing'>('media');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const multiUploadRef = useRef<HTMLInputElement | null>(null);
  const singleUploadRef = useRef<HTMLInputElement | null>(null);

  if (!cfg || !cfg.enabled) return null;

  const slides = cfg.slides;
  const safeIdx = Math.min(Math.max(0, selectedIdx), Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIdx];
  const totalSec = getSlideShowTotalDuration(cfg);

  const patchCfg = (patch: Partial<SlideShowConfig>) => {
    onUpdateProject((p) => {
      if (!p.slideShowConfig) return p;
      return { ...p, slideShowConfig: { ...p.slideShowConfig, ...patch } };
    });
  };

  const patchSlide = (idx: number, patch: Partial<SlideItem>) => {
    const next = slides.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    patchCfg({ slides: next });
  };

  const patchTextLayer = (slideIdx: number, layerIdx: number, patch: Partial<SlideTextLayer>) => {
    const s = slides[slideIdx];
    if (!s) return;
    const nextLayers = s.textLayers.map((t, i) => (i === layerIdx ? { ...t, ...patch } : t));
    patchSlide(slideIdx, { textLayers: nextLayers });
  };

  const handleMultiUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const prepared: Array<{ fileName: string; mediaKey: string; previewUrl: string; mediaType: 'image' | 'video' }> = [];
    for (const file of Array.from(fileList).slice(0, MAX_SLIDE_ITEMS)) {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isVideo && !isImage) continue;
      const refId = `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const mediaKey = await saveCategorizedMedia('product', refId, file, file.name);
      const previewUrl = URL.createObjectURL(file);
      prepared.push({
        fileName: file.name,
        mediaKey: mediaKey ?? `product:${refId}`,
        previewUrl,
        mediaType: isVideo ? 'video' : 'image',
      });
    }
    if (prepared.length === 0) return;
    patchCfg({ slides: autoBuildSlideshowFromFiles(slides, prepared, 3) });
  };

  const handleReplaceSingleSlide = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file || !activeSlide) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) return;
    const refId = `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const mediaKey = await saveCategorizedMedia('product', refId, file, file.name);
    const previewUrl = URL.createObjectURL(file);
    patchSlide(safeIdx, {
      mediaType: isVideo ? 'video' : 'image',
      mediaKey: mediaKey ?? null,
      previewUrl,
      fileName: file.name,
    });
  };

  return (
    <div className="rounded-xl border border-amber-500/30 bg-[#0B1120] p-4 space-y-4">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Slide Template Editor ({slides.length}/{MAX_SLIDE_ITEMS} Slides · {totalSec.toFixed(1)}s)
          </h3>
          <p className="text-[11px] text-slate-400">
            Replace photos/videos · Edit text, fonts & animations · Reorder & beat-sync slides
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onJumpToMusic}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-amber-500/40 cursor-pointer"
          >
            <Music2 className="h-3.5 w-3.5 text-amber-400" />
            Music
          </button>
          <button
            type="button"
            onClick={onJumpToWatermark}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-amber-500/40 cursor-pointer"
          >
            Logo / @Tag
          </button>
          <button
            type="button"
            onClick={onJumpToPreview}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-amber-500/40 cursor-pointer"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={onJumpToExport}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export MP4
          </button>
        </div>
      </div>

      {project.format !== 'landscape' && (
        <ShortFormDurationBar
          project={project}
          sourceAudioDurationSec={sourceAudioDurationSec}
          onSelectDuration={(preset: ShortFormDurationPreset) => {
            onUpdateProject((p) =>
              applyShortFormDurationToProject(p, preset, sourceAudioDurationSec),
            );
          }}
          compact
          label="Short-Form Template Duration"
        />
      )}

      {/* Multi-upload & Slide Strip */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-300">
            Slide Strip (drag to reorder or click to edit)
          </span>
          <div className="flex items-center gap-1.5">
            <input
              ref={multiUploadRef}
              type="file"
              multiple
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                void handleMultiUpload(e.target.files);
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => multiUploadRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Auto-Fill Photos/Videos
            </button>
            <button
              type="button"
              disabled={slides.length >= MAX_SLIDE_ITEMS}
              onClick={() => {
                if (slides.length >= MAX_SLIDE_ITEMS) return;
                patchCfg({
                  slides: [
                    ...slides,
                    createSlideItem({
                      duration: 3,
                      motion: slides.length % 2 === 0 ? 'zoom-in' : 'pan-right',
                      transition: 'smooth-slide',
                    }),
                  ],
                });
                setSelectedIdx(slides.length);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-amber-500/40 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Slide
            </button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {slides.map((s, idx) => {
            const active = idx === safeIdx;
            return (
              <div
                key={s.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    patchCfg({ slides: reorderSlides(slides, dragIdx, idx) });
                    setSelectedIdx(idx);
                  }
                  setDragIdx(null);
                }}
                onClick={() => setSelectedIdx(idx)}
                className={`w-28 shrink-0 rounded-lg border p-2 transition-all cursor-pointer ${
                  active
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-white/[0.08] bg-slate-900/70 hover:border-white/25'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between text-[10px]">
                  <span className="font-mono font-semibold text-amber-300">#{idx + 1}</span>
                  <span className="font-mono text-slate-400">{s.duration}s</span>
                </div>
                <div className="mb-1.5 flex h-12 items-center justify-center overflow-hidden rounded bg-slate-950 text-[10px] text-slate-500">
                  {s.previewUrl && s.mediaType === 'image' ? (
                    <img src={s.previewUrl} alt="" className="h-full w-full object-cover" />
                  ) : s.mediaType === 'video' ? (
                    <Film className="h-4 w-4 text-sky-400" />
                  ) : (
                    <span>Placeholder</span>
                  )}
                </div>
                <p className="truncate text-[10px] text-slate-200">
                  {s.textLayers[0]?.text || 'Slide'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Editor Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-white/[0.08] pb-2">
        {(
          [
            { id: 'media', label: '1. Media & Crop', icon: ImagePlus },
            { id: 'text', label: '2. Text & Animations', icon: Type },
            { id: 'style', label: '3. Colors & Format', icon: Palette },
            { id: 'timing', label: '4. Timing & Transitions', icon: Wand2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-white/[0.08] bg-slate-900/60 text-slate-300 hover:border-white/20'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Slide Controls */}
      {activeSlide && activeTab === 'media' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <input
                ref={singleUploadRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  void handleReplaceSingleSlide(e.target.files);
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => singleUploadRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Replace Slide #{safeIdx + 1} Photo/Video
              </button>
              {activeSlide.fileName && (
                <span className="max-w-[180px] truncate text-[11px] text-slate-400">
                  {activeSlide.fileName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => {
                  patchCfg({ slides: reorderSlides(slides, safeIdx, safeIdx - 1) });
                  setSelectedIdx(safeIdx - 1);
                }}
                aria-label="Move slide left"
                className="rounded border border-white/[0.1] bg-slate-900 p-1.5 text-slate-300 disabled:opacity-30 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={safeIdx >= slides.length - 1}
                onClick={() => {
                  patchCfg({ slides: reorderSlides(slides, safeIdx, safeIdx + 1) });
                  setSelectedIdx(safeIdx + 1);
                }}
                aria-label="Move slide right"
                className="rounded border border-white/[0.1] bg-slate-900 p-1.5 text-slate-300 disabled:opacity-30 cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={slides.length >= MAX_SLIDE_ITEMS}
                onClick={() => patchCfg({ slides: duplicateSlide(slides, activeSlide.id) })}
                aria-label="Duplicate slide"
                className="rounded border border-white/[0.1] bg-slate-900 p-1.5 text-slate-300 hover:text-amber-300 disabled:opacity-30 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={slides.length <= 1}
                onClick={() => {
                  patchCfg({ slides: deleteSlide(slides, activeSlide.id) });
                  setSelectedIdx(Math.max(0, safeIdx - 1));
                }}
                aria-label="Delete slide"
                className="rounded border border-white/[0.1] bg-slate-900 p-1.5 text-slate-300 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] text-slate-300">
            <label className="space-y-1">
              <span>Motion</span>
              <select
                value={activeSlide.motion}
                onChange={(e) => patchSlide(safeIdx, { motion: e.target.value as SlideMediaMotion })}
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {MOTION_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span>Fit</span>
              <select
                value={activeSlide.fit}
                onChange={(e) => patchSlide(safeIdx, { fit: e.target.value as SlideItem['fit'] })}
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value="cover">Fill (Cover)</option>
                <option value="contain">Fit (Contain)</option>
              </select>
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Crop X</span>
                <span className="font-mono text-amber-300">{activeSlide.cropX}%</span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                value={activeSlide.cropX}
                onChange={(e) => patchSlide(safeIdx, { cropX: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Rotate</span>
                <span className="font-mono text-amber-300">{activeSlide.rotation}°</span>
              </div>
              <input
                type="range"
                min={-25}
                max={25}
                value={activeSlide.rotation}
                onChange={(e) => patchSlide(safeIdx, { rotation: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          </div>
        </div>
      )}

      {activeSlide && activeTab === 'text' && (
        <div className="space-y-3">
          {activeSlide.textLayers.map((tl, lIdx) => (
            <div key={tl.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-amber-300">
                  Text Layer #{lIdx + 1}
                </span>
                {activeSlide.textLayers.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      patchSlide(safeIdx, {
                        textLayers: activeSlide.textLayers.filter((_, i) => i !== lIdx),
                      })
                    }
                    className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-slate-300">
                <label className="space-y-1 sm:col-span-2">
                  <span>Text Content</span>
                  <input
                    type="text"
                    value={tl.text}
                    onChange={(e) => patchTextLayer(safeIdx, lIdx, { text: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span>Animation Preset (23)</span>
                  <select
                    value={tl.animation}
                    onChange={(e) =>
                      patchTextLayer(safeIdx, lIdx, { animation: e.target.value as SlideTextLayer['animation'] })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                  >
                    {TEXT_SLIDE_ANIMATION_OPTIONS.map((a) => (
                      <option key={a.id} value={a.id}>{a.label}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span>Font</span>
                  <select
                    value={tl.fontFamily}
                    onChange={(e) =>
                      patchTextLayer(safeIdx, lIdx, { fontFamily: e.target.value as StudioFontFamily })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Size</span>
                    <span className="font-mono text-amber-300">{tl.fontSize.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={tl.fontSize}
                    onChange={(e) => patchTextLayer(safeIdx, lIdx, { fontSize: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Y Position</span>
                    <span className="font-mono text-amber-300">{tl.positionY}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={92}
                    value={tl.positionY}
                    onChange={(e) => patchTextLayer(safeIdx, lIdx, { positionY: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </label>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5">
                    <span>Color</span>
                    <input
                      type="color"
                      value={tl.color}
                      onChange={(e) => patchTextLayer(safeIdx, lIdx, { color: e.target.value })}
                      className="h-6 w-8 rounded border border-slate-700 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tl.outline}
                      onChange={(e) => patchTextLayer(safeIdx, lIdx, { outline: e.target.checked })}
                      className="accent-amber-500"
                    />
                    Outline
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tl.shadow}
                      onChange={(e) => patchTextLayer(safeIdx, lIdx, { shadow: e.target.checked })}
                      className="accent-amber-500"
                    />
                    Shadow
                  </label>
                </div>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>Speed</span>
                    <span className="font-mono text-amber-300">{tl.speed.toFixed(1)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.2}
                    step={0.1}
                    value={tl.speed}
                    onChange={(e) => patchTextLayer(safeIdx, lIdx, { speed: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </label>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              patchSlide(safeIdx, {
                textLayers: [
                  ...activeSlide.textLayers,
                  createSlideTextLayer('New Caption', {
                    positionY: 84,
                    fontSize: 0.72,
                    endTime: activeSlide.duration,
                  }),
                ],
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-amber-500/40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Text Layer
          </button>
        </div>
      )}

      {activeTab === 'style' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] text-slate-300">
          <label className="space-y-1">
            <span>Output Format</span>
            <select
              value={project.format}
              onChange={(e) => onUpdateProject((p) => ({ ...p, format: e.target.value as AspectFormat }))}
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            >
              <option value="shorts">9:16 Reel / Story (1080×1920)</option>
              <option value="square">1:1 Instagram Post (1080×1080)</option>
              <option value="landscape">16:9 Landscape (1920×1080)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span>Badge Text</span>
            <input
              type="text"
              value={cfg.badgeText ?? ''}
              onChange={(e) => patchCfg({ badgeText: e.target.value })}
              placeholder="FLAT 50% OFF / NEW"
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span>Sticker / Tag Label</span>
            <input
              type="text"
              value={cfg.stickerLabel ?? ''}
              onChange={(e) => patchCfg({ stickerLabel: e.target.value })}
              placeholder="LIMITED DROP / PAW CLUB"
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span>Location / Date Label</span>
            <input
              type="text"
              value={cfg.locationLabel ?? cfg.dateLabel ?? ''}
              onChange={(e) => patchCfg({ locationLabel: e.target.value, dateLabel: e.target.value })}
              placeholder="JAIPUR, INDIA / 2026"
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <div className="flex items-center gap-4 sm:col-span-2 pt-1">
            <label className="flex items-center gap-1.5">
              <span>Background</span>
              <input
                type="color"
                value={cfg.palette[0]}
                onChange={(e) => patchCfg({ palette: [e.target.value, cfg.palette[1], cfg.palette[2]] })}
                className="h-7 w-9 rounded border border-slate-700 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>Accent</span>
              <input
                type="color"
                value={cfg.palette[1]}
                onChange={(e) => patchCfg({ palette: [cfg.palette[0], e.target.value, cfg.palette[2]] })}
                className="h-7 w-9 rounded border border-slate-700 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>Text</span>
              <input
                type="color"
                value={cfg.palette[2]}
                onChange={(e) => patchCfg({ palette: [cfg.palette[0], cfg.palette[1], e.target.value] })}
                className="h-7 w-9 rounded border border-slate-700 bg-transparent cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {activeSlide && activeTab === 'timing' && (
        <div className="space-y-3 text-[11px] text-slate-300">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Slide #{safeIdx + 1} Duration</span>
                <span className="font-mono text-amber-300">{activeSlide.duration}s</span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={activeSlide.duration}
                onChange={(e) => {
                  const dur = Number(e.target.value);
                  patchSlide(safeIdx, {
                    duration: dur,
                    textLayers: activeSlide.textLayers.map((t) => ({ ...t, endTime: dur })),
                  });
                }}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="space-y-1">
              <span>Transition In (16)</span>
              <select
                value={activeSlide.transition}
                onChange={(e) =>
                  patchSlide(safeIdx, { transition: e.target.value as SlideItem['transition'] })
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {SLIDE_TRANSITION_OPTIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>{tr.label}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Transition Speed</span>
                <span className="font-mono text-amber-300">{activeSlide.transitionDuration.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={1.2}
                step={0.05}
                value={activeSlide.transitionDuration}
                onChange={(e) => patchSlide(safeIdx, { transitionDuration: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span>BPM</span>
                <input
                  type="number"
                  min={60}
                  max={200}
                  value={cfg.bpmHint}
                  onChange={(e) => patchCfg({ bpmHint: Number(e.target.value) || 120 })}
                  className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-mono text-white"
                />
              </label>
              <span className="text-[11px] text-slate-400">
                Beat-sync snaps every slide to 4 musical beats
              </span>
            </div>
            <button
              type="button"
              onClick={() => patchCfg({ beatSync: true, slides: applyBeatSyncTiming(slides, cfg.bpmHint, 4) })}
              className="rounded-lg bg-amber-500/20 border border-amber-500/50 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
            >
              Auto Sync Slides to Beat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
