import { useState } from 'react';
import {
  ChevronDown,
  Disc3,
  Film,
  Flame,
  FolderKanban,
  HardDrive,
  HelpCircle,
  ImagePlus,
  Instagram,
  LayoutGrid,
  Library,
  Music2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Type,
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
  collapsed?: boolean;
  onToggleCollapse?: () => void;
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
    matchPages: [
      'studio',
      'bundle',
      'library',
      'mixer',
      'templates',
      'shayari',
      'instagram-templates',
      'hot-templates',
    ],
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

const EXPLORE_TOOL_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof Music2;
  showLibraryCount?: boolean;
}> = [
  { id: 'bundle', label: 'Music Bundle', icon: Disc3 },
  { id: 'library', label: 'Music Library', icon: Library, showLibraryCount: true },
  { id: 'mixer', label: 'Audio Mixer', icon: SlidersHorizontal },
  { id: 'templates', label: 'Video Templates', icon: Film },
  { id: 'shayari', label: 'Shayari Reel', icon: Type },
  { id: 'instagram-templates', label: 'IG 2026 Reels', icon: Sparkles },
  { id: 'hot-templates', label: 'Hot Templates', icon: Flame },
  { id: 'product-post', label: 'Product Post Studio', icon: ImagePlus },
  { id: 'instagram', label: 'Instagram Reels', icon: Instagram },
];

