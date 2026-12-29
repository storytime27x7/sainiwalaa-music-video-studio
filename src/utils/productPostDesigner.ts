import type { AiMetadataDraft } from '../types/studio';
import {
  computeVerifiedDiscount,
  isValidHttpsAffiliateUrl,
} from './aiAffiliateAssistant';
import {
  sanitizeHashtags,
  sanitizeMultilineText,
  sanitizeTags,
  sanitizeText,
} from './security';

export type ProductMarketplace = 'Amazon' | 'Flipkart' | 'Meesho';

export type ProductPostTemplateId =
  | 'navy-gold-showcase'
  | 'clean-studio-light'
  | 'festival-deal-banner'
  | 'marketplace-spotlight'
  | 'emerald-savings-card'
  | 'sunset-coral-drop';

export interface ProductPostInput {
  productName: string;
  marketplace: ProductMarketplace;
  mrp: string;
  offerPrice: string;
  productUrl: string;
  highlights: string;
  ctaText: string;
  includeBranding: boolean;
  includeDisclosure: boolean;
  templateId: ProductPostTemplateId;
}

export interface ProductPricingSummary {
  mrpNumeric: number | null;
  offerNumeric: number | null;
  formattedMrp: string | null;
  formattedOffer: string | null;
  discountLabel: string | null; // e.g. "35% OFF"
  discountPercent: number | null;
  savingsNumeric: number | null;
  formattedSavings: string | null; // e.g. "₹700"
  hasValidDiscount: boolean;
  warning: string | null;
}

export interface ProductPostTemplateSpec {
  id: ProductPostTemplateId;
  name: string;
  tagline: string;
  bgPrimary: string;
  bgSecondary: string;
  cardBg: string;
  cardBorder: string;
  photoFrameBg: string;
  accent: string;
  accentText: string;
  inkPrimary: string;
  inkSecondary: string;
  priceColor: string;
  badgeBg: string;
  badgeText: string;
  isLight: boolean;
  layout: 'hero-top' | 'minimal-editorial' | 'deal-banner' | 'split-left-copy' | 'emerald-card' | 'coral-editorial';
}

export interface MarketplaceVisualSpec {
  id: ProductMarketplace;
  label: string;
  badgeBg: string;
  badgeText: string;
  accent: string;
  hashtag: string;
}

export interface ProductPostSeoDraft {
  title: string;
  description: string;
  keywordsTags: string;
  hashtags: string;
  communityPostText: string;
  confirmations: string[];
  generatedAt: string;
}

export const PRODUCT_POST_CANVAS_SIZE = 1080;
export const MAX_PRODUCT_POST_PHOTOS = 4;

export const MARKETPLACE_SPECS: Record<ProductMarketplace, MarketplaceVisualSpec> = {
  Amazon: {
    id: 'Amazon',
    label: 'Amazon',
    badgeBg: '#232F3E',
    badgeText: '#FF9900',
    accent: '#FF9900',
    hashtag: '#AmazonFinds',
  },
  Flipkart: {
    id: 'Flipkart',
    label: 'Flipkart',
    badgeBg: '#2874F0',
    badgeText: '#FFE500',
    accent: '#FFE500',
    hashtag: '#FlipkartFinds',
  },
  Meesho: {
    id: 'Meesho',
    label: 'Meesho',
    badgeBg: '#9F2089',
    badgeText: '#FFFFFF',
    accent: '#F43397',
    hashtag: '#MeeshoFinds',
  },
};

