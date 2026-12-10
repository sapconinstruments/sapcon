export type AppRoute =
  | { page: 'home' }
  | { page: 'products'; application?: string; segment?: string; sensing?: string; category?: string }
  | { page: 'product'; code: string };

export const PREFILL_STORAGE_KEY = 'sapcon_prefill_enquiry';

export function parseAppRoute(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  if (path.toLowerCase() === '/products') {
    return {
      page: 'products',
      application: params.get('application')?.trim() || undefined,
      segment: params.get('segment')?.trim() || undefined,
      sensing: params.get('sensing')?.trim() || undefined,
      category: params.get('category')?.trim() || undefined,
    };
  }
  const match = path.match(/^\/product\/([^/]+)$/i);
  if (match) {
    return { page: 'product', code: decodeURIComponent(match[1]) };
  }
  const qp = params.get('product')?.trim();
  if (qp) {
    return { page: 'product', code: qp };
  }
  return { page: 'home' };
}

let cancelPendingScroll: (() => void) | null = null;

function scrollToElementReliably(elementId: string) {
  cancelPendingScroll?.();

  let stopped = false;
  let timer = 0;
  let endTimer = 0;
  let resizeObserver: ResizeObserver | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) window.clearTimeout(timer);
    if (endTimer) window.clearTimeout(endTimer);
    resizeObserver?.disconnect();
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('keydown', onKeyDown);
    if (cancelPendingScroll === stop) cancelPendingScroll = null;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
      stop();
    }
  };

  cancelPendingScroll = stop;

  const align = () => {
    if (stopped) return;
    const el = document.getElementById(elementId);
    if (!el) return;
    const top = Math.max(0, window.scrollY + el.getBoundingClientRect().top - 16);
    window.scrollTo({ top, behavior: 'auto' });
  };

  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => align());
    resizeObserver.observe(document.body);
  }

  // Initial align after React renders the home route + brief follow-up as async data settles
  requestAnimationFrame(() => {
    align();
    timer = window.setTimeout(align, 150);
  });

  // Automatically release lock after initial layout shifts finish so user scroll is never hijacked
  endTimer = window.setTimeout(stop, 2200);
}

export function navigateTo(path: string, options?: { scrollToId?: string }) {
  const target = path || '/';
  if (window.location.pathname + window.location.search !== target) {
    window.history.pushState({}, '', target);
  }
  window.dispatchEvent(new Event('sapcon:navigate'));
  if (options?.scrollToId) {
    scrollToElementReliably(options.scrollToId);
  } else {
    cancelPendingScroll?.();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

const DEFAULT_PUBLIC_SITE_URL = 'https://sapconinstruments.vercel.app';

export function buildProductShareUrl(code: string): string {
  const configuredBase = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim().replace(/\/+$/, '');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalhost = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname ?? '');
  const isNetlifyHost = /\.netlify\.app$/i.test(window.location.hostname ?? '');

  // Prefer explicit public site URL. Fall back to current origin for real custom domains,
  // but never copy localhost/netlify preview URLs when the canonical site is on Vercel.
  const base =
    configuredBase ||
    (!isLocalhost && !isNetlifyHost && origin ? origin : DEFAULT_PUBLIC_SITE_URL);

  return `${base}/product/${encodeURIComponent(code)}`;
}

export function requestQuoteForProduct(productName: string, itemCode: string) {
  try {
    sessionStorage.setItem(PREFILL_STORAGE_KEY, JSON.stringify({ productName, itemCode }));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(
    new CustomEvent('sapcon:prefill-enquiry', {
      detail: { productName, itemCode },
    }),
  );
  navigateTo('/', { scrollToId: 'contact' });
}
