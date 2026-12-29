import type { PageId } from '../types/studio';

const ALL_PAGE_IDS: readonly PageId[] = [
  'dashboard',
  'library',
  'mixer',
  'bundle',
  'studio',
  'shayari',
  'affiliate',
  'product-post',
  'projects',
  'templates',
  'instagram-templates',
  'hot-templates',
  'youtube',
  'instagram',
  'storage',
  'settings',
  'help',
  'privacy',
  'terms',
] as const;

const PAGE_SET = new Set<string>(ALL_PAGE_IDS);

const PAGE_PATH_ALIASES: Record<string, PageId> = {
  '': 'dashboard',
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/library': 'library',
  '/mixer': 'mixer',
  '/bundle': 'bundle',
  '/studio': 'studio',
  '/shayari': 'shayari',
  '/affiliate': 'affiliate',
  '/product-post': 'product-post',
  '/projects': 'projects',
  '/templates': 'templates',
  '/instagram-templates': 'instagram-templates',
  '/hot-templates': 'hot-templates',
  '/youtube': 'youtube',
  '/instagram': 'instagram',
  '/storage': 'storage',
  '/settings': 'settings',
  '/help': 'help',
  '/privacy': 'privacy',
  '/privacy-policy': 'privacy',
  '/terms': 'terms',
  '/terms-of-service': 'terms',
};

const LAST_ROUTE_STORAGE_KEY = 'sainiwalaa_last_route_v1';

export interface SavedRouteState {
  page: PageId;
  projectId?: string | null;
  updatedAt: number;
}

export function isValidPageId(value: string | null | undefined): value is PageId {
  return Boolean(value && PAGE_SET.has(value));
}

export function resolvePageFromLocation(
  pathname: string,
  hash = '',
  search = '',
): PageId {
  const normalizedPath = pathname.trim().toLowerCase().replace(/\/+$/, '');
  const normalizedHash = hash.trim().toLowerCase().replace(/^#\/?/, '').split('?')[0];
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const queryPage = (params.get('page') || '').trim().toLowerCase();

  // Explicit legal routes always win
  if (
    normalizedPath === '/privacy' ||
    normalizedPath === '/privacy-policy' ||
    normalizedHash === 'privacy' ||
    normalizedHash === 'privacy-policy' ||
    queryPage === 'privacy'
  ) {
    return 'privacy';
  }

  if (
    normalizedPath === '/terms' ||
    normalizedPath === '/terms-of-service' ||
    normalizedHash === 'terms' ||
    normalizedHash === 'terms-of-service' ||
    queryPage === 'terms'
  ) {
    return 'terms';
  }

  // Query param ?page=... takes precedence for SPA reload safety inside iframes/proxies
  if (isValidPageId(queryPage)) {
    return queryPage;
  }

  // Hash fallback #/studio or #affiliate
  if (isValidPageId(normalizedHash)) {
    return normalizedHash;
  }

  // Direct pathname route
  if (normalizedPath && normalizedPath in PAGE_PATH_ALIASES) {
    return PAGE_PATH_ALIASES[normalizedPath];
  }

  return 'dashboard';
}

export function resolveProjectIdFromLocation(search = '', hash = ''): string | null {
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    const qp = params.get('project')?.trim();
    if (qp) return qp;

    const qIdx = hash.indexOf('?');
    if (qIdx >= 0) {
      const hParams = new URLSearchParams(hash.slice(qIdx + 1));
      const hp = hParams.get('project')?.trim();
      if (hp) return hp;
    }
  } catch {
    // ignore malformed query strings
  }
  return null;
}

export function getUrlPathForPage(page: PageId, projectId?: string | null): string {
  if (page === 'privacy') return '/privacy-policy';
  if (page === 'terms') return '/terms-of-service';
  if (page === 'dashboard') return '/';

  const params = new URLSearchParams();
  params.set('page', page);
  if (
    projectId &&
    (page === 'studio' || page === 'affiliate' || page === 'shayari' || page === 'youtube' || page === 'instagram')
  ) {
    params.set('project', projectId);
  }
  return `/?${params.toString()}`;
}

export function saveLastRoute(page: PageId, projectId?: string | null): void {
  const payload: SavedRouteState = {
    page,
    projectId: projectId ?? null,
    updatedAt: Date.now(),
  };
  const serialized = JSON.stringify(payload);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(LAST_ROUTE_STORAGE_KEY, serialized);
    }
  } catch {
    // ignore quota errors
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_ROUTE_STORAGE_KEY, serialized);
    }
  } catch {
    // ignore quota errors
  }
}

export function loadLastRoute(): SavedRouteState | null {
  const tryParse = (raw: string | null): SavedRouteState | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<SavedRouteState>;
      if (parsed && isValidPageId(parsed.page)) {
        return {
          page: parsed.page,
          projectId: typeof parsed.projectId === 'string' ? parsed.projectId : null,
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
        };
      }
    } catch {
      // ignore corrupted entry
    }
    return null;
  };

  try {
    if (typeof sessionStorage !== 'undefined') {
      const hit = tryParse(sessionStorage.getItem(LAST_ROUTE_STORAGE_KEY));
      if (hit) return hit;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      return tryParse(localStorage.getItem(LAST_ROUTE_STORAGE_KEY));
    }
  } catch {
    // ignore
  }
  return null;
}
