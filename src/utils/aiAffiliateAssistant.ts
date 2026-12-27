import type { AffiliateReelConfig, AiMetadataDraft } from '../types/studio';
import { sanitizeHashtags, sanitizeMultilineText, sanitizeTags, sanitizeText } from './security';
import { isValidAiBackendUrl } from './aiMusicAssistant';

export const AFFILIATE_PRODUCT_CATEGORIES = [
  'Electronics',
  'Fashion',
  'Beauty',
  'Home & Kitchen',
  'Food & Grocery',
  'Fitness & Health',
  'Automotive',
  'Travel',
  'Baby Products',
  'Mobile Accessories',
  'General Shopping',
] as const;

export type AffiliateProductCategory = (typeof AFFILIATE_PRODUCT_CATEGORIES)[number];

export interface AffiliateAiInput {
  productName: string;
  price: string;
  mrp: string;
  category: string;
  features: string;
  affiliateLink: string;
  brandName: string;
  ctaText: string;
  includeDisclosure: boolean;
  disclosureText: string;
  photoFileNames: string[];
  photoDataUrls?: string[]; // Only sent to user-configured HTTPS Vision AI backend
}

export interface AffiliateAiDraft {
  youtubeTitle: string;
  youtubeDescription: string;
  keywordsTags: string;
  hashtags: string;
  promoText: string;
  ctaText: string;
  computedDiscountText: string | null;
  source: 'local-grounded' | 'server-vision-ai';
  liveAiUsed: boolean;
  notice: string;
  confirmationsNeeded: string[];
  generatedAt: string;
}

export function isValidHttpsAffiliateUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseNumericPrice(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Computes an exact verified discount percentage ONLY when both selling price
 * and MRP are valid positive numbers with MRP > selling price. Never invents discounts.
 */
export function computeVerifiedDiscount(priceRaw: string, mrpRaw: string): string | null {
  const price = parseNumericPrice(priceRaw);
  const mrp = parseNumericPrice(mrpRaw);
  if (price === null || mrp === null || mrp <= price) return null;
  const pct = Math.round(((mrp - price) / mrp) * 100);
  if (pct <= 0 || pct >= 100) return null;
  return `${pct}% OFF`;
}

function sanitizeCategoryKeywords(category: string): string[] {
  const lower = category.toLowerCase();
  if (lower.includes('elect') || lower.includes('mobile')) {
    return ['electronics', 'gadget review', 'tech deal', 'online shopping'];
  }
  if (lower.includes('fashion')) {
    return ['fashion', 'style pick', 'apparel', 'shopping'];
  }
  if (lower.includes('beauty')) {
    return ['beauty', 'skincare', 'daily care', 'product showcase'];
  }
  if (lower.includes('home') || lower.includes('kitchen')) {
    return ['home essentials', 'kitchen product', 'home utility', 'shopping'];
  }
  if (lower.includes('food')) {
    return ['food product', 'grocery find', 'pantry', 'shopping'];
  }
  if (lower.includes('fitness')) {
    return ['fitness gear', 'workout accessory', 'active living'];
  }
  if (lower.includes('auto')) {
    return ['car accessory', 'automotive', 'vehicle gear'];
  }
  if (lower.includes('travel')) {
    return ['travel essentials', 'trip gear', 'travel accessories'];
  }
  if (lower.includes('baby')) {
    return ['baby essentials', 'kids product', 'parenting pick'];
  }
  return ['product showcase', 'online deal', 'affiliate pick'];
}

function categoryToHashtag(category: string): string {
  const compact = category.replace(/[^a-zA-Z0-9]+/g, '');
  return compact ? `#${compact}` : '#ProductShowcase';
}

/**
 * Strictly grounded zero-hallucination draft builder using ONLY user-supplied details.
 * Never fabricates prices, discounts, brands, specifications, ratings, or image text.
 */
export function buildGroundedAffiliateDraft(input: AffiliateAiInput): AffiliateAiDraft {
  const confirmationsNeeded: string[] = [];

  const productName = sanitizeText(input.productName, 90);
  const price = sanitizeText(input.price, 30);
  const mrp = sanitizeText(input.mrp, 30);
  const category = sanitizeText(input.category, 50) || 'General Shopping';
  const brandName = sanitizeText(input.brandName, 50);
  const featuresRaw = sanitizeMultilineText(input.features, 1200);
  const featureLines = featuresRaw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length > 0)
    .slice(0, 8);
  const hasValidUrl = isValidHttpsAffiliateUrl(input.affiliateLink);
  const affiliateLink = hasValidUrl ? input.affiliateLink.trim() : '';
  const disclosure = input.includeDisclosure
    ? sanitizeText(input.disclosureText, 180) || 'Disclosure: Contains affiliate link (#ad).'
    : '';
  const ctaText = sanitizeText(input.ctaText, 50) || 'CHECK PRICE & ORDER';
  const verifiedDiscount = computeVerifiedDiscount(price, mrp);

  if (!productName) {
    confirmationsNeeded.push('Product name is empty — enter the exact product name before applying.');
  }
  if (input.photoFileNames.length > 0) {
    confirmationsNeeded.push(
      `Uploaded ${input.photoFileNames.length} product photo(s). Automatic image OCR/Vision AI is unavailable without a server-side AI backend — please confirm any brand, model, or text visible on the product image.`,
    );
  } else {
    confirmationsNeeded.push('No product image uploaded yet. Upload clear product photos to preview and confirm details.');
  }
  if (!price) {
    confirmationsNeeded.push('Selling price not provided — omitted from title and description instead of guessing.');
  }
  if (price && !mrp) {
    confirmationsNeeded.push('MRP not provided — discount percentage was NOT calculated or invented.');
  } else if (price && mrp && !verifiedDiscount) {
    confirmationsNeeded.push('Check Price and MRP values — discount was omitted because MRP is not greater than selling price.');
  }
  if (!brandName) {
    confirmationsNeeded.push('Brand name not entered — left blank instead of assuming from appearance.');
  }
  if (featureLines.length === 0) {
    confirmationsNeeded.push('No product features/specifications entered — none were invented from the photo.');
  }
  if (input.affiliateLink.trim() && !hasValidUrl) {
    confirmationsNeeded.push('Affiliate URL must start with https:// to be included in the description.');
  }
  if (!input.includeDisclosure) {
    confirmationsNeeded.push('Affiliate disclosure is currently turned off — enable it if required for sponsored/affiliate links.');
  }

  const displayName = productName || 'Product Showcase';
  const titleParts = [
    brandName && !displayName.toLowerCase().includes(brandName.toLowerCase()) ? `${brandName} ` : '',
    displayName,
    price ? `| ${price}` : '',
    verifiedDiscount ? `(${verifiedDiscount})` : '',
  ].filter(Boolean);
  const youtubeTitle = sanitizeText(titleParts.join(' ').replace(/\s+/g, ' ').trim(), 100);

  const descLines: string[] = [displayName];
  if (brandName) descLines.push(`Brand: ${brandName}`);
  if (category) descLines.push(`Category: ${category}`);
  if (price) descLines.push(`Selling Price: ${price}`);
  if (mrp) descLines.push(`MRP: ${mrp}`);
  if (verifiedDiscount) descLines.push(`Discount: ${verifiedDiscount} (calculated from entered Price & MRP)`);

  if (featureLines.length > 0) {
    descLines.push('');
    descLines.push('Product Details (User Provided):');
    for (const line of featureLines) {
      descLines.push(`- ${line}`);
    }
  }

  if (affiliateLink) {
    descLines.push('');
    descLines.push(`Product Link: ${affiliateLink}`);
  }

  descLines.push('');
  descLines.push(ctaText);

  if (disclosure) {
    descLines.push('');
    descLines.push(disclosure);
  }

  const youtubeDescription = sanitizeMultilineText(descLines.join('\n'), 5000);

  const rawKeywords = [
    productName,
    brandName,
    category,
    ...sanitizeCategoryKeywords(category),
    ...featureLines.slice(0, 3).map((l) => l.split(/\s+/).slice(0, 3).join(' ')),
    'affiliate video',
  ]
    .map((k) => k.trim())
    .filter((k) => k.length >= 2);
  const keywordsTags = sanitizeTags(Array.from(new Set(rawKeywords)).join(', '), 20).join(', ').slice(0, 480);

  const tagSet = new Set<string>([
    categoryToHashtag(category),
    '#ProductShowcase',
    '#Shorts',
    ...(disclosure ? ['#Ad'] : []),
    '#SAINIWALAA',
  ]);
  if (brandName) {
    const cleanBrand = brandName.replace(/[^a-zA-Z0-9]+/g, '');
    if (cleanBrand) tagSet.add(`#${cleanBrand}`);
  }
  const hashtags = sanitizeHashtags(Array.from(tagSet).slice(0, 6).join(' '), 6).join(' ');

  const promoParts = [
    displayName,
    price ? `at ${price}` : '',
    verifiedDiscount ? `— ${verifiedDiscount}` : '',
  ].filter(Boolean);
  const promoText = sanitizeText(promoParts.join(' '), 110);

  return {
    youtubeTitle,
    youtubeDescription,
    keywordsTags,
    hashtags,
    promoText,
    ctaText,
    computedDiscountText: verifiedDiscount,
    source: 'local-grounded',
    liveAiUsed: false,
    notice:
      'Live Vision AI backend is not configured (API keys stay strictly server-side). This draft uses ONLY the details you entered — no price, discount, brand, or product specs were invented.',
    confirmationsNeeded,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Generates Affiliate metadata using a configured HTTPS server-side Vision AI backend when available.
 * Falls back cleanly to a truthful user-details-only draft if no AI backend is configured.
 */
export async function generateAffiliateMetadata(
  input: AffiliateAiInput,
  options: { aiBackendUrl?: string; fetchFn?: typeof fetch } = {},
): Promise<AffiliateAiDraft> {
  const endpoint = (options.aiBackendUrl || '').trim();
  const fetchFn = options.fetchFn ?? fetch;

  if (!endpoint || !isValidAiBackendUrl(endpoint)) {
    return buildGroundedAffiliateDraft(input);
  }

  // Derive sibling endpoint safely when user configured a music-assistant URL
  const affiliateEndpoint = endpoint.includes('affiliate')
    ? endpoint
    : endpoint.replace(/\/music-assistant\/?$/, '/affiliate-assistant');

  const res = await fetchFn(affiliateEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productName: sanitizeText(input.productName, 100),
      price: sanitizeText(input.price, 30),
      mrp: sanitizeText(input.mrp, 30),
      category: sanitizeText(input.category, 50),
      features: sanitizeMultilineText(input.features, 1500),
      affiliateLink: isValidHttpsAffiliateUrl(input.affiliateLink) ? input.affiliateLink.trim() : '',
      brandName: sanitizeText(input.brandName, 60),
      ctaText: sanitizeText(input.ctaText, 50),
      includeDisclosure: input.includeDisclosure,
      disclosureText: sanitizeText(input.disclosureText, 180),
      photoFileNames: input.photoFileNames.slice(0, 5),
      photoDataUrls: (input.photoDataUrls ?? []).slice(0, 3),
    }),
  });

  if (!res.ok) {
    throw new Error(
      `AI Affiliate backend returned HTTP ${res.status}. Verify server API key (OPENAI_API_KEY / GEMINI_API_KEY), auth, and CORS allowlist.`,
    );
  }

  const data = (await res.json()) as Partial<AffiliateAiDraft>;
  const fallback = buildGroundedAffiliateDraft(input);
  return {
    youtubeTitle: sanitizeText(data.youtubeTitle || fallback.youtubeTitle, 100),
    youtubeDescription: sanitizeMultilineText(data.youtubeDescription || fallback.youtubeDescription, 5000),
    keywordsTags: sanitizeTags(data.keywordsTags || fallback.keywordsTags, 20).join(', ').slice(0, 480),
    hashtags: sanitizeHashtags(data.hashtags || fallback.hashtags, 6).join(' '),
    promoText: sanitizeText(data.promoText || fallback.promoText, 110),
    ctaText: sanitizeText(data.ctaText || fallback.ctaText, 50),
    computedDiscountText: fallback.computedDiscountText,
    source: 'server-vision-ai',
    liveAiUsed: true,
    notice: 'Generated via your configured server-side Vision AI backend. Review and confirm all claims before publishing.',
    confirmationsNeeded: Array.isArray(data.confirmationsNeeded) && data.confirmationsNeeded.length > 0
      ? data.confirmationsNeeded.map((s) => sanitizeText(String(s), 240))
      : fallback.confirmationsNeeded,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Converts an approved Affiliate AI draft into the existing StudioProject.aiMetadata format
 * so YouTube Upload prefills seamlessly without altering upload logic or OAuth.
 */
export function toApprovedYouTubeAiMetadata(draft: AffiliateAiDraft, approved = true): AiMetadataDraft {
  return {
    youtubeTitle: sanitizeText(draft.youtubeTitle, 100),
    youtubeDescription: sanitizeMultilineText(draft.youtubeDescription, 5000),
    youtubeTagsInput: sanitizeTags(draft.keywordsTags, 20).join(', ').slice(0, 480),
    hashtagsInput: sanitizeHashtags(draft.hashtags, 6).join(' '),
    thumbnailText: sanitizeText(draft.promoText, 80),
    instagramCaption: sanitizeMultilineText(draft.youtubeDescription, 2000),
    suggestedCategoryId: '22', // People & Blogs / Product Showcase
    detectedLanguage: 'en',
    detectedGenre: 'Other',
    uncertainties: draft.confirmationsNeeded,
    source: draft.liveAiUsed ? 'openai-backend' : 'local-analyzer',
    generatedAt: draft.generatedAt,
    estimatedCostUsd: 0,
    approved,
  };
}

export function buildAffiliateAiInputFromConfig(config: AffiliateReelConfig): AffiliateAiInput {
  return {
    productName: config.productName || '',
    price: config.price || '',
    mrp: config.mrp || '',
    category: config.aiCategory || config.featureIconCategory || 'General Shopping',
    features: config.aiFeaturesNotes || (config.features ?? []).map((f) => f.label).join('\n'),
    affiliateLink: config.affiliateLink || '',
    brandName: config.brandName || '',
    ctaText: config.ctaText || 'CHECK PRICE & ORDER',
    includeDisclosure: config.includeDisclosure,
    disclosureText: config.disclosureText || 'Disclosure: Contains affiliate link (#ad).',
    photoFileNames: (config.photos ?? []).map((p) => p.fileName),
  };
}
