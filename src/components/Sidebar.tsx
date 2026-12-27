import {
  FolderKanban,
  HardDrive,
  HelpCircle,
  Music2,
  Settings,
  ShoppingBag,
  UploadCloud,
  X,
} from 'lucide-react';
import type { PageId } from '../types/studio';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  projectCount: number;
  libraryCount: number;
  hasAudioLoaded: boolean;
}

const PRIMARY_NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  subtitle: string;
  icon: typeof Music2;
  matchPages: PageId[];
}> = [
  {
    id: 'studio',
    label: 'Song Create',
    subtitle: 'Single MP4 & Music Bundle',
    icon: Music2,
    matchPages: ['studio', 'bundle', 'library', 'mixer', 'templates', 'shayari', 'instagram-templates', 'hot-templates'],
  },
  {
    id: 'affiliate',
    label: 'Affiliate Video',
    subtitle: 'Product Ads & AI Assistant',
    icon: ShoppingBag,
    matchPages: ['affiliate'],
  },
  {
    id: 'youtube',
    label: 'YouTube Upload',
    subtitle: 'Export & Publish to YouTube',
    icon: UploadCloud,
    matchPages: ['youtube', 'instagram'],
  },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  projectCount,
  hasAudioLoaded,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#090F1E]/95 border-r border-white/[0.08]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="group/brand flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md min-w-0 cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="w-1 h-7 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 shadow-[0_0_10px_rgba(251,191,36,0.45)] shrink-0"
          />
          <span className="min-w-0">
            <span className="sainiwalaa-brand-text sainiwalaa-brand-text--subtle block font-display text-sm font-bold tracking-wider uppercase whitespace-nowrap">
              SAINIWALAA
            </span>
            <span className="block text-[11px] font-medium text-amber-300/90 whitespace-nowrap">
              Music Video Studio
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* ONLY 3 PRIMARY SIDEBAR OPTIONS */}
      <nav
        className="flex-1 overflow-y-auto overscroll-contain px-3 py-5 space-y-2"
        aria-label="Main studio navigation"
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchPages.includes(activePage);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full min-h-[56px] flex items-center gap-3 px-3.5 py-3 rounded-xl text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-amber-400/20 via-amber-400/10 to-transparent text-amber-200 border border-amber-400/40 shadow-[inset_0_1px_0_rgba(253,230,138,0.12)]'
                  : 'text-slate-200 hover:bg-white/[0.06] hover:text-white border border-transparent'
              }`}
            >
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  isActive
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/[0.06] text-amber-400'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold whitespace-nowrap truncate">
                  {item.label}
                </span>
                <span className="block text-[11px] text-slate-400 whitespace-nowrap truncate mt-0.5">
                  {item.subtitle}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Quiet utility access for recovery & settings (does not clutter main nav) */}
      <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.08] space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-400">
          <button
            type="button"
            onClick={() => {
              onNavigate('projects');
              onCloseMobile();
            }}
            className={`inline-flex items-center gap-1 hover:text-amber-300 transition-colors cursor-pointer ${
              activePage === 'projects' ? 'text-amber-300 font-semibold' : ''
            }`}
          >
            <FolderKanban className="h-3 w-3" />
            Projects ({projectCount})
          </button>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <button
            type="button"
            onClick={() => {
              onNavigate('storage');
              onCloseMobile();
            }}
            className={`inline-flex items-center gap-1 hover:text-amber-300 transition-colors cursor-pointer ${
              activePage === 'storage' ? 'text-amber-300 font-semibold' : ''
            }`}
          >
            <HardDrive className="h-3 w-3" />
            Recovery
          </button>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <button
            type="button"
            onClick={() => {
              onNavigate('settings');
              onCloseMobile();
            }}
            className={`inline-flex items-center gap-1 hover:text-amber-300 transition-colors cursor-pointer ${
              activePage === 'settings' ? 'text-amber-300 font-semibold' : ''
            }`}
          >
            <Settings className="h-3 w-3" />
            Settings
          </button>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <button
            type="button"
            onClick={() => {
              onNavigate('help');
              onCloseMobile();
            }}
            className={`inline-flex items-center gap-1 hover:text-amber-300 transition-colors cursor-pointer ${
              activePage === 'help' ? 'text-amber-300 font-semibold' : ''
            }`}
          >
            <HelpCircle className="h-3 w-3" />
            Help
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-white/[0.06] tabular-nums">
          <span>Audio Memory</span>
          <span className={hasAudioLoaded ? 'text-amber-300 font-mono' : 'text-slate-500 font-mono'}>
            {hasAudioLoaded ? 'Loaded' : 'Empty'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[252px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[276px] max-w-[85vw] h-full shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
