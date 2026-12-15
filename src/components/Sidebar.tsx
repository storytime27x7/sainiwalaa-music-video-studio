import {
  Film,
  FolderKanban,
  HardDrive,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  Settings,
  Sliders,
  UploadCloud,
  X,
} from 'lucide-react';
import { MAX_LIBRARY_SONGS, type PageId } from '../types/studio';
import { BrandLogo } from './BrandLogo';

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
  { id: 'library', label: 'Music Library', icon: Library },
  { id: 'mixer', label: 'Audio Mixer', icon: Sliders },
  { id: 'bundle', label: 'Music Bundle Maker', icon: Layers },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'templates', label: 'Video Templates', icon: LayoutTemplate },
  { id: 'youtube', label: 'YouTube Upload', icon: UploadCloud },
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
    <div className="flex h-full flex-col bg-[#0A0F1C] border-r border-white/[0.08]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-md min-w-0"
        >
          <BrandLogo
            variant="sidebar"
            active={activePage === 'dashboard'}
            showSheen
          />
          <span className="min-w-0">
            <span className="block font-display text-sm font-bold tracking-wide text-slate-100 whitespace-nowrap">
              SAINIWALAA
            </span>
            <span className="block text-[11px] font-medium text-amber-400/90 whitespace-nowrap">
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
              className={`w-full min-h-[42px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                isActive
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'text-slate-300 hover:bg-white/[0.04] hover:text-white border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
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
        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
          <a
            href="/privacy-policy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('privacy');
              onCloseMobile();
            }}
            className={`py-1 hover:text-amber-300 transition-colors ${
              activePage === 'privacy' ? 'text-amber-300 font-medium' : 'text-slate-400'
            }`}
          >
            Privacy Policy
          </a>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <a
            href="/terms-of-service"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('terms');
              onCloseMobile();
            }}
            className={`py-1 hover:text-amber-300 transition-colors ${
              activePage === 'terms' ? 'text-amber-300 font-medium' : 'text-slate-400'
            }`}
          >
            Terms of Service
          </a>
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
