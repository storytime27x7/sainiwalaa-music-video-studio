import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Film,
  ImagePlus,
  Link2,
  Music2,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MAX_AFFILIATE_PHOTOS,
  type AffiliateProductPhoto,
  type ExportedVideoResult,
  type LibrarySong,
  type ProductSlideMotion,
  type StudioProject,
} from '../types/studio';
import type { AudioStudioEngine } from '../utils/audioAnalysis';
import { loadMusicLibrary } from '../utils/libraryStorage';
import {
  deleteCategorizedMedia,
  loadCategorizedMedia,
  saveCategorizedMedia,
} from '../utils/mediaStorage';
import { createDefaultAffiliateConfig } from '../utils/projectStorage';
import { sanitizeMultilineText, sanitizeText, validateImageFile } from '../utils/security';
import { formatTime } from '../utils/srt';
import { ExportPanel } from './ExportPanel';
import { PreviewStage } from './PreviewStage';

interface AffiliateReelCreatorPageProps {
  project: StudioProject;
  audioEngine: AudioStudioEngine;
  hasAudioBuffer: boolean;
  timelineTimeSec: number;
  isPlaying: boolean;
  defaultLowMemory: boolean;
  onStartNewAffiliate: () => void;
  onUploadAudio: (file: File) => Promise<void>;
  onPlayPause: () => void;
  onStop: () => void;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onExportComplete: (res: ExportedVideoResult) => void;
  onSendToYouTube: (res: ExportedVideoResult) => void;
}

const SLIDE_MOTIONS: Array<{ id: ProductSlideMotion; label: string }> = [
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'pan-left', label: 'Pan Left' },
  { id: 'pan-right', label: 'Pan Right' },
  { id: 'slide', label: 'Slide' },
  { id: 'crossfade', label: 'Crossfade' },
];

