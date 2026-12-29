import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Film,
  ImagePlus,
  Info,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AiMetadataDraft, AspectFormat } from '../types/studio';
import { validateImageFile } from '../utils/security';
import { isValidHttpsAffiliateUrl } from '../utils/aiAffiliateAssistant';
import {
  MARKETPLACE_SPECS,
  MAX_PRODUCT_POST_PHOTOS,
  PRODUCT_POST_CANVAS_SIZE,
  PRODUCT_POST_TEMPLATES,
  buildProductPostSeoDraft,
  computeProductPricing,
  renderProductPostCanvas,
  toProductPostAiMetadata,
  type ProductMarketplace,
  type ProductPostInput,
  type ProductPostSeoDraft,
  type ProductPostTemplateId,
} from '../utils/productPostDesigner';

interface UploadedProductPhoto {
  id: string;
  file: File;
  url: string;
  img: HTMLImageElement;
}

export interface ProductPostMusicReelPayload {
  imageFile: File;
  title: string;
  format: AspectFormat;
  aiMetadata: AiMetadataDraft;
}

interface ProductPostStudioPageProps {
  onCreateMusicReel: (payload: ProductPostMusicReelPayload) => Promise<void> | void;
}

const MARKETPLACE_LIST: ProductMarketplace[] = ['Amazon', 'Flipkart', 'Meesho'];

function sanitizeDownloadBase(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'sainiwalaa-product-post';
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode uploaded image.'));
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Could not export promotional image.'));
        else resolve(blob);
      },
      mimeType,
      quality,
    );
  });
}

