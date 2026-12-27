import {
  Home,
  Menu,
  Music2,
  ShoppingBag,
  UploadCloud,
} from 'lucide-react';
import type { PageId } from '../types/studio';

interface MobileBottomNavProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onOpenMenu: () => void;
}

const SONG_PAGES: PageId[] = [
  'studio',
  'bundle',
  'library',
  'mixer',
  'shayari',
  'templates',
  'instagram-templates',
  'hot-templates',
];

const YOUTUBE_PAGES: PageId[] = ['youtube', 'instagram'];

export function MobileBottomNav({
  activePage,
  onNavigate,
  onOpenMenu,
}: MobileBottomNavProps) {
  const isHome = activePage === 'dashboard';
  const isSong = SONG_PAGES.includes(activePage);
  const isAffiliate = activePage === 'affiliate';
  const isYouTube = YOUTUBE_PAGES.includes(activePage);

  const tabs: Array<{
    key: string;
    label: string;
    icon: typeof Home;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'home',
      label: 'Home',
      icon: Home,
      active: isHome,
      onClick: () => onNavigate('dashboard'),
    },
    {
      key: 'song',
      label: 'Song',
      icon: Music2,
      active: isSong,
      onClick: () => onNavigate('studio'),
    },
    {
      key: 'affiliate',
      label: 'Affiliate',
      icon: ShoppingBag,
      active: isAffiliate,
      onClick: () => onNavigate('affiliate'),
    },
    {
      key: 'youtube',
      label: 'YouTube',
      icon: UploadCloud,
      active: isYouTube,
      onClick: () => onNavigate('youtube'),
    },
    {
      key: 'more',
      label: 'More',
      icon: Menu,
      active: !isHome && !isSong && !isAffiliate && !isYouTube,
      onClick: onOpenMenu,
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-panel)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={tab.onClick}
              aria-current={tab.active && tab.key !== 'more' ? 'page' : undefined}
              aria-label={tab.key === 'more' ? 'Open more tools and settings' : tab.label}
              className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E87A3E] cursor-pointer ${
                tab.active
                  ? 'text-[#E87A3E]'
                  : 'text-zinc-400 hover:text-zinc-200 active:text-zinc-100'
              }`}
            >
              {tab.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[#E87A3E]"
                />
              )}
              <Icon className="h-5 w-5 shrink-0" />
              <span className="leading-none truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