const UTILITY_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof FolderKanban;
  showProjectCount?: boolean;
}> = [
  { id: 'projects', label: 'Projects', icon: FolderKanban, showProjectCount: true },
  { id: 'storage', label: 'Recovery', icon: HardDrive },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'help', label: 'Help', icon: HelpCircle },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  projectCount,
  libraryCount,
  hasAudioLoaded,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const isExploreRouteActive = EXPLORE_TOOL_ITEMS.some((item) => item.id === activePage);
  const [exploreOpen, setExploreOpen] = useState(false);

  const handleNavClick = (page: PageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col bg-[var(--bg-panel)] border-r border-[var(--border-subtle)] text-[var(--text-primary)]">
      {/* Header / Brand mark + collapse or mobile close */}
      <div
        className={`flex items-center border-b border-[var(--border-subtle)] min-h-[64px] ${
          isCompact ? 'justify-center px-2 py-3' : 'justify-between px-4 py-3.5 gap-2'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          title="SAINIWALAA Studio Dashboard"
          aria-label="Go to Dashboard"
          className={`group/brand flex items-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] rounded-lg min-h-[44px] cursor-pointer ${
            isCompact ? 'justify-center w-[44px]' : 'gap-2.5 min-w-0 flex-1 px-1'
          }`}
        >
          {isCompact ? (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)] border border-[var(--accent-copper-border)] font-display text-xs font-bold tracking-wide text-[#FFD7BA] group-hover/brand:border-[#F2915A] transition-colors">
              SW
            </span>
          ) : (
            <>
              <span
                aria-hidden="true"
                className="w-1 h-7 rounded-full bg-gradient-to-b from-[#FFD7BA] via-[#F2915A] to-[#E87A3E] shadow-[0_0_10px_rgba(232,122,62,0.45)] shrink-0"
              />
              <span className="min-w-0">
                <span className="sainiwalaa-brand-text sainiwalaa-brand-text--subtle block font-display text-sm font-bold tracking-wider uppercase whitespace-nowrap">
                  SAINIWALAA
                </span>
                <span className="block text-[11px] font-medium text-[#F2915A] whitespace-nowrap">
                  Music Video Studio
                </span>
              </span>
            </>
          )}
        </button>

        {/* Mobile/tablet close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer shrink-0"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Desktop collapse toggle */}
        {!isCompact && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden lg:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer shrink-0 transition-colors"
          >
            <PanelLeftClose className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      {/* Expand button when desktop rail is collapsed */}
      {isCompact && onToggleCollapse && (
        <div className="hidden lg:flex justify-center pt-3 px-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-[#F2915A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer transition-colors"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" />
          </button>
        </div>
      )}

      {/* Main scroll area: 3 primary tools + expandable Explore Tools */}
      <nav
        className={`flex-1 overflow-y-auto overscroll-contain ${
          isCompact ? 'px-2 py-4 space-y-2' : 'px-3 py-4 space-y-2'
        }`}
        aria-label="Main studio navigation"
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchPages.includes(activePage);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              title={isCompact ? `${item.label} — ${item.subtitle}` : undefined}
              aria-label={item.label}
              aria-current={activePage === item.id ? 'page' : undefined}
              className={`w-full flex items-center rounded-xl text-left transition-all duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer ${
                isCompact
                  ? 'min-h-[48px] justify-center px-0 py-2'
                  : 'min-h-[54px] gap-3 px-3 py-2.5'
              } ${
                isActive
                  ? 'bg-gradient-to-r from-[#E87A3E]/18 via-[#E87A3E]/8 to-transparent text-[#FFD7BA] border border-[#E87A3E]/40 shadow-[inset_0_1px_0_rgba(255,215,186,0.1)]'
                  : 'text-zinc-200 hover:bg-white/[0.06] hover:text-white border border-transparent'
              }`}
            >
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[#E87A3E] text-[#0B0C0E] shadow-[0_2px_10px_rgba(232,122,62,0.3)]'
                    : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[#F2915A]'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              {!isCompact && (
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold whitespace-nowrap truncate">
                    {item.label}
                  </span>
                  <span className="block text-[11px] text-zinc-400 whitespace-nowrap truncate mt-0.5">
                    {item.subtitle}
                  </span>
                </span>
              )}
            </button>
          );
        })}

        {/* Expandable Explore Tools — preserves direct access to all secondary creation routes */}
        <div className="pt-3 mt-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              if (isCompact && onToggleCollapse) {
                onToggleCollapse();
                setExploreOpen(true);
              } else {
                setExploreOpen((open) => !open);
              }
            }}
            aria-expanded={!isCompact && exploreOpen}
            aria-label="Explore additional studio tools"
            title={isCompact ? 'Explore Tools' : undefined}
            className={`w-full min-h-[44px] flex items-center rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer ${
              isCompact ? 'justify-center px-0' : 'justify-between px-3 gap-2'
            } ${
              isExploreRouteActive
                ? 'text-[#F2915A] bg-[#E87A3E]/10'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <LayoutGrid className="h-4 w-4 shrink-0" />
              {!isCompact && (
                <span className="truncate whitespace-nowrap uppercase tracking-wider text-[11px] font-semibold">
                  Explore Tools
                </span>
              )}
            </span>
            {!isCompact && (
              <span className="flex items-center gap-1.5 shrink-0">
                {isExploreRouteActive && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#E87A3E]"
                  />
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 motion-reduce:transition-none ${
                    exploreOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            )}
          </button>

          {!isCompact && exploreOpen && (
            <div className="mt-1.5 space-y-0.5 pl-1" role="region" aria-label="Additional studio tools">
              {EXPLORE_TOOL_ITEMS.map((tool) => {
                const ToolIcon = tool.icon;
                const isActive = activePage === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleNavClick(tool.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer ${
                      isActive
                        ? 'bg-[var(--bg-elevated)] text-[#FFD7BA] border border-[#E87A3E]/35 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <ToolIcon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#E87A3E]' : 'text-zinc-400'
                        }`}
                      />
                      <span className="truncate whitespace-nowrap">{tool.label}</span>
                    </span>
                    {tool.showLibraryCount && (
                      <span className="font-mono text-[10px] tabular-nums text-zinc-400 shrink-0">
                        {libraryCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Footer utility links + Audio Memory indicator */}
      <div
        className={`border-t border-[var(--border-subtle)] pb-[max(0.75rem,env(safe-area-inset-bottom))] ${
          isCompact ? 'px-2 pt-2.5 space-y-1' : 'px-3 pt-2.5 space-y-2'
        }`}
      >
        <div className={isCompact ? 'flex flex-col items-center gap-1' : 'grid grid-cols-2 gap-1'}>
          {UTILITY_ITEMS.map((util) => {
            const UtilIcon = util.icon;
            const isActive = activePage === util.id;
            const displayLabel = util.showProjectCount
              ? `${util.label} (${projectCount})`
              : util.label;
            return (
              <button
                key={util.id}
                type="button"
                onClick={() => handleNavClick(util.id)}
                title={isCompact ? displayLabel : undefined}
                aria-label={displayLabel}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] flex items-center rounded-lg text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E] cursor-pointer ${
                  isCompact ? 'w-[44px] justify-center' : 'gap-2 px-2.5 justify-start'
                } ${
                  isActive
                    ? 'text-[#F2915A] bg-[#E87A3E]/10 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
                }`}
              >
                <UtilIcon className="h-3.5 w-3.5 shrink-0" />
                {!isCompact && <span className="truncate whitespace-nowrap">{displayLabel}</span>}
              </button>
            );
          })}
        </div>

        <div
          className={`flex items-center border-t border-[var(--border-subtle)] pt-2.5 text-[11px] tabular-nums ${
            isCompact ? 'justify-center pb-0.5' : 'justify-between px-1.5 pb-0.5'
          }`}
          title={
            hasAudioLoaded
              ? 'Audio Memory: Active song decoded in browser memory'
              : `Audio Memory: Empty (no active song loaded into editor yet — ${libraryCount} bundled MP3 tracks remain ready in the library)`
          }
        >
          {isCompact ? (
            <span
              aria-label={`Audio Memory: ${hasAudioLoaded ? 'Loaded' : 'Empty'}`}
              className={`h-2.5 w-2.5 rounded-full ${
                hasAudioLoaded
                  ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.65)]'
                  : 'bg-zinc-500'
              }`}
            />
          ) : (
            <>
              <span className="text-zinc-400">Audio Memory</span>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
                  hasAudioLoaded ? 'text-[#22C55E]' : 'text-zinc-400'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasAudioLoaded ? 'bg-[#22C55E]' : 'bg-zinc-500'
                  }`}
                />
                {hasAudioLoaded ? 'Loaded' : 'Empty'}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ease-out motion-reduce:transition-none ${
          collapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Studio navigation">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-2xl shadow-black/60">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