export function ProductPostStudioPage({ onCreateMusicReel }: ProductPostStudioPageProps) {
  const [photos, setPhotos] = useState<UploadedProductPhoto[]>([]);
  const [productName, setProductName] = useState('');
  const [marketplace, setMarketplace] = useState<ProductMarketplace>('Amazon');
  const [mrp, setMrp] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [highlights, setHighlights] = useState('');
  const [ctaText, setCtaText] = useState('');
  const [includeBranding, setIncludeBranding] = useState(true);
  const [includeDisclosure, setIncludeDisclosure] = useState(true);
  const [templateId, setTemplateId] = useState<ProductPostTemplateId>('navy-gold-showcase');
  const [reelFormat, setReelFormat] = useState<AspectFormat>('square');

  const [seoDraft, setSeoDraft] = useState<ProductPostSeoDraft | null>(null);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoTags, setSeoTags] = useState('');
  const [seoHashtags, setSeoHashtags] = useState('');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isSendingReel, setIsSendingReel] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photosRef = useRef<UploadedProductPhoto[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      for (const p of photosRef.current) {
        try {
          URL.revokeObjectURL(p.url);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const input: ProductPostInput = useMemo(
    () => ({
      productName,
      marketplace,
      mrp,
      offerPrice,
      productUrl,
      highlights,
      ctaText,
      includeBranding,
      includeDisclosure,
      templateId,
    }),
    [
      productName,
      marketplace,
      mrp,
      offerPrice,
      productUrl,
      highlights,
      ctaText,
      includeBranding,
      includeDisclosure,
      templateId,
    ],
  );

  const pricing = useMemo(
    () => computeProductPricing(offerPrice, mrp),
    [offerPrice, mrp],
  );

  const hasValidUrl =
    !productUrl.trim() || isValidHttpsAffiliateUrl(productUrl);

  // Redraw 1080×1080 canvas instantaneously whenever inputs, photos, or template change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderProductPostCanvas(
      ctx,
      input,
      photos.map((p) => p.img),
    );
  }, [input, photos]);

  const showTransientStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const remaining = MAX_PRODUCT_POST_PHOTOS - photos.length;
    if (remaining <= 0) {
      setErrorMsg(`Maximum ${MAX_PRODUCT_POST_PHOTOS} product photos allowed.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const incoming = Array.from(fileList).slice(0, remaining);
    const loaded: UploadedProductPhoto[] = [];
    for (const file of incoming) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setErrorMsg(check.error || 'Unsupported image file.');
        continue;
      }
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImageElement(url);
        loaded.push({
          id: `pp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          url,
          img,
        });
      } catch {
        URL.revokeObjectURL(url);
        setErrorMsg(`Could not load "${file.name}". Please pick a valid JPG, PNG, or WebP photo.`);
      }
    }

    if (loaded.length > 0) {
      setPhotos((prev) => [...prev, ...loaded].slice(0, MAX_PRODUCT_POST_PHOTOS));
      if (fileList.length > remaining) {
        setErrorMsg(`Added ${loaded.length} photo(s). Limit is ${MAX_PRODUCT_POST_PHOTOS} product photos.`);
      } else {
        showTransientStatus(`Added ${loaded.length} real product photo(s).`);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        try {
          URL.revokeObjectURL(target.url);
        } catch {
          // ignore
        }
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleMovePhoto = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    setPhotos((prev) => {
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleGenerateSeo = () => {
    setErrorMsg(null);
    const draft = buildProductPostSeoDraft(input, photos.length);
    setSeoDraft(draft);
    setSeoTitle(draft.title);
    setSeoDescription(draft.description);
    setSeoTags(draft.keywordsTags);
    setSeoHashtags(draft.hashtags);
    showTransientStatus('Grounded SEO metadata generated strictly from your product details.');
  };

  const copyText = async (label: string, text: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      window.setTimeout(() => {
        setCopiedField((cur) => (cur === label ? null : cur));
      }, 2000);
    } catch {
      setErrorMsg('Clipboard access was blocked by the browser. Select the text and copy manually.');
    }
  };

  const handleCopyFullCommunityPost = () => {
    const lines = [
      seoTitle.trim(),
      '',
      seoDescription.trim(),
      '',
      seoHashtags.trim(),
    ].filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''));
    void copyText('community', lines.join('\n').trim());
  };

  const handleDownloadImage = async (format: 'png' | 'jpg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setErrorMsg(null);
    setIsExporting(true);
    try {
      // Ensure latest render is painted before export
      const ctx = canvas.getContext('2d');
      if (ctx) renderProductPostCanvas(ctx, input, photos.map((p) => p.img));

      const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
      const blob = await canvasToBlob(canvas, mimeType, format === 'jpg' ? 0.94 : undefined);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeDownloadBase(productName)}_${PRODUCT_POST_CANVAS_SIZE}x${PRODUCT_POST_CANVAS_SIZE}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      showTransientStatus(`Downloaded ${format.toUpperCase()} (1080×1080) promotional image.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export image.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSendToMusicReel = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setErrorMsg(null);
    setIsSendingReel(true);
    try {
      const ctx = canvas.getContext('2d');
      if (ctx) renderProductPostCanvas(ctx, input, photos.map((p) => p.img));
      const blob = await canvasToBlob(canvas, 'image/png');
      const fileName = `${sanitizeDownloadBase(productName)}_promo_1080.png`;
      const imageFile = new File([blob], fileName, { type: 'image/png' });

      const activeDraft: ProductPostSeoDraft = seoDraft
        ? {
            ...seoDraft,
            title: seoTitle || seoDraft.title,
            description: seoDescription || seoDraft.description,
            keywordsTags: seoTags || seoDraft.keywordsTags,
            hashtags: seoHashtags || seoDraft.hashtags,
          }
        : buildProductPostSeoDraft(input, photos.length);

      await onCreateMusicReel({
        imageFile,
        title: productName.trim() || `${marketplace} Product Reel`,
        format: reelFormat,
        aiMetadata: toProductPostAiMetadata(activeDraft, input),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not transfer image into Studio.');
      setIsSendingReel(false);
    }
  };

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-lg sm:text-xl font-bold text-white">
              Product Post Studio
            </h1>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 border border-amber-400/35">
              1080 × 1080 Square
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Upload 1–4 real product photos to design a crisp ecommerce promotional post and YouTube-ready SEO — then export PNG/JPG or send straight into Music Reel Studio.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 shrink-0">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Original product photos preserved
        </div>
      </div>

      {statusMsg && (
        <p className="text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-500/35 rounded-lg px-3.5 py-2.5">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs text-rose-200 bg-rose-500/15 border border-rose-500/35 rounded-lg px-3.5 py-2.5">
          {errorMsg}
        </p>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-5 items-start">
        {/* LEFT COLUMN: Product Inputs, Templates, AI SEO */}
        <div className="space-y-5 min-w-0">
          {/* 1. Upload 1–4 Real Product Photos */}
          <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ImagePlus className="h-4 w-4 text-amber-400 shrink-0" />
                  1. Product Photos
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Upload 1–4 real photos (JPG, PNG, WebP). Photos are never replaced, distorted, or cropped.
                </p>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-slate-200 tabular-nums">
                {photos.length} / {MAX_PRODUCT_POST_PHOTOS}
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              multiple
              className="hidden"
              onChange={(e) => void handlePhotoFiles(e.target.files)}
            />

            <button
              type="button"
              disabled={photos.length >= MAX_PRODUCT_POST_PHOTOS}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[56px] rounded-xl border-2 border-dashed border-amber-400/40 hover:border-amber-400 bg-[#080C17] hover:bg-amber-400/[0.05] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-200 cursor-pointer transition-colors"
            >
              <Upload className="h-4 w-4 shrink-0" />
              {photos.length >= MAX_PRODUCT_POST_PHOTOS
                ? 'Maximum 4 photos uploaded'
                : photos.length === 0
                  ? 'Upload 1–4 Real Product Photos'
                  : `Add More Photos (${MAX_PRODUCT_POST_PHOTOS - photos.length} remaining)`}
            </button>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="rounded-lg bg-[#080C17] border border-white/[0.1] p-1.5 space-y-1.5"
                  >
                    <div className="aspect-square rounded-md bg-white overflow-hidden flex items-center justify-center p-1">
                      <img
                        src={photo.url}
                        alt={photo.file.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[10px] text-slate-300 truncate px-0.5">
                      {idx + 1}. {photo.file.name}
                    </p>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMovePhoto(idx, -1)}
                          aria-label="Move photo left"
                          className="p-1 rounded bg-white/[0.06] text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === photos.length - 1}
                          onClick={() => handleMovePhoto(idx, 1)}
                          aria-label="Move photo right"
                          className="p-1 rounded bg-white/[0.06] text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(photo.id)}
                        aria-label={`Remove ${photo.file.name}`}
                        className="p-1 rounded bg-rose-500/15 text-rose-200 hover:bg-rose-500/30 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Product Details Form */}
          <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-semibold text-white">2. Product Details</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Leave optional fields blank if unavailable — discounts and claims are never invented.
              </p>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-200">Product Name</span>
              <input
                type="text"
                value={productName}
                maxLength={90}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g., Wireless Bluetooth Neckband Earphones"
                className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-200 block">Marketplace</span>
              <div className="grid grid-cols-3 gap-2">
                {MARKETPLACE_LIST.map((mpId) => {
                  const spec = MARKETPLACE_SPECS[mpId];
                  const active = marketplace === mpId;
                  return (
                    <button
                      key={mpId}
                      type="button"
                      onClick={() => setMarketplace(mpId)}
                      className={`min-h-[40px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#080C17] text-slate-200 border-white/[0.1] hover:border-amber-400/50'
                      }`}
                    >
                      {spec.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-200">MRP (₹ optional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  placeholder="e.g., 1999"
                  className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-200">Offer Price (₹ optional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  placeholder="e.g., 999"
                  className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
            </div>

            {pricing.hasValidDiscount && pricing.discountLabel && pricing.formattedSavings ? (
              <div className="rounded-lg bg-emerald-500/12 border border-emerald-500/35 px-3 py-2 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Verified Discount: <strong className="font-mono">{pricing.discountLabel}</strong>
                </span>
                <span className="font-mono font-semibold">
                  You Save {pricing.formattedSavings}
                </span>
              </div>
            ) : pricing.warning ? (
              <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                {pricing.warning}
              </p>
            ) : null}

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-200">
                Product / Affiliate URL (optional, https://)
              </span>
              <input
                type="url"
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://www.amazon.in/..."
                className={`w-full rounded-lg bg-[#080C17] border px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none ${
                  hasValidUrl
                    ? 'border-white/[0.12] focus:border-amber-400'
                    : 'border-rose-400/60 focus:border-rose-400'
                }`}
              />
              {!hasValidUrl && (
                <span className="text-[10px] text-rose-300">
                  URL must start with https:// to be included in SEO & Community copy.
                </span>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-200">
                Short Product Highlights (optional, one per line)
              </span>
              <textarea
                rows={3}
                maxLength={800}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                placeholder={'Fast charging support\nLightweight design\n1 year brand warranty (only if confirmed)'}
                className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-y"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-200">CTA Button Text (optional)</span>
                <input
                  type="text"
                  maxLength={38}
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                  placeholder={`Shop on ${marketplace}`}
                  className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </label>
              <div className="flex flex-wrap gap-3 pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBranding}
                    onChange={(e) => setIncludeBranding(e.target.checked)}
                    className="accent-amber-400 h-4 w-4"
                  />
                  SAINIWALAA Branding
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDisclosure}
                    onChange={(e) => setIncludeDisclosure(e.target.checked)}
                    className="accent-amber-400 h-4 w-4"
                  />
                  #ad Disclosure
                </label>
              </div>
            </div>
          </section>

          {/* 3. Professional Template Switcher */}
          <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">3. Choose Promotional Template</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PRODUCT_POST_TEMPLATES.map((tpl) => {
                const selected = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer space-y-2 ${
                      selected
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-white/[0.1] bg-[#080C17] hover:border-amber-400/45'
                    }`}
                  >
                    <div
                      className="h-9 rounded-lg border flex items-center justify-between px-2"
                      style={{
                        background: `linear-gradient(135deg, ${tpl.bgPrimary}, ${tpl.bgSecondary})`,
                        borderColor: tpl.cardBorder,
                      }}
                    >
                      <span
                        className="h-4 w-4 rounded-sm"
                        style={{ backgroundColor: tpl.photoFrameBg }}
                      />
                      <span
                        className="h-3.5 px-1.5 rounded-full text-[8px] font-bold flex items-center"
                        style={{ backgroundColor: tpl.accent, color: tpl.accentText }}
                      >
                        OFF
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white truncate">{tpl.name}</p>
                      <p className="text-[10px] text-slate-400 line-clamp-1">{tpl.tagline}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. AI SEO Assistant (Editable & Copyable) */}
          <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
                  4. AI SEO Assistant (Grounded)
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Generates YouTube Title, Description, Keywords/Tags & Hashtags strictly from your inputs.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateSeo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate SEO
              </button>
            </div>

            {seoDraft && seoDraft.confirmations.length > 0 && (
              <div className="rounded-lg bg-[#080C17] border border-amber-400/25 p-2.5 space-y-1">
                <p className="text-[10px] font-semibold text-amber-300 flex items-center gap-1">
                  <Info className="h-3 w-3 shrink-0" />
                  Please confirm before posting:
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-[10px] text-slate-300">
                  {seoDraft.confirmations.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3">
              {[
                { key: 'title', label: 'YouTube Title', value: seoTitle, onChange: setSeoTitle, rows: 1 },
                { key: 'desc', label: 'Description', value: seoDescription, onChange: setSeoDescription, rows: 5 },
                { key: 'tags', label: 'Keywords / Tags', value: seoTags, onChange: setSeoTags, rows: 2 },
                { key: 'hashtags', label: 'Hashtags', value: seoHashtags, onChange: setSeoHashtags, rows: 2 },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={`pp-seo-${field.key}`} className="text-xs font-medium text-slate-200">
                      {field.label}
                    </label>
                    <button
                      type="button"
                      disabled={!field.value.trim()}
                      onClick={() => void copyText(field.key, field.value)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-35 text-slate-200 border border-white/[0.1] cursor-pointer"
                    >
                      {copiedField === field.key ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-300" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  {field.rows === 1 ? (
                    <input
                      id={`pp-seo-${field.key}`}
                      type="text"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      placeholder="Click Generate SEO or type your own..."
                      className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  ) : (
                    <textarea
                      id={`pp-seo-${field.key}`}
                      rows={field.rows}
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      placeholder="Click Generate SEO or type your own..."
                      className="w-full rounded-lg bg-[#080C17] border border-white/[0.12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-y"
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live 1080×1080 Preview + Two Export Workflows */}
        <div className="space-y-4 xl:sticky xl:top-20 min-w-0">
          <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Live Preview (1080 × 1080)</h2>
              <span className="text-[10px] font-mono text-slate-400">
                {PRODUCT_POST_TEMPLATES.find((t) => t.id === templateId)?.name}
              </span>
            </div>
            <div className="rounded-xl overflow-hidden border border-white/[0.1] bg-[#080C17] aspect-square w-full max-w-[540px] mx-auto">
              <canvas
                ref={canvasRef}
                width={PRODUCT_POST_CANVAS_SIZE}
                height={PRODUCT_POST_CANVAS_SIZE}
                aria-label="Product promotional image preview"
                className="w-full h-full block"
              />
            </div>
          </section>

          {/* Workflow A: Image Post */}
          <section className="rounded-xl bg-[#0D1322] border border-white/[0.08] p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Workflow A — Image Post</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Download your 1080×1080 image and copy SEO text for manual YouTube Community posting.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownloadImage('png')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownloadImage('jpg')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#080C17] text-amber-200 border border-amber-400/50 hover:bg-amber-400/15 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download JPG
              </button>
            </div>
            <button
              type="button"
              disabled={!seoTitle.trim() && !seoDescription.trim()}
              onClick={handleCopyFullCommunityPost}
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40 text-slate-100 border border-white/[0.12] cursor-pointer"
            >
              {copiedField === 'community' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  Copied Full Community Post
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Full Post for YouTube Community
                </>
              )}
            </button>
            <p className="text-[10px] text-slate-400">
              Note: Publish manually in YouTube Studio → Community tab (direct Community post API publishing is not available on standard YouTube Data API access).
            </p>
          </section>

          {/* Workflow B: Music Reel (Reuses Existing Studio Editor + YouTube Upload) */}
          <section className="rounded-xl bg-[#08131A] border border-emerald-500/35 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-emerald-200 flex items-center gap-2">
                <Film className="h-4 w-4 text-emerald-300 shrink-0" />
                Workflow B — Music Reel
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Transfer this exact 1080×1080 image directly into the Studio editor to add built-in or uploaded music, visualize, export MP4, and upload via the existing YouTube Upload flow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-300">Reel Format:</span>
              {([
                { id: 'square' as AspectFormat, label: '1:1 Square (1080×1080)' },
                { id: 'shorts' as AspectFormat, label: '9:16 Shorts / Reel' },
              ]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReelFormat(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    reelFormat === opt.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                      : 'bg-[#080C17] border-white/[0.1] text-slate-300 hover:border-emerald-400/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={isSendingReel}
              onClick={() => void handleSendToMusicReel()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <Film className="h-4 w-4 shrink-0" />
              {isSendingReel ? 'Transferring to Studio...' : 'Create Music Reel'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
