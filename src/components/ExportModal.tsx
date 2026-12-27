import { Film, X } from 'lucide-react';
import type {
  AspectFormat,
  ExportLifecycleStatus,
  ExportedVideoResult,
  ShortFormDurationPreset,
  StudioProject,
} from '../types/studio';
import { ExportPanel } from './ExportPanel';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: StudioProject;
  audioBuffer: AudioBuffer | null;
  bgMusicBuffer?: AudioBuffer | null;
  sfxBuffer?: AudioBuffer | null;
  defaultLowMemory: boolean;
  onChangeFormat?: (format: AspectFormat) => void;
  onChangeFps?: (fps: 24 | 30) => void;
  onChangeShortFormDuration?: (preset: ShortFormDurationPreset) => void;
  onExportComplete: (result: ExportedVideoResult) => void;
  onExportLifecycleChange?: (status: ExportLifecycleStatus, message?: string) => void;
  onSendToYouTube: (result: ExportedVideoResult) => void;
}

export function ExportModal({
  open,
  onClose,
  project,
  audioBuffer,
  bgMusicBuffer = null,
  sfxBuffer = null,
  defaultLowMemory,
  onChangeFormat,
  onChangeFps,
  onChangeShortFormDuration,
  onExportComplete,
  onExportLifecycleChange,
  onSendToYouTube,
}: ExportModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-xl bg-[#0D1322] border border-white/[0.1] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="h-4 w-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-base font-semibold text-white truncate">
              Export MP4 Video
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain">
          <ExportPanel
            compact
            project={project}
            audioBuffer={audioBuffer}
            bgMusicBuffer={bgMusicBuffer}
            sfxBuffer={sfxBuffer}
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={onChangeFormat}
            onChangeFps={onChangeFps}
            onChangeShortFormDuration={onChangeShortFormDuration}
            onExportComplete={onExportComplete}
            onExportLifecycleChange={onExportLifecycleChange}
            onSendToYouTube={onSendToYouTube}
            onCloseModal={onClose}
          />
        </div>
      </div>
    </div>
  );
}