export const PRODUCT_POST_TEMPLATES: ProductPostTemplateSpec[] = [
  {
    id: 'navy-gold-showcase',
    name: 'Royal Navy & Gold',
    tagline: 'Signature dark showcase with crisp amber offer dock',
    bgPrimary: '#080C17',
    bgSecondary: '#142038',
    cardBg: '#0E172A',
    cardBorder: 'rgba(251, 191, 36, 0.45)',
    photoFrameBg: '#FFFFFF',
    accent: '#FBBF24',
    accentText: '#080C17',
    inkPrimary: '#F8FAFC',
    inkSecondary: '#CBD5E1',
    priceColor: '#FDE68A',
    badgeBg: '#FBBF24',
    badgeText: '#080C17',
    isLight: false,
    layout: 'hero-top',
  },
  {
    id: 'clean-studio-light',
    name: 'Minimal Light Studio',
    tagline: 'Editorial pearl-white catalog card for clean product clarity',
    bgPrimary: '#F8F7F4',
    bgSecondary: '#EBE8E0',
    cardBg: '#FFFFFF',
    cardBorder: 'rgba(15, 23, 42, 0.14)',
    photoFrameBg: '#F8FAFC',
    accent: '#0F172A',
    accentText: '#FFFFFF',
    inkPrimary: '#0F172A',
    inkSecondary: '#475569',
    priceColor: '#047857',
    badgeBg: '#DC2626',
    badgeText: '#FFFFFF',
    isLight: true,
    layout: 'minimal-editorial',
  },
  {
    id: 'festival-deal-banner',
    name: 'Amber Deal Spotlight',
    tagline: 'High-impact diagonal offer strip with bold price display',
    bgPrimary: '#111115',
    bgSecondary: '#271E0F',
    cardBg: '#1B1916',
    cardBorder: 'rgba(245, 158, 11, 0.5)',
    photoFrameBg: '#FFFFFF',
    accent: '#F59E0B',
    accentText: '#111115',
    inkPrimary: '#FFFBEB',
    inkSecondary: '#FDE68A',
    priceColor: '#FBBF24',
    badgeBg: '#EF4444',
    badgeText: '#FFFFFF',
    isLight: false,
    layout: 'deal-banner',
  },
  {
    id: 'marketplace-spotlight',
    name: 'Marketplace Pro Split',
    tagline: 'Asymmetric split layout with left feature column & right gallery',
    bgPrimary: '#0B1220',
    bgSecondary: '#17233B',
    cardBg: '#111A2E',
    cardBorder: 'rgba(148, 163, 184, 0.25)',
    photoFrameBg: '#FFFFFF',
    accent: '#38BDF8',
    accentText: '#082F49',
    inkPrimary: '#F8FAFC',
    inkSecondary: '#CBD5E1',
    priceColor: '#7DD3FC',
    badgeBg: '#22C55E',
    badgeText: '#052E16',
    isLight: false,
    layout: 'split-left-copy',
  },
  {
    id: 'emerald-savings-card',
    name: 'Fresh Emerald Value',
    tagline: 'Clean dark emerald card highlighting verified price & savings',
    bgPrimary: '#061A16',
    bgSecondary: '#0D2E27',
    cardBg: '#0B231E',
    cardBorder: 'rgba(52, 211, 153, 0.42)',
    photoFrameBg: '#FFFFFF',
    accent: '#34D399',
    accentText: '#052E16',
    inkPrimary: '#ECFDF5',
    inkSecondary: '#A7F3D0',
    priceColor: '#6EE7B7',
    badgeBg: '#10B981',
    badgeText: '#052E16',
    isLight: false,
    layout: 'emerald-card',
  },
  {
    id: 'sunset-coral-drop',
    name: 'Bold Coral Editorial',
    tagline: 'Warm obsidian frame with vivid coral geometric highlights',
    bgPrimary: '#160E12',
    bgSecondary: '#2C1420',
    cardBg: '#1F1218',
    cardBorder: 'rgba(251, 113, 133, 0.45)',
    photoFrameBg: '#FFFFFF',
    accent: '#FB7185',
    accentText: '#1F070E',
    inkPrimary: '#FFF1F2',
    inkSecondary: '#FECDD3',
    priceColor: '#FDE047',
    badgeBg: '#F43F5E',
    badgeText: '#FFFFFF',
    isLight: false,
    layout: 'coral-editorial',
  },
];

export function getProductPostTemplate(id: ProductPostTemplateId): ProductPostTemplateSpec {
  return PRODUCT_POST_TEMPLATES.find((t) => t.id === id) ?? PRODUCT_POST_TEMPLATES[0];
}

