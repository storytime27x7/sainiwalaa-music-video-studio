import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Heart,
  Instagram,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { INSTAGRAM_2026_TEMPLATES } from '../data/instagramTemplates';
import {
  INSTAGRAM_TEMPLATE_CATEGORIES,
  type InstagramReelTemplate,
  type InstagramTemplateCategory,
  type StudioProject,
} from '../types/studio';
import { renderInstagramTemplateCardCanvas } from '../utils/canvasInstagramStyles';
import { renderStudioFrame } from '../utils/canvasRenderer';
import { ensureStudioFontsLoaded } from '../utils/fonts';
import { createNewProject } from '../utils/projectStorage';

interface InstagramTemplatesPageProps {
  activeTemplateId: string | null;
  favoriteIds: string[];
  onToggleFavorite: (templateId: string) => void;
  onApplyTemplate: (template: InstagramReelTemplate) => void;
}

function InstagramCardCanvasPreview({
  template,
  fontsReady,
}: {
  template: InstagramReelTemplate;
  fontsReady: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    renderInstagramTemplateCardCanvas(canvas, template, 1.8);
  }, [template, fontsReady]);

  return (
    <canvas
      ref={ref}
      width={270}
      height={480}
      aria-label={`${template.name} visual preview`}
      className="w-full h-full object-cover"
    />
  );
}

