import type { PageId } from '../types/studio';

export function resolvePageFromLocation(
  pathname: string,
  hash = '',
  search = '',
): PageId {
  const normalizedPath = pathname.trim().toLowerCase().replace(/\/+$/, '');
  const normalizedHash = hash.trim().toLowerCase().replace(/^#\/?/, '');
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const queryPage = (params.get('page') || '').trim().toLowerCase();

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

  return 'dashboard';
}

export function getUrlPathForPage(page: PageId): string {
  if (page === 'privacy') return '/privacy-policy';
  if (page === 'terms') return '/terms-of-service';
  return '/';
}
