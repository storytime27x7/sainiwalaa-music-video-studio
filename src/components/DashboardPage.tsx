import {
  ArrowRight,
  Film,
  FolderKanban,
  FolderOpen,
  LayoutTemplate,
  Plus,
  UploadCloud,
} from 'lucide-react';
import { STUDIO_TEMPLATES } from '../data/templates';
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
  onApplyTemplate,
  onCreateProject,
}: DashboardPageProps) {
  const activeSpec = FORMAT_SPECS[activeProject.format];

  const primaryActions = [
    {
      id: 'create',
      stepLabel: '1. Create New Music Video',
      hindiHint: 'नया म्यूज़िक वीडियो बनाएं',
      description: 'Add your song, pick a design, preview, and export MP4 in 4 easy steps.',
      cta: 'Open Video Studio',
      icon: Film,
      featured: true,
      onClick: () => onNavigate('studio'),
    },
    {
      id: 'projects',
      stepLabel: '2. My Projects',
      hindiHint: 'मेरे सेव किए गए प्रोजेक्ट्स',
      description: `${projects.length} saved ${projects.length === 1 ? 'project' : 'projects'} stored safely on this browser.`,
      cta: 'Open My Projects',
      icon: FolderKanban,
      featured: false,
      onClick: () => onNavigate('projects'),
    },
    {
      id: 'templates',
      stepLabel: '3. Video Templates',
      hindiHint: 'रेडीमेड वीडियो टेम्प्लेट्स',
      description: `${STUDIO_TEMPLATES.length} ready-made static & animated music video styles.`,
      cta: 'Browse Templates',
      icon: LayoutTemplate,
      featured: false,
      onClick: () => onNavigate('templates'),
    },
    {
      id: 'youtube',
      stepLabel: '4. YouTube Upload',
      hindiHint: 'यूट्यूब पर अपलोड करें',
      description: 'Sign in with Google and upload your finished MP4 directly to YouTube.',
      cta: 'Open YouTube Upload',
      icon: UploadCloud,
      featured: false,
      onClick: () => onNavigate('youtube'),
    },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-[1320px] mx-auto space-y-6 sm:space-y-8">
      {/* Clean SAINIWALAA Studio Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch rounded-xl bg-[#0D1322] border border-white/[0.08] overflow-hidden">
        <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between gap-5 sm:gap-6">
          <div className="space-y-4">
            <div className="group/brand flex items-center gap-3.5 sm:gap-4">
              <BrandLogo variant="hero" active />
              <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tracking-wide uppercase">
                  <span className="sainiwalaa-brand-text font-display text-sm sm:text-base font-bold">
                    SAINIWALAA
                  </span>
                  <span className="text-xs font-semibold text-amber-400">
                    Music Video Studio
                  </span>
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Official Browser Audio &amp; Video Production Suite
                </p>
              </div>
            </div>

            <h1 className="font-display text-[clamp(1.5rem,3.6vw,2.25rem)] leading-tight font-bold tracking-tight text-white text-balance">
              Create Music Videos Easily in Your Browser
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Upload your MP3 or WAV song, add your logo, background, and lyrics, then export a ready-to-share MP4 video — completely private on your device.
            </p>
          </div>

          <div className="flex flex-col xs:flex-row xs:flex-wrap items-stretch xs:items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors min-w-0 max-w-full"
            >
              <Film className="h-4 w-4 shrink-0" />
              <span className="truncate">Continue: {activeProject.name}</span>
            </button>
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg text-sm font-medium bg-white/[0.05] text-slate-100 hover:bg-white/[0.09] border border-white/[0.08] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4 text-amber-400 shrink-0" />
              Start Fresh Video
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full bg-[#090D18]">
          <img
            src="/src/assets/images/template_midnight_vinyl_1797249421265.jpg"
            alt="SAINIWALAA Music Video Studio preview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1322] via-[#0D1322]/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5">
            <p className="text-xs text-amber-300 font-medium">Current Project</p>
            <p className="font-display text-lg font-semibold text-white truncate">
              {activeProject.name}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              {activeSpec.label} ({activeSpec.ratioLabel}) · {hasAudioBuffer ? 'Song loaded' : 'No song added yet'}
            </p>
          </div>
        </div>
      </section>

      {/* 4 Core Studio Destinations */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-white">
            What Would You Like to Do?
          </h2>
          <span className="text-xs text-slate-400">शुरू करने के लिए चुनें</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {primaryActions.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className={`group p-5 rounded-xl text-left border transition-colors flex flex-col justify-between gap-4 ${
                  card.featured
                    ? 'bg-amber-400/10 border-amber-400/50 hover:bg-amber-400/15'
                    : 'bg-[#0D1322] border-white/[0.08] hover:border-amber-500/40'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${
                        card.featured
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/[0.06] text-amber-400'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-300 transition-colors" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {card.stepLabel}
                    </h3>
                    <p className="text-xs text-amber-300/90 mt-0.5">{card.hindiHint}</p>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-xs font-semibold ${
                    card.featured ? 'text-amber-300' : 'text-slate-200 group-hover:text-amber-300'
                  }`}
                >
                  {card.cta} →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Secondary Section: Recent Saved Projects */}
      <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Recent Saved Projects
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Pick up any saved project right where you left off
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
          >
            View All ({projects.length})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {projects.slice(0, 4).map((proj) => {
            const isCurrent = proj.id === activeProject.id;
            return (
              <div
                key={proj.id}
                className="p-3.5 rounded-lg bg-[#080C17] border border-white/[0.06] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-slate-100 truncate">{proj.name}</p>
                    {isCurrent && (
                      <span className="text-[11px] font-medium text-amber-400 shrink-0">
                        · Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {FORMAT_SPECS[proj.format].label} · Updated{' '}
                    {new Date(proj.updatedAt).toLocaleDateString()}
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
      </section>

      {/* Secondary Section: Quick-Start Video Templates */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Ready-Made Video Templates
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose a visual style to start fast — you can customize everything later
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
          >
            See All {STUDIO_TEMPLATES.length} Templates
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
                    {tpl.category === 'STATIC' ? 'Static Layout' : 'Animated Style'}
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
                  Use This Template
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