export function InstagramTemplatesPage({
  activeTemplateId,
  favoriteIds,
  onToggleFavorite,
  onApplyTemplate,
}: InstagramTemplatesPageProps) {
  const [categoryFilter, setCategoryFilter] =
    useState<InstagramTemplateCategory>('All Instagram');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [fontsReady, setFontsReady] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<InstagramReelTemplate | null>(null);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [previewTimeOffset, setPreviewTimeOffset] = useState(0);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    void ensureStudioFontsLoaded(['Outfit', 'Plus Jakarta Sans', 'Georgia', 'Noto Sans Devanagari']).then(
      () => {
        if (active) setFontsReady(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const visibleTemplates = INSTAGRAM_2026_TEMPLATES.filter((t) => {
    if (favoritesOnly && !favoriteIds.includes(t.id)) return false;
    const matchesCat =
      categoryFilter === 'All Instagram' || t.igCategories.includes(categoryFilter);
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.animationStyle.toLowerCase().includes(q) ||
      (t.recommendedUse ?? '').toLowerCase().includes(q) ||
      t.igCategories.some((c) => c.toLowerCase().includes(q));
    return matchesCat && matchesQuery;
  });

  // Live animated 9:16 preview modal matching exported MP4 rendering pipeline
  useEffect(() => {
    if (!previewTemplate) return;
    let rafId = 0;
    let cancelled = false;
    const base = createNewProject(previewTemplate.name);
    const demoProject: StudioProject = {
      ...base,
      format: 'shorts',
      fps: 30,
      instagramStyleId: previewTemplate.instagramStyleId,
      showSafeZoneGuides: showSafeZone,
      visualizer: { ...previewTemplate.visualizer },
      effects: { ...previewTemplate.effects },
      background: {
        ...base.background,
        ...previewTemplate.background,
      },
      textOverlay: {
        ...base.textOverlay,
        ...previewTemplate.textStyle,
        title:
          previewTemplate.sampleHindiText ||
          previewTemplate.sampleEnglishText ||
          previewTemplate.name,
        artist: previewTemplate.name,
        subtitle: previewTemplate.animationStyle,
        album: '',
      },
      captions: [],
    };

    const start = performance.now();
    const freq = new Uint8Array(128);
    const td = new Uint8Array(128);

    void ensureStudioFontsLoaded([
      previewTemplate.textStyle.fontFamily ?? 'Outfit',
      'Noto Sans Devanagari',
    ]).then(() => {
      if (cancelled) return;
      const tick = () => {
        const canvas = previewCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const t = previewTimeOffset + (performance.now() - start) / 1000;
        for (let i = 0; i < 128; i++) {
          const wave = Math.sin(t * 4.2 + i * 0.25) * 0.5 + 0.5;
          const bass = Math.exp(-i / 28) * (0.65 + 0.35 * Math.sin(t * 6.5));
          freq[i] = Math.round(Math.min(255, wave * 110 + bass * 165));
          td[i] = Math.round(128 + Math.sin(t * 9 + i * 0.3) * 58);
        }

        renderStudioFrame(
          ctx,
          540,
          960,
          demoProject,
          {
            frequencyData: freq,
            timeDomainData: td,
            rms: 0.45 + Math.sin(t * 5) * 0.16,
            bass: 0.58 + Math.sin(t * 6.5) * 0.22,
            mid: 0.42,
            treble: 0.32,
          },
          t,
          { bgImage: null, bgVideo: null, logoImage: null },
        );

        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [previewTemplate, showSafeZone, previewTimeOffset]);

  return (
    <div className="p-4 sm:p-8 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.25rem,2.6vw,1.65rem)] font-bold text-white flex items-center gap-2.5">
            <Instagram className="h-6 w-6 text-amber-400 shrink-0" />
            <span>Instagram Reels 2026 Collection ({INSTAGRAM_2026_TEMPLATES.length})</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Vertical 9:16 templates (1080×1920, 30 FPS) with distinct visual styles, Hindi &amp; English typography, and Instagram-safe layouts. Your 40 existing studio templates stay untouched.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 2026 reels..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0C1324] border border-white/[0.1] text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              favoritesOnly
                ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                : 'bg-[#0C1324] text-slate-300 border-white/[0.08] hover:border-amber-400/40'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-slate-950' : ''}`} />
            Favorites ({favoriteIds.length})
          </button>
        </div>
      </div>

      {/* 14 Instagram 2026 Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {INSTAGRAM_TEMPLATE_CATEGORIES.map((cat) => {
          const count =
            cat === 'All Instagram'
              ? INSTAGRAM_2026_TEMPLATES.length
              : INSTAGRAM_2026_TEMPLATES.filter((t) => t.igCategories.includes(cat)).length;
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                  : 'bg-[#0C1324] text-slate-300 border-white/[0.08] hover:border-amber-400/40'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {visibleTemplates.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0C1324] border border-white/[0.08] text-center space-y-3">
          <p className="text-sm font-medium text-white">No Instagram templates match this filter</p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All Instagram');
              setFavoritesOnly(false);
              setQuery('');
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {visibleTemplates.map((tpl) => {
            const isApplied = activeTemplateId === tpl.id;
            const isFav = favoriteIds.includes(tpl.id);
            return (
              <article
                key={tpl.id}
                className={`rounded-xl bg-[#0C1324] border transition-colors overflow-hidden flex flex-col ${
                  isApplied
                    ? 'border-amber-400/80'
                    : 'border-white/[0.08] hover:border-amber-400/40'
                }`}
              >
                {/* Distinct 9:16 real canvas visual preview */}
                <div className="aspect-[9/12] bg-[#060911] relative overflow-hidden">
                  <InstagramCardCanvasPreview template={tpl} fontsReady={fontsReady} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C1324] via-transparent to-transparent pointer-events-none" />
                  <button
                    type="button"
                    aria-label={isFav ? `Remove ${tpl.name} from favorites` : `Add ${tpl.name} to favorites`}
                    onClick={() => onToggleFavorite(tpl.id)}
                    className="absolute top-3 right-3 h-9 w-9 rounded-lg bg-[#070B14]/75 hover:bg-[#070B14] border border-white/[0.12] flex items-center justify-center transition-colors"
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-200'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="text-amber-400 font-medium truncate">
                        {tpl.igCategories[0]}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {tpl.defaultDurationSec ?? 30}s · 9:16
                      </span>
                    </div>

                    <h2 className="font-display text-base font-semibold text-white leading-snug">
                      {tpl.name}
                    </h2>

                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                      {tpl.animationStyle} · {tpl.recommendedUse}
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex items-center gap-1" aria-label="Color palette">
                        {tpl.colorPalette.map((hex, i) => (
                          <span
                            key={i}
                            className="h-3.5 w-3.5 rounded-sm border border-white/15"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-500 truncate">
                        {tpl.igCategories.slice(1).join(' · ') || 'Custom FX'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewTimeOffset(0);
                        setPreviewTemplate(tpl);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/[0.08] whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5 text-amber-400" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyTemplate(tpl)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        isApplied
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      }`}
                    >
                      {isApplied && <Check className="h-3.5 w-3.5" />}
                      {isApplied ? 'Applied' : 'Apply'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Live 9:16 Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-xl bg-[#0D1322] border border-white/[0.1] overflow-hidden shadow-2xl my-auto">
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-400 truncate">
                  {previewTemplate.igCategories.join(' · ')}
                </p>
                <h3 className="font-display text-base font-semibold text-white truncate">
                  {previewTemplate.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewTemplate(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-white shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 bg-[#05080F] overflow-y-auto flex flex-col items-center gap-3">
              <canvas
                ref={previewCanvasRef}
                width={540}
                height={960}
                className="rounded-lg border border-white/[0.1] max-h-[54vh] aspect-[9/16]"
              />
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => setShowSafeZone((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
                    showSafeZone
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-white/[0.05] border-white/[0.08] text-slate-300'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Safe-Zone Guide: {showSafeZone ? 'On' : 'Off'}
                </button>
                <label className="inline-flex items-center gap-2">
                  <span className="text-slate-400">Preview Offset</span>
                  <input
                    type="range"
                    min={0}
                    max={15}
                    step={0.5}
                    value={previewTimeOffset}
                    onChange={(e) => setPreviewTimeOffset(Number(e.target.value))}
                    className="studio-range w-24"
                  />
                  <span className="font-mono tabular-nums text-[11px]">{previewTimeOffset.toFixed(1)}s</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-white/[0.08] shrink-0">
              <p className="text-xs text-slate-400 flex-1 min-w-[200px]">
                {previewTemplate.description}
              </p>
              <button
                type="button"
                onClick={() => {
                  onApplyTemplate(previewTemplate);
                  setPreviewTemplate(null);
                }}
                className="w-full sm:w-auto px-4 py-2.5 min-h-[40px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                Apply to Studio (9:16)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
