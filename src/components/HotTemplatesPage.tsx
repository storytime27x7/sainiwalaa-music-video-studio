import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Heart,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HOT_TEMPLATE_CATEGORIES,
  type HotSlideTemplate,
  type HotTemplateCategory,
} from '../types/studio';
import { HOT_SLIDE_TEMPLATES } from '../data/hotTemplates';
import { renderHotTemplateCardCanvas } from '../utils/slideRenderer';

interface HotTemplatesPageProps {
  favoriteIds: string[];
  onToggleFavorite: (templateId: string) => void;
  onApplyTemplate: (template: HotSlideTemplate) => void;
}

const HotTemplateCardPreview: React.FC<{
  template: HotSlideTemplate;
  hovered: boolean;
}> = ({ template, hovered }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const w = template.format === 'square' ? 320 : 270;
  const h = template.format === 'square' ? 320 : 480;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = w;
    canvas.height = h;
    renderHotTemplateCardCanvas(canvas, template, 0.9);
    if (!hovered) return;

    let raf = 0;
    const start = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      renderHotTemplateCardCanvas(canvas, template, 0.9 + elapsed);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [template, hovered, w, h]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full object-cover"
      aria-label={`${template.name} animated preview`}
    />
  );
};

export const HotTemplatesPage: React.FC<HotTemplatesPageProps> = ({
  favoriteIds,
  onToggleFavorite,
  onApplyTemplate,
}) => {
  const [category, setCategory] = useState<HotTemplateCategory>('All Hot Templates');
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<HotSlideTemplate | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!previewTemplate || !modalCanvasRef.current) return;
    const canvas = modalCanvasRef.current;
    canvas.width = previewTemplate.format === 'square' ? 540 : 405;
    canvas.height = previewTemplate.format === 'square' ? 540 : 720;
    let raf = 0;
    const start = performance.now();
    const loop = () => {
      const t = (performance.now() - start) / 1000;
      renderHotTemplateCardCanvas(canvas, previewTemplate, t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [previewTemplate]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HOT_SLIDE_TEMPLATES.filter((tpl) => {
      if (onlyFavorites && !favoriteIds.includes(tpl.id)) return false;
      if (category !== 'All Hot Templates' && !tpl.categories.includes(category)) return false;
      if (q) {
        const hay = `${tpl.name} ${tpl.description} ${tpl.categories.join(' ')} ${tpl.layoutPreset}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [category, query, onlyFavorites, favoriteIds]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-400">
            <Flame className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Hot Slide & Text Templates
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Original Slide & Story Templates
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            {HOT_SLIDE_TEMPLATES.length} original VN-inspired layouts · 1–20 photo/video slides · 23 text animations · 16 transitions · Live motion preview on hover
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search travel, fashion, wedding..."
              className="w-full rounded-lg border border-white/[0.1] bg-[#0B1120] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              onlyFavorites
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-white/[0.1] bg-[#0B1120] text-slate-300 hover:border-amber-500/40'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-rose-400 text-rose-400' : ''}`} />
            Saved ({favoriteIds.length})
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
        {HOT_TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-white/[0.08] bg-[#0B1120] text-slate-300 hover:border-white/20 hover:text-white'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Gallery Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#0B1120] p-10 text-center">
          <Sparkles className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          <p className="text-sm font-medium text-white">No templates match this filter</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All Hot Templates');
              setQuery('');
              setOnlyFavorites(false);
            }}
            className="mt-3 rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((tpl) => {
            const isFav = favoriteIds.includes(tpl.id);
            const ratioLabel = tpl.format === 'square' ? '1:1 Post' : '9:16 Reel/Story';
            return (
              <div
                key={tpl.id}
                onMouseEnter={() => setHoveredId(tpl.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D1322] transition-all hover:border-amber-500/50"
              >
                <div
                  className={`relative overflow-hidden bg-slate-950 cursor-pointer ${
                    tpl.format === 'square' ? 'aspect-square' : 'aspect-[9/16]'
                  }`}
                  onClick={() => setPreviewTemplate(tpl)}
                >
                  <HotTemplateCardPreview template={tpl} hovered={hoveredId === tpl.id} />

                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/90 text-slate-950 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                      <Play className="h-4 w-4 fill-slate-950 pl-0.5" />
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label={`Favorite ${tpl.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(tpl.id);
                    }}
                    className="absolute right-2 top-2 rounded-full bg-slate-950/75 p-1.5 text-slate-200 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                  </button>

                  {tpl.isHot && (
                    <span className="absolute left-2 top-2 rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-950">
                      HOT
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-white">{tpl.name}</h3>
                    <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                      {tpl.categories[0]} · {ratioLabel} · {tpl.defaultSlides.length} slides
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    className="mt-auto w-full rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    Apply Template
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Animated Preview Modal */}
      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B1120] shadow-2xl sm:flex-row"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-center bg-slate-950 p-4 sm:w-[52%]">
              <canvas
                ref={modalCanvasRef}
                className={`max-h-[65vh] w-auto rounded-xl border border-white/[0.08] ${
                  previewTemplate.format === 'square' ? 'aspect-square' : 'aspect-[9/16]'
                }`}
              />
            </div>

            <div className="flex flex-1 flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      {previewTemplate.name}
                    </h2>
                    <p className="text-[11px] text-amber-300">
                      {previewTemplate.categories.join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(null)}
                    aria-label="Close preview"
                    className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">
                  {previewTemplate.description}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-slate-400">
                  <div>
                    <span className="block text-slate-500">Aspect</span>
                    <span className="font-medium text-white">
                      {previewTemplate.format === 'square' ? '1:1 Post' : '9:16 Reel / Story'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Default Slides</span>
                    <span className="font-medium text-white">
                      {previewTemplate.defaultSlides.length} (up to 20)
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Text Animation</span>
                    <span className="font-medium text-white">{previewTemplate.defaultTextAnimation}</span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Transition</span>
                    <span className="font-medium text-white">{previewTemplate.defaultTransition}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplyTemplate(previewTemplate);
                    setPreviewTemplate(null);
                  }}
                  className="flex-1 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  Apply & Edit Template
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(previewTemplate.id)}
                  aria-label="Toggle favorite"
                  className="rounded-lg border border-white/[0.12] bg-slate-900 px-3 py-2.5 text-slate-200 hover:border-rose-400/50 cursor-pointer"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      favoriteIds.includes(previewTemplate.id) ? 'fill-rose-400 text-rose-400' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
