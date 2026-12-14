import {
  ArrowRight,
  AudioLines,
  CheckCircle2,
  Circle,
  Film,
  FolderOpen,
  LayoutTemplate,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { STUDIO_TEMPLATES } from '../data/templates';
import { FORMAT_SPECS, type PageId, type StudioProject, type VideoTemplate } from '../types/studio';
import { formatTime } from '../utils/srt';

interface DashboardPageProps {
  activeProject: StudioProject;
  projects: StudioProject[];
  hasAudioBuffer: boolean;
  onNavigate: (page: PageId) => void;
  onOpenProject: (projectId: string) => void;
  onApplyTemplate: (template: VideoTemplate) => void;
  onCreateProject: () => void;
}

export function DashboardPage({
  activeProject,
  projects,
  hasAudioBuffer,
  onNavigate,
  onOpenProject,
  onApplyTemplate,
  onCreateProject,
}: DashboardPageProps) {
  const format = FORMAT_SPECS[activeProject.format];
  const readinessSteps = [
    {
      label: 'Audio Track (MP3 / WAV)',
      done: hasAudioBuffer && Boolean(activeProject.audioMeta),
      detail: activeProject.audioMeta
        ? `${activeProject.audioMeta.fileName} (${formatTime(activeProject.audioMeta.trimEnd - activeProject.audioMeta.trimStart)})`
        : 'Upload an MP3 or WAV track in memory',
      action: () => onNavigate('studio'),
    },
    {
      label: 'Background & Brand Logo',
      done: Boolean(activeProject.background.imageUrl || activeProject.background.videoUrl || activeProject.background.mode === 'gradient'),
      detail: activeProject.background.imageName || `${activeProject.background.mode} backdrop`,
      action: () => onNavigate('studio'),
    },
    {
      label: 'Visualizer & Motion Effects',
      done: activeProject.visualizer.enabled,
      detail: `${activeProject.visualizer.type} visualizer · ${activeProject.fps} FPS`,
      action: () => onNavigate('templates'),
    },
    {
      label: 'Song Metadata & Lyrics',
      done: Boolean(activeProject.textOverlay.title),
      detail: `${activeProject.textOverlay.title || 'Untitled'} · ${activeProject.captions.length} caption cues`,
      action: () => onNavigate('studio'),
    },
  ];

  const completedCount = readinessSteps.filter((s) => s.done).length;

  return (
    <div className="p-5 sm:p-8 max-w-[1360px] mx-auto space-y-8">
      {/* Studio Focal Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-xl bg-[#0D1322] border border-white/[0.08] overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-amber-400">
              SAINIWALAA Music Video Studio · Browser-First Production Workspace
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Produce Audio-Reactive Music Videos Directly in Your Browser
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Load your master audio, trim sections with precision waveforms, layer studio artwork, logos, synchronized SRT lyrics, and real-time spectrum visualizers, then render standard H.264 MP4s ready for YouTube.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
            >
              <Film className="h-4 w-4" />
              Open Video Studio
            </button>
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-white/[0.05] text-slate-100 hover:bg-white/[0.09] border border-white/[0.08] transition-colors whitespace-nowrap"
            >
              Start Fresh Project
            </button>
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-amber-300 transition-colors whitespace-nowrap"
            >
              Browse Templates
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#090D18]">
          <img
            src="/src/assets/images/template_midnight_vinyl_1797249421265.jpg"
            alt="SAINIWALAA vinyl mastering turntable studio preview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1322] via-[#0D1322]/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-amber-300 font-medium">Active Workspace</p>
              <p className="font-display text-lg font-semibold text-white truncate">
                {activeProject.name}
              </p>
              <p className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
                {format.label} · {format.width}×{format.height} · {activeProject.fps} FPS
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08]">
          <p className="text-xs text-slate-400">Saved Local Projects</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {projects.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08]">
          <p className="text-xs text-slate-400">Active Output Format</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-amber-400 tabular-nums">
            {format.ratioLabel}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08]">
          <p className="text-xs text-slate-400">Synced Lyric Cues</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {activeProject.captions.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08]">
          <p className="text-xs text-slate-400">Production Checklist</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-white tabular-nums">
            {completedCount} / {readinessSteps.length}
          </p>
        </div>
      </section>

      {/* Active Project Readiness & Recent Projects */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Active Session Readiness
            </h2>
            <span className="text-xs font-mono tabular-nums text-amber-400">
              {completedCount} of {readinessSteps.length} ready
            </span>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {readinessSteps.map((step) => (
              <div
                key={step.label}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100">{step.label}</p>
                    <p className="text-xs text-slate-400 truncate">{step.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={step.action}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Recent Studio Projects
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
            >
              Manage All
            </button>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {projects.slice(0, 4).map((proj) => {
              const isCurrent = proj.id === activeProject.id;
              return (
                <div
                  key={proj.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {proj.name}
                      </p>
                      {isCurrent && (
                        <span className="text-[11px] font-medium text-amber-400">
                          · Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                      {FORMAT_SPECS[proj.format].width}×{FORMAT_SPECS[proj.format].height} · {proj.visualizer.type} · Updated {new Date(proj.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenProject(proj.id);
                      onNavigate('studio');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/[0.08] whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
                    Open
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Templates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Quick-Apply Video Templates
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Static artwork layouts and animated audio-reactive presets
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            All {STUDIO_TEMPLATES.length} Templates
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STUDIO_TEMPLATES.slice(0, 4).map((tpl) => (
            <div
              key={tpl.id}
              className="group rounded-xl bg-[#0D1322] border border-white/[0.08] overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-[#080C17] relative overflow-hidden">
                <img
                  src={tpl.previewImage}
                  alt={tpl.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1322] via-transparent to-transparent" />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-amber-400">
                    {tpl.category === 'STATIC' ? 'Static Video' : 'Animated Video'} · {tpl.visualizer.type}
                  </p>
                  <h3 className="font-display text-sm font-semibold text-white mt-0.5">
                    {tpl.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                    {tpl.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onApplyTemplate(tpl);
                    onNavigate('studio');
                  }}
                  className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-amber-400 hover:text-slate-950 text-slate-100 border border-white/[0.08] transition-colors whitespace-nowrap"
                >
                  Apply to Studio
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Overview Footer Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('studio')}
          className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] hover:border-amber-500/40 text-left transition-colors flex items-start gap-3.5"
        >
          <AudioLines className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-white">1. Browser Audio Trimming</p>
            <p className="text-xs text-slate-400 mt-1">
              Upload MP3 or WAV files into local memory, inspect waveforms, and set exact trim points.
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('studio')}
          className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] hover:border-amber-500/40 text-left transition-colors flex items-start gap-3.5"
        >
          <Sparkles className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-white">2. Real FFT Visualizers</p>
            <p className="text-xs text-slate-400 mt-1">
              6 frequency & waveform visualizers plus synchronized SRT lyrics and multi-track timeline.
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('youtube')}
          className="p-5 rounded-xl bg-[#0D1322] border border-white/[0.08] hover:border-amber-500/40 text-left transition-colors flex items-start gap-3.5"
        >
          <UploadCloud className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-white">3. Export MP4 & Upload</p>
            <p className="text-xs text-slate-400 mt-1">
              Render H.264/AAC MP4 via FFmpeg.wasm and optionally publish privately to YouTube.
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
