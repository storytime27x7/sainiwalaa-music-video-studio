import {
  Feather,
  Film,
  Flame,
  FolderKanban,
  HardDrive,
  HelpCircle,
  Instagram,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  Settings,
  ShoppingBag,
  Sliders,
  UploadCloud,
  X,
} from 'lucide-react';
import { MAX_LIBRARY_SONGS, type PageId } from '../types/studio';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  projectCount: number;
  libraryCount: number;
  hasAudioLoaded: boolean;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'studio', label: 'Video Studio', icon: Film },
  { id: 'shayari', label: 'Shayari Reel', icon: Feather },
  { id: 'affiliate', label: 'Affiliate Reel', icon: ShoppingBag },
  { id: 'library', label: 'Music Library', icon: Library },
  { id: 'mixer', label: 'Audio Mixer', icon: Sliders },
  { id: 'bundle', label: 'Music Bundle Maker', icon: Layers },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'templates', label: 'Video Templates', icon: LayoutTemplate },
  { id: 'instagram-templates', label: 'IG 2026 Reels', icon: Instagram },
  { id: 'hot-templates', label: 'Hot Templates', icon: Flame },
  { id: 'youtube', label: 'YouTube Upload', icon: UploadCloud },
  { id: 'instagram', label: 'Instagram Reels', icon: Instagram },
  { id: 'storage', label: 'Storage Manager', icon: HardDrive },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'help', label: 'Help / About', icon: HelpCircle },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  projectCount,
  libraryCount,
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
          className="group/brand flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md min-w-0"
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
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-1" aria-label="Studio navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full min-h-[42px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                isActive
                  ? 'bg-gradient-to-r from-amber-400/18 via-amber-400/8 to-transparent text-amber-200 border border-amber-400/35 shadow-[inset_0_1px_0_rgba(253,230,138,0.12)]'
                  : 'text-slate-300 hover:bg-white/[0.05] hover:text-white border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'projects' && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {projectCount}
                </span>
              )}
              {item.id === 'library' && (
                <span className="text-xs font-mono tabular-nums text-amber-300">
                  {libraryCount}/{MAX_LIBRARY_SONGS}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.08] text-xs text-slate-400 space-y-2">
        <div className="flex items-center justify-between">
          <span>Audio Memory</span>
          <span className={`font-mono tabular-nums ${hasAudioLoaded ? 'text-amber-300' : 'text-slate-500'}`}>
            {hasAudioLoaded ? 'Loaded' : 'Empty'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Processing</span>
          <span className="font-mono text-slate-300">Local Browser</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
