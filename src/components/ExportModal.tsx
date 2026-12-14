import { Film, X } from 'lucide-react';
import type { AspectFormat, ExportedVideoResult, StudioProject } from '../types/studio';
import { ExportPanel } from './ExportPanel';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  project: StudioProject;
  audioBuffer: AudioBuffer | null;
  defaultLowMemory: boolean;
  onChangeFormat?: (format: AspectFormat) => void;
  onChangeFps?: (fps: 24 | 30) => void;
  onExportComplete: (result: ExportedVideoResult) => void;
  onSendToYouTube: (result: ExportedVideoResult) => void;
}

export function ExportModal({
  open,
  onClose,
  project,
  audioBuffer,
  defaultLowMemory,
  onChangeFormat,
  onChangeFps,
  onExportComplete,
  onSendToYouTube,
}: ExportModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl bg-[#0D1322] border border-white/[0.1] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Export MP4 Video
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <ExportPanel
            compact
            project={project}
            audioBuffer={audioBuffer}
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={onChangeFormat}
            onChangeFps={onChangeFps}
            onExportComplete={onExportComplete}
            onSendToYouTube={onSendToYouTube}
            onCloseModal={onClose}
          />
        </div>
      </div>
    </div>
  );
}
