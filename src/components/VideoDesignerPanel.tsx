import { useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  FileText,
  Image as ImageIcon,
  LayoutTemplate,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Waves,
} from 'lucide-react';
import { STUDIO_TEMPLATES } from '../data/templates';
import {
  COLOR_GRADE_OPTIONS,
  COLOR_PALETTE_PRESETS,
  type BackgroundFit,
  type BackgroundMode,
  type CaptionCue,
  type ColorGradePreset,
  type EffectsConfig,
  type ImageMotionType,
  type LogoPlacement,
  type StudioProject,
  type TextAnimation,
  type TextPosition,
  type VideoTemplate,
  type VisualizerType,
} from '../types/studio';
import {
  formatTime,
  parseLrcOrTimedLyrics,
  parseSrtContent,
  serializeToSrt,
} from '../utils/srt';
import {
  FILE_LIMITS,
  sanitizeMultilineText,
  sanitizeText,
  validateImageFile,
  validateVideoBgFile,
} from '../utils/security';

import type { MediaSlot } from '../utils/mediaStorage';

export type DesignSection = 'background' | 'logo' | 'visualizer' | 'lyrics' | 'effects';

interface VideoDesignerPanelProps {
  project: StudioProject;
  currentTimelineTime: number;
  activeSection?: DesignSection;
  onChangeSection?: (section: DesignSection) => void;
  onApplyTemplate?: (template: VideoTemplate) => void;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onSaveMediaFile?: (slot: MediaSlot, file: File | null) => void;
}

const VISUALIZERS: Array<{ id: VisualizerType; label: string }> = [
  { id: 'equalizer', label: 'Equalizer Bars' },
  { id: 'waveform', label: 'Audio Waveform' },
  { id: 'circular', label: 'Circular Spectrum' },
  { id: 'spectrum', label: 'Frequency Spectrum' },
  { id: 'pulse', label: 'Audio Pulse' },
  { id: 'rings', label: 'Animated Rings' },
];

type BooleanEffectKey = {
  [K in keyof EffectsConfig]-?: EffectsConfig[K] extends boolean | undefined ? K : never;
}[keyof EffectsConfig];

const EFFECT_TOGGLES: Array<{ key: BooleanEffectKey; label: string }> = [
  { key: 'glow', label: 'Glow' },
  { key: 'softGlow', label: 'Soft Glow' },
  { key: 'goldenGlow', label: 'Golden Glow' },
  { key: 'neonGlow', label: 'Neon Glow' },
  { key: 'bloom', label: 'Bloom Halo' },
  { key: 'spotlight', label: 'Spotlight' },
  { key: 'lensFlare', label: 'Lens Flare' },
  { key: 'lightRays', label: 'Light Rays' },
  { key: 'volumetricLight', label: 'Volumetric Light' },
  { key: 'bokeh', label: 'Bokeh Orbs' },
  { key: 'lightLeaks', label: 'Light Leaks' },
  { key: 'particles', label: 'Particles' },
  { key: 'dustParticles', label: 'Floating Dust' },
  { key: 'diyaGlow', label: 'Diya / Candle Glow' },
  { key: 'rgbSplit', label: 'RGB Split' },
  { key: 'neonEdgeGlow', label: 'Neon Edge Glow' },
  { key: 'anamorphicStreak', label: 'Anamorphic Streak' },
  { key: 'smokeMist', label: 'Smoke / Mist' },
  { key: 'sparks', label: 'Sparks' },
  { key: 'fireflies', label: 'Fireflies' },
  { key: 'embers', label: 'Embers' },
  { key: 'filmGrain', label: 'Film Grain' },
  { key: 'motionBlur', label: 'Motion Blur' },
  { key: 'parallax3d', label: '3D Parallax' },
  { key: 'cameraShake', label: 'Camera Shake' },
  { key: 'smoothTransitions', label: 'Smooth Transitions' },
  { key: 'musicBars', label: 'Music Bars' },
  { key: 'movingBg', label: 'Moving Background' },
  { key: 'smoothZoom', label: 'Smooth Zoom' },
  { key: 'gradientAnimation', label: 'Gradient Animation' },
  { key: 'soundReactive', label: 'Sound Reactive FX' },
];

const COLOR_GRADES: Array<{ id: ColorGradePreset; label: string }> = COLOR_GRADE_OPTIONS;

const IMAGE_MOTIONS: Array<{ id: ImageMotionType; label: string }> = [
  { id: 'none', label: 'Static (None)' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'pan-left', label: 'Pan Left' },
  { id: 'pan-right', label: 'Pan Right' },
  { id: 'pan-up', label: 'Pan Up' },
  { id: 'pan-down', label: 'Pan Down' },
  { id: 'ken-burns', label: 'Ken Burns' },
  { id: 'crossfade', label: 'Crossfade Pulse' },
  { id: 'slide', label: 'Horizontal Slide' },
  { id: 'blur', label: 'Soft Blur Drift' },
];

