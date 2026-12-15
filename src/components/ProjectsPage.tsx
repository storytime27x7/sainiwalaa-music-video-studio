import { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { FORMAT_SPECS, type StudioProject } from '../types/studio';
import { getBrowserStorageEstimate } from '../utils/mediaStorage';
import { exportProjectToJson, importProjectFromJson } from '../utils/projectStorage';
import { FILE_LIMITS, formatBytes, sanitizeText } from '../utils/security';

interface ProjectsPageProps {
  projects: StudioProject[];
  activeProjectId: string;
  onCreateProject: () => void;
  onOpenProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProject: (project: StudioProject) => void;
}

export function ProjectsPage({
  projects,
  activeProjectId,
  onCreateProject,
  onOpenProject,
  onRenameProject,
  onDeleteProject,
  onImportProject,
}: ProjectsPageProps) {
  const importRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ usageBytes: number; quotaBytes: number } | null>(null);

  useEffect(() => {
    void getBrowserStorageEstimate().then(setStorageInfo);
  }, [projects.length]);

  const handleDownloadJson = (project: StudioProject) => {
    const json = exportProjectToJson(project);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'project'}.sainiwalaa.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (file.size > FILE_LIMITS.PROJECT_JSON_MAX_BYTES) {
      setErrorMsg('Project JSON file exceeds 10 MB limit.');
      return;
    }
    try {
      const text = await file.text();
      const imported = importProjectFromJson(text);
      onImportProject(imported);
      setStatusMsg(`Imported "${imported.name}". Re-upload your MP3/WAV audio in the studio to render.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not import project JSON.');
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.5rem)] font-bold text-white">
            My Projects
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Projects store your visualizer, lyrics, timeline, and typography locally in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void handleImportFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-100 border border-white/[0.08] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={onCreateProject}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            New Project
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="rounded-xl bg-[#0C1324]/95 border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
        {projects.map((proj) => {
          const isCurrent = proj.id === activeProjectId;
          const isEditing = editingId === proj.id;
          const spec = FORMAT_SPECS[proj.format];

          return (
            <div
              key={proj.id}
              className={`p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                isCurrent ? 'bg-amber-400/[0.04]' : 'hover:bg-white/[0.025]'
              }`}
            >
              <div className="min-w-0 flex-1">
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = sanitizeText(draftName, 80);
                      if (clean) onRenameProject(proj.id, clean);
                      setEditingId(null);
                    }}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoFocus
                      className="w-full sm:w-auto sm:flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#070B14] border border-amber-400 text-sm text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 min-h-[36px] rounded text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2.5 py-1.5 min-h-[36px] text-xs text-slate-400 hover:text-slate-200"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="font-display text-base font-semibold text-white truncate">
                      {proj.name}
                    </h2>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-amber-400 whitespace-nowrap shrink-0">
                        · Active
                      </span>
                    )}
                  </div>
                )}

                <p className="text-xs text-slate-400 font-mono tabular-nums mt-1 break-words">
                  {spec.width}×{spec.height} · {proj.fps} FPS · {proj.visualizer.type} · {proj.captions.length} captions · Updated {new Date(proj.updatedAt).toLocaleString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => onOpenProject(proj.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-sm shadow-amber-500/20 transition-colors whitespace-nowrap"
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                  Open in Studio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(proj.id);
                    setDraftName(proj.name);
                  }}
                  title="Rename project"
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.11] hover:border-amber-400/35 text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap"
                >
                  <Edit3 className="h-3.5 w-3.5 shrink-0" />
                  Rename
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadJson(proj)}
                  title="Export settings as JSON"
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.11] hover:border-amber-400/35 text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  Export JSON
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    title="Delete project"
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-500/12 border border-white/[0.08] transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Browser Storage & Recovery Info */}
      <div className="p-4 rounded-xl bg-[#080C17] border border-white/[0.08] flex flex-wrap items-start justify-between gap-4 text-xs text-slate-400">
        <div className="flex items-start gap-2.5 max-w-2xl min-w-0">
          <Database className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="font-medium text-slate-200">Browser-Local Storage & Limitations</p>
            <p className="leading-relaxed">
              Project settings stay in <code className="text-slate-300">localStorage</code> while large uploaded MP3/WAV audio, logos, and background media are cached in <code className="text-slate-300">IndexedDB</code> on this device so projects can recover after page refresh. Private/incognito sessions or clearing browser site data will erase cached media, and JSON exports store settings only (re-upload audio if moving between devices).
            </p>
          </div>
        </div>
        {storageInfo && storageInfo.quotaBytes > 0 && (
          <div className="font-mono tabular-nums text-[11px] text-slate-300 break-words">
            Browser Quota Used: {formatBytes(storageInfo.usageBytes)} / {formatBytes(storageInfo.quotaBytes)}
          </div>
        )}
      </div>
    </div>
  );
}
