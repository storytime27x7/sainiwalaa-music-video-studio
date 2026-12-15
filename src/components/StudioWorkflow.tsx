import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Eye,
  Music2,
  Palette,
} from 'lucide-react';
import type {
  AspectFormat,
  ExportedVideoResult,
  StudioProject,
  TrackId,
  VideoTemplate,
} from '../types/studio';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import type { MediaSlot } from '../utils/mediaStorage';
import { sanitizeText } from '../utils/security';
import { AudioEditorPanel } from './AudioEditorPanel';
import { ExportPanel } from './ExportPanel';
import { PreviewStage } from './PreviewStage';
import { TimelinePanel } from './TimelinePanel';
import { VideoDesignerPanel, type DesignSection } from './VideoDesignerPanel';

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
  onSendToYouTube: (res: ExportedVideoResult) => void;
}

const STEPS: Array<{
  id: StudioStep;
  title: string;
  hindi: string;
  icon: typeof Music2;
}> = [
  { id: 1, title: 'Step 1 — Add Song', hindi: 'गाना जोड़ें', icon: Music2 },
  { id: 2, title: 'Step 2 — Video Design', hindi: 'वीडियो डिज़ाइन', icon: Palette },
  { id: 3, title: 'Step 3 — Preview', hindi: 'प्रीव्यू देखें', icon: Eye },
  { id: 4, title: 'Step 4 — Export MP4', hindi: 'MP4 एक्सपोर्ट', icon: Download },
];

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
  onSendToYouTube,
}: StudioWorkflowProps) {
  const [step, setStep] = useState<StudioStep>(1);
  const [designSection, setDesignSection] = useState<DesignSection>('background');

  const trimStart = project.audioMeta?.trimStart ?? 0;

  const handleJumpToEdit = (section: DesignSection) => {
    setDesignSection(section);
    setStep(2);
  };

  return (
    <div className="p-3.5 sm:p-6 max-w-[1440px] mx-auto space-y-4 sm:space-y-5">
      {/* Guided 4-Step Stepper */}
      <nav
        aria-label="Music video creation steps"
        className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {STEPS.map((s) => {
          const Icon = s.icon;
          const isActive = step === s.id;
          const isCompleted =
            (s.id === 1 && hasAudioBuffer) ||
            (s.id < step && !(s.id === 1 && !hasAudioBuffer));

          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              aria-current={isActive ? 'step' : undefined}
              className={`p-3 min-h-[52px] rounded-xl border text-left transition-colors flex items-center gap-3 ${
                isActive
                  ? 'bg-amber-400/15 border-amber-400 text-white'
                  : 'bg-[#0D1322] border-white/[0.08] text-slate-300 hover:border-white/20'
              }`}
            >
              <span
                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-amber-400 text-slate-950'
                    : isCompleted
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/[0.06] text-slate-400'
                }`}
              >
                {isCompleted && !isActive ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{s.title}</p>
                <p className="text-[11px] text-slate-400 truncate">{s.hindi}</p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* STEP 1 — ADD SONG */}
      {step === 1 && (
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
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
            onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
            onExportComplete={onExportComplete}
            onSendToYouTube={onSendToYouTube}
            onBackToPreview={() => setStep(3)}
          />
        </div>
      )}
    </div>
  );
}