function parsePositiveRupeeAmount(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function formatInrAmount(amount: number): string {
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(amount)}`;
}

/**
 * Computes verified pricing, discount %, and savings amount strictly from user-entered MRP & Offer Price.
 * Never invents prices or discounts.
 */
export function computeProductPricing(
  offerPriceRaw: string,
  mrpRaw: string,
): ProductPricingSummary {
  const offerNumeric = parsePositiveRupeeAmount(offerPriceRaw);
  const mrpNumeric = parsePositiveRupeeAmount(mrpRaw);
  const formattedOffer = offerNumeric !== null ? formatInrAmount(offerNumeric) : null;
  const formattedMrp = mrpNumeric !== null ? formatInrAmount(mrpNumeric) : null;

  if (offerNumeric !== null && mrpNumeric !== null) {
    if (mrpNumeric > offerNumeric) {
      const savingsNumeric = Math.round((mrpNumeric - offerNumeric) * 100) / 100;
      const discountLabel = computeVerifiedDiscount(String(offerNumeric), String(mrpNumeric));
      const discountPercent = Math.round(((mrpNumeric - offerNumeric) / mrpNumeric) * 100);
      if (discountLabel && discountPercent > 0 && discountPercent < 100) {
        return {
          mrpNumeric,
          offerNumeric,
          formattedMrp,
          formattedOffer,
          discountLabel,
          discountPercent,
          savingsNumeric,
          formattedSavings: formatInrAmount(savingsNumeric),
          hasValidDiscount: true,
          warning: null,
        };
      }
    }
    return {
      mrpNumeric,
      offerNumeric,
      formattedMrp,
      formattedOffer,
      discountLabel: null,
      discountPercent: null,
      savingsNumeric: null,
      formattedSavings: null,
      hasValidDiscount: false,
      warning: 'Discount omitted because MRP is not greater than Offer Price.',
    };
  }

  return {
    mrpNumeric,
    offerNumeric,
    formattedMrp,
    formattedOffer,
    discountLabel: null,
    discountPercent: null,
    savingsNumeric: null,
    formattedSavings: null,
    hasValidDiscount: false,
    warning: null,
  };
}

export function extractHighlightLines(raw: string, maxItems = 4): string[] {
  return sanitizeMultilineText(raw, 800)
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length > 0)
    .slice(0, maxItems);
}

/**
 * Strictly grounded SEO & YouTube Community post generator.
 * Uses ONLY user-supplied product details — zero fabricated claims or fake offers.
 */
export function buildProductPostSeoDraft(
  input: ProductPostInput,
  photoCount: number,
): ProductPostSeoDraft {
  const productName = sanitizeText(input.productName, 90);
  const marketplace = MARKETPLACE_SPECS[input.marketplace] ?? MARKETPLACE_SPECS.Amazon;
  const pricing = computeProductPricing(input.offerPrice, input.mrp);
  const highlights = extractHighlightLines(input.highlights, 6);
  const hasValidUrl = isValidHttpsAffiliateUrl(input.productUrl);
  const cleanUrl = hasValidUrl ? input.productUrl.trim() : '';
  const cta = sanitizeText(input.ctaText, 48) || `Check on ${marketplace.label}`;

  const confirmations: string[] = [];
  if (!productName) {
    confirmations.push('Enter the exact product name before publishing.');
  }
  if (photoCount === 0) {
    confirmations.push('Upload 1–4 real product photos to generate the promotional image.');
  }
  if (!pricing.formattedOffer) {
    confirmations.push('Offer price not entered — omitted from Title & Description.');
  }
  if (!pricing.formattedMrp) {
    confirmations.push('MRP not entered — discount & savings were NOT calculated or invented.');
  } else if (pricing.warning) {
    confirmations.push(pricing.warning);
  }
  if (input.productUrl.trim() && !hasValidUrl) {
    confirmations.push('Product URL must start with https:// to be included in the post.');
  }
  if (highlights.length === 0) {
    confirmations.push('No product highlights entered — none were fabricated.');
  }

  const displayName = productName || `${marketplace.label} Product Showcase`;
  const titleParts = [
    displayName,
    pricing.formattedOffer ? `| ${pricing.formattedOffer}` : '',
    pricing.discountLabel ? `(${pricing.discountLabel})` : '',
    `| ${marketplace.label}`,
  ].filter(Boolean);
  const title = sanitizeText(titleParts.join(' ').replace(/\s+/g, ' ').trim(), 100);

  const descLines: string[] = [`${displayName} — available on ${marketplace.label}.`];
  if (pricing.formattedOffer || pricing.formattedMrp) {
    descLines.push('');
    if (pricing.formattedOffer) descLines.push(`Offer Price: ${pricing.formattedOffer}`);
    if (pricing.formattedMrp) descLines.push(`MRP: ${pricing.formattedMrp}`);
    if (pricing.hasValidDiscount && pricing.discountLabel && pricing.formattedSavings) {
      descLines.push(`Verified Discount: ${pricing.discountLabel} (Save ${pricing.formattedSavings})`);
    }
  }
  if (highlights.length > 0) {
    descLines.push('');
    descLines.push('Highlights (User Provided):');
    for (const h of highlights) {
      descLines.push(`• ${h}`);
    }
  }
  descLines.push('');
  descLines.push(cleanUrl ? `${cta}: ${cleanUrl}` : `${cta} — link available in pinned comment/bio.`);
  descLines.push('');
  descLines.push('Note: Prices & availability can change on the marketplace without notice.');
  if (input.includeDisclosure) {
    descLines.push('Disclosure: May contain affiliate links (#ad).');
  }

  const description = sanitizeMultilineText(descLines.join('\n'), 4500);

  const nameTokens = displayName
    .split(/[^a-zA-Z0-9\u0900-\u097F]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 6);

  const tagList = sanitizeTags(
    [
      displayName,
      `${displayName} ${marketplace.label}`,
      `${marketplace.label} product`,
      `${marketplace.label} deal`,
      pricing.discountLabel ? `${marketplace.label} discount offer` : 'online shopping india',
      ...nameTokens,
      input.includeBranding ? 'SAINIWALAA' : '',
    ]
      .filter(Boolean)
      .join(', '),
  );
  const keywordsTags = tagList.join(', ');

  const compactProductTag = displayName.replace(/[^a-zA-Z0-9]+/g, '').slice(0, 26);
  const hashList = sanitizeHashtags(
    [
      marketplace.hashtag,
      compactProductTag ? `#${compactProductTag}` : '#ProductShowcase',
      '#OnlineShoppingIndia',
      '#ProductPost',
      pricing.hasValidDiscount ? '#VerifiedDeal' : '#ProductDetails',
      input.includeBranding ? '#SAINIWALAA' : '',
      input.includeDisclosure ? '#ad' : '',
    ]
      .filter(Boolean)
      .join(' '),
  );
  const hashtags = hashList.join(' ');

  const communityLines = [
    `${displayName} (${marketplace.label})`,
    pricing.formattedOffer ? `Price: ${pricing.formattedOffer}${pricing.formattedMrp ? ` | MRP: ${pricing.formattedMrp}` : ''}${pricing.discountLabel ? ` (${pricing.discountLabel})` : ''}` : '',
    pricing.formattedSavings ? `You Save: ${pricing.formattedSavings}` : '',
    ...highlights.slice(0, 3).map((h) => `• ${h}`),
    cleanUrl ? `${cta}: ${cleanUrl}` : cta,
    input.includeDisclosure ? 'Disclosure: May contain affiliate links (#ad).' : '',
    '',
    hashtags,
  ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));

  return {
    title,
    description,
    keywordsTags,
    hashtags,
    communityPostText: communityLines.join('\n').trim(),
    confirmations,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Converts Product Post SEO draft into the existing Studio AiMetadataDraft format
 * so YouTube Upload reuses the exact generated Title, Description, Tags, and Hashtags.
 */
export function toProductPostAiMetadata(
  draft: ProductPostSeoDraft,
  input: ProductPostInput,
): AiMetadataDraft {
  const pricing = computeProductPricing(input.offerPrice, input.mrp);
  return {
    youtubeTitle: sanitizeText(draft.title, 100),
    youtubeDescription: sanitizeMultilineText(draft.description, 4500),
    youtubeTagsInput: sanitizeTags(draft.keywordsTags).join(', '),
    hashtagsInput: sanitizeHashtags(draft.hashtags).join(' '),
    thumbnailText: sanitizeText(
      pricing.discountLabel || pricing.formattedOffer || input.marketplace,
      24,
    ),
    ctaText: sanitizeText(input.ctaText, 48) || `Check on ${input.marketplace}`,
    instagramCaption: sanitizeMultilineText(draft.communityPostText, 2200),
    suggestedCategoryId: '22',
    detectedLanguage: /[\u0900-\u097F]/.test(draft.title) ? 'hi' : 'en',
    detectedGenre: 'Other',
    mood: 'Promotional Showcase',
    lyricsConfidence: 'unavailable',
    uncertainties: draft.confirmations,
    source: 'local-analyzer',
    generatedAt: draft.generatedAt,
    approved: false,
  };
}

// ---------------------------------------------------------------------------
// 1080×1080 Square Promotional Canvas Designer (Preserves Real Product Photos)
// ---------------------------------------------------------------------------

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        let rest = words.slice(i).join(' ');
        while (rest.length > 0 && ctx.measureText(`${rest}…`).width > maxWidth) {
          rest = rest.slice(0, -1).trimEnd();
        }
        lines.push(rest.length < words.slice(i).join(' ').length ? `${rest}…` : rest);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Draws a real uploaded product photo inside a crisp white/matte frame using CONTAIN fit
 * so zero edges, labels, or product features are ever cropped, stretched, or altered.
 */
function drawPreservedProductTile(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  frameBg: string,
  borderColor: string,
  radius = 24,
) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = frameBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const pad = Math.max(12, Math.min(w, h) * 0.045);
  const innerW = Math.max(1, w - pad * 2);
  const innerH = Math.max(1, h - pad * 2);
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const scale = Math.min(innerW / natW, innerH / natH);
  const dw = natW * scale;
  const dh = natH * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;

  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawProductPhotoGallery(
  ctx: CanvasRenderingContext2D,
  images: HTMLImageElement[],
  x: number,
  y: number,
  w: number,
  h: number,
  frameBg: string,
  borderColor: string,
  isLight: boolean,
) {
  const count = Math.min(images.length, MAX_PRODUCT_POST_PHOTOS);
  const gap = 18;
  if (count === 0) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 28);
    ctx.fillStyle = isLight ? '#E2E8F0' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = isLight ? '#64748B' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = isLight ? '#334155' : '#94A3B8';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Upload 1–4 Real Product Photos', x + w / 2, y + h / 2 - 18);
    ctx.font = '400 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Your original product image stays unedited', x + w / 2, y + h / 2 + 24);
    ctx.restore();
    return;
  }

  if (count === 1) {
    drawPreservedProductTile(ctx, images[0], x, y, w, h, frameBg, borderColor, 28);
    return;
  }

  if (count === 2) {
    const colW = (w - gap) / 2;
    drawPreservedProductTile(ctx, images[0], x, y, colW, h, frameBg, borderColor, 24);
    drawPreservedProductTile(ctx, images[1], x + colW + gap, y, colW, h, frameBg, borderColor, 24);
    return;
  }

  if (count === 3) {
    const leftW = Math.round((w - gap) * 0.58);
    const rightW = w - gap - leftW;
    const rightH = (h - gap) / 2;
    drawPreservedProductTile(ctx, images[0], x, y, leftW, h, frameBg, borderColor, 24);
    drawPreservedProductTile(ctx, images[1], x + leftW + gap, y, rightW, rightH, frameBg, borderColor, 20);
    drawPreservedProductTile(ctx, images[2], x + leftW + gap, y + rightH + gap, rightW, rightH, frameBg, borderColor, 20);
    return;
  }

  // 4 photos: crisp 2×2 symmetrical grid
  const cellW = (w - gap) / 2;
  const cellH = (h - gap) / 2;
  drawPreservedProductTile(ctx, images[0], x, y, cellW, cellH, frameBg, borderColor, 20);
  drawPreservedProductTile(ctx, images[1], x + cellW + gap, y, cellW, cellH, frameBg, borderColor, 20);
  drawPreservedProductTile(ctx, images[2], x, y + cellH + gap, cellW, cellH, frameBg, borderColor, 20);
  drawPreservedProductTile(ctx, images[3], x + cellW + gap, y + cellH + gap, cellW, cellH, frameBg, borderColor, 20);
}