export function AffiliateReelCreatorPage({
  project,
  audioEngine,
  hasAudioBuffer,
  timelineTimeSec,
  isPlaying,
  defaultLowMemory,
  onStartNewAffiliate,
  onUploadAudio,
  onPlayPause,
  onStop,
  onUpdateProject,
  onExportComplete,
  onSendToYouTube,
}: AffiliateReelCreatorPageProps) {
  const [librarySongs, setLibrarySongs] = useState<LibrarySong[]>([]);
  const [showExport, setShowExport] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLibrarySongs(loadMusicLibrary());
  }, []);

  const isAffiliateMode = project.mode === 'affiliate-reel';
  const config = project.affiliateConfig ?? createDefaultAffiliateConfig();

  const updateConfig = (updater: (prev: typeof config) => typeof config) => {
    onUpdateProject((p) => {
      const current = p.affiliateConfig ?? createDefaultAffiliateConfig();
      return {
        ...p,
        mode: 'affiliate-reel',
        format: 'shorts',
        affiliateConfig: updater(current),
      };
    });
  };

  const handleAddProductPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_AFFILIATE_PHOTOS - config.photos.length;
    if (remaining <= 0) {
      setStatusMsg(`Maximum ${MAX_AFFILIATE_PHOTOS} product photos allowed per reel.`);
      return;
    }

    const added: AffiliateProductPhoto[] = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setStatusMsg(check.error || 'Unsupported image file.');
        continue;
      }
      const id = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const key = await saveCategorizedMedia('product', id, file, file.name);
      const previewUrl = URL.createObjectURL(file);
      added.push({
        id,
        fileName: file.name,
        mediaKey: key,
        previewUrl,
        duration: 3,
        motion: 'zoom-in',
      });
    }

    if (added.length > 0) {
      updateConfig((prev) => ({
        ...prev,
        photos: [...prev.photos, ...added].slice(0, MAX_AFFILIATE_PHOTOS),
      }));
      setStatusMsg(`Added ${added.length} product photo(s) to IndexedDB.`);
    }
  };

  const handleRemovePhoto = async (photo: AffiliateProductPhoto) => {
    if (photo.previewUrl && photo.previewUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(photo.previewUrl);
      } catch {
        // ignore
      }
    }
    if (photo.mediaKey) {
      await deleteCategorizedMedia(photo.mediaKey);
    }
    updateConfig((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p.id !== photo.id),
    }));
  };

  const handleLoadLibrarySong = async (song: LibrarySong) => {
    const rec = await loadCategorizedMedia(song.mediaKey);
    if (!rec?.blob) {
      setStatusMsg('Song not found in local IndexedDB.');
      return;
    }
    const file = new File([rec.blob], song.fileName, { type: song.mimeType || 'audio/mpeg' });
    await onUploadAudio(file);
    setStatusMsg(`Loaded "${song.name}" from Music Library.`);
  };

  const isHttpsLink =
    !config.affiliateLink.trim() || /^https:\/\/[^\s]+/i.test(config.affiliateLink.trim());

  const handleCopyCaptionAndLink = async () => {
    const parts = [
      config.title.trim(),
      config.caption.trim(),
      config.affiliateLink.trim() && isHttpsLink
        ? `Order / Product Link: ${config.affiliateLink.trim()}`
        : '',
      config.includeDisclosure && config.disclosureText.trim()
        ? config.disclosureText.trim()
        : '',
      config.hashtags.trim(),
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMsg('Clipboard permission denied. Select and copy manually.');
    }
  };

  if (!isAffiliateMode) {
    return (
      <div className="p-4 sm:p-8 max-w-3xl mx-auto">
        <div className="p-6 sm:p-8 rounded-2xl bg-[#0D1322] border border-white/[0.08] text-center space-y-4">
          <div className="h-12 w-12 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center mx-auto">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold text-white">
            Affiliate Product Reel Creator (9:16)
          </h1>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Upload 1–5 product photos, showcase price, MRP &amp; discount badges, add animated COMMENT FOR ORDER CTA with keyword pills (YES / PP / ORDER / LINK), and export a ready-to-post 9:16 MP4 reel.
          </p>
          <button
            type="button"
            onClick={onStartNewAffiliate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm hover:bg-amber-300 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Create Affiliate Product Reel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3.5 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-semibold text-white flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            Affiliate Product Reel Creator
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            1–5 product photos (IndexedDB) · Price/MRP/Discount · Animated Order CTA · 9:16 MP4
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCaptionAndLink()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/[0.1]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-amber-400" />}
            {copied ? 'Copied!' : 'Copy Caption + Link'}
          </button>
          <button
            type="button"
            onClick={() => setShowExport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300"
          >
            <Film className="h-4 w-4" />
            {showExport ? 'Back to Editor' : 'Export 9:16 MP4'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      {showExport ? (
        <div className="p-4 sm:p-6 rounded-xl bg-[#0D1322] border border-white/[0.08]">
          <ExportPanel
            project={project}
            audioBuffer={audioEngine.getBuffer()}
            defaultLowMemory={defaultLowMemory}
            onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
            onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
            onExportComplete={onExportComplete}
            onSendToYouTube={onSendToYouTube}
            onBackToPreview={() => setShowExport(false)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Live Preview */}
          <div className="xl:col-span-5 space-y-4">
            <PreviewStage
              project={project}
              audioEngine={audioEngine}
              timelineTimeSec={timelineTimeSec}
              isPlaying={isPlaying}
              onChangeFormat={(format) => onUpdateProject((p) => ({ ...p, format }))}
              onChangeFps={(fps) => onUpdateProject((p) => ({ ...p, fps }))}
              onRenameProject={(name) =>
                onUpdateProject((p) => ({
                  ...p,
                  name: sanitizeText(name, 80) || 'Affiliate Product Reel',
                }))
              }
              onPlayPause={onPlayPause}
              onStop={onStop}
            />

            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Watermark & Safe Zones</span>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig((prev) => ({
                      ...prev,
                      showSafeZoneGuides: !prev.showSafeZoneGuides,
                    }))
                  }
                  className="text-[11px] text-amber-300"
                >
                  Guides: {config.showSafeZoneGuides ? 'On' : 'Off'}
                </button>
              </div>
              <input
                type="text"
                value={project.watermark?.username ?? ''}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    watermark: {
                      enabled: Boolean(e.target.value.trim()),
                      username: sanitizeText(e.target.value, 50),
                      placement: p.watermark?.placement ?? 'top-left',
                      opacity: p.watermark?.opacity ?? 0.9,
                      scale: p.watermark?.scale ?? 1,
                    },
                  }))
                }
                placeholder="@yourstorehandle"
                className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
              />
            </div>
          </div>

          {/* Right: Product Photos, Offer, CTA, Caption & Audio */}
          <div className="xl:col-span-7 space-y-4">
            {/* 1–5 Product Photos */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-white">
                  Product Photos ({config.photos.length}/{MAX_AFFILIATE_PHOTOS})
                </h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer hover:bg-amber-300">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Add Photos
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleAddProductPhotos(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {config.photos.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  Upload 1–5 product photos. Saved safely inside your browser&apos;s IndexedDB.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {config.photos.map((ph, idx) => (
                    <div
                      key={ph.id}
                      className="p-2.5 rounded-lg bg-[#080C17] border border-white/[0.08] flex items-center gap-2.5"
                    >
                      <div className="h-14 w-14 rounded-md bg-slate-900 overflow-hidden shrink-0">
                        {ph.previewUrl ? (
                          <img
                            src={ph.previewUrl}
                            alt={ph.fileName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">
                            #{idx + 1}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5 text-[11px]">
                        <p className="font-medium text-white truncate">{ph.fileName}</p>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={ph.motion}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                photos: prev.photos.map((item) =>
                                  item.id === ph.id
                                    ? { ...item, motion: e.target.value as ProductSlideMotion }
                                    : item,
                                ),
                              }))
                            }
                            className="px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                          >
                            {SLIDE_MOTIONS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={15}
                            step={0.5}
                            value={ph.duration}
                            onChange={(e) =>
                              updateConfig((prev) => ({
                                ...prev,
                                photos: prev.photos.map((item) =>
                                  item.id === ph.id
                                    ? { ...item, duration: Math.max(1, Number(e.target.value)) }
                                    : item,
                                ),
                              }))
                            }
                            className="w-14 px-1.5 py-1 rounded bg-[#0D1322] border border-white/[0.1] text-slate-200"
                            title="Slide duration in seconds"
                          />
                          <span className="text-slate-500">s</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemovePhoto(ph)}
                        className="p-1 text-slate-500 hover:text-rose-400"
                        aria-label="Remove product photo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pricing & Offer Details */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
              <h2 className="text-xs font-semibold text-white">Product Details & Offer</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-slate-400 block">Product Name</span>
                  <input
                    type="text"
                    value={config.productName}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, productName: sanitizeText(e.target.value, 120) }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">Offer Price</span>
                  <input
                    type="text"
                    value={config.price}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, price: sanitizeText(e.target.value, 32) }))
                    }
                    placeholder="₹499"
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">MRP (Strikethrough)</span>
                  <input
                    type="text"
                    value={config.mrp}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, mrp: sanitizeText(e.target.value, 32) }))
                    }
                    placeholder="₹999"
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">Discount Badge</span>
                  <input
                    type="text"
                    value={config.discountBadge}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        discountBadge: sanitizeText(e.target.value, 32),
                      }))
                    }
                    placeholder="50% OFF"
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">Offer Line</span>
                  <input
                    type="text"
                    value={config.offerText}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        offerText: sanitizeText(e.target.value, 120),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
              </div>

              {/* Animated Order CTA */}
              <div className="pt-2 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-slate-400 block">CTA Text</span>
                  <input
                    type="text"
                    value={config.ctaText}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, ctaText: sanitizeText(e.target.value, 60) }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">CTA Animation</span>
                  <select
                    value={config.ctaAnimation}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        ctaAnimation: e.target.value as 'pulse' | 'slide' | 'glow',
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  >
                    <option value="pulse">Pulse</option>
                    <option value="slide">Slide</option>
                    <option value="glow">Glow</option>
                  </select>
                </label>
                <label className="space-y-1 sm:col-span-3">
                  <span className="text-slate-400 block">Keyword Pills (comma separated)</span>
                  <input
                    type="text"
                    value={config.ctaKeywords.join(', ')}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        ctaKeywords: e.target.value
                          .split(',')
                          .map((k) => sanitizeText(k, 16))
                          .filter(Boolean)
                          .slice(0, 4),
                      }))
                    }
                    placeholder="YES, PP, ORDER, LINK"
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
              </div>
            </div>

            {/* Audio Picker */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Music2 className="h-4 w-4 text-amber-400" />
                  Background Audio {hasAudioBuffer ? `(${project.audioMeta?.fileName})` : '(Required for MP4)'}
                </h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-white cursor-pointer border border-white/[0.1]">
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  Upload MP3 / WAV
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadAudio(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {librarySongs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {librarySongs.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => void handleLoadLibrarySong(s)}
                      className="px-2.5 py-1 rounded text-[11px] bg-[#080C17] border border-white/[0.08] text-slate-200 hover:border-amber-400/50"
                    >
                      {s.name} ({formatTime(s.duration)})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Caption, Hashtags & Validated HTTPS Affiliate Link */}
            <div className="p-4 rounded-xl bg-[#0D1322] border border-white/[0.08] space-y-3 text-xs">
              <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Link2 className="h-4 w-4 text-amber-400" />
                Affiliate Link, Caption & Disclosure
              </h2>
              <label className="space-y-1 block">
                <span className="text-slate-400 block">HTTPS Affiliate / Order Link</span>
                <input
                  type="url"
                  value={config.affiliateLink}
                  onChange={(e) => updateConfig((prev) => ({ ...prev, affiliateLink: e.target.value }))}
                  placeholder="https://example.com/product?ref=yourid"
                  className={`w-full px-3 py-2 rounded-lg bg-[#080C17] border text-white ${
                    isHttpsLink ? 'border-white/[0.1]' : 'border-rose-500/70'
                  }`}
                />
                {!isHttpsLink && (
                  <span className="text-[11px] text-rose-300">
                    Only valid https:// URLs are allowed and persisted.
                  </span>
                )}
              </label>

              <label className="space-y-1 block">
                <span className="text-slate-400 block">Post Caption</span>
                <textarea
                  rows={2}
                  value={config.caption}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      caption: sanitizeMultilineText(e.target.value, 600),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-slate-400 block">Hashtags</span>
                  <input
                    type="text"
                    value={config.hashtags}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, hashtags: sanitizeText(e.target.value, 300) }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 block">Tags</span>
                  <input
                    type="text"
                    value={config.tags}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, tags: sanitizeText(e.target.value, 240) }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080C17] border border-white/[0.1] text-white"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeDisclosure}
                  onChange={(e) =>
                    updateConfig((prev) => ({ ...prev, includeDisclosure: e.target.checked }))
                  }
                  className="accent-amber-400"
                />
                Include affiliate disclosure in copied caption ({config.disclosureText})
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
