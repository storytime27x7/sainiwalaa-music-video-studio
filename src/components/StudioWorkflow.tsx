import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Download,
  Eye,
  FolderKanban,
  Layers,
  Monitor,
  Music2,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  FORMAT_SPECS,
  type AiMetadataDraft,
  type AspectFormat,
  type BgMusicConfig,
  type CartoonDanceConfig,
  type CreatorUiMode,
  type ExportLifecycleStatus,
  type ExportedVideoResult,
  type LibrarySong,
  type SfxConfig,
  type ShortFormDurationPreset,
  type StudioProject,
  type TrackId,
  type VideoEffectIntensity,
  type VideoEffectPresetId,
  type VideoTemplate,
} from '../types/studio';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import { renderStudioFrame } from '../utils/canvasRenderer';
import type { MediaSlot } from '../utils/mediaStorage';
import { sanitizeText } from '../utils/security';
import { STUDIO_TEMPLATES } from '../data/templates';
import { applyEditingPlanToProject } from '../utils/aiMusicAssistant';
import { AudioEditorPanel } from './AudioEditorPanel';
import { AiMusicAssistantPanel } from './AiMusicAssistantPanel';
import { ExportPanel } from './ExportPanel';
import { HookEnginePanel } from './HookEnginePanel';
import { LayerEditorPanel } from './LayerEditorPanel';
import { PreviewStage } from './PreviewStage';
import { ShortFormDurationBar } from './ShortFormDurationBar';
import { SlideTemplateEditor } from './SlideTemplateEditor';
import { StudioQuickToolsBar } from './StudioQuickToolsBar';
import type { BuiltInAddProgressState, BuiltInMusicTrack } from '../utils/builtInMusicLibrary';
import { TimelinePanel } from './TimelinePanel';
import { VideoDesignerPanel, type DesignSection } from './VideoDesignerPanel';
import { MusicBundlePage } from './MusicBundlePage';
import { createDefaultHookConfig, inferHookCategoryFromTemplate } from '../utils/hookEngine';
import {
  DEFAULT_SHORT_FORM_DURATION_SEC,
  applyShortFormDurationToProject,
  isShortFormProject,
} from '../utils/shortFormDuration';

export type StudioStep = 1 | 2 | 3 | 4;

interface StudioWorkflowProps {
  project: StudioProject;
  audioEngine: AudioStudioEngine;
  hasAudioBuffer: boolean;
  currentAbsoluteTime: number;
  timelineTimeSec: number;
  trimmedDuration: number;
  isPlaying: boolean;
  defaultLowMemory: boolean;
  onUploadAudio: (file: File) => Promise<void>;
  onRemoveAudio: () => void;
  onPlayPause: () => void;
  onStop: () => void;
  onPreviewTrim: () => void;
  onSeekAbsolute: (absSec: number) => void;
  onUpdateTrim: (start: number, end: number) => void;
  onUpdateVolume: (vol: number) => void;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onSaveMediaFile?: (slot: MediaSlot, file: File | null) => void;
  onApplyTemplate: (template: VideoTemplate) => void;
  onExportComplete: (res: ExportedVideoResult) => void;
  onExportLifecycleChange?: (status: ExportLifecycleStatus, message?: string) => void;
  onSendToYouTube: (res: ExportedVideoResult) => void;
  onReplayHook?: () => void;
  onPlayFullReel?: () => void;
  aiBackendUrl?: string;
  aiDailyLimit?: number;
  onOpenYouTubeUpload?: () => void;
  librarySongs?: LibrarySong[];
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
  onToggleMainAudioMute?: () => void;
  onUpdateCartoonDance?: (next: CartoonDanceConfig | undefined, recordUndo?: boolean) => void;
  onUpdateVideoEffectPresets?: (
    next: { activePresets: VideoEffectPresetId[]; intensity: VideoEffectIntensity },
    recordUndo?: boolean,
  ) => void;
  bgmAddStatusMessage?: string | null;
  bgmAddProgressState?: BuiltInAddProgressState | null;
  bgmAddError?: string | null;
  onOpenSavedProjects?: () => void;
  onSendBundleToStudio?: (payload: {
    audioFile: File;
    title: string;
    description: string;
    coverImageFile?: File | null;
    songBoundaries?: number[];
    songLabels?: string[];
  }) => Promise<void>;
}


