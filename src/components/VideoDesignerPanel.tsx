import { useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Waves,
} from 'lucide-react';
import type {
  BackgroundFit,
  BackgroundMode,
  CaptionCue,
  EffectsConfig,
  LogoPlacement,
  StudioProject,
  TextAnimation,
  TextPosition,
  VisualizerType,
} from '../types/studio';
import {
  parseLrcOrTimedLyrics,
  parseSrtContent,
  serializeToSrt,
  formatTime,
} from '../utils/srt';
import {
  FILE_LIMITS,
  sanitizeMultilineText,
  sanitizeText,
  validateImageFile,
  validateVideoBgFile,
} from '../utils/security';

interface VideoDesignerPanelProps {
  project: StudioProject;
  currentTimelineTime: number;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
}

type DesignerTab = 'visuals' | 'media' | 'text' | 'lyrics';

const VISUALIZERS: Array<{ id: VisualizerType; label: string }> = [
  { id: 'equalizer', label: 'Equalizer Bars' },
  { id: 'waveform', label: 'Audio Waveform' },
  { id: 'circular', label: 'Circular Spectrum' },
  { id: 'spectrum', label: 'Frequency Spectrum' },
  { id: 'pulse', label: 'Audio Pulse' },
  { id: 'rings', label: 'Animated Rings' },
];

const EFFECT_TOGGLES: Array<{ key: keyof Omit<EffectsConfig, 'intensity'>; label: string }> = [
  { key: 'glow', label: 'Glow' },
  { key: 'particles', label: 'Particles' },
  { key: 'lightRays', label: 'Light Rays' },
  { key: 'musicBars', label: 'Music Bars' },
  { key: 'movingBg', label: 'Moving Background' },
  { key: 'smoothZoom', label: 'Smooth Zoom' },
  { key: 'gradientAnimation', label: 'Gradient Animation' },
  { key: 'soundReactive', label: 'Sound Reactive FX' },
];

export function VideoDesignerPanel({
  project,
  currentTimelineTime,
  onUpdateProject,
}: VideoDesignerPanelProps) {
  const [tab, setTab] = useState<DesignerTab>('visuals');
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

  return (
    <div className="rounded-xl bg-[#0D1322] border border-white/[0.08] flex flex-col h-full">
      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-white/[0.08] p-1.5 gap-1 bg-[#090E1B] rounded-t-xl">
        {(
          [
            { id: 'visuals', label: 'Visualizer', icon: Waves },
            { id: 'media', label: 'Media & Logo', icon: ImageIcon },
            { id: 'text', label: 'Title & Font', icon: Type },
            { id: 'lyrics', label: 'Lyrics / SRT', icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-amber-400/15 text-amber-300 border border-amber-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4 space-y-5 overflow-y-auto max-h-[620px]">
        {tab === 'visuals' && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Audio Visualizer</span>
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
                {project.visualizer.enabled ? 'Enabled' : 'Disabled'}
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
                <span className="text-slate-400 block">Secondary Color</span>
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

            <div className="space-y-3">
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

            <div className="pt-2 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs font-semibold text-white">Reactive Visual Effects</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {EFFECT_TOGGLES.map((fx) => {
                  const enabled = project.effects[fx.key];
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
                      className={`px-2.5 py-2 rounded-lg text-xs text-left border transition-colors ${
                        enabled
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                          : 'bg-[#080C17] text-slate-400 border-white/[0.08] hover:text-slate-200'
                      }`}
                    >
                      {fx.label}
                    </button>
                  );
                })}
              </div>

              <label className="block space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Effects Intensity</span>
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
            </div>
          </>
        )}

        {tab === 'media' && (
          <>
            {mediaError && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {mediaError}
              </div>
            )}

            {/* Background Mode */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-xs font-semibold text-white">Background Layer</span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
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
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium capitalize border ${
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
                <div className="space-y-2.5">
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
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
                  >
                    <Upload className="h-3.5 w-3.5 text-amber-400" />
                    Upload Background Photo (PNG / JPG / WebP)
                  </button>
                  {project.background.imageName && (
                    <p className="text-[11px] text-slate-400 truncate">
                      Active: {project.background.imageName}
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
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
                  >
                    <Upload className="h-3.5 w-3.5 text-amber-400" />
                    Upload Background Video (MP4 / WebM)
                  </button>
                  {project.background.videoName && (
                    <p className="text-[11px] text-slate-400 truncate">
                      Active: {project.background.videoName}
                    </p>
                  )}
                </div>
              )}

              {(project.background.mode === 'gradient' || project.background.mode === 'solid') && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-400 block">Color 1</span>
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
                    <label className="space-y-1 text-xs">
                      <span className="text-slate-400 block">Color 2</span>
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
                  )}
                </div>
              )}

              {(project.background.mode === 'image' || project.background.mode === 'video') && (
                <div className="space-y-2.5">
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
                            : 'bg-[#080C17] text-slate-400 border-white/[0.08]'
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

              <label className="block space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Backdrop Dim Scrim</span>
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
            </div>

            {/* Logo Controls */}
            <div className="pt-3 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Studio / Label Logo</span>
                {project.logo.dataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        logo: { ...p.logo, dataUrl: null, fileName: null },
                      }))
                    }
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
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]"
              >
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                {project.logo.fileName ? `Replace (${project.logo.fileName})` : 'Upload Logo (PNG / JPG / WebP)'}
              </button>

              <div className="space-y-1.5">
                <span className="text-xs text-slate-400 block">Placement</span>
                <div className="grid grid-cols-3 gap-1.5">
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
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border ${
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
            </div>
          </>
        )}

        {tab === 'text' && (
          <div className="space-y-3">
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

            <div className="grid grid-cols-2 gap-2.5">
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
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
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
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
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
                  placeholder="Label / Release year"
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100 focus:border-amber-400 focus:outline-none"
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
                  className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
                >
                  <option value="Outfit">Outfit (Display)</option>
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
                  className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-slate-100"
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
                      : 'bg-[#080C17] text-slate-300 border-white/[0.08]'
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
                  className="w-full h-9 rounded-md bg-[#080C17] border border-white/[0.1]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 block">Text Size ({Math.round(project.textOverlay.size * 100)}%)</span>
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

        {tab === 'lyrics' && (
          <div className="space-y-4">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-400 text-slate-950 hover:bg-amber-300 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Import SRT / LRC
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

            {srtStatus && (
              <p className="text-xs text-amber-300">{srtStatus}</p>
            )}

            {/* Add new cue at current timeline playhead */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newLyricText}
                onChange={(e) => setNewLyricText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCaption();
                }}
                placeholder={`Add lyric at ${formatTime(currentTimelineTime, true)}...`}
                className="flex-1 px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCaption}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 text-amber-400" />
                Add Cue
              </button>
            </div>

            {/* Caption Cues List */}
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {project.captions.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No lyric cues added yet. Import an .srt file or add a caption line above.
                </p>
              ) : (
                project.captions.map((cue) => (
                  <div
                    key={cue.id}
                    className="p-2.5 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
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
        )}
      </div>
    </div>
  );
}
