import { useEffect, useRef, useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import type { AffiliateBusinessTemplate, AffiliateTemplateId } from '../types/studio';
import { AFFILIATE_BUSINESS_TEMPLATES } from '../data/affiliateTemplates';
import { renderAffiliateTemplateCardCanvas } from '../utils/affiliateRenderer';

interface AffiliateTemplateThumbProps {
  template: AffiliateBusinessTemplate;
  animate: boolean;
  width?: number;
  height?: number;
  className?: string;
}

function AffiliateTemplateThumb({
  template,
  animate,
  width = 162,
  height = 288,
  className = '',
}: AffiliateTemplateThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (!animate) {
      renderAffiliateTemplateCardCanvas(canvas, template, 1.2);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      renderAffiliateTemplateCardCanvas(canvas, template, (now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [template, animate]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={className || 'w-full h-full object-cover block'}
    />
  );
}

interface AffiliateTemplateGalleryProps {
  selectedTemplateId?: AffiliateTemplateId;
  onApplyTemplate: (tpl: AffiliateBusinessTemplate) => void;
}

export function AffiliateTemplateGallery({
  selectedTemplateId,
  onApplyTemplate,
}: AffiliateTemplateGalleryProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewTpl, setPreviewTpl] = useState<AffiliateBusinessTemplate | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const categories = [
    'All',
    ...Array.from(new Set(AFFILIATE_BUSINESS_TEMPLATES.map((t) => t.category))),
  ];

  const visible =
    categoryFilter === 'All'
      ? AFFILIATE_BUSINESS_TEMPLATES
      : AFFILIATE_BUSINESS_TEMPLATES.filter((t) => t.category === categoryFilter);

  return (
    <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs sm:text-sm font-semibold text-white">
            Business Selling Templates ({AFFILIATE_BUSINESS_TEMPLATES.length} Original Designs)
          </h2>
          <p className="text-[11px] text-slate-400">
            Switching templates keeps your product photos, pricing, features, CTA, link, and caption intact.
          </p>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-md text-[11px] whitespace-nowrap transition-colors border ${
                categoryFilter === cat
                  ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                  : 'bg-[#080C17] text-slate-300 border-white/[0.08] hover:border-amber-400/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
        {visible.map((tpl) => {
          const isSelected = tpl.id === selectedTemplateId;
          return (
            <div
              key={tpl.id}
              onMouseEnter={() => setHoveredId(tpl.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`shrink-0 w-[138px] sm:w-[152px] snap-start rounded-xl overflow-hidden border transition-colors bg-[#080C17] flex flex-col ${
                isSelected
                  ? 'border-amber-400 ring-1 ring-amber-400/60'
                  : 'border-white/[0.1] hover:border-amber-400/50'
              }`}
            >
              <button
                type="button"
                onClick={() => onApplyTemplate(tpl)}
                className="relative aspect-[9/16] w-full overflow-hidden bg-slate-950 text-left"
              >
                <AffiliateTemplateThumb
                  template={tpl}
                  animate={hoveredId === tpl.id || isSelected}
                />
                {isSelected && (
                  <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold">
                    <Check className="h-2.5 w-2.5" />
                    Active
                  </span>
                )}
              </button>
              <div className="p-2 space-y-1.5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-white truncate">{tpl.name}</p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {tpl.category} · <span className="capitalize">{tpl.recommendedEffectLevel ?? 'professional'}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    className={`flex-1 py-1 rounded text-[10px] font-semibold transition-colors ${
                      isSelected
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    {isSelected ? 'Applied' : 'Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTpl(tpl)}
                    className="p-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300"
                    aria-label={`Preview ${tpl.name}`}
                    title="Preview template"
                  >
                    <Eye className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {previewTpl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-[#0D1322] border border-white/[0.12] p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{previewTpl.name}</h3>
                <p className="text-[11px] text-slate-400">{previewTpl.category} · {previewTpl.shortTag}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="p-1.5 rounded-lg bg-white/[0.06] text-slate-300 hover:text-white"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-[9/16] max-h-[420px] mx-auto rounded-xl overflow-hidden border border-white/[0.1] bg-slate-950">
              <AffiliateTemplateThumb
                template={previewTpl}
                animate={true}
                width={270}
                height={480}
              />
            </div>
            <div className="space-y-1 text-xs text-slate-300">
              <p>{previewTpl.description}</p>
              <p className="text-[11px] text-slate-400">
                Layout: <span className="text-slate-200">{previewTpl.compositionStyle ?? previewTpl.layoutKind}</span> · Recommended Effect:{' '}
                <span className="text-amber-300 capitalize">{previewTpl.recommendedEffectLevel ?? 'professional'}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="px-3 py-1.5 rounded-lg text-xs bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyTemplate(previewTpl);
                  setPreviewTpl(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
              >
                Apply Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