export function VideoDesignerPanel({
  project,
  currentTimelineTime,
  activeSection,
  onChangeSection,
  onApplyTemplate,
  onUpdateProject,
  onSaveMediaFile,
}: VideoDesignerPanelProps) {
  const [internalSection, setInternalSection] = useState<DesignSection>('background');
  const section = activeSection ?? internalSection;
  const setSection = (next: DesignSection) => {
    setInternalSection(next);
    onChangeSection?.(next);
  };

  const [showBgAdvanced, setShowBgAdvanced] = useState(false);
  const [showVisAdvanced, setShowVisAdvanced] = useState(false);
  const [showLyricsAdvanced, setShowLyricsAdvanced] = useState(false);
  const [showEffectsAdvanced, setShowEffectsAdvanced] = useState(false);
  const [showTemplatesDrawer, setShowTemplatesDrawer] = useState(false);

  const [mediaError, setMediaError] = useState<string | null>(null);
  const [srtStatus, setSrtStatus] = useState<string | null>(null);
  const [newLyricText, setNewLyricText] = useState('');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bgImgInputRef = useRef<HTMLInputElement>(null);
  const bgVidInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (file: File | undefined) => {
    if (!file) return;
    setMediaError(null);
    const check = validateImageFile(file);
    if (!check.valid) {
      setMediaError(check.error || 'Invalid logo file.');
      return;
    }
    onSaveMediaFile?.('logo', file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProject((p) => ({
          ...p,
          logo: { ...p.logo, dataUrl: reader.result as string, fileName: file.name },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBgImageUpload = (file: File | undefined) => {
    if (!file) return;
    setMediaError(null);
    const check = validateImageFile(file);
    if (!check.valid) {
      setMediaError(check.error || 'Invalid background photo.');
      return;
    }
    onSaveMediaFile?.('bgImage', file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProject((p) => ({
          ...p,
          background: {
            ...p.background,
            mode: 'image',
            imageUrl: reader.result as string,
            imageName: file.name,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBgVideoUpload = (file: File | undefined) => {
    if (!file) return;
    setMediaError(null);
    const check = validateVideoBgFile(file);
    if (!check.valid) {
      setMediaError(check.error || 'Invalid background video.');
      return;
    }
    onSaveMediaFile?.('bgVideo', file);
    const prevUrl = project.background.videoUrl;
    if (prevUrl && prevUrl.startsWith('blob:')) {
      URL.revokeObjectURL(prevUrl);
    }
    const objUrl = URL.createObjectURL(file);
    onUpdateProject((p) => ({
      ...p,
      background: {
        ...p.background,
        mode: 'video',
        videoUrl: objUrl,
        videoName: file.name,
      },
    }));
  };

  const handleSrtUpload = async (file: File | undefined) => {
    if (!file) return;
    setSrtStatus(null);
    if (file.size > FILE_LIMITS.SRT_MAX_BYTES) {
      setSrtStatus('Subtitle file exceeds 2 MB limit.');
      return;
    }
    const content = await file.text();
    let parsed = parseSrtContent(content);
    if (parsed.length === 0) {
      parsed = parseLrcOrTimedLyrics(content);
    }
    if (parsed.length === 0) {
      setSrtStatus('No valid SRT or [mm:ss] timed lyrics found in file.');
      return;
    }
    onUpdateProject((p) => ({ ...p, captions: parsed }));
    setSrtStatus(`Imported ${parsed.length} synchronized caption cues.`);
  };

  const handleAddCaption = () => {
    const clean = sanitizeMultilineText(newLyricText, 240).trim();
    if (!clean) return;
    const start = Math.round(currentTimelineTime * 10) / 10;
    const end = Math.round((start + 3.5) * 10) / 10;
    const cue: CaptionCue = {
      id: `cue_${Date.now()}`,
      startTime: start,
      endTime: end,
      text: clean,
    };
    onUpdateProject((p) => ({
      ...p,
      captions: [...p.captions, cue].sort((a, b) => a.startTime - b.startTime),
    }));
    setNewLyricText('');
  };

  const handleExportSrt = () => {
    const srtText = serializeToSrt(project.captions);
    const blob = new Blob([srtText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'lyrics'}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const applyEffectPreset = (preset: 'minimal' | 'balanced' | 'dynamic') => {
    onUpdateProject((p) => {
      if (preset === 'minimal') {
        return {
          ...p,
          effects: {
            glow: false,
            particles: false,
            lightRays: false,
            musicBars: false,
            movingBg: false,
            smoothZoom: false,
            gradientAnimation: false,
            soundReactive: false,
            intensity: 0.4,
          },
        };
      }
      if (preset === 'balanced') {
        return {
          ...p,
          effects: {
            glow: true,
            particles: false,
            lightRays: false,
            musicBars: false,
            movingBg: false,
            smoothZoom: true,
            gradientAnimation: false,
            soundReactive: true,
            intensity: 0.75,
          },
        };
      }
      return {
        ...p,
        effects: {
          glow: true,
          particles: true,
          lightRays: true,
          musicBars: true,
          movingBg: true,
          smoothZoom: true,
          gradientAnimation: true,
          soundReactive: true,
          intensity: 1.0,
        },
      };
    });
  };

  const applyTemplateInline = (tpl: VideoTemplate) => {
    if (onApplyTemplate) {
      onApplyTemplate(tpl);
      return;
    }
    onUpdateProject((p) => ({
      ...p,
      activeTemplateId: tpl.id,
      visualizer: { ...tpl.visualizer },
      effects: { ...tpl.effects },
      background: { ...p.background, ...tpl.background },
      textOverlay: { ...p.textOverlay, ...tpl.textStyle },
    }));
  };

  const sections: Array<{ id: DesignSection; code: string; label: string; icon: typeof ImageIcon }> = [
    { id: 'background', code: 'A', label: 'Background', icon: ImageIcon },
    { id: 'logo', code: 'B', label: 'Brand Logo', icon: Award },
    { id: 'visualizer', code: 'C', label: 'Visualizer', icon: Waves },
    { id: 'lyrics', code: 'D', label: 'Lyrics & Title', icon: FileText },
    { id: 'effects', code: 'E', label: 'Effects', icon: Sparkles },
  ];

  return (
    <div className="rounded-xl bg-[#0D1322] border border-white/[0.08] flex flex-col">
      {/* Quick-Pick Templates Strip */}
      <div className="px-3.5 sm:px-4 py-3 border-b border-white/[0.08] bg-[#090E1B] rounded-t-xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-white">Ready-Made Looks</span>
          </div>
          <button
            type="button"
            onClick={() => setShowTemplatesDrawer((v) => !v)}
            className="text-[11px] font-medium text-amber-400 hover:text-amber-300 py-1"
          >
            {showTemplatesDrawer ? 'Hide All Templates' : `Choose Template (${STUDIO_TEMPLATES.length})`}
          </button>
        </div>

        {showTemplatesDrawer && (
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {STUDIO_TEMPLATES.map((tpl) => {
              const active = project.activeTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplateInline(tpl)}
                  className={`rounded-lg overflow-hidden border text-left transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-400/10'
                      : 'border-white/[0.08] bg-[#0D1322] hover:border-white/20'
                  }`}
                >
                  <div className="aspect-video bg-black overflow-hidden relative">
                    {tpl.previewImage ? (
                      <img
                        src={tpl.previewImage}
                        alt={tpl.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-end justify-center gap-1 p-2"
                        style={{
                          background: `linear-gradient(135deg, ${tpl.themeColors?.[0] ?? '#0B1120'}, ${tpl.themeColors?.[1] ?? '#1E293B'})`,
                        }}
                      >
                        {[38, 66, 52, 82, 46, 70, 34].map((h, i) => (
                          <span
                            key={i}
                            className="w-1.5 rounded-t opacity-90"
                            style={{
                              height: `${h}%`,
                              backgroundColor: tpl.themeColors?.[2] ?? tpl.visualizer.primaryColor,
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-[11px] font-semibold text-white truncate">{tpl.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {tpl.category === 'STATIC' ? 'Static' : 'Animated'} · {tpl.visualizer.type}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* A-E Navigation Pills */}
      <div className="flex sm:grid sm:grid-cols-5 overflow-x-auto border-b border-white/[0.08] p-1.5 gap-1.5 sm:gap-1 bg-[#090E1B]">
        {sections.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`shrink-0 sm:shrink flex items-center justify-center gap-1.5 py-2 px-3 sm:px-1.5 min-h-[38px] rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-amber-400/15 text-amber-300 border border-amber-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:truncate">{item.code}. {item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section Body */}
      <div className="p-3.5 sm:p-5 space-y-4 xl:overflow-y-auto xl:max-h-[640px]">
        {mediaError && (
          <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {mediaError}
          </div>
        )}

        {/* A. BACKGROUND */}
        {section === 'background' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-white">A. Background Style</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pick a cover image, looping video, smooth gradient, or solid color.
              </p>
            </div>

            <div className="grid grid-cols-2 xs:grid-cols-4 gap-1.5">
              {(['image', 'gradient', 'solid', 'video'] as BackgroundMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      background: { ...p.background, mode },
                    }))
                  }
                  className={`py-2 px-2 min-h-[38px] rounded-lg text-xs font-medium capitalize border ${
                    project.background.mode === mode
                      ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                      : 'bg-[#080C17] text-slate-300 border-white/[0.08]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {project.background.mode === 'image' && (
              <div className="space-y-2">
                <input
                  ref={bgImgInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleBgImageUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => bgImgInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
                >
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  Upload Background Photo (PNG / JPG / WebP)
                </button>
                {project.background.imageName && (
                  <p className="text-[11px] text-slate-400 truncate">
                    Selected: {project.background.imageName}
                  </p>
                )}
              </div>
            )}

            {project.background.mode === 'video' && (
              <div className="space-y-2">
                <input
                  ref={bgVidInputRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    handleBgVideoUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => bgVidInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
                >
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  Upload Background Video (MP4 / WebM)
                </button>
                {project.background.videoName && (
                  <p className="text-[11px] text-slate-400 truncate">
                    Selected: {project.background.videoName}
                  </p>
                )}
              </div>
            )}

            {(project.background.mode === 'gradient' || project.background.mode === 'solid') && (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-400 block">Primary Color</span>
                  <input
                    type="color"
                    value={project.background.color1}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        background: { ...p.background, color1: e.target.value },
                      }))
                    }
                    className="w-full h-9 rounded-md bg-[#080C17] border border-white/[0.1]"
                  />
                </label>
                {project.background.mode === 'gradient' && (
                  <>
                    <label className="space-y-1 text-xs">
                      <span className="text-slate-400 block">Secondary Color</span>
                      <input
                        type="color"
                        value={project.background.color2}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            background: { ...p.background, color2: e.target.value },
                          }))
                        }
                        className="w-full h-9 rounded-md bg-[#080C17] border border-white/[0.1]"
                      />
                    </label>
                    <label className="space-y-1 text-xs col-span-2">
                      <span className="text-slate-400 flex items-center justify-between">
                        <span>3rd Gradient Color (Optional)</span>
                        {project.background.color3 && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateProject((p) => ({
                                ...p,
                                background: { ...p.background, color3: undefined },
                              }))
                            }
                            className="text-[11px] text-amber-400 hover:underline"
                          >
                            Use 2-Color
                          </button>
                        )}
                      </span>
                      <input
                        type="color"
                        value={project.background.color3 ?? project.background.color2}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            background: { ...p.background, color3: e.target.value },
                          }))
                        }
                        className="w-full h-9 rounded-md bg-[#080C17] border border-white/[0.1]"
                      />
                    </label>
                    <div className="col-span-2 space-y-1.5 pt-1">
                      <span className="text-[11px] text-slate-400 block">One-Click Color Palettes</span>
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_PALETTE_PRESETS.map((pal) => (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() =>
                              onUpdateProject((p) => ({
                                ...p,
                                background: {
                                  ...p.background,
                                  mode: 'gradient',
                                  color1: pal.color1,
                                  color2: pal.color2,
                                  color3: pal.color3,
                                },
                                effects: { ...p.effects, fxColor: pal.accent, particleColor: pal.accent },
                                textOverlay: { ...p.textOverlay, accentColor: pal.accent },
                              }))
                            }
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] hover:border-amber-400/50 text-[10px] text-slate-300"
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ background: `linear-gradient(135deg, ${pal.color1}, ${pal.accent})` }}
                            />
                            {pal.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <label className="block space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Background Dimming (helps text stay readable)</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(project.background.dimOverlay * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={project.background.dimOverlay}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    background: { ...p.background, dimOverlay: Number(e.target.value) },
                  }))
                }
                className="studio-range w-full"
              />
            </label>

            {/* Collapsible Advanced Background Settings */}
            {(project.background.mode === 'image' || project.background.mode === 'video') && (
              <div className="rounded-lg bg-[#080C17] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowBgAdvanced((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-left text-slate-300 hover:text-white"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">Advanced Settings (Image Fit & Crop)</span>
                  </span>
                  {showBgAdvanced ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
                </button>
                {showBgAdvanced && (
                  <div className="p-3 pt-1 border-t border-white/[0.06] space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['cover', 'contain', 'fill'] as BackgroundFit[]).map((fit) => (
                        <button
                          key={fit}
                          type="button"
                          onClick={() =>
                            onUpdateProject((p) => ({
                              ...p,
                              background: { ...p.background, fit },
                            }))
                          }
                          className={`py-1.5 rounded-lg text-xs capitalize border ${
                            project.background.fit === fit
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : 'bg-[#0D1322] text-slate-400 border-white/[0.08]'
                          }`}
                        >
                          {fit}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="text-slate-400">Crop X ({project.background.cropX}%)</span>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={project.background.cropX}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              background: { ...p.background, cropX: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Crop Y ({project.background.cropY}%)</span>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={project.background.cropY}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              background: { ...p.background, cropY: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* B. BRAND LOGO */}
        {section === 'logo' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-white">B. Brand Logo</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Add your studio or channel watermark (optional).
                </p>
              </div>
              {project.logo.dataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onSaveMediaFile?.('logo', null);
                    onUpdateProject((p) => ({
                      ...p,
                      logo: { ...p.logo, dataUrl: null, fileName: null },
                    }));
                  }}
                  className="text-xs text-rose-300 hover:text-rose-200"
                >
                  Remove Logo
                </button>
              )}
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleLogoUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
            >
              <Upload className="h-3.5 w-3.5 text-amber-400" />
              {project.logo.fileName ? `Replace (${project.logo.fileName})` : 'Upload Logo (PNG / JPG / WebP)'}
            </button>

            <div className="space-y-1.5">
              <span className="text-xs text-slate-400 block">Logo Position</span>
              <div className="grid grid-cols-2 xs:grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'top-left', label: 'Top Left' },
                    { id: 'top-right', label: 'Top Right' },
                    { id: 'center', label: 'Center' },
                    { id: 'bottom-left', label: 'Bottom Left' },
                    { id: 'bottom-right', label: 'Bottom Right' },
                  ] as Array<{ id: LogoPlacement; label: string }>
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, placement: pos.id },
                      }))
                    }
                    className={`py-2 px-2 min-h-[36px] rounded-lg text-[11px] font-medium border ${
                      project.logo.placement === pos.id
                        ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                        : 'bg-[#080C17] text-slate-300 border-white/[0.08]'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Size ({project.logo.size}%)</span>
                <input
                  type="range"
                  min={5}
                  max={40}
                  value={project.logo.size}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      logo: { ...p.logo, size: Number(e.target.value) },
                    }))
                  }
                  className="studio-range w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Opacity ({Math.round(project.logo.opacity * 100)}%)</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={project.logo.opacity}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      logo: { ...p.logo, opacity: Number(e.target.value) },
                    }))
                  }
                  className="studio-range w-full"
                />
              </label>
            </div>

            {/* @username Watermark Overlay */}
            <div className="pt-3 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-white">@Username Watermark</h4>
                  <p className="text-[11px] text-slate-400">
                    Optional channel handle shown on video & Reels export.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => ({
                      ...p,
                      watermark: {
                        enabled: !(p.watermark?.enabled ?? false),
                        username: p.watermark?.username ?? '',
                        placement: p.watermark?.placement ?? 'bottom-right',
                        opacity: p.watermark?.opacity ?? 0.85,
                        scale: p.watermark?.scale ?? 1,
                      },
                    }))
                  }
                  className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                    project.watermark?.enabled
                      ? 'bg-amber-400/15 text-amber-300 border-amber-500/40'
                      : 'bg-white/[0.04] text-slate-400 border-white/[0.08]'
                  }`}
                >
                  {project.watermark?.enabled ? 'On' : 'Off'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400 block">Handle / Channel Name</span>
                  <input
                    type="text"
                    value={project.watermark?.username ?? ''}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        watermark: {
                          enabled: Boolean(e.target.value.trim()) ? true : (p.watermark?.enabled ?? false),
                          username: sanitizeText(e.target.value, 50),
                          placement: p.watermark?.placement ?? 'bottom-right',
                          opacity: p.watermark?.opacity ?? 0.85,
                          scale: p.watermark?.scale ?? 1,
                        },
                      }))
                    }
                    placeholder="@yourchannel"
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400 block">Position</span>
                  <select
                    value={project.watermark?.placement ?? 'bottom-right'}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        watermark: {
                          enabled: p.watermark?.enabled ?? false,
                          username: p.watermark?.username ?? '',
                          placement: e.target.value as LogoPlacement,
                          opacity: p.watermark?.opacity ?? 0.85,
                          scale: p.watermark?.scale ?? 1,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="top-left">Top Left</option>
                    <option value="center">Center</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* C. AUDIO VISUALIZER */}
        {section === 'visualizer' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-white">C. Audio Visualizer</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Music-reactive bars, waves, or rings synced to the beat.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((p) => ({
                    ...p,
                    visualizer: { ...p.visualizer, enabled: !p.visualizer.enabled },
                  }))
                }
                className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                  project.visualizer.enabled
                    ? 'bg-amber-400/15 text-amber-300 border-amber-500/40'
                    : 'bg-white/[0.04] text-slate-400 border-white/[0.08]'
                }`}
              >
                {project.visualizer.enabled ? 'On' : 'Off'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {VISUALIZERS.map((vis) => {
                const active = project.visualizer.type === vis.id;
                return (
                  <button
                    key={vis.id}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        visualizer: { ...p.visualizer, type: vis.id, enabled: true },
                      }))
                    }
                    className={`px-3 py-2 rounded-lg text-xs font-medium text-left border transition-colors ${
                      active
                        ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                        : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-amber-500/40'
                    }`}
                  >
                    {vis.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400 block">Primary Color</span>
                <input
                  type="color"
                  value={project.visualizer.primaryColor}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      visualizer: { ...p.visualizer, primaryColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-md bg-[#080C17] border border-white/[0.1] cursor-pointer"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400 block">Accent Color</span>
                <input
                  type="color"
                  value={project.visualizer.secondaryColor}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      visualizer: { ...p.visualizer, secondaryColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-md bg-[#080C17] border border-white/[0.1] cursor-pointer"
                />
              </label>
            </div>

            {/* Collapsible Advanced Visualizer Settings */}
            <div className="rounded-lg bg-[#080C17] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShowVisAdvanced((v) => !v)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-left text-slate-300 hover:text-white"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">Advanced Settings (Sensitivity, Position, Scale)</span>
                </span>
                {showVisAdvanced ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
              </button>
              {showVisAdvanced && (
                <div className="p-3 pt-2 border-t border-white/[0.06] space-y-3">
                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Reactivity Sensitivity</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {project.visualizer.sensitivity.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.4}
                      step={0.05}
                      value={project.visualizer.sensitivity}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          visualizer: { ...p.visualizer, sensitivity: Number(e.target.value) },
                        }))
                      }
                      className="studio-range w-full"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Vertical Position</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {project.visualizer.positionY}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={88}
                      step={1}
                      value={project.visualizer.positionY}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          visualizer: { ...p.visualizer, positionY: Number(e.target.value) },
                        }))
                      }
                      className="studio-range w-full"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Scale & Bar Density</span>
                      <span className="font-mono tabular-nums text-slate-200">
                        {Math.round(project.visualizer.scale * 100)}% · {project.visualizer.barCount} bars
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="range"
                        min={0.5}
                        max={1.6}
                        step={0.05}
                        value={project.visualizer.scale}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            visualizer: { ...p.visualizer, scale: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                      <input
                        type="range"
                        min={24}
                        max={96}
                        step={4}
                        value={project.visualizer.barCount}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            visualizer: { ...p.visualizer, barCount: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </div>
                  </label>
                </div>
              )}
            </div>
          </div>
        )}

        {/* D. LYRICS / SUBTITLES & TITLE */}
        {section === 'lyrics' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-white">D. Song Title & Lyrics</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Enter your song details and upload an .SRT / .LRC file or type lyric lines.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">Song Title</span>
                <input
                  type="text"
                  value={project.textOverlay.title}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      textOverlay: { ...p.textOverlay, title: sanitizeText(e.target.value, 120) },
                    }))
                  }
                  placeholder="Enter song title"
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">Singer / Artist</span>
                <input
                  type="text"
                  value={project.textOverlay.artist}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      textOverlay: { ...p.textOverlay, artist: sanitizeText(e.target.value, 120) },
                    }))
                  }
                  placeholder="Artist name"
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            {/* SRT / LRC Import & Quick Cue Adder */}
            <div className="pt-2 border-t border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  ref={srtInputRef}
                  type="file"
                  accept=".srt,.lrc,.txt"
                  className="hidden"
                  onChange={(e) => {
                    void handleSrtUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => srtInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Lyrics (.SRT / .LRC)
                </button>
                {project.captions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportSrt}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08] whitespace-nowrap"
                  >
                    Download .SRT
                  </button>
                )}
              </div>

              {srtStatus && <p className="text-xs text-amber-300">{srtStatus}</p>}

              <div className="flex flex-wrap xs:flex-nowrap gap-2">
                <input
                  type="text"
                  value={newLyricText}
                  onChange={(e) => setNewLyricText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCaption();
                  }}
                  placeholder={`Type lyric line at ${formatTime(currentTimelineTime, true)}...`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCaption}
                  className="w-full xs:w-auto inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 text-amber-400" />
                  Add Line
                </button>
              </div>

              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {project.captions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    No lyric lines added yet. Upload an .srt/.lrc file or type a line above.
                  </p>
                ) : (
                  project.captions.map((cue) => (
                    <div
                      key={cue.id}
                      className="p-2.5 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={cue.startTime}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value));
                              onUpdateProject((p) => ({
                                ...p,
                                captions: p.captions.map((c) =>
                                  c.id === cue.id
                                    ? { ...c, startTime: val, endTime: Math.max(val + 0.5, c.endTime) }
                                    : c,
                                ),
                              }));
                            }}
                            className="w-16 px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                            aria-label="Cue start seconds"
                          />
                          <span className="text-slate-500">→</span>
                          <input
                            type="number"
                            step="0.1"
                            min={cue.startTime + 0.2}
                            value={cue.endTime}
                            onChange={(e) => {
                              const val = Math.max(cue.startTime + 0.2, Number(e.target.value));
                              onUpdateProject((p) => ({
                                ...p,
                                captions: p.captions.map((c) =>
                                  c.id === cue.id ? { ...c, endTime: val } : c,
                                ),
                              }));
                            }}
                            className="w-16 px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                            aria-label="Cue end seconds"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateProject((p) => ({
                                ...p,
                                captions: p.captions.map((c) =>
                                  c.id === cue.id
                                    ? {
                                        ...c,
                                        startTime: Math.round(currentTimelineTime * 10) / 10,
                                        endTime: Math.max(
                                          Math.round(currentTimelineTime * 10) / 10 + 2,
                                          c.endTime,
                                        ),
                                      }
                                    : c,
                                ),
                              }))
                            }
                            className="px-1.5 py-1 rounded bg-white/[0.05] hover:bg-amber-400/20 text-amber-300"
                            title="Set start time to current playhead"
                          >
                            Sync Now
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject((p) => ({
                              ...p,
                              captions: p.captions.filter((c) => c.id !== cue.id),
                            }))
                          }
                          aria-label="Delete caption cue"
                          className="text-slate-500 hover:text-rose-400 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={cue.text}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            captions: p.captions.map((c) =>
                              c.id === cue.id
                                ? { ...c, text: sanitizeMultilineText(e.target.value, 240) }
                                : c,
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-[#0D1322] border border-white/[0.08] text-xs text-slate-100"
                      />
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Collapsible Advanced Typography & Extra Fields */}
            <div className="rounded-lg bg-[#080C17] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShowLyricsAdvanced((v) => !v)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-left text-slate-300 hover:text-white"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">Advanced Settings (Album, Subtitle, Font &amp; Animation)</span>
                </span>
                {showLyricsAdvanced ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
              </button>
              {showLyricsAdvanced && (
                <div className="p-3 pt-2 border-t border-white/[0.06] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">Album Name</span>
                      <input
                        type="text"
                        value={project.textOverlay.album}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, album: sanitizeText(e.target.value, 120) },
                          }))
                        }
                        placeholder="Album title"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">Subtitle / Kicker</span>
                      <input
                        type="text"
                        value={project.textOverlay.subtitle}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, subtitle: sanitizeText(e.target.value, 140) },
                          }))
                        }
                        placeholder="Official Visualizer"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">Custom Text</span>
                      <input
                        type="text"
                        value={project.textOverlay.customText}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, customText: sanitizeText(e.target.value, 200) },
                          }))
                        }
                        placeholder="Label / Year"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Font Family</span>
                      <select
                        value={project.textOverlay.fontFamily}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: {
                              ...p.textOverlay,
                              fontFamily: e.target.value as StudioProject['textOverlay']['fontFamily'],
                            },
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      >
                        <option value="Outfit">Outfit (Display)</option>
                        <option value="Noto Sans Devanagari">Noto Sans Devanagari (हिंदी)</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="JetBrains Mono">JetBrains Mono</option>
                        <option value="Georgia">Georgia Serif</option>
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400 block">Text Animation</span>
                      <select
                        value={project.textOverlay.animation}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, animation: e.target.value as TextAnimation },
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      >
                        <option value="none">Static</option>
                        <option value="fade">Fade In</option>
                        <option value="slide">Slide Up</option>
                        <option value="pulse">Beat Pulse</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {(['top', 'center', 'bottom'] as TextPosition[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, position: pos },
                          }))
                        }
                        className={`py-1.5 rounded-lg capitalize border ${
                          project.textOverlay.position === pos
                            ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                            : 'bg-[#0D1322] text-slate-300 border-white/[0.08]'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Text Color</span>
                      <input
                        type="color"
                        value={project.textOverlay.color}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, color: e.target.value },
                          }))
                        }
                        className="w-full h-9 rounded-md bg-[#0D1322] border border-white/[0.1]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">
                        Text Size ({Math.round(project.textOverlay.size * 100)}%)
                      </span>
                      <input
                        type="range"
                        min={0.6}
                        max={1.7}
                        step={0.05}
                        value={project.textOverlay.size}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            textOverlay: { ...p.textOverlay, size: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full mt-2.5"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* E. MOTION EFFECTS */}
        {section === 'effects' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-white">E. Motion Effects</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pick a clean motion preset, or open Advanced Settings to toggle individual effects.
              </p>
            </div>

            <div className="grid grid-cols-1 xs:grid-cols-3 gap-2">
              {(
                [
                  { id: 'minimal', label: 'Minimal', sub: 'Fastest render' },
                  { id: 'balanced', label: 'Balanced', sub: 'Glow + Zoom' },
                  { id: 'dynamic', label: 'Dynamic', sub: 'All stage FX' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyEffectPreset(preset.id)}
                  className="p-2.5 rounded-lg bg-[#080C17] border border-white/[0.08] hover:border-amber-500/40 text-left transition-colors"
                >
                  <p className="text-xs font-semibold text-white">{preset.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{preset.sub}</p>
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Effects Strength</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {Math.round(project.effects.intensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.5}
                step={0.05}
                value={project.effects.intensity}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    effects: { ...p.effects, intensity: Number(e.target.value) },
                  }))
                }
                className="studio-range w-full"
              />
            </label>

            {/* Collapsible Advanced Lighting, Color Grading, Motion & Particle Controls */}
            <div className="rounded-lg bg-[#080C17] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShowEffectsAdvanced((v) => !v)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-left text-slate-300 hover:text-white"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">Advanced Settings (Lighting, Color Grading & Motion)</span>
                </span>
                {showEffectsAdvanced ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
              </button>
              {showEffectsAdvanced && (
                <div className="p-3 pt-2.5 border-t border-white/[0.06] space-y-4">
                  {/* Lighting & Particle Toggles */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      Lighting, Atmosphere & Motion Toggles
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {EFFECT_TOGGLES.map((fx) => {
                        const enabled = Boolean(project.effects[fx.key]);
                        return (
                          <button
                            key={fx.key}
                            type="button"
                            onClick={() =>
                              onUpdateProject((p) => ({
                                ...p,
                                effects: { ...p.effects, [fx.key]: !p.effects[fx.key] },
                              }))
                            }
                            className={`px-2 py-1.5 rounded-lg text-[11px] text-left border transition-colors truncate ${
                              enabled
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                : 'bg-[#0D1322] text-slate-400 border-white/[0.08] hover:text-slate-200'
                            }`}
                          >
                            {fx.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Image Motion & Color Grade */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Image / Background Motion</span>
                      <select
                        value={project.effects.imageMotion ?? (project.effects.smoothZoom ? 'ken-burns' : 'none')}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: {
                              ...p.effects,
                              imageMotion: e.target.value as ImageMotionType,
                            },
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      >
                        {IMAGE_MOTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400 block">Color Grading Preset</span>
                      <select
                        value={project.effects.colorGrade ?? 'none'}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: {
                              ...p.effects,
                              colorGrade: e.target.value as ColorGradePreset,
                            },
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0D1322] border border-white/[0.1] text-slate-100"
                      >
                        {COLOR_GRADES.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* FX Color, Speed, Opacity & Vignette */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Lighting Tint Color</span>
                      <input
                        type="color"
                        value={project.effects.fxColor ?? '#F59E0B'}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, fxColor: e.target.value },
                          }))
                        }
                        className="w-full h-8 rounded-md bg-[#0D1322] border border-white/[0.1]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Motion Speed</span>
                        <span className="font-mono text-slate-200">{(project.effects.fxSpeed ?? 1).toFixed(1)}×</span>
                      </span>
                      <input
                        type="range"
                        min={0.3}
                        max={2.5}
                        step={0.1}
                        value={project.effects.fxSpeed ?? 1}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, fxSpeed: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Effect Opacity</span>
                        <span className="font-mono text-slate-200">{Math.round((project.effects.fxOpacity ?? 0.85) * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={project.effects.fxOpacity ?? 0.85}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, fxOpacity: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Vignette</span>
                        <span className="font-mono text-slate-200">{Math.round((project.effects.vignette ?? 0) * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.05}
                        value={project.effects.vignette ?? 0}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, vignette: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                  </div>

                  {/* Image Adjustments: Brightness, Contrast, Saturation, Blur */}
                  <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-white/[0.06]">
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Brightness</span>
                        <span className="font-mono text-slate-200">{Math.round((project.effects.brightness ?? 1) * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.5}
                        max={1.5}
                        step={0.05}
                        value={project.effects.brightness ?? 1}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, brightness: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Contrast</span>
                        <span className="font-mono text-slate-200">{Math.round((project.effects.contrast ?? 1) * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.6}
                        max={1.6}
                        step={0.05}
                        value={project.effects.contrast ?? 1}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, contrast: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Saturation</span>
                        <span className="font-mono text-slate-200">{Math.round((project.effects.saturation ?? 1) * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={project.effects.saturation ?? 1}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, saturation: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 flex justify-between">
                        <span>Background Blur</span>
                        <span className="font-mono text-slate-200">{(project.effects.blur ?? 0).toFixed(1)}px</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={0.5}
                        value={project.effects.blur ?? 0}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            effects: { ...p.effects, blur: Number(e.target.value) },
                          }))
                        }
                        className="studio-range w-full"
                      />
                    </label>
                  </div>

                  {/* Instagram 2026 Fine Color, Lighting & Particle Controls */}
                  <div className="space-y-3 pt-2 border-t border-white/[0.06] text-xs">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      Lighting Direction, Particles &amp; Fine Color
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="text-slate-400 block">Particle Color</span>
                        <input
                          type="color"
                          value={project.effects.particleColor ?? project.effects.fxColor ?? '#F59E0B'}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, particleColor: e.target.value },
                            }))
                          }
                          className="w-full h-8 rounded-md bg-[#0D1322] border border-white/[0.1]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Light Angle</span>
                          <span className="font-mono text-slate-200">{Math.round(project.effects.lightAngle ?? 90)}°</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={5}
                          value={project.effects.lightAngle ?? 90}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, lightAngle: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Particle Density</span>
                          <span className="font-mono text-slate-200">{(project.effects.particleDensity ?? 1).toFixed(1)}×</span>
                        </span>
                        <input
                          type="range"
                          min={0.2}
                          max={2}
                          step={0.1}
                          value={project.effects.particleDensity ?? 1}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, particleDensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Glow Intensity</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.glowIntensity ?? 1) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.05}
                          value={project.effects.glowIntensity ?? 1}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, glowIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Hue Shift</span>
                          <span className="font-mono text-slate-200">{Math.round(project.effects.hueShift ?? 0)}°</span>
                        </span>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={5}
                          value={project.effects.hueShift ?? 0}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, hueShift: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Temperature</span>
                          <span className="font-mono text-slate-200">{Math.round(project.effects.temperature ?? 0)}</span>
                        </span>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={5}
                          value={project.effects.temperature ?? 0}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, temperature: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Shadows</span>
                          <span className="font-mono text-slate-200">{Math.round(project.effects.shadows ?? 0)}</span>
                        </span>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={5}
                          value={project.effects.shadows ?? 0}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, shadows: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Highlights</span>
                          <span className="font-mono text-slate-200">{Math.round(project.effects.highlights ?? 0)}</span>
                        </span>
                        <input
                          type="range"
                          min={-100}
                          max={100}
                          step={5}
                          value={project.effects.highlights ?? 0}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, highlights: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Bloom Intensity</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.bloomIntensity ?? 1) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.05}
                          value={project.effects.bloomIntensity ?? 1}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, bloomIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>RGB Split</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.rgbSplitIntensity ?? 0.3) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={project.effects.rgbSplitIntensity ?? 0.3}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, rgbSplitIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Film Grain</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.filmGrainIntensity ?? 0.35) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={project.effects.filmGrainIntensity ?? 0.35}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, filmGrainIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Camera Shake</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.cameraShakeIntensity ?? 0.3) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={project.effects.cameraShakeIntensity ?? 0.3}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, cameraShakeIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>Motion Blur</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.motionBlurIntensity ?? 0.35) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={project.effects.motionBlurIntensity ?? 0.35}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, motionBlurIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 flex justify-between">
                          <span>3D Parallax</span>
                          <span className="font-mono text-slate-200">{Math.round((project.effects.parallaxIntensity ?? 0.45) * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={project.effects.parallaxIntensity ?? 0.45}
                          onChange={(e) =>
                            onUpdateProject((p) => ({
                              ...p,
                              effects: { ...p.effects, parallaxIntensity: Number(e.target.value) },
                            }))
                          }
                          className="studio-range w-full"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