export function StudioWorkflow({
  project,
  audioEngine,
  hasAudioBuffer,
  currentAbsoluteTime,
  timelineTimeSec,
  trimmedDuration,
  isPlaying,
  defaultLowMemory,
  onUploadAudio,
  onRemoveAudio,
  onPlayPause,
  onStop,
  onPreviewTrim,
  onSeekAbsolute,
  onUpdateTrim,
  onUpdateVolume,
  onUpdateProject,
  onSaveMediaFile,
  onApplyTemplate,
  onExportComplete,
  onExportLifecycleChange,
  onSendToYouTube,
  onReplayHook,
  onPlayFullReel,
  aiBackendUrl,
  aiDailyLimit,
  onOpenYouTubeUpload,
  librarySongs = [],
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
  onToggleMainAudioMute,
  onUpdateCartoonDance,
  onUpdateVideoEffectPresets,
  bgmAddStatusMessage = null,
  bgmAddProgressState = null,
  bgmAddError = null,
  onOpenSavedProjects,
  onSendBundleToStudio,
}: StudioWorkflowProps) {
  const [songCreateMode, setSongCreateMode] = useState<'single' | 'bundle'>('single');
  const [step, setStep] = useState<StudioStep>(1);
  const [designSection, setDesignSection] = useState<DesignSection>('background');
  const [uiMode, setUiMode] = useState<CreatorUiMode>('simple');
  const [isHookSimPlaying, setIsHookSimPlaying] = useState(false);

  const trimStart = project.audioMeta?.trimStart ?? 0;
  const isShortForm = isShortFormProject(project);
  const handleSelectShortFormDuration = (preset: ShortFormDurationPreset) => {
    onUpdateProject((p) =>
      applyShortFormDurationToProject(p, preset, audioEngine.getBuffer()?.duration),
    );
  };

  const handleReplayHookLocal = () => {
    if (onReplayHook && hasAudioBuffer) {
      onReplayHook();
      return;
    }
    onSeekAbsolute(trimStart);
    if (hasAudioBuffer) {
      onPreviewTrim();
      return;
    }
    // Visual-only preview loop for 0–10s Hook when no audio file is loaded yet
    setIsHookSimPlaying(true);
    const startWall = performance.now();
    const targetDurMs = (project.hookConfig?.durationSec ?? 10) * 1000;
    const tick = () => {
      const elapsed = performance.now() - startWall;
      if (elapsed >= targetDurMs) {
        onSeekAbsolute(trimStart + targetDurMs / 1000);
        setIsHookSimPlaying(false);
        return;
      }
      onSeekAbsolute(trimStart + elapsed / 1000);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const handlePlayFullReelLocal = () => {
    if (onPlayFullReel && hasAudioBuffer) {
      onPlayFullReel();
      return;
    }
    if (hasAudioBuffer) {
      onPreviewTrim();
    } else {
      handleReplayHookLocal();
    }
  };

  const handleJumpToEdit = (section: DesignSection) => {
    setDesignSection(section);
    setStep(2);
  };

  const handleDownloadCoverFrame = () => {
    const spec = FORMAT_SPECS[project.format];
    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const captureSec = project.coverFrameSec ?? timelineTimeSec;
    renderStudioFrame(
      ctx,
      spec.width,
      spec.height,
      { ...project, showSafeZoneGuides: false },
      audioEngine.getLiveAnalysisFrame(),
      captureSec,
      { bgImage: null, bgVideo: null, logoImage: null, isExporting: true },
    );
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'reel'}_cover.png`;
    a.click();
  };

  const simpleChecklist = [
    { label: '1. Template (टेम्पलेट)', done: Boolean(project.activeTemplateId), action: () => handleJumpToEdit('background') },
    { label: '2. Photo / Video', done: project.background.mode !== 'image' || Boolean(project.background.imageUrl), action: () => handleJumpToEdit('background') },
    { label: '3. Music (गाना)', done: hasAudioBuffer, action: () => setStep(1) },
    { label: '4. Text (टाइटल)', done: Boolean(project.textOverlay.title.trim()), action: () => handleJumpToEdit('lyrics') },
    { label: '5. Color Style (रंग)', done: Boolean(project.effects.colorGrade && project.effects.colorGrade !== 'none') || Boolean(project.background.color3), action: () => handleJumpToEdit('effects') },
    { label: '6. Preview (प्रीव्यू)', done: step >= 3, action: () => setStep(3) },
    { label: '7. Export MP4', done: step === 4, action: () => setStep(4) },
  ];

  return (
    <div className="p-3.5 sm:p-6 max-w-[1440px] mx-auto space-y-4 sm:space-y-5">
      {/* Song Create Mode Switcher: Single Song MP4 | Multiple Songs / Music Bundle MP4 */}
      <div className="p-3 rounded-xl bg-[#0D1322] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-[#080C17] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setSongCreateMode('single')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                songCreateMode === 'single'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Music2 className="h-3.5 w-3.5 shrink-0" />
              Single Song MP4
            </button>
            <button
              type="button"
              onClick={() => setSongCreateMode('bundle')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                songCreateMode === 'bundle'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              Music Bundle MP4
            </button>
          </div>
          <span className="text-xs text-slate-400 hidden sm:inline">
            {songCreateMode === 'single'
              ? 'Built-in MP3 library tracks · Independent volume, loop, trim & fades'
              : 'Combine multiple songs into a single long-duration segmented MP4'}
          </span>
        </div>

        {onOpenSavedProjects && (
          <button
            type="button"
            onClick={onOpenSavedProjects}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08] cursor-pointer whitespace-nowrap"
          >
            <FolderKanban className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            Saved Projects
          </button>
        )}
      </div>

      {songCreateMode === 'bundle' && (
        <div className="rounded-xl bg-[#0B1222]/40 border border-white/[0.06] overflow-hidden">
          <MusicBundlePage
            onSendBundleToStudio={async (payload) => {
              if (onSendBundleToStudio) {
                await onSendBundleToStudio(payload);
              }
              setSongCreateMode('single');
              setStep(2);
            }}
          />
        </div>
      )}

      {songCreateMode === 'single' && (
      <>
      {/* Simple Mode / Advanced Mode Bar */}
      <div className="p-3 rounded-xl bg-[#0D1322] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-[#080C17] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setUiMode('simple')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                uiMode === 'simple'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simple Mode (आसान)
            </button>
            <button
              type="button"
              onClick={() => setUiMode('advanced')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                uiMode === 'advanced'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Advanced Mode
            </button>
          </div>

          <div className="inline-flex p-0.5 rounded-lg bg-[#080C17] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onUpdateProject((p) => ({ ...p, format: 'landscape' }))}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium ${
                project.format === 'landscape' ? 'bg-white/15 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="h-3 w-3" />
              YouTube 16:9
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateProject((p) =>
                  applyShortFormDurationToProject(
                    { ...p, format: 'shorts' },
                    p.shortFormDurationSec ?? DEFAULT_SHORT_FORM_DURATION_SEC,
                    audioEngine.getBuffer()?.duration,
                  ),
                )
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium ${
                project.format === 'shorts' ? 'bg-white/15 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3 w-3" />
              Reels / Shorts 9:16
            </button>
          </div>
          {project.format === 'shorts' && (
            <button
              type="button"
              onClick={() =>
                onUpdateProject((p) => ({ ...p, showSafeZoneGuides: !p.showSafeZoneGuides }))
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
                project.showSafeZoneGuides
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-[#080C17] text-slate-400 border-white/[0.08] hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              Safe Zone
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadCoverFrame}
            title="Download clean cover frame PNG at current timestamp"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#080C17] text-slate-300 border border-white/[0.08] hover:border-amber-400/40 hover:text-white"
          >
            <Camera className="h-3 w-3 text-amber-400" />
            Save Cover PNG
          </button>

          {!isShortForm && hasAudioBuffer && project.audioMeta && (
            <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              {([15, 30, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    const meta = project.audioMeta!;
                    const end = Math.min(meta.duration, meta.trimStart + sec);
                    if (end > meta.trimStart + 0.5) {
                      onUpdateTrim(meta.trimStart, end);
                    }
                  }}
                  className="px-2 py-1 rounded-md bg-[#080C17] border border-white/[0.08] hover:border-amber-400/40 text-slate-300 font-mono tabular-nums"
                >
                  {sec}s
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="text-[11px] text-slate-400">
          {uiMode === 'simple'
            ? 'Guided 7-step creator flow — click any step below'
            : 'Full timeline, audio, lighting, color grading & FX controls'}
        </span>
      </div>

      {isShortForm && (
        <ShortFormDurationBar
          project={project}
          sourceAudioDurationSec={audioEngine.getBuffer()?.duration}
          onSelectDuration={handleSelectShortFormDuration}
          compact
          label={
            project.instagramStyleId
              ? 'Instagram Reel Duration'
              : project.slideShowConfig?.enabled
                ? 'Short Template Duration'
                : 'YouTube Shorts / Reel Duration'
          }
        />
      )}

      {uiMode === 'simple' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
          {simpleChecklist.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`px-2 py-2 rounded-lg border text-left text-[10px] leading-tight transition-colors ${
                item.done
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                  : 'bg-[#080C17] border-white/[0.08] text-slate-300 hover:border-amber-400/40'
              }`}
            >
              <span className="font-medium block truncate">{item.label}</span>
              <span className="text-[9px] text-slate-400">{item.done ? 'Ready' : 'Tap to set'}</span>
            </button>
          ))}
        </div>
      )}

      {/* Unified 6-Stage Song Create Workflow Strip */}
      <nav
        aria-label="Song Create 6-stage workflow"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
      >
        {[
          {
            key: 'add-song',
            num: '1',
            title: 'Add Song',
            hint: hasAudioBuffer ? 'Loaded' : 'Upload MP3',
            done: hasAudioBuffer,
            active: step === 1,
            icon: Music2,
            onClick: () => setStep(1),
          },
          {
            key: 'music',
            num: '2',
            title: 'Music',
            hint: bgMusicBuffer && project.bgMusicConfig?.enabled ? 'BG Active' : 'Library / Mix',
            done: Boolean(bgMusicBuffer && project.bgMusicConfig?.enabled),
            active: step === 2 && Boolean(bgMusicBuffer),
            icon: SlidersHorizontal,
            onClick: () => setStep(2),
          },
          {
            key: 'design',
            num: '3',
            title: 'Video Design',
            hint: project.activeTemplateId ? 'Styled' : 'Templates',
            done: Boolean(project.activeTemplateId),
            active: step === 2,
            icon: Palette,
            onClick: () => {
              setDesignSection('background');
              setStep(2);
            },
          },
          {
            key: 'ai',
            num: '4',
            title: 'AI Assistant',
            hint: project.aiMetadata?.approved
              ? 'Approved'
              : project.aiMetadata
                ? 'Draft'
                : 'Metadata',
            done: Boolean(project.aiMetadata?.approved),
            active: step === 1 && Boolean(project.aiMetadata),
            icon: Sparkles,
            onClick: () => {
              setStep(1);
              window.setTimeout(() => {
                document
                  .getElementById('ai-music-assistant')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 40);
            },
          },
          {
            key: 'preview',
            num: '5',
            title: 'Preview',
            hint: project.cartoonDanceConfig?.enabled ? 'Cartoon ON' : 'Check Sync',
            done: step >= 3,
            active: step === 3,
            icon: Eye,
            onClick: () => setStep(3),
          },
          {
            key: 'export',
            num: '6',
            title: 'Export',
            hint: step === 4 ? 'Ready' : 'MP4 Video',
            done: false,
            active: step === 4,
            icon: Download,
            onClick: () => setStep(4),
          },
        ].map((stage) => {
          const StageIcon = stage.icon;
          return (
            <button
              key={stage.key}
              type="button"
              onClick={stage.onClick}
              aria-current={stage.active ? 'step' : undefined}
              className={`p-2.5 min-h-[54px] rounded-xl border text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                stage.active
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#0D1322] border-white/[0.08] text-slate-300 hover:border-white/25'
              }`}
            >
              <span
                className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-bold ${
                  stage.active
                    ? 'bg-amber-400 text-slate-950'
                    : stage.done
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'bg-white/[0.06] text-slate-300'
                }`}
              >
                {stage.done && !stage.active ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <StageIcon className="h-3.5 w-3.5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold truncate">
                  {stage.num}. {stage.title}
                </p>
                <p className="text-[10px] text-slate-400 truncate">{stage.hint}</p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* STEP 1 — ADD SONG + AI MUSIC ASSISTANT */}
      {step === 1 && (
        <div className="space-y-4">
          <AudioEditorPanel
            audioMeta={project.audioMeta}
            currentAbsoluteTime={currentAbsoluteTime}
            isPlaying={isPlaying}
            onUploadAudio={onUploadAudio}
            onRemoveAudio={onRemoveAudio}
            onPlayPause={onPlayPause}
            onStop={onStop}
            onPreviewTrim={onPreviewTrim}
            onSeek={onSeekAbsolute}
            onUpdateTrim={onUpdateTrim}
            onUpdateVolume={onUpdateVolume}
            onContinue={() => setStep(2)}
          />
          <div id="ai-music-assistant" className="scroll-mt-4">
            <AiMusicAssistantPanel
              project={project}
              aiBackendUrl={aiBackendUrl}
              aiDailyLimit={aiDailyLimit}
              audioBuffer={audioEngine.getBuffer()}
              compact
              onSaveDraft={(draft: AiMetadataDraft) =>
                onUpdateProject((p) => ({ ...p, aiMetadata: draft }))
              }
              onApplyEditingPlan={(plan) =>
                onUpdateProject((p) => applyEditingPlanToProject(p, plan, STUDIO_TEMPLATES))
              }
              onApplyToYouTube={(_draft, navigateNow) => {
                if (navigateNow) onOpenYouTubeUpload?.();
              }}
            />
          </div>
        </div>
      )}

      {/* STEP 2 — VIDEO DESIGN */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-6 space-y-4">
              <PreviewStage
                project={project}
                audioEngine={audioEngine}
                timelineTimeSec={timelineTimeSec}
                isPlaying={isPlaying}
                onChangeFormat={(format: AspectFormat) =>
                  onUpdateProject((p) => ({ ...p, format }))
                }
                onChangeFps={(fps: 24 | 30) => onUpdateProject((p) => ({ ...p, fps }))}
                onRenameProject={(name) =>
                  onUpdateProject((p) => ({
                    ...p,
                    name: sanitizeText(name, 80) || 'Untitled Music Video',
                  }))
                }
                onPlayPause={onPlayPause}
                onStop={onStop}
              />

              {onUploadBgMusic &&
                onSelectLibraryBgMusic &&
                onRemoveBgMusic &&
                onUpdateBgMusicConfig &&
                onUploadSfx &&
                onRemoveSfx &&
                onUpdateSfxConfig &&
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
                    trimmedDuration={trimmedDuration}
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
                    onUpdateMainAudioVolume={onUpdateVolume}
                    onToggleMainAudioMute={onToggleMainAudioMute}
                    onUpdateCartoonDance={onUpdateCartoonDance}
                    onUpdateVideoEffectPresets={onUpdateVideoEffectPresets}
                    bgmAddStatusMessage={bgmAddStatusMessage}
                    bgmAddProgressState={bgmAddProgressState}
                    bgmAddError={bgmAddError}
                  />
                )}
            </div>

            <div className="xl:col-span-6">
              <VideoDesignerPanel
                project={project}
                currentTimelineTime={timelineTimeSec}
                activeSection={designSection}
                onChangeSection={setDesignSection}
                onApplyTemplate={onApplyTemplate}
                onUpdateProject={onUpdateProject}
                onSaveMediaFile={onSaveMediaFile}
              />
            </div>
          </div>

          {/* Slide Template Editor (Simple & Advanced modes whenever a Hot Slide Template is active) */}
          {project.slideShowConfig?.enabled && (
            <SlideTemplateEditor
              project={project}
              sourceAudioDurationSec={audioEngine.getBuffer()?.duration}
              onUpdateProject={onUpdateProject}
              onJumpToMusic={() => setStep(1)}
              onJumpToPreview={() => setStep(3)}
              onJumpToExport={() => setStep(4)}
              onJumpToWatermark={() => handleJumpToEdit('logo')}
            />
          )}

          {/* Simple Mode: compact 10s Hook quick-toggle */}
          {uiMode === 'simple' && (
            <div className="rounded-xl border border-amber-500/25 bg-[#0D1322] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-semibold text-white">10-Second Stop-Scroll Hook Engine</p>
                <p className="text-[11px] text-slate-400">
                  {project.hookConfig?.enabled
                    ? `Active (${project.hookConfig.categoryStyle}) · 0–2s Hook, 2–4s Reveal, 4–7s Intro, 7–10s Smooth Transition`
                    : 'Optional opening hook for Instagram Reels (switch to Advanced Mode to customize all 20 FX & layers)'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((p) => {
                      if (p.hookConfig) {
                        return { ...p, hookConfig: { ...p.hookConfig, enabled: !p.hookConfig.enabled } };
                      }
                      const cat = inferHookCategoryFromTemplate(p.activeTemplateId, p.instagramStyleId);
                      return { ...p, hookConfig: createDefaultHookConfig(cat, true) };
                    })
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    project.hookConfig?.enabled
                      ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/40'
                  }`}
                >
                  {project.hookConfig?.enabled ? 'Hook ON' : 'Enable Hook'}
                </button>
                <button
                  type="button"
                  onClick={() => setUiMode('advanced')}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  Customize in Advanced
                </button>
              </div>
            </div>
          )}

          {/* Advanced Mode: Full 10s Hook Engine + 20 2026 Effects + Drag & Drop Layer Editor */}
          {uiMode === 'advanced' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start pt-1">
              <div className="xl:col-span-7">
                <HookEnginePanel
                  hookConfig={project.hookConfig}
                  effects={project.effects}
                  currentTimeSec={timelineTimeSec}
                  onChangeHook={(next) => onUpdateProject((p) => ({ ...p, hookConfig: next }))}
                  onChangeEffects={(patch) =>
                    onUpdateProject((p) => ({ ...p, effects: { ...p.effects, ...patch } }))
                  }
                  onReplayHook={handleReplayHookLocal}
                  onPlayFullReel={handlePlayFullReelLocal}
                />
              </div>
              <div className="xl:col-span-5">
                <LayerEditorPanel
                  layers={project.layers}
                  durationSec={Math.max(15, trimmedDuration)}
                  currentTimeSec={timelineTimeSec}
                  hookMarkers={project.hookConfig?.markers ?? [2, 4, 7, 10]}
                  hookEnabled={Boolean(project.hookConfig?.enabled)}
                  onChangeLayers={(next) => onUpdateProject((p) => ({ ...p, layers: next }))}
                  onSeek={(relSec) => onSeekAbsolute(trimStart + relSec)}
                />
              </div>
            </div>
          )}

          {isHookSimPlaying && (
            <p className="text-[11px] text-amber-300">
              Playing 0–{project.hookConfig?.durationSec ?? 10}s Hook preview (visual simulation; add a song in Step 1 for audio sync).
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex-1 xs:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back: Add Song
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 xs:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors"
            >
              Next: Preview Video
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 — PREVIEW */}
      {step === 3 && (
        <div className="space-y-4">
          <PreviewStage
            project={project}
            audioEngine={audioEngine}
            timelineTimeSec={timelineTimeSec}
            isPlaying={isPlaying}
            onChangeFormat={(format: AspectFormat) =>
              onUpdateProject((p) => ({ ...p, format }))
            }
            onChangeFps={(fps: 24 | 30) => onUpdateProject((p) => ({ ...p, fps }))}
            onRenameProject={(name) =>
              onUpdateProject((p) => ({
                ...p,
                name: sanitizeText(name, 80) || 'Untitled Music Video',
              }))
            }
            onPlayPause={onPlayPause}
            onStop={onStop}
            onJumpToEdit={handleJumpToEdit}
            showVerificationBar
          />

          {onUploadBgMusic &&
            onSelectLibraryBgMusic &&
            onRemoveBgMusic &&
            onUpdateBgMusicConfig &&
            onUploadSfx &&
            onRemoveSfx &&
            onUpdateSfxConfig &&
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
                trimmedDuration={trimmedDuration}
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
                onUpdateMainAudioVolume={onUpdateVolume}
                onToggleMainAudioMute={onToggleMainAudioMute}
                onUpdateCartoonDance={onUpdateCartoonDance}
                onUpdateVideoEffectPresets={onUpdateVideoEffectPresets}
                bgmAddStatusMessage={bgmAddStatusMessage}
                bgmAddProgressState={bgmAddProgressState}
                bgmAddError={bgmAddError}
              />
            )}

          <TimelinePanel
            tracks={project.tracks}
            duration={trimmedDuration}
            currentTime={timelineTimeSec}
            onSeekTimeline={(relSec) => onSeekAbsolute(trimStart + relSec)}
            onToggleTrack={(trackId: TrackId) =>
              onUpdateProject((p) => ({
                ...p,
                tracks: p.tracks.map((t) =>
                  t.id === trackId ? { ...t, enabled: !t.enabled } : t,
                ),
              }))
            }
            onUpdateTrackRange={(trackId: TrackId, startTime: number, endTime: number) =>
              onUpdateProject((p) => ({
                ...p,
                tracks: p.tracks.map((t) =>
                  t.id === trackId
                    ? {
                        ...t,
                        startTime: Math.max(0, startTime),
                        endTime: Math.max(startTime + 0.5, endTime),
                      }
                    : t,
                ),
              }))
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex-1 xs:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back: Video Design
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="flex-1 xs:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors"
            >
              Next: Export MP4
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4 — EXPORT MP4 */}
      {step === 4 && (
        <div className="p-4 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Step 4 — Export MP4 Video
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose your video resolution and quality, then export an MP4 file directly in your browser.
            </p>
          </div>

          <ExportPanel
            project={project}
            audioBuffer={audioEngine.getBuffer()}
            bgMusicBuffer={bgMusicBuffer}
            sfxBuffer={sfxBuffer}
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
            onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
            onChangeShortFormDuration={handleSelectShortFormDuration}
            onExportComplete={onExportComplete}
            onExportLifecycleChange={onExportLifecycleChange}
            onSendToYouTube={onSendToYouTube}
            onBackToPreview={() => setStep(3)}
          />
        </div>
      )}
      </>
      )}
    </div>
  );
}
