import { Download, Menu, Plus, Save } from 'lucide-react';
import {
  FORMAT_SPECS,
  type PageId,
  type SaveStateStatus,
  type StudioProject,
} from '../types/studio';

interface TopBarProps {
  activePage: PageId;
  activeProject: StudioProject;
  onOpenMobileNav: () => void;
  onGoDashboard?: () => void;
  onSaveProject: () => void;
  onNewProject: () => void;
  onOpenExport: () => void;
  saveFeedback: string | null;
  saveState?: SaveStateStatus;
}

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  library: 'Music Library',
  mixer: 'Audio Mixer',
  bundle: 'Music Bundle Maker',
  studio: 'Song Create',
  shayari: 'Shayari Reel',
  affiliate: 'Affiliate Video',
  'product-post': 'Product Post Studio',
  projects: 'Saved Projects',
  templates: 'Video Templates',
  'instagram-templates': 'Instagram Reels 2026',
  'hot-templates': 'Hot Templates',
  youtube: 'YouTube Upload',
  instagram: 'Instagram Reels',
  storage: 'Project Recovery & Storage',
  settings: 'Settings',
  help: 'Help & Guide',
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
};

export function TopBar({
  activePage,
  activeProject,
  onOpenMobileNav,
  onSaveProject,
  onNewProject,
  onOpenExport,
  saveFeedback,
  saveState = 'idle',
}: TopBarProps) {
  const formatInfo = FORMAT_SPECS[activeProject.format];
  const saveBadge =
    saveFeedback ??
    (saveState === 'saving'
      ? 'Saving…'
      : saveState === 'saved'
        ? 'Saved locally'
        : saveState === 'quota-exceeded'
          ? 'Quota Exceeded'
          : saveState === 'failed'
            ? 'Save Failed'
            : null);
  const saveColor =
    saveState === 'quota-exceeded' || saveState === 'failed'
      ? 'text-[#F43F5E]'
      : saveState === 'saved'
        ? 'text-[#22C55E]'
        : 'text-[#E87A3E]';

  return (
    <header className="sticky top-0 z-30 min-h-[56px] flex items-center justify-between gap-2.5 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3 bg-[var(--bg-canvas)]/92 backdrop-blur-md border-b border-[var(--border-subtle)]">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open menu"
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 rounded-lg text-zinc-300 hover:bg-white/[0.06] hover:text-zinc-100 border border-[var(--border-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer transition-colors"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-zinc-400 min-w-0">
            <span className="font-semibold text-zinc-100 sm:font-normal sm:text-zinc-400 truncate">
              {PAGE_TITLES[activePage]}
            </span>
            <span aria-hidden="true" className="hidden sm:inline shrink-0 text-zinc-600">
              /
            </span>
            <span className="hidden sm:inline truncate max-w-[220px] md:max-w-[300px] text-zinc-100 font-medium">
              {activeProject.name}
            </span>
          </div>
          <p className="sm:hidden text-[11px] text-zinc-400 truncate leading-tight">
            {activeProject.name}
          </p>
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
            <span>
              {formatInfo.width}×{formatInfo.height}
            </span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>{activeProject.fps} FPS</span>
            {saveBadge && (
              <>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className={saveColor}>{saveBadge}</span>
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
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg text-xs font-medium text-zinc-200 bg-[var(--bg-elevated)] hover:bg-white/[0.08] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#E87A3E]" />
              Save Local
            </button>
            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 min-h-[44px] rounded-lg text-xs font-semibold text-[#0B0C0E] bg-[#E87A3E] hover:bg-[#F2915A] shadow-sm shadow-[#E87A3E]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD7BA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0C0E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export MP4
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 min-h-[44px] rounded-lg text-xs font-semibold text-[#0B0C0E] bg-[#E87A3E] hover:bg-[#F2915A] shadow-sm shadow-[#E87A3E]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD7BA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0C0E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
