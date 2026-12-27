/**
 * SERVER-SIDE ONLY — OpenAI Vision AI Affiliate Assistant Backend Scaffold.
 *
 * IMPORTANT:
 * - Do NOT import this file from browser/Vite frontend code.
 * - Keep OPENAI_API_KEY strictly in server environment variables (never VITE_*).
 * - Never invent product prices, discounts, brands, specifications, or claims.
 * - Always verify caller authentication and strict Origin allowlist before invoking.
 */

export interface AffiliateAssistantRequestPayload {
  productName?: string;
  price?: string;
  mrp?: string;
  category?: string;
  features?: string;
  affiliateLink?: string;
  brandName?: string;
  ctaText?: string;
  includeDisclosure?: boolean;
  disclosureText?: string;
  photoFileNames?: string[];
  photoDataUrls?: string[];
}

export interface AffiliateAssistantResponse {
  youtubeTitle: string;
  youtubeDescription: string;
  keywordsTags: string;
  hashtags: string;
  promoText: string;
  ctaText: string;
  confirmationsNeeded: string[];
  model: string;
}

export function buildAffiliateAssistantSystemPrompt(): string {
  return [
    'You are the SAINIWALAA Music Video Studio AI Affiliate Product Assistant.',
    'Analyze user-supplied product details and any attached product images (read visible text carefully).',
    'STRICT TRUTHFULNESS RULES:',
    '1. NEVER invent price, MRP, discount percentage, brand name, specifications, warranties, ratings, or claims.',
    '2. Do NOT infer hidden technical specs from appearance alone.',
    '3. If text on a product image is blurry, partial, or unclear, add a clear item in "confirmationsNeeded" asking the user to confirm it.',
    '4. Preserve affiliate disclosures (#ad / disclosure text) whenever includeDisclosure is true.',
    '5. Keep youtubeTitle <= 100 chars, youtubeDescription <= 5000 chars, keywordsTags comma-separated <= 480 chars, and up to 6 hashtags.',
    '6. Return ONLY valid JSON with keys: youtubeTitle, youtubeDescription, keywordsTags, hashtags, promoText, ctaText, confirmationsNeeded.',
  ].join('\n');
}

function clamp(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function isSafeImageDataUrl(url: string): boolean {
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(url) && url.length <= 2_800_000;
}

export async function generateAffiliateMetadataWithOpenAiServer(
  raw: AffiliateAssistantRequestPayload,
  env: NodeJS.ProcessEnv = process.env,
): Promise<AffiliateAssistantResponse> {
  const apiKey = (env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured on the server.');
  }
  const model = (env.OPENAI_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini';

  const detailsText = JSON.stringify({
    productName: clamp(raw.productName, 100),
    price: clamp(raw.price, 30),
    mrp: clamp(raw.mrp, 30),
    category: clamp(raw.category, 50),
    brandName: clamp(raw.brandName, 60),
    features: clamp(raw.features, 1500),
    affiliateLink: clamp(raw.affiliateLink, 500),
    ctaText: clamp(raw.ctaText, 60),
    includeDisclosure: Boolean(raw.includeDisclosure),
    disclosureText: clamp(raw.disclosureText, 200),
    photoFileNames: Array.isArray(raw.photoFileNames) ? raw.photoFileNames.slice(0, 5).map((f) => clamp(f, 120)) : [],
  });

  const userContent: Array<Record<string, unknown>> = [
    { type: 'text', text: `Product details (use strictly as source of truth):\n${detailsText}` },
  ];

  for (const dataUrl of (raw.photoDataUrls ?? []).slice(0, 3)) {
    if (typeof dataUrl === 'string' && isSafeImageDataUrl(dataUrl)) {
      userContent.push({
        type: 'image_url',
        image_url: { url: dataUrl, detail: 'low' },
      });
    }
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 900,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildAffiliateAssistantSystemPrompt() },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API returned HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI API returned an empty response.');
  }
  const parsed = JSON.parse(content) as Partial<AffiliateAssistantResponse>;
  return {
    youtubeTitle: clamp(parsed.youtubeTitle, 100),
    youtubeDescription: clamp(parsed.youtubeDescription, 5000),
    keywordsTags: clamp(parsed.keywordsTags, 480),
    hashtags: clamp(parsed.hashtags, 180),
    promoText: clamp(parsed.promoText, 110),
    ctaText: clamp(parsed.ctaText, 60),
    confirmationsNeeded: Array.isArray(parsed.confirmationsNeeded)
      ? parsed.confirmationsNeeded.map((c) => clamp(c, 240)).filter(Boolean)
      : [],
    model,
  };
}
