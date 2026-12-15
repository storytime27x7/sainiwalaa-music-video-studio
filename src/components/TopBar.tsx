import { Download, Menu, Plus, Save } from 'lucide-react';
import { FORMAT_SPECS, type PageId, type StudioProject } from '../types/studio';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  activePage: PageId;
  activeProject: StudioProject;
  onOpenMobileNav: () => void;
  onGoDashboard?: () => void;
  onSaveProject: () => void;
  onNewProject: () => void;
  onOpenExport: () => void;
  saveFeedback: string | null;
}

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  library: 'Music Library',
  mixer: 'Audio Mixer',
  bundle: 'Music Bundle Maker',
  studio: 'Video Studio',
  projects: 'My Projects',
  templates: 'Video Templates',
  youtube: 'YouTube Upload',
  storage: 'Storage Manager',
  settings: 'Settings',
  help: 'Help & Guide',
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
};

export function TopBar({
  activePage,
  activeProject,
  onOpenMobileNav,
  onGoDashboard,
  onSaveProject,
  onNewProject,
  onOpenExport,
  saveFeedback,
}: TopBarProps) {
  const formatInfo = FORMAT_SPECS[activeProject.format];

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6 py-3 sm:py-3.5 bg-[#070B14]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open menu"
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0 rounded-lg p-2 text-slate-300 hover:bg-white/[0.06] border border-white/[0.08]"
        >
          <Menu className="h-5 w-5" />
        </button>

        {onGoDashboard ? (
          <button
            type="button"
            onClick={onGoDashboard}
            aria-label="Go to SAINIWALAA Studio Dashboard"
            className="group/brand lg:hidden shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <BrandLogo variant="topbar" showOrbit={false} showFloat={false} />
          </button>
        ) : (
          <BrandLogo variant="topbar" showOrbit={false} showFloat={false} className="lg:hidden" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-400 min-w-0">
            <span className="font-medium text-slate-200 sm:font-normal sm:text-slate-400 truncate">
              {PAGE_TITLES[activePage]}
            </span>
            <span aria-hidden="true" className="hidden sm:inline shrink-0">/</span>
            <span className="hidden sm:inline truncate max-w-[220px] md:max-w-[300px] text-slate-200 font-medium">
              {activeProject.name}
            </span>
          </div>
          <p className="sm:hidden text-[11px] text-slate-400 truncate leading-tight">
            {activeProject.name}
          </p>
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
            <span>{formatInfo.width}×{formatInfo.height}</span>
            <span aria-hidden="true">·</span>
            <span>{activeProject.fps} FPS</span>
            {saveFeedback && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">{saveFeedback}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {activePage === 'studio' ? (
          <>
            <button
              type="button"
              onClick={onSaveProject}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5 text-amber-400" />
              Save Local
            </button>
            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export MP4
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="xs:hidden">New Video</span>
            <span className="hidden xs:inline">New Video Project</span>
          </button>
        )}
      </div>
    </header>
  );
}
