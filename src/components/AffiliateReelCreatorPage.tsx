import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Film,
  FolderKanban,
  GripVertical,
  ImagePlus,
  Layers,
  Link2,
  Music2,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MAX_AFFILIATE_PHOTOS,
  type AffiliateBusinessTemplate,
  type AffiliateDiscountAnimation,
  type AffiliateEffectsConfig,
  type AffiliateFeatureAnimation,
  type AffiliateFeatureItem,
  type AffiliateFeaturePlacement,
  type AffiliateHookStyle,
  type AffiliateIconCategory,
  type AffiliatePriceAnimation,
  type AffiliateProductPhoto,
  type AiMetadataDraft,
  type BackgroundFit,
  type BgMusicConfig,
  type CartoonDanceConfig,
  type EffectLevel,
  type ExportLifecycleStatus,
  type ExportedVideoResult,
  type LibrarySong,
  type LogoPlacement,
  type ProductSlideMotion,
  type SfxConfig,
  type SlideTransitionId,
  type StudioProject,
  type TextSlideAnimationId,
  type VideoEffectIntensity,
  type VideoEffectPresetId,
} from '../types/studio';
import { EFFECT_LEVEL_PROFILES } from '../utils/cinematicEngine';
import { COMMERCIAL_PROMO_COPY_PRESETS } from '../utils/hookEngine';
import {
  AFFILIATE_CTA_PRESETS,
  AFFILIATE_ICON_CATEGORIES,
  AFFILIATE_ICON_LIBRARY,
  applyAffiliateTemplatePreservingDetails,
  createDefaultAffiliateEffects,
  createDefaultAffiliateScenes,
  getAffiliateTemplateById,
} from '../data/affiliateTemplates';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import { loadMusicLibrary } from '../utils/libraryStorage';
import {
  deleteCategorizedMedia,
  loadCategorizedMedia,
  saveCategorizedMedia,
} from '../utils/mediaStorage';
import { createDefaultAffiliateConfig } from '../utils/projectStorage';
import { sanitizeMultilineText, sanitizeText, validateImageFile } from '../utils/security';
import { formatTime } from '../utils/srt';
import { AffiliateTemplateGallery } from './AffiliateTemplateGallery';
import { AiAffiliateAssistantPanel } from './AiAffiliateAssistantPanel';
import { ExportPanel } from './ExportPanel';
import { StudioQuickToolsBar } from './StudioQuickToolsBar';
import type { BuiltInMusicTrack } from '../utils/builtInMusicLibrary';
import {
  DEFAULT_SHORT_FORM_DURATION_SEC,
  MAX_AFFILIATE_EXTENDED_DURATION_SEC,
  SHORT_FORM_DURATION_PRESETS,
  applyShortFormDurationToProject,
  distributeAffiliateScenes,
} from '../utils/shortFormDuration';
import type { AffiliateSceneItem, ShortFormDurationPreset } from '../types/studio';
import { PreviewStage } from './PreviewStage';

interface AffiliateReelCreatorPageProps {
  project: StudioProject;
  audioEngine: AudioStudioEngine;
  hasAudioBuffer: boolean;
  timelineTimeSec: number;
  isPlaying: boolean;
  defaultLowMemory: boolean;
  onStartNewAffiliate: () => void;
  onUploadAudio: (file: File) => Promise<void>;
  onPlayPause: () => void;
  onStop: () => void;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onExportComplete: (res: ExportedVideoResult) => void;
  onExportLifecycleChange?: (status: ExportLifecycleStatus, message?: string) => void;
  onSendToYouTube: (res: ExportedVideoResult) => void;
  aiBackendUrl?: string;
  onSaveAiDraft?: (draft: AiMetadataDraft) => void;
  onOpenSavedProjects?: () => void;
  onOpenYouTubeUpload?: () => void;
  bgMusicBuffer?: AudioBuffer | null;
  sfxBuffer?: AudioBuffer | null;
  canUndoQuickEdit?: boolean;
  onUndoQuickEdit?: () => void;
  onPreviewCombinedAudio?: () => void;
  onUploadBgMusic?: (file: File) => Promise<void>;
  onSelectLibraryBgMusic?: (song: LibrarySong) => Promise<void>;
  onSelectBuiltInBgMusic?: (track: BuiltInMusicTrack) => Promise<void>;
  onRemoveBgMusic?: () => void;
  onUpdateBgMusicConfig?: (patch: Partial<BgMusicConfig>) => void;
  onUploadSfx?: (file: File) => Promise<void>;
  onRemoveSfx?: () => void;
  onUpdateSfxConfig?: (patch: Partial<SfxConfig>) => void;
  onUpdateMainAudioVolume?: (volume: number) => void;
  onToggleMainAudioMute?: () => void;
  onUpdateCartoonDance?: (next: CartoonDanceConfig | undefined, recordUndo?: boolean) => void;
  onUpdateVideoEffectPresets?: (
    next: { activePresets: VideoEffectPresetId[]; intensity: VideoEffectIntensity },
    recordUndo?: boolean,
  ) => void;
}

const SLIDE_MOTIONS: Array<{ id: ProductSlideMotion; label: string }> = [
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: '3d-zoom', label: '3D Zoom' },
  { id: 'float', label: 'Float' },
  { id: 'parallax', label: 'Parallax' },
  { id: 'rotate-3d', label: '3D Tilt' },
  { id: 'reveal-mask', label: 'Reveal Mask' },
  { id: 'camera-push', label: 'Camera Push' },
  { id: 'pan-left', label: 'Pan Left' },
  { id: 'pan-right', label: 'Pan Right' },
  { id: 'slide', label: 'Slide' },
  { id: 'crossfade', label: 'Crossfade' },
];

const SCENE_TRANSITIONS: Array<{ id: SlideTransitionId; label: string }> = [
  { id: 'smooth-slide', label: 'Smooth Slide' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'camera-push', label: 'Camera Push' },
  { id: 'swipe-reveal', label: 'Swipe Reveal' },
  { id: 'flash', label: 'Flash' },
  { id: 'light-leak', label: 'Light Leak' },
  { id: 'shape-wipe', label: 'Shape Wipe' },
  { id: 'mask-reveal', label: 'Mask Reveal' },
  { id: 'blur', label: 'Blur Fade' },
  { id: 'spin', label: 'Spin' },
  { id: 'cube-3d', label: '3D Cube' },
  { id: 'parallax', label: 'Parallax' },
];