function drawBadgePill(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  bg: string,
  fg: string,
  fontSize = 24,
  padX = 22,
  height = 48,
): number {
  ctx.save();
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(label).width + padX * 2);
  roundRectPath(ctx, x, y, w, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + height / 2 + 1);
  ctx.restore();
  return w;
}

/**
 * Renders the 1080×1080 square promotional graphic onto the provided canvas.
 * Preserves the exact appearance of all uploaded product photos (1–4).
 */
export function renderProductPostCanvas(
  ctx: CanvasRenderingContext2D,
  input: ProductPostInput,
  images: HTMLImageElement[],
) {
  const S = PRODUCT_POST_CANVAS_SIZE;
  const tpl = getProductPostTemplate(input.templateId);
  const mp = MARKETPLACE_SPECS[input.marketplace] ?? MARKETPLACE_SPECS.Amazon;
  const pricing = computeProductPricing(input.offerPrice, input.mrp);
  const highlights = extractHighlightLines(input.highlights, 3);
  const productName = sanitizeText(input.productName, 90) || 'Your Product Name';
  const ctaText = sanitizeText(input.ctaText, 38) || `Shop on ${mp.label}`;

  ctx.clearRect(0, 0, S, S);

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, S, S);
  bgGrad.addColorStop(0, tpl.bgPrimary);
  bgGrad.addColorStop(1, tpl.bgSecondary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, S, S);

  // 2. Distinctive geometric decorative motifs per template
  ctx.save();
  if (tpl.layout === 'hero-top') {
    const glow = ctx.createRadialGradient(S * 0.85, S * 0.12, 10, S * 0.85, S * 0.12, 460);
    glow.addColorStop(0, 'rgba(251,191,36,0.22)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(251,191,36,0.18)';
    ctx.lineWidth = 3;
    roundRectPath(ctx, 26, 26, S - 52, S - 52, 34);
    ctx.stroke();
  } else if (tpl.layout === 'minimal-editorial') {
    ctx.strokeStyle = 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1;
    for (let g = 90; g < S; g += 90) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, S);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(S, g);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.18)';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, S - 64, S - 64);
  } else if (tpl.layout === 'deal-banner') {
    ctx.fillStyle = 'rgba(245,158,11,0.18)';
    ctx.beginPath();
    ctx.moveTo(S * 0.62, 0);
    ctx.lineTo(S, 0);
    ctx.lineTo(S, S * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(245,158,11,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, S * 0.68);
    ctx.lineTo(S * 0.35, S);
    ctx.lineTo(0, S);
    ctx.closePath();
    ctx.fill();
  } else if (tpl.layout === 'split-left-copy') {
    ctx.fillStyle = 'rgba(56,189,248,0.08)';
    ctx.fillRect(0, 0, 440, S);
    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(440, 56);
    ctx.lineTo(440, S - 56);
    ctx.stroke();
  } else if (tpl.layout === 'emerald-card') {
    const glow = ctx.createRadialGradient(S * 0.2, S * 0.2, 10, S * 0.2, S * 0.2, 520);
    glow.addColorStop(0, 'rgba(52,211,153,0.20)');
    glow.addColorStop(1, 'rgba(52,211,153,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, S, S);
  } else if (tpl.layout === 'coral-editorial') {
    ctx.fillStyle = 'rgba(251,113,133,0.16)';
    ctx.beginPath();
    ctx.arc(S - 110, 120, 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,63,94,0.12)';
    ctx.beginPath();
    ctx.arc(100, S - 100, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(0, 0, 18, S);
  }
  ctx.restore();

  // 3. Top Header Row: Marketplace Badge + Optional Discount Pill + Optional SAINIWALAA Brand
  const topY = 56;
  const mpWidth = drawBadgePill(ctx, `ON ${mp.label.toUpperCase()}`, 56, topY, mp.badgeBg, mp.badgeText, 22, 22, 46);
  if (pricing.hasValidDiscount && pricing.discountLabel) {
    drawBadgePill(
      ctx,
      pricing.discountLabel,
      56 + mpWidth + 14,
      topY,
      tpl.badgeBg,
      tpl.badgeText,
      23,
      22,
      46,
    );
  }

  if (input.includeBranding) {
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = tpl.isLight ? '#0F172A' : '#F8FAFC';
    ctx.font = '800 24px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('SAINIWALAA', S - 56, topY + 23);
    ctx.restore();
  }

  // 4. Split Layout (Marketplace Pro Split) vs Stacked Layout (all other 5 templates)
  if (tpl.layout === 'split-left-copy') {
    const leftX = 56;
    const leftW = 352;
    const galleryX = 468;
    const galleryY = 136;
    const galleryW = S - galleryX - 56;
    const galleryH = S - galleryY - 96;

    // Right product photo gallery
    drawProductPhotoGallery(
      ctx,
      images,
      galleryX,
      galleryY,
      galleryW,
      galleryH,
      tpl.photoFrameBg,
      tpl.cardBorder,
      tpl.isLight,
    );

    // Left product copy
    ctx.save();
    ctx.fillStyle = tpl.inkPrimary;
    ctx.font = '800 44px "Outfit", "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleLines = wrapCanvasText(ctx, productName, leftW, 4);
    let cy = 152;
    for (const line of titleLines) {
      ctx.fillText(line, leftX, cy);
      cy += 52;
    }

    // Accent bar
    cy += 16;
    ctx.fillStyle = tpl.accent;
    ctx.fillRect(leftX, cy, 86, 6);
    cy += 28;

    // Highlights
    if (highlights.length > 0) {
      ctx.font = '500 24px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.fillStyle = tpl.inkSecondary;
      for (const h of highlights.slice(0, 3)) {
        const hLines = wrapCanvasText(ctx, `• ${h}`, leftW, 2);
        for (const hl of hLines) {
          ctx.fillText(hl, leftX, cy);
          cy += 32;
        }
        cy += 8;
      }
    }

    // Price block
    let priceY = S - 285;
    if (pricing.formattedOffer) {
      ctx.fillStyle = tpl.inkSecondary;
      ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('OFFER PRICE', leftX, priceY);
      priceY += 28;
      ctx.fillStyle = tpl.priceColor;
      ctx.font = '900 62px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(pricing.formattedOffer, leftX, priceY);
      priceY += 68;
    }
    if (pricing.formattedMrp) {
      ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = tpl.inkSecondary;
      const mrpText = `MRP: ${pricing.formattedMrp}`;
      ctx.fillText(mrpText, leftX, priceY);
      if (pricing.hasValidDiscount) {
        const mw = ctx.measureText(mrpText).width;
        ctx.strokeStyle = tpl.inkSecondary;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(leftX + 62, priceY + 13);
        ctx.lineTo(leftX + mw, priceY + 13);
        ctx.stroke();
      }
      priceY += 32;
    }
    if (pricing.hasValidDiscount && pricing.formattedSavings) {
      ctx.fillStyle = '#4ADE80';
      ctx.font = '700 23px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`Save ${pricing.formattedSavings}`, leftX, priceY);
    }

    // CTA button
    const ctaY = S - 122;
    roundRectPath(ctx, leftX, ctaY, leftW, 66, 16);
    ctx.fillStyle = tpl.accent;
    ctx.fill();
    ctx.fillStyle = tpl.accentText;
    ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(wrapCanvasText(ctx, ctaText, leftW - 24, 1)[0] || ctaText, leftX + leftW / 2, ctaY + 34);
    ctx.restore();
    return;
  }

  // Stacked Showcase Layouts (Hero / Minimal / Deal Banner / Emerald / Coral)
  const galleryX = 56;
  const galleryY = 128;
  const galleryW = S - 112;
  const galleryH = highlights.length > 0 ? 548 : 604;

  drawProductPhotoGallery(
    ctx,
    images,
    galleryX,
    galleryY,
    galleryW,
    galleryH,
    tpl.photoFrameBg,
    tpl.cardBorder,
    tpl.isLight,
  );

  // Bottom Information & Price Dock
  const dockX = 56;
  const dockY = galleryY + galleryH + 24;
  const dockW = S - 112;
  const dockH = S - dockY - 48;

  ctx.save();
  roundRectPath(ctx, dockX, dockY, dockW, dockH, 26);
  ctx.fillStyle = tpl.cardBg;
  ctx.fill();
  ctx.strokeStyle = tpl.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (tpl.layout === 'deal-banner') {
    ctx.fillStyle = tpl.accent;
    roundRectPath(ctx, dockX, dockY, dockW, 8, 4);
    ctx.fill();
  }

  const innerX = dockX + 34;
  const innerRight = dockX + dockW - 34;
  const hasPriceSection = Boolean(pricing.formattedOffer || pricing.formattedMrp);
  const titleMaxW = hasPriceSection ? dockW - 340 : dockW - 68;

  ctx.fillStyle = tpl.inkPrimary;
  ctx.font = '800 40px "Outfit", "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const titleLines = wrapCanvasText(ctx, productName, titleMaxW, 2);
  let ty = dockY + 30;
  for (const line of titleLines) {
    ctx.fillText(line, innerX, ty);
    ty += 48;
  }

  if (highlights.length > 0) {
    ty += 6;
    ctx.fillStyle = tpl.inkSecondary;
    ctx.font = '500 22px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif';
    const joined = highlights.slice(0, 2).join('  •  ');
    const hlLines = wrapCanvasText(ctx, joined, titleMaxW, 2);
    for (const hl of hlLines) {
      ctx.fillText(hl, innerX, ty);
      ty += 30;
    }
  }

  // Right-aligned Price / MRP / Savings block
  if (hasPriceSection) {
    ctx.textAlign = 'right';
    let py = dockY + 28;
    if (pricing.formattedOffer) {
      ctx.fillStyle = tpl.inkSecondary;
      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('OFFER PRICE', innerRight, py);
      py += 24;
      ctx.fillStyle = tpl.priceColor;
      ctx.font = '900 58px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(pricing.formattedOffer, innerRight, py);
      py += 62;
    }
    if (pricing.formattedMrp) {
      ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = tpl.inkSecondary;
      const mrpLabel = `MRP ${pricing.formattedMrp}`;
      const mw = ctx.measureText(mrpLabel).width;
      ctx.fillText(mrpLabel, innerRight, py);
      if (pricing.hasValidDiscount) {
        ctx.strokeStyle = tpl.inkSecondary;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(innerRight - mw + 48, py + 12);
        ctx.lineTo(innerRight, py + 12);
        ctx.stroke();
      }
      py += 28;
    }
    if (pricing.hasValidDiscount && pricing.formattedSavings) {
      ctx.fillStyle = tpl.isLight ? '#047857' : '#4ADE80';
      ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`Save ${pricing.formattedSavings}`, innerRight, py);
    }
  }

  // Bottom CTA Bar + subtle disclaimer
  const ctaH = 60;
  const ctaY = dockY + dockH - ctaH - 24;
  const ctaW = Math.min(360, dockW - 68);
  roundRectPath(ctx, innerX, ctaY, ctaW, ctaH, 14);
  ctx.fillStyle = tpl.accent;
  ctx.fill();
  ctx.fillStyle = tpl.accentText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 23px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(wrapCanvasText(ctx, ctaText, ctaW - 24, 1)[0] || ctaText, innerX + ctaW / 2, ctaY + ctaH / 2 + 1);

  if (input.includeDisclosure) {
    ctx.textAlign = 'right';
    ctx.fillStyle = tpl.inkSecondary;
    ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Affiliate link may apply · #ad', innerRight, ctaY + ctaH / 2 + 1);
  }
  ctx.restore();
}
