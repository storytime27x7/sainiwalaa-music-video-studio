import {
  ArrowRight,
  FolderOpen,
  Music2,
  Plus,
  ShoppingBag,
  UploadCloud,
} from 'lucide-react';
import { FORMAT_SPECS, type PageId, type StudioProject, type VideoTemplate } from '../types/studio';
import { BrandLogo } from './BrandLogo';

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
  onCreateProject,
}: DashboardPageProps) {
  const activeSpec = FORMAT_SPECS[activeProject.format];

  const primaryTools = [
    {
      id: 'song-create',
      stepLabel: '1. Song Create',
      description:
        'Single Song MP4 or Multi-Song Music Bundle with 16 built-in background tracks, independent volumes, fades, and effects.',
      cta: 'Open Song Create',
      icon: Music2,
      featured: true,
      onClick: () => onNavigate('studio'),
    },
    {
      id: 'affiliate-video',
      stepLabel: '2. Affiliate Video',
      description:
        'Professional product advertisement videos with category templates, 90s / 150s / audio-match duration, and AI Affiliate Assistant.',
      cta: 'Open Affiliate Video',
      icon: ShoppingBag,
      featured: false,
      onClick: () => onNavigate('affiliate'),
    },
    {
      id: 'youtube-upload',
      stepLabel: '3. YouTube Upload',
      description:
        'Download MP4 or upload straight to YouTube with OAuth and prefilled approved titles, descriptions, tags, and hashtags.',
      cta: 'Open YouTube Upload',
      icon: UploadCloud,
      featured: false,
      onClick: () => onNavigate('youtube'),
    },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-[1280px] mx-auto space-y-6 sm:space-y-8">
      {/* Clean SAINIWALAA 3-Tool Studio Hero */}
      <section className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch rounded-2xl bg-gradient-to-br from-[#0F1830] via-[#0B1222] to-[#080D1A] border border-amber-400/20 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl"
        />
        <div className="relative z-10 lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="group/brand flex items-center gap-4 sm:gap-6">
              <BrandLogo variant="hero" active />
              <div className="min-w-0">
                <span className="sainiwalaa-wordmark-stage">
                  <span className="sainiwalaa-brand-text sainiwalaa-brand-text--hero block font-display text-2xl sm:text-3xl font-bold tracking-wider uppercase leading-tight">
                    SAINIWALAA
                  </span>
                </span>
                <span className="block text-xs sm:text-sm font-semibold text-amber-300/95 tracking-wide mt-0.5">
                  Music Video Studio
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-[clamp(1.45rem,3.1vw,2.15rem)] leading-tight font-bold tracking-tight text-white text-balance">
                Three Simple Tools for Music &amp; Product Videos
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                Create single songs or multi-song bundles, design professional affiliate product ads, and upload straight to YouTube — processed locally in your browser.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-md shadow-amber-500/20 transition-colors min-w-0 max-w-full cursor-pointer"
            >
              <Music2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Continue: {activeProject.name}</span>
            </button>
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg text-sm font-medium bg-white/[0.06] text-slate-100 hover:bg-white/[0.1] hover:border-amber-400/35 border border-white/[0.1] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4 text-amber-400 shrink-0" />
              New Video Project
            </button>
          </div>
        </div>

        <div className="relative z-10 lg:col-span-5 min-h-[200px] lg:min-h-full bg-[#090D18] lg:border-l border-t lg:border-t-0 border-white/[0.08]">
          <img
            src="/src/assets/images/template_midnight_vinyl_1797249421265.jpg"
            alt="SAINIWALAA Music Video Studio preview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A] via-[#0B1222]/40 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5">
            <p className="text-xs text-amber-300 font-semibold">Active Project</p>
            <p className="font-display text-lg font-semibold text-white truncate mt-0.5">
              {activeProject.name}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              {activeSpec.label} ({activeSpec.ratioLabel}) · {hasAudioBuffer ? 'Audio loaded' : 'Ready to add audio'}
            </p>
          </div>
        </div>
      </section>

      {/* Only 3 Main Studio Tools */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-white tracking-tight">
          Choose a Studio Tool
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {primaryTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={tool.onClick}
                className={`group p-5 sm:p-6 rounded-xl text-left border transition-all duration-150 flex flex-col justify-between gap-5 cursor-pointer ${
                  tool.featured
                    ? 'bg-gradient-to-br from-amber-400/14 via-amber-400/5 to-[#0D1322] border-amber-400/45 hover:border-amber-300/75'
                    : 'bg-[#0C1324] border-white/[0.08] hover:border-amber-400/40 hover:bg-[#0F172D]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg ${
                        tool.featured
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/[0.06] text-amber-400 group-hover:bg-amber-400/15'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-300 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {tool.stepLabel}
                    </h3>
                    <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-xs font-semibold ${
                    tool.featured ? 'text-amber-300' : 'text-slate-200 group-hover:text-amber-300'
                  }`}
                >
                  {tool.cta} →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quiet Recent Projects Recovery Row */}
      <section className="rounded-xl bg-[#0C1324] border border-white/[0.08] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white tracking-tight">
              Recent Saved Projects
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              All existing browser-saved projects remain safe and ready to reopen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            Manage All ({projects.length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {projects.slice(0, 4).map((proj) => {
            const isCurrent = proj.id === activeProject.id;
            const targetPage: PageId = proj.mode === 'affiliate-reel' ? 'affiliate' : 'studio';
            return (
              <div
                key={proj.id}
                className={`p-3.5 rounded-lg bg-[#080C17] border transition-colors flex items-center justify-between gap-3 ${
                  isCurrent ? 'border-amber-400/35' : 'border-white/[0.06] hover:border-amber-400/30'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100 truncate">
                    {proj.name}
                    {isCurrent && (
                      <span className="text-xs font-normal text-amber-400"> · Active</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {proj.mode === 'affiliate-reel' ? 'Affiliate Video' : 'Song Create'} ·{' '}
                    {FORMAT_SPECS[proj.format].label} · {new Date(proj.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenProject(proj.id);
                    onNavigate(targetPage);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-amber-400/15 text-slate-200 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
                  Open
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
