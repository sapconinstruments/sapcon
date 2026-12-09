import { useEffect, useState, type ImgHTMLAttributes } from 'react';

type ShimmerImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  wrapperClassName?: string;
  skeletonClassName?: string;
};

export function ShimmerImage({
  src,
  alt,
  className = '',
  wrapperClassName = 'relative w-full h-full flex items-center justify-center overflow-hidden',
  skeletonClassName = 'skeleton-shimmer',
  onLoad,
  onError,
  ...rest
}: ShimmerImageProps) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
  }, [src]);

  return (
    <div className={wrapperClassName}>
      {!loaded && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${skeletonClassName} pointer-events-none`}
        />
      )}
      <img
        src={src}
        alt={alt}
        className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        onError={(e) => {
          setLoaded(true);
          onError?.(e);
        }}
        {...rest}
      />
    </div>
  );
}

export function FullSiteSkeleton({ visible }: { visible: boolean }) {
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), 380);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!mounted) return null;

  return (
    <div
      aria-busy="true"
      aria-label="Loading Sapcon Instruments website"
      className={`fixed inset-0 z-[95] bg-[#050B1F] overflow-hidden transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 lg:px-10 pt-14 sm:pt-20 pb-12 space-y-14">
        {/* Hero 2-Column Skeleton */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-12">
          <div className="w-full max-w-xl space-y-5 order-2 lg:order-1">
            <div className="h-7 w-44 rounded-full skeleton-shimmer border border-white/10" />
            <div className="space-y-3">
              <div className="h-14 sm:h-16 w-4/5 rounded-2xl skeleton-shimmer" />
              <div className="h-12 sm:h-14 w-3/5 rounded-2xl skeleton-shimmer" />
            </div>
            <div className="h-7 w-3/4 rounded-xl skeleton-shimmer" />
            <div className="pt-2">
              <div className="h-12 w-48 rounded-xl skeleton-shimmer border border-[#4A6CF7]/30" />
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <div className="h-8 w-28 rounded-full skeleton-shimmer" />
              <div className="h-8 w-28 rounded-full skeleton-shimmer" />
              <div className="h-8 w-24 rounded-full skeleton-shimmer" />
            </div>
          </div>

          <div className="order-1 lg:order-2 flex-shrink-0">
            <div className="w-48 h-48 sm:w-56 sm:h-56 md:w-72 md:h-72 rounded-full p-3 border-2 border-[#06B6D4]/30 bg-[#0A0F2C] flex items-center justify-center">
              <div className="w-full h-full rounded-full skeleton-shimmer border border-white/10" />
            </div>
          </div>
        </div>

        {/* Stats Strip Skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-white/10 bg-[#0A0F2C]/80 p-5 space-y-3"
            >
              <div className="h-8 w-20 rounded-lg skeleton-shimmer" />
              <div className="h-4 w-3/4 rounded skeleton-shimmer" />
              <div className="h-3 w-full rounded skeleton-shimmer opacity-70" />
            </div>
          ))}
        </div>

        {/* Featured Showcase Skeleton */}
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div className="h-72 rounded-3xl border border-white/10 skeleton-shimmer" />
          <div className="space-y-4">
            <div className="h-6 w-40 rounded-lg skeleton-shimmer" />
            <div className="h-4 w-full rounded skeleton-shimmer" />
            <div className="h-4 w-5/6 rounded skeleton-shimmer" />
            <div className="grid grid-cols-2 gap-3 pt-2">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-16 rounded-xl border border-white/10 skeleton-shimmer" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-white/10 bg-[#0D1840]/85 overflow-hidden flex flex-col"
        >
          <div className="h-52 w-full skeleton-shimmer" />
          <div className="p-4 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-20 rounded skeleton-shimmer" />
              <div className="h-4 w-24 rounded skeleton-shimmer" />
            </div>
            <div className="h-5 w-4/5 rounded skeleton-shimmer" />
            <div className="flex gap-1.5">
              <div className="h-5 w-20 rounded skeleton-shimmer" />
              <div className="h-5 w-16 rounded skeleton-shimmer" />
            </div>
            <div className="pt-3 border-t border-white/10 flex gap-2">
              <div className="h-9 flex-1 rounded-lg skeleton-shimmer" />
              <div className="h-9 w-20 rounded-lg skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="space-y-10" aria-busy="true" aria-label="Loading product details">
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-5 flex gap-3">
          <div className="flex flex-col gap-2.5 flex-shrink-0">
            <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl skeleton-shimmer border border-white/10" />
            <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl skeleton-shimmer border border-white/10" />
          </div>
          <div className="flex-1 h-[320px] sm:h-[390px] rounded-2xl border border-white/15 skeleton-shimmer" />
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="space-y-3 pb-4 border-b border-white/10">
            <div className="flex gap-2">
              <div className="h-5 w-24 rounded skeleton-shimmer" />
              <div className="h-5 w-24 rounded skeleton-shimmer" />
            </div>
            <div className="h-8 w-4/5 rounded-xl skeleton-shimmer" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl border border-white/10 skeleton-shimmer" />
            ))}
          </div>
          <div className="h-36 rounded-xl border border-white/10 skeleton-shimmer" />
        </div>

        <div className="lg:col-span-3 rounded-2xl border border-white/10 bg-[#0D1840] p-5 space-y-3.5">
          <div className="h-5 w-36 rounded skeleton-shimmer" />
          <div className="h-3 w-48 rounded skeleton-shimmer" />
          <div className="h-11 w-full rounded-xl skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          <div className="grid grid-cols-2 gap-2">
            <div className="h-9 rounded-xl skeleton-shimmer" />
            <div className="h-9 rounded-xl skeleton-shimmer" />
          </div>
          <div className="space-y-2 pt-3 border-t border-white/10">
            <div className="h-4 w-full rounded skeleton-shimmer" />
            <div className="h-4 w-5/6 rounded skeleton-shimmer" />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0A0F2C] p-6 space-y-3">
        <div className="h-6 w-52 rounded skeleton-shimmer" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-10 w-full rounded skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

export function TeamGridSkeleton() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-12 max-w-6xl mx-auto">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl overflow-hidden border border-white/10 bg-[#0A0F2C] max-w-[340px] mx-auto w-full"
        >
          <div className="h-72 md:h-80 w-full skeleton-shimmer" />
          <div className="p-6 space-y-3 flex flex-col items-center">
            <div className="h-6 w-40 rounded skeleton-shimmer" />
            <div className="h-3 w-28 rounded skeleton-shimmer" />
            <div className="h-4 w-full rounded skeleton-shimmer" />
            <div className="h-4 w-4/5 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