const SCENE_TEXT_ANIMS: Array<{ id: TextSlideAnimationId; label: string }> = [
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'word-by-word', label: 'Word by Word' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'neon-reveal', label: 'Neon Reveal' },
  { id: 'golden-shine', label: 'Golden Shine' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'smooth-reveal', label: 'Smooth Reveal' },
];

const EFFECT_TOGGLES: Array<{ key: keyof AffiliateEffectsConfig; label: string }> = [
  { key: 'spotlight', label: 'Spotlight' },
  { key: 'zoom3d', label: '3D Zoom' },
  { key: 'floatMotion', label: 'Floating' },
  { key: 'parallax', label: 'Parallax' },
  { key: 'studioShadow', label: 'Studio Shadow' },
  { key: 'glassReflection', label: 'Glass Reflection' },
  { key: 'neonEdge', label: 'Neon Edge' },
  { key: 'goldenSweep', label: 'Golden Sweep' },
  { key: 'volumetricRays', label: 'Volumetric Rays' },
  { key: 'particleBurst', label: 'Particle Burst' },
  { key: 'liquidBg', label: 'Liquid Backdrop' },
  { key: 'revealMask', label: 'Reveal Mask' },
  { key: 'cameraPush', label: 'Camera Push' },
  { key: 'glowBloom', label: 'Glow / Bloom' },
  { key: 'featureIconReveal', label: 'Icon Reveal' },
  { key: 'collageTransition', label: 'Collage Pulse' },
];

