const preloadedCache = new Map<string, Promise<void>>();

export function preloadImage(rawSrc?: string | null): Promise<void> {
  const src = rawSrc?.trim();
  if (!src) return Promise.resolve();
  const existing = preloadedCache.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
      resolve();
      return;
    }
    const img = new Image();
    const finish = () => resolve();
    img.onload = finish;
    img.onerror = finish;
    img.decoding = 'async';
    img.src = src;
    if (img.complete) resolve();
  });

  preloadedCache.set(src, promise);
  return promise;
}

export function preloadImages(
  sources: Array<string | undefined | null>,
  timeoutMs = 5500,
): Promise<void> {
  const unique = Array.from(
    new Set(sources.map((s) => s?.trim()).filter((s): s is string => Boolean(s))),
  );
  if (unique.length === 0) return Promise.resolve();

  const allImages = Promise.all(unique.map((src) => preloadImage(src))).then(() => undefined);
  if (timeoutMs <= 0) return allImages;

  return Promise.race([
    allImages,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, timeoutMs);
    }),
  ]);
}

type HomeSectionId = 'hero' | 'featured' | 'about' | 'gallery' | 'clients' | 'team';

const REQUIRED_SECTIONS: HomeSectionId[] = [
  'hero',
  'featured',
  'about',
  'gallery',
  'clients',
  'team',
];

const completedSections = new Set<HomeSectionId>();
const listeners = new Set<() => void>();
let homeDoneDispatched = false;

function checkAllHomeReady() {
  if (homeDoneDispatched) return;
  if (!REQUIRED_SECTIONS.every((id) => completedSections.has(id))) return;

  homeDoneDispatched = true;
  // Reveal the page as soon as required data/sections are ready.
  // Images continue loading progressively with per-image shimmer placeholders.
  window.requestAnimationFrame(() => {
    for (const cb of listeners) cb();
  });
}

export function markHomeSectionReady(
  _section: HomeSectionId,
  _imageUrls: Array<string | undefined | null> = [],
) {
  if (!completedSections.has(_section)) {
    completedSections.add(_section);
  }
  checkAllHomeReady();
}

export function isHomeAlreadyLoaded(): boolean {
  return homeDoneDispatched;
}

export function subscribeHomeReady(onReady: () => void): () => void {
  listeners.add(onReady);
  return () => {
    listeners.delete(onReady);
  };
}