export function AffiliateReelCreatorPage({
  project,
  audioEngine,
  hasAudioBuffer,
  timelineTimeSec,
  isPlaying,
  defaultLowMemory,
  onStartNewAffiliate,
  onUploadAudio,
  onPlayPause,
  onStop,
  onUpdateProject,
  onExportComplete,
  onExportLifecycleChange,
  onSendToYouTube,
  aiBackendUrl,
  onSaveAiDraft,
  onOpenSavedProjects,
  onOpenYouTubeUpload,
  bgMusicBuffer = null,
  sfxBuffer = null,
  canUndoQuickEdit = false,
  onUndoQuickEdit,
  onPreviewCombinedAudio,
  onUploadBgMusic,
  onSelectLibraryBgMusic,
  onSelectBuiltInBgMusic,
  onRemoveBgMusic,
  onUpdateBgMusicConfig,
  onUploadSfx,
  onRemoveSfx,
  onUpdateSfxConfig,
  onUpdateMainAudioVolume,
  onToggleMainAudioMute,
  onUpdateCartoonDance,
  onUpdateVideoEffectPresets,
}: AffiliateReelCreatorPageProps) {
  const [librarySongs, setLibrarySongs] = useState<LibrarySong[]>([]);
  const [showExport, setShowExport] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [uiMode, setUiMode] = useState<'simple' | 'advanced'>('simple');
  const [dragPhotoIdx, setDragPhotoIdx] = useState<number | null>(null);

  useEffect(() => {
    setLibrarySongs(loadMusicLibrary());
  }, []);

  const isAffiliateMode = project.mode === 'affiliate-reel';
  const config = project.affiliateConfig ?? createDefaultAffiliateConfig();
  const activeTemplate = getAffiliateTemplateById(config.templateId);
  const effects = config.effects ?? activeTemplate?.defaultEffects ?? createDefaultAffiliateEffects();
  const iconCategory: AffiliateIconCategory =
    config.featureIconCategory ?? activeTemplate?.category ?? 'General Shopping';
  const features: AffiliateFeatureItem[] = config.features ?? [];
  const scenes: AffiliateSceneItem[] =
    config.scenes && config.scenes.length > 0
      ? config.scenes
      : createDefaultAffiliateScenes(
          (project.shortFormDurationSec ??
            (config.totalDurationPreset === 150 ? 90 : config.totalDurationPreset) ??
            DEFAULT_SHORT_FORM_DURATION_SEC),
        );

  const updateConfig = (updater: (prev: typeof config) => typeof config) => {
    onUpdateProject((p) => {
      const current = p.affiliateConfig ?? createDefaultAffiliateConfig();
      return {
        ...p,
        mode: 'affiliate-reel',
        format: 'shorts',
        affiliateConfig: updater(current),
      };
    });
  };

  const handleApplyTemplate = (tpl: AffiliateBusinessTemplate) => {
    const preferredDur =
      project.shortFormDurationSec ?? config.totalDurationPreset ?? DEFAULT_SHORT_FORM_DURATION_SEC;
    updateConfig((prev) =>
      applyAffiliateTemplatePreservingDetails(prev, tpl, { preferredDurationSec: preferredDur }),
    );
    setStatusMsg(`Applied "${tpl.name}" template (${preferredDur}s duration and product details preserved).`);
  };

  const handleAddProductPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_AFFILIATE_PHOTOS - config.photos.length;
    if (remaining <= 0) {
      setStatusMsg(`Maximum ${MAX_AFFILIATE_PHOTOS} product photos allowed per reel.`);
      return;
    }

    const added: AffiliateProductPhoto[] = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setStatusMsg(check.error || 'Unsupported image file.');
        continue;
      }
      const id = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const key = await saveCategorizedMedia('product', id, file, file.name);
      const previewUrl = URL.createObjectURL(file);
      added.push({
        id,
        fileName: file.name,
        mediaKey: key,
        previewUrl,
        duration: 3,
        motion: activeTemplate?.defaultMotion ?? 'zoom-in',
        fit: 'cover',
        cropX: 0,
        cropY: 0,
        rotation: 0,
      });
    }

    if (added.length > 0) {
      updateConfig((prev) => ({
        ...prev,
        photos: [...prev.photos, ...added].slice(0, MAX_AFFILIATE_PHOTOS),
      }));
      setStatusMsg(`Added ${added.length} product photo(s) to IndexedDB.`);
    }
  };

  const handleReplacePhoto = async (photo: AffiliateProductPhoto, file: File | null) => {
    if (!file) return;
    const check = validateImageFile(file);
    if (!check.valid) {
      setStatusMsg(check.error || 'Unsupported image file.');
      return;
    }
    if (photo.previewUrl && photo.previewUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(photo.previewUrl);
      } catch {
        // ignore
      }
    }
    if (photo.mediaKey) {
      await deleteCategorizedMedia(photo.mediaKey);
    }
    const newKey = await saveCategorizedMedia('product', photo.id, file, file.name);
    const previewUrl = URL.createObjectURL(file);
    updateConfig((prev) => ({
      ...prev,
      photos: prev.photos.map((item) =>
        item.id === photo.id
          ? { ...item, fileName: file.name, mediaKey: newKey, previewUrl }
          : item,
      ),
    }));
    setStatusMsg(`Replaced photo with "${file.name}" without losing project details.`);
  };

  const handleMovePhoto = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= config.photos.length || fromIdx === toIdx) return;
    updateConfig((prev) => {
      const next = [...prev.photos];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, photos: next };
    });
  };

  const handleRemovePhoto = async (photo: AffiliateProductPhoto) => {
    if (photo.previewUrl && photo.previewUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(photo.previewUrl);
      } catch {
        // ignore
      }
    }
    if (photo.mediaKey) {
      await deleteCategorizedMedia(photo.mediaKey);
    }
    updateConfig((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p.id !== photo.id),
    }));
  };

  const handleLoadLibrarySong = async (song: LibrarySong) => {
    const rec = await loadCategorizedMedia(song.mediaKey);
    if (!rec?.blob) {
      setStatusMsg('Song not found in local IndexedDB.');
      return;
    }
    const file = new File([rec.blob], song.fileName, { type: song.mimeType || 'audio/mpeg' });
    await onUploadAudio(file);
    setStatusMsg(`Loaded "${song.name}" from Music Library.`);
  };

  const handleAddFeature = () => {
    const defaultOpt = AFFILIATE_ICON_LIBRARY[iconCategory][0];
    const nextItem: AffiliateFeatureItem = {
      id: `aff_feat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: defaultOpt.label,
      iconKey: defaultOpt.key,
      color: config.accentColor || '#FDE68A',
      size: 1,
      animation: 'pop',
      enabled: true,
    };
    updateConfig((prev) => ({
      ...prev,
      featureIconCategory: iconCategory,
      features: [...(prev.features ?? []), nextItem].slice(0, 6),
    }));
  };

  const handleSetDurationPreset = (preset: ShortFormDurationPreset) => {
    onUpdateProject((p) => {
      const updated = applyShortFormDurationToProject(p, preset, audioEngine.getBuffer()?.duration);
      return {
        ...updated,
        affiliateConfig: updated.affiliateConfig
          ? {
              ...updated.affiliateConfig,
              durationMode: preset === 90 ? '90' : undefined,
            }
          : undefined,
      };
    });
    setStatusMsg(`Duration set to ${preset}s — Hook Intro, scenes, and audio fade updated automatically.`);
  };

  const handleSetAffiliateDurationMode = (
    mode: '90' | '150' | 'match-audio' | 'custom',
    customSec?: number,
  ) => {
    const audioDur = audioEngine.getBuffer()?.duration ?? project.audioMeta?.duration ?? 0;
    let targetSec = 90;
    if (mode === '90') targetSec = 90;
    else if (mode === '150') targetSec = 150;
    else if (mode === 'match-audio') {
      targetSec = audioDur > 0
        ? Math.max(10, Math.min(MAX_AFFILIATE_EXTENDED_DURATION_SEC, Math.round(audioDur)))
        : 90;
    } else {
      targetSec = Math.max(
        10,
        Math.min(MAX_AFFILIATE_EXTENDED_DURATION_SEC, Math.round(customSec ?? config.customDurationSec ?? 90)),
      );
    }

    onUpdateProject((p) => {
      const cur = p.affiliateConfig ?? createDefaultAffiliateConfig();
      const nextScenes = distributeAffiliateScenes(cur.scenes ?? [], targetSec, 3, true);
      const nextTracks = p.tracks.map((tr) => ({ ...tr, startTime: 0, endTime: targetSec }));
      return {
        ...p,
        mode: 'affiliate-reel',
        format: 'shorts',
        tracks: nextTracks,
        affiliateConfig: {
          ...cur,
          durationMode: mode,
          customDurationSec: mode === 'custom' ? targetSec : cur.customDurationSec,
          totalDurationPreset: mode === '150' ? 150 : mode === '90' ? 90 : cur.totalDurationPreset,
          scenes: nextScenes,
        },
      };
    });
    setStatusMsg(
      mode === 'match-audio' && audioDur <= 0
        ? 'Upload an MP3/WAV first to match exact audio duration (currently using 90s).'
        : `Affiliate Video duration set to ${targetSec}s (safe limit: 10–${MAX_AFFILIATE_EXTENDED_DURATION_SEC}s).`,
    );
  };

  const isHttpsLink =
    !config.affiliateLink.trim() || /^https:\/\/[^\s]+/i.test(config.affiliateLink.trim());

  const handleCopyCaptionAndLink = async () => {
    const parts = [
      config.title.trim(),
      config.caption.trim(),
      config.affiliateLink.trim() && isHttpsLink
        ? `Order / Product Link: ${config.affiliateLink.trim()}`
        : '',
      config.includeDisclosure && config.disclosureText.trim()
        ? config.disclosureText.trim()
        : '',
      config.hashtags.trim(),
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMsg('Clipboard permission denied. Select and copy manually.');
    }
  };

  const totalSceneDuration = scenes.reduce((sum, sc) => sum + (sc.duration || 0), 0);

  if (!isAffiliateMode) {
    return (
      <div className="p-4 sm:p-8 max-w-3xl mx-auto">
        <div className="p-6 sm:p-8 rounded-2xl bg-[#0D1322] border border-white/[0.08] text-center space-y-4">
          <div className="h-12 w-12 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center mx-auto">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold text-white">
            Affiliate Product Reel Creator (9:16)
          </h1>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Choose from 15 original business selling templates, upload 1–5 product photos, customize prices, icons, visual effects, and animated CTA presets, then export a crisp 9:16 MP4 reel.
          </p>
          <button
            type="button"
            onClick={onStartNewAffiliate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm hover:bg-amber-300 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Create Affiliate Product Reel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3.5 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-white flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            Affiliate Video Studio
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            15 Distinct Layouts · Up to {MAX_AFFILIATE_PHOTOS} Photos · 90s / 150s / Audio Match · BG Music &amp; AI Assistant
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#080C17] border border-white/[0.1] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setUiMode('simple')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                uiMode === 'simple' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => setUiMode('advanced')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                uiMode === 'advanced' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Advanced
            </button>
          </div>
          {onOpenSavedProjects && (
            <button
              type="button"
              onClick={onOpenSavedProjects}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/[0.1] cursor-pointer"
            >
              <FolderKanban className="h-3.5 w-3.5 text-amber-400" />
              Saved Projects
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyCaptionAndLink()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/[0.1] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-amber-400" />}
            {copied ? 'Copied!' : 'Copy Caption + Link'}
          </button>
          <button
            type="button"
            onClick={() => setShowExport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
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
            bgMusicBuffer={bgMusicBuffer}
            sfxBuffer={sfxBuffer}
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
            onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
            onChangeShortFormDuration={handleSetDurationPreset}
            onExportComplete={onExportComplete}
            onExportLifecycleChange={onExportLifecycleChange}
            onSendToYouTube={onSendToYouTube}
            onBackToPreview={() => setShowExport(false)}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Professional Affiliate Video Duration Controls */}
          <div className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">Affiliate Video Duration</p>
              <p className="text-[11px] text-slate-400">
                Choose 90s, 150s, match your uploaded MP3 length, or enter a custom duration (10–{MAX_AFFILIATE_EXTENDED_DURATION_SEC}s).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: '90', label: '90s' },
                { id: '150', label: '150s' },
                { id: 'match-audio', label: 'Match Audio' },
                { id: 'custom', label: 'Custom' },
              ] as const).map((opt) => {
                const active = (config.durationMode ?? '90') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSetAffiliateDurationMode(opt.id)}
                    className={`px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-[#080C17] text-slate-200 border-white/[0.1] hover:border-amber-400/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {config.durationMode === 'custom' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <input
                    type="number"
                    min={10}
                    max={MAX_AFFILIATE_EXTENDED_DURATION_SEC}
                    value={config.customDurationSec ?? 90}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      if (Number.isFinite(val)) {
                        handleSetAffiliateDurationMode('custom', val);
                      }
                    }}
                    aria-label="Custom Affiliate Video duration in seconds"
                    className="w-20 rounded-lg bg-[#080C17] border border-white/[0.15] px-2 py-1.5 text-xs font-mono text-white tabular-nums focus:border-amber-400 focus:outline-none"
                  />
                  <span>sec</span>
                </label>
              )}
            </div>
          </div>

          {/* Template Gallery above editing controls */}
          <AffiliateTemplateGallery
            selectedTemplateId={config.templateId}
            onApplyTemplate={handleApplyTemplate}
          />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left: Live Preview */}
            <div className="xl:col-span-5 space-y-4">
              <PreviewStage
                project={project}
                audioEngine={audioEngine}
                timelineTimeSec={timelineTimeSec}
                isPlaying={isPlaying}
                onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
                onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
                onRenameProject={(name) =>
                  onUpdateProject((p) => ({
                    ...p,
                    name: sanitizeText(name, 80) || 'Affiliate Product Reel',
                  }))
                }
                onPlayPause={onPlayPause}
                onStop={onStop}
              />

              {/* Background Music (built-in MP3 library), Cartoon Dance & Video Effects */}
              {onUploadBgMusic &&
                onSelectLibraryBgMusic &&
                onRemoveBgMusic &&
                onUpdateBgMusicConfig &&
                onUploadSfx &&
                onRemoveSfx &&
                onUpdateSfxConfig &&
                onUpdateMainAudioVolume &&
                onToggleMainAudioMute &&
                onUpdateCartoonDance &&
                onUpdateVideoEffectPresets && (
                  <StudioQuickToolsBar
                    project={project}
                    librarySongs={librarySongs}
                    hasAudioBuffer={hasAudioBuffer}
                    hasBgMusicBuffer={Boolean(bgMusicBuffer)}
                    hasSfxBuffer={Boolean(sfxBuffer)}
                    isPlaying={isPlaying}
                    trimmedDuration={totalSceneDuration || 90}
                    canUndo={canUndoQuickEdit}
                    onUndo={() => onUndoQuickEdit?.()}
                    onPlayPause={onPlayPause}
                    onPreviewCombinedAudio={() => onPreviewCombinedAudio?.()}
                    onUploadBgMusic={onUploadBgMusic}
                    onSelectLibraryBgMusic={onSelectLibraryBgMusic}
                    onSelectBuiltInBgMusic={onSelectBuiltInBgMusic}
                    onRemoveBgMusic={onRemoveBgMusic}
                    onUpdateBgMusicConfig={onUpdateBgMusicConfig}
                    onUploadSfx={onUploadSfx}
                    onRemoveSfx={onRemoveSfx}
                    onUpdateSfxConfig={onUpdateSfxConfig}
                    onUpdateMainAudioVolume={onUpdateMainAudioVolume}
                    onToggleMainAudioMute={onToggleMainAudioMute}
                    onUpdateCartoonDance={onUpdateCartoonDance}
                    onUpdateVideoEffectPresets={onUpdateVideoEffectPresets}
                  />
                )}

              {/* AI Affiliate Assistant */}
              <AiAffiliateAssistantPanel
                config={config}
                aiBackendUrl={aiBackendUrl}
                onUpdateConfig={updateConfig}
                onApplyApprovedToYouTube={(draft, synced) => {
                  onSaveAiDraft?.(draft);
                  updateConfig((prev) => ({
                    ...prev,
                    title: synced.title,
                    caption: synced.caption,
                    tags: synced.tags,
                    hashtags: synced.hashtags,
                    ctaText: synced.ctaText,
                    offerText: synced.promoText || prev.offerText,
                  }));
                  setStatusMsg('Approved AI Affiliate metadata applied and ready in YouTube Upload.');
                }}
                onGoToYouTubeUpload={onOpenYouTubeUpload}
              />

              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Watermark & Safe Zones</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        showSafeZoneGuides: !prev.showSafeZoneGuides,
                      }))
                    }
                    className="text-[11px] text-amber-300"
                  >
                    Guides: {config.showSafeZoneGuides ? 'On' : 'Off'}
                  </button>
                </div>
                <input
                  type="text"
                  value={project.watermark?.username ?? ''}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      watermark: {
                        enabled: Boolean(e.target.value.trim()),
                        username: sanitizeText(e.target.value, 50),
                        placement: p.watermark?.placement ?? 'top-left',
                        opacity: p.watermark?.opacity ?? 0.9,
                        scale: p.watermark?.scale ?? 1,
                      },
                    }))
                  }
                  placeholder="@yourstorehandle"
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                />
              </div>

              {/* Background Color Fallback, Effect Level & Brand Logo Placement */}
              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                <div className="space-y-1.5 pb-2.5 border-b border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">Effect Level</span>
                    <span className="text-[10px] text-amber-300 capitalize">
                      Recommended: {activeTemplate?.recommendedEffectLevel ?? 'professional'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['minimal', 'professional', 'cinematic'] as EffectLevel[]).map((lvl) => {
                      const activeLvl: EffectLevel =
                        config.effectLevel ??
                        effects.effectLevel ??
                        activeTemplate?.recommendedEffectLevel ??
                        'professional';
                      const isRec = (activeTemplate?.recommendedEffectLevel ?? 'professional') === lvl;
                      const isSelected = activeLvl === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              effectLevel: lvl,
                              effects: { ...effects, effectLevel: lvl },
                            }))
                          }
                          title={EFFECT_LEVEL_PROFILES[lvl].description}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                            isSelected
                              ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                              : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-amber-400/50'
                          }`}
                        >
                          {EFFECT_LEVEL_PROFILES[lvl].label}
                          {isRec && !isSelected ? ' *' : ''}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {
                      EFFECT_LEVEL_PROFILES[
                        config.effectLevel ??
                          effects.effectLevel ??
                          activeTemplate?.recommendedEffectLevel ??
                          'professional'
                      ].description
                    }
                  </p>
                </div>

                {project.logo?.dataUrl && (
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
                    <span className="font-semibold text-white">Brand Logo Slot</span>
                    <select
                      value={project.logo.placement}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          logo: { ...p.logo, placement: e.target.value as LogoPlacement },
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#080C17] border border-white/[0.1] text-[11px] text-white"
                    >
                      <option value="top-left">Top Left</option>
                      <option value="top-right">Top Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="bottom-right">Bottom Right</option>
                    </select>
                  </div>
                )}

                <label className="block space-y-1 pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Cinematic Lighting</span>
                    <span className="text-[11px] text-amber-300 font-mono">
                      {Math.round((effects.intensity ?? 0.72) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    value={effects.intensity ?? 0.72}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        effects: { ...effects, intensity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-amber-400"
                  />
                </label>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Backdrop Style</span>
                  <select
                    value={effects.bgMode}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        effects: {
                          ...effects,
                          bgMode: e.target.value as AffiliateEffectsConfig['bgMode'],
                        },
                      }))
                    }
                    className="px-2 py-1 rounded bg-[#080C17] border border-white/[0.1] text-[11px] text-white"
                  >
                    <option value="template">Template Default</option>
                    <option value="gradient">Custom Gradient</option>
                    <option value="solid">Solid Color</option>
                  </select>
                </div>
                {effects.bgMode !== 'template' && (
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      Primary
                      <input
                        type="color"
                        value={effects.bgColor1}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            effects: { ...effects, bgColor1: e.target.value },
                          }))
                        }
                        className="h-6 w-8 rounded bg-transparent border border-white/[0.1]"
                      />
                    </label>
                    {effects.bgMode === 'gradient' && (
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        Secondary
                        <input
                          type="color"
                          value={effects.bgColor2}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              effects: { ...effects, bgColor2: e.target.value },
                            }))
                          }
                          className="h-6 w-8 rounded bg-transparent border border-white/[0.1]"
                        />
                      </label>
                    )}
                  </div>
                )}
                <p className="text-[10px] text-slate-500">
                  Automatic photo background removal is not enabled in browser mode; use clean studio photos or choose a manual backdrop style above.
                </p>
              </div>
            </div>

            {/* Right: Editing Controls */}
            <div className="xl:col-span-7 space-y-4">
              {/* 1–5 Product Photos with drag reorder, replace, crop/fit/motion */}
              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-semibold text-white">
                      Product Photos ({config.photos.length}/{MAX_AFFILIATE_PHOTOS})
                    </h2>
                    <p className="text-[10px] text-slate-400">
                      Drag cards or use arrows to reorder. Missing photos never export fake placeholders.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer hover:bg-amber-300">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Add Photos
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleAddProductPhotos(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {config.photos.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">
                    Upload 1–5 product photos. Saved safely inside your browser&apos;s IndexedDB.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {config.photos.map((ph, idx) => (
                      <div
                        key={ph.id}
                        draggable
                        onDragStart={() => setDragPhotoIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragPhotoIdx !== null) handleMovePhoto(dragPhotoIdx, idx);
                          setDragPhotoIdx(null);
                        }}
                        className="p-2.5 rounded-lg bg-[#080C17] border border-white/[0.08] space-y-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <GripVertical className="h-4 w-4 text-slate-500 cursor-grab shrink-0" />
                          <div className="h-12 w-12 rounded-md bg-slate-900 overflow-hidden shrink-0">
                            {ph.previewUrl ? (
                              <img
                                src={ph.previewUrl}
                                alt={ph.fileName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">
                                #{idx + 1}
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1 text-[11px]">
                            <p className="font-medium text-white truncate">{ph.fileName}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={ph.motion}
                                onChange={(e) =>
                                  updateConfig((prev) => ({
                                    ...prev,
                                    photos: prev.photos.map((item) =>
                                      item.id === ph.id
                                        ? { ...item, motion: e.target.value as ProductSlideMotion }
                                        : item,
                                    ),
                                  }))
                                }
                                className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                              >
                                {SLIDE_MOTIONS.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.label}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={ph.fit ?? 'cover'}
                                onChange={(e) =>
                                  updateConfig((prev) => ({
                                    ...prev,
                                    photos: prev.photos.map((item) =>
                                      item.id === ph.id
                                        ? { ...item, fit: e.target.value as BackgroundFit }
                                        : item,
                                    ),
                                  }))
                                }
                                className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                                title="Image fit mode"
                              >
                                <option value="cover">Cover</option>
                                <option value="contain">Contain</option>
                                <option value="fill">Fill</option>
                              </select>
                              <input
                                type="number"
                                min={1}
                                max={15}
                                step={0.5}
                                value={ph.duration}
                                onChange={(e) =>
                                  updateConfig((prev) => ({
                                    ...prev,
                                    photos: prev.photos.map((item) =>
                                      item.id === ph.id
                                        ? { ...item, duration: Math.max(1, Number(e.target.value)) }
                                        : item,
                                    ),
                                  }))
                                }
                                className="w-12 px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                                title="Slide duration in seconds"
                              />
                              <span className="text-slate-500">s</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, idx - 1)}
                              disabled={idx === 0}
                              className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                              aria-label="Move photo left"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, idx + 1)}
                              disabled={idx === config.photos.length - 1}
                              className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                              aria-label="Move photo right"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                            <label
                              className="p-1 text-slate-400 hover:text-amber-300 cursor-pointer"
                              title="Replace image (keeps project data)"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] ?? null;
                                  void handleReplacePhoto(ph, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => void handleRemovePhoto(ph)}
                              className="p-1 text-slate-500 hover:text-rose-400"
                              aria-label="Remove product photo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {uiMode === 'advanced' && (
                          <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-white/[0.06] text-[10px] text-slate-400">
                            <label className="space-y-0.5">
                              <span>Crop X ({ph.cropX ?? 0})</span>
                              <input
                                type="range"
                                min={-50}
                                max={50}
                                value={ph.cropX ?? 0}
                                onChange={(e) =>
                                  updateConfig((prev) => ({
                                    ...prev,
                                    photos: prev.photos.map((item) =>
                                      item.id === ph.id
                                        ? { ...item, cropX: Number(e.target.value) }
                                        : item,
                                    ),
                                  }))
                                }
                                className="w-full accent-amber-400"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span>Crop Y ({ph.cropY ?? 0})</span>
                              <input
                                type="range"
                                min={-50}
                                max={50}
                                value={ph.cropY ?? 0}
                                onChange={(e) =>
                                  updateConfig((prev) => ({
                                    ...prev,
                                    photos: prev.photos.map((item) =>
                                      item.id === ph.id
                                        ? { ...item, cropY: Number(e.target.value) }
                                        : item,
                                    ),
                                  }))
                                }
                                className="w-full accent-amber-400"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span>Tilt ({ph.rotation ?? 0}°)</span>
                              <input
                                type="range"
                                min={-15}
                                max={15}
                                value={ph.rotation ?? 0}
                                onChange={(e) =>
                                  updateConfig((prev) => ({
                                    ...prev,
                                    photos: prev.photos.map((item) =>
                                      item.id === ph.id
                                        ? { ...item, rotation: Number(e.target.value) }
                                        : item,
                                    ),
                                  }))
                                }
                                className="w-full accent-amber-400"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Details, Brand, Offer, Pricing & CTA Presets */}
              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                <h2 className="text-xs font-semibold text-white">Product Details & Offer</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Product Name</span>
                    <input
                      type="text"
                      value={config.productName}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, productName: sanitizeText(e.target.value, 120) }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Brand / Store Name</span>
                    <input
                      type="text"
                      value={config.brandName ?? ''}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, brandName: sanitizeText(e.target.value, 60) }))
                      }
                      placeholder="Optional brand label"
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Offer Price</span>
                    <input
                      type="text"
                      value={config.price}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, price: sanitizeText(e.target.value, 32) }))
                      }
                      placeholder="₹499"
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">MRP (Strikethrough)</span>
                    <input
                      type="text"
                      value={config.mrp}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, mrp: sanitizeText(e.target.value, 32) }))
                      }
                      placeholder="₹999"
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Discount Badge</span>
                    <input
                      type="text"
                      value={config.discountBadge}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          discountBadge: sanitizeText(e.target.value, 32),
                        }))
                      }
                      placeholder="50% OFF"
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Offer Line</span>
                    <input
                      type="text"
                      value={config.offerText}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          offerText: sanitizeText(e.target.value, 120),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <div className="sm:col-span-2 space-y-1.5">
                    <span className="text-[10px] text-slate-400 block">
                      Commercial Copy Presets (Click to apply editable Offer Line)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {COMMERCIAL_PROMO_COPY_PRESETS.map((presetLine) => (
                        <button
                          key={presetLine}
                          type="button"
                          onClick={() => updateConfig((prev) => ({ ...prev, offerText: presetLine }))}
                          className={`px-2 py-1 rounded text-[10px] border transition-colors ${
                            config.offerText === presetLine
                              ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                              : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-amber-400/50'
                          }`}
                        >
                          {presetLine}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Opening Hook Style (2–3s Intro)</span>
                    <select
                      value={config.hookStyle ?? activeTemplate?.defaultHookStyle ?? 'product-reveal'}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          hookStyle: e.target.value as AffiliateHookStyle,
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    >
                      <option value="product-reveal">Product Reveal (Aperture)</option>
                      <option value="price-reveal">Price Reveal (Offer Card)</option>
                      <option value="feature-reveal">Feature Reveal (Highlights)</option>
                      <option value="editorial-split">Editorial Split (Lookbook)</option>
                      <option value="warm-showcase">Warm Showcase (Arch Glow)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Brand Website / Store Handle</span>
                    <input
                      type="text"
                      value={config.brandWebsite ?? ''}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          brandWebsite: sanitizeText(e.target.value, 64),
                        }))
                      }
                      placeholder="shop.yourbrand.com (optional)"
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 text-[11px] text-slate-300">
                      <span>Brand Primary (CTA/Badge)</span>
                      <input
                        type="color"
                        value={config.brandPrimaryColor || config.badgeColor || activeTemplate?.badgeColor || '#F59E0B'}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandPrimaryColor: e.target.value,
                            badgeColor: e.target.value,
                          }))
                        }
                        className="h-6 w-8 rounded bg-transparent border border-white/[0.1]"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-300">
                      <span>Brand Accent</span>
                      <input
                        type="color"
                        value={config.brandAccentColor || config.accentColor || activeTemplate?.accentColor || '#FDE68A'}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandAccentColor: e.target.value,
                            accentColor: e.target.value,
                          }))
                        }
                        className="h-6 w-8 rounded bg-transparent border border-white/[0.1]"
                      />
                    </label>
                    {(config.brandPrimaryColor || config.brandAccentColor) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandPrimaryColor: undefined,
                            brandAccentColor: undefined,
                            badgeColor: activeTemplate?.badgeColor ?? prev.badgeColor,
                            accentColor: activeTemplate?.accentColor ?? prev.accentColor,
                          }))
                        }
                        className="text-[10px] text-amber-300 hover:text-amber-200 underline underline-offset-2"
                      >
                        Reset to template colors
                      </button>
                    )}
                  </div>
                  {uiMode === 'advanced' && (
                    <>
                      <label className="space-y-1">
                        <span className="text-slate-400 block">Price Animation</span>
                        <select
                          value={config.priceAnimation ?? 'pop'}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              priceAnimation: e.target.value as AffiliatePriceAnimation,
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                        >
                          <option value="none">Static</option>
                          <option value="pop">Pop-Up</option>
                          <option value="slide">Slide In</option>
                          <option value="glow">Glow</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400 block">Discount Badge Animation</span>
                        <select
                          value={config.discountAnimation ?? 'pulse'}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              discountAnimation: e.target.value as AffiliateDiscountAnimation,
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                        >
                          <option value="none">Static</option>
                          <option value="pulse">Pulse</option>
                          <option value="bounce">Bounce</option>
                          <option value="shake">Shake</option>
                        </select>
                      </label>
                    </>
                  )}
                </div>

                {/* Animated Order CTA + 7 Presets */}
                <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {AFFILIATE_CTA_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updateConfig((prev) => ({ ...prev, ctaText: preset }))}
                        className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors ${
                          config.ctaText === preset
                            ? 'bg-amber-400 text-slate-950 border-amber-400'
                            : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-amber-400/50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="space-y-1 sm:col-span-2">
                      <span className="text-slate-400 block">CTA Text</span>
                      <input
                        type="text"
                        value={config.ctaText}
                        onChange={(e) =>
                          updateConfig((prev) => ({ ...prev, ctaText: sanitizeText(e.target.value, 60) }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">CTA Animation</span>
                      <select
                        value={config.ctaAnimation}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            ctaAnimation: e.target.value as 'pulse' | 'slide' | 'glow',
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                      >
                        <option value="pulse">Pulse</option>
                        <option value="slide">Slide</option>
                        <option value="glow">Glow</option>
                      </select>
                    </label>
                    <label className="space-y-1 sm:col-span-3">
                      <span className="text-slate-400 block">Keyword Pills (comma separated)</span>
                      <input
                        type="text"
                        value={config.ctaKeywords.join(', ')}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            ctaKeywords: e.target.value
                              .split(',')
                              .map((k) => sanitizeText(k, 16))
                              .filter(Boolean)
                              .slice(0, 4),
                          }))
                        }
                        placeholder="YES, PP, ORDER, LINK"
                        className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Business-Specific Feature Icons (11 niches) */}
              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-white">
                    Feature Icons & Labels
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={iconCategory}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          featureIconCategory: e.target.value as AffiliateIconCategory,
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#080C17] border border-white/[0.1] text-[11px] text-white"
                    >
                      {AFFILIATE_ICON_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <select
                      value={config.featurePlacement ?? activeTemplate?.defaultFeaturePlacement ?? 'under-photo'}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          featurePlacement: e.target.value as AffiliateFeaturePlacement,
                        }))
                      }
                      className="px-2 py-1 rounded bg-[#080C17] border border-white/[0.1] text-[11px] text-white"
                    >
                      <option value="under-photo">Below Photo</option>
                      <option value="overlay-chips">Overlay Chips</option>
                      <option value="vertical-list">Vertical List</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddFeature}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-semibold text-[11px]"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                  </div>
                </div>
                {features.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    Add only genuine product highlights you verify (no auto-invented ratings or warranty claims).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {features.map((feat) => (
                      <div
                        key={feat.id}
                        className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-[#080C17] border border-white/[0.08]"
                      >
                        <select
                          value={feat.iconKey}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              features: (prev.features ?? []).map((item) =>
                                item.id === feat.id ? { ...item, iconKey: e.target.value } : item,
                              ),
                            }))
                          }
                          className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-white text-[11px]"
                        >
                          {AFFILIATE_ICON_LIBRARY[iconCategory].map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.symbol} {opt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={feat.label}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              features: (prev.features ?? []).map((item) =>
                                item.id === feat.id
                                  ? { ...item, label: sanitizeText(e.target.value, 40) }
                                  : item,
                              ),
                            }))
                          }
                          className="flex-1 min-w-[120px] px-2 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-white text-[11px]"
                        />
                        {uiMode === 'advanced' && (
                          <>
                            <input
                              type="color"
                              value={feat.color}
                              onChange={(e) =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  features: (prev.features ?? []).map((item) =>
                                    item.id === feat.id ? { ...item, color: e.target.value } : item,
                                  ),
                                }))
                              }
                              className="h-6 w-7 rounded bg-transparent border border-white/[0.1]"
                            />
                            <select
                              value={feat.animation}
                              onChange={(e) =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  features: (prev.features ?? []).map((item) =>
                                    item.id === feat.id
                                      ? { ...item, animation: e.target.value as AffiliateFeatureAnimation }
                                      : item,
                                  ),
                                }))
                              }
                              className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200 text-[10px]"
                            >
                              <option value="pop">Pop</option>
                              <option value="fade">Fade</option>
                              <option value="slide">Slide</option>
                              <option value="pulse">Pulse</option>
                            </select>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              features: (prev.features ?? []).filter((item) => item.id !== feat.id),
                            }))
                          }
                          className="p-1 text-slate-500 hover:text-rose-400"
                          aria-label="Remove feature"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Advanced Mode: Visual Effects & Video Timeline */}
              {uiMode === 'advanced' && (
                <>
                  <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Sliders className="h-4 w-4 text-amber-400" />
                        Product Visual Effects
                      </h2>
                      <label className="flex items-center gap-2 text-[11px] text-slate-300">
                        Intensity: {Math.round((effects.intensity ?? 0.85) * 100)}%
                        <input
                          type="range"
                          min={0.2}
                          max={1.5}
                          step={0.05}
                          value={effects.intensity ?? 0.85}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              effects: { ...effects, intensity: Number(e.target.value) },
                            }))
                          }
                          className="w-24 accent-amber-400"
                        />
                      </label>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Particles, volumetric rays, glow bloom, neon edges, and liquid backdrops are automatically capped unless Effect Level is set to Cinematic.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {EFFECT_TOGGLES.map(({ key, label }) => {
                        const enabled = Boolean(effects[key]);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                effects: { ...effects, [key]: !enabled },
                              }))
                            }
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border text-left transition-colors ${
                              enabled
                                ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                                : 'bg-[#080C17] border-white/[0.08] text-slate-400 hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <Layers className="h-4 w-4 text-amber-400" />
                          Video Timeline ({totalSceneDuration.toFixed(1)}s)
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SHORT_FORM_DURATION_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleSetDurationPreset(preset)}
                            className={`px-2 py-1 rounded text-[10px] font-semibold border ${
                              (project.shortFormDurationSec ?? config.totalDurationPreset ?? DEFAULT_SHORT_FORM_DURATION_SEC) === preset
                                ? 'bg-amber-400 text-slate-950 border-amber-400'
                                : 'bg-[#080C17] text-slate-300 border-white/[0.1]'
                            }`}
                          >
                            {preset}s
                          </button>
                        ))}
                        <label className="inline-flex items-center gap-1.5 ml-2 text-[11px] text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(config.beatSync)}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                beatSync: e.target.checked,
                                bpmHint: prev.bpmHint ?? 120,
                              }))
                            }
                            className="accent-amber-400"
                          />
                          Beat Sync
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {scenes.map((sc, idx) => (
                        <div
                          key={sc.id}
                          className="p-2 rounded-lg bg-[#080C17] border border-white/[0.08] flex flex-wrap items-center gap-2 text-[11px]"
                        >
                          <span className="font-semibold text-amber-300 w-28 truncate">
                            {idx + 1}. {sc.label}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            step={0.5}
                            value={sc.duration}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                scenes: scenes.map((item) =>
                                  item.id === sc.id
                                    ? { ...item, duration: Math.max(1, Number(e.target.value)) }
                                    : item,
                                ),
                              }))
                            }
                            className="w-12 px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-white"
                          />
                          <span className="text-slate-500">s</span>
                          <select
                            value={sc.transition}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                scenes: scenes.map((item) =>
                                  item.id === sc.id
                                    ? { ...item, transition: e.target.value as SlideTransitionId }
                                    : item,
                                ),
                              }))
                            }
                            className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                          >
                            {SCENE_TRANSITIONS.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={sc.textAnimation}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                scenes: scenes.map((item) =>
                                  item.id === sc.id
                                    ? { ...item, textAnimation: e.target.value as TextSlideAnimationId }
                                    : item,
                                ),
                              }))
                            }
                            className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                          >
                            {SCENE_TEXT_ANIMS.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                scenes: [
                                  ...scenes.slice(0, idx + 1),
                                  { ...sc, id: `aff-scene-dup-${Date.now()}` },
                                  ...scenes.slice(idx + 1),
                                ],
                              }))
                            }
                            className="ml-auto px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300 hover:text-white text-[10px]"
                          >
                            Duplicate
                          </button>
                          {scenes.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  scenes: scenes.filter((item) => item.id !== sc.id),
                                }))
                              }
                              className="p-1 text-slate-500 hover:text-rose-400"
                              aria-label="Remove scene"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Audio Picker */}
              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Music2 className="h-4 w-4 text-amber-400" />
                    Background Audio {hasAudioBuffer ? `(${project.audioMeta?.fileName})` : '(Required for MP4)'}
                  </h2>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-white cursor-pointer border border-white/[0.1]">
                    <Upload className="h-3.5 w-3.5 text-amber-400" />
                    Upload MP3 / WAV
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
                    {librarySongs.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => void handleLoadLibrarySong(s)}
                        className="px-2.5 py-1 rounded text-[11px] bg-[#080C17] border border-white/[0.08] text-slate-200 hover:border-amber-400/50"
                      >
                        {s.name} ({formatTime(s.duration)})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Caption, Hashtags & Validated HTTPS Affiliate Link */}
              <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
                <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Link2 className="h-4 w-4 text-amber-400" />
                  Affiliate Link, Caption & Disclosure
                </h2>
                <label className="space-y-1 block">
                  <span className="text-slate-400 block">HTTPS Affiliate / Order Link</span>
                  <input
                    type="url"
                    value={config.affiliateLink}
                    onChange={(e) => updateConfig((prev) => ({ ...prev, affiliateLink: e.target.value }))}
                    placeholder="https://example.com/product?ref=yourid"
                    className={`w-full px-3 py-2 rounded-lg bg-[#080C17] border text-white ${
                      isHttpsLink ? 'border-white/[0.1]' : 'border-rose-500/70'
                    }`}
                  />
                  {!isHttpsLink && (
                    <span className="text-[11px] text-rose-300">
                      Only valid https:// URLs are allowed and persisted.
                    </span>
                  )}
                </label>

                <label className="space-y-1 block">
                  <span className="text-slate-400 block">Post Caption</span>
                  <textarea
                    rows={2}
                    value={config.caption}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        caption: sanitizeMultilineText(e.target.value, 600),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Hashtags</span>
                    <input
                      type="text"
                      value={config.hashtags}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, hashtags: sanitizeText(e.target.value, 300) }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Tags</span>
                    <input
                      type="text"
                      value={config.tags}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, tags: sanitizeText(e.target.value, 240) }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.includeDisclosure}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, includeDisclosure: e.target.checked }))
                      }
                      className="accent-amber-400"
                    />
                    Show affiliate disclosure on the Reel &amp; in copied caption
                  </label>
                  {config.includeDisclosure && (
                    <input
                      type="text"
                      value={config.disclosureText}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          disclosureText: sanitizeText(e.target.value, 90),
                        }))
                      }
                      placeholder="Affiliate link · I may earn a small commission."
                      className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white text-xs"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
