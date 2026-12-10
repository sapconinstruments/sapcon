import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Download, FileText } from 'lucide-react';
import {
  fetchFeaturedElixir,
  subscribeToProducts,
  type FeaturedProductDto,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { navigateTo } from '../lib/navigation';
import { markHomeSectionReady } from '../lib/siteLoader';
import { ProductVideoPlayer } from './ProductVideoPlayer';
import { ShimmerImage } from './SiteSkeleton';

export default function FeaturedProduct() {
  const [featuredInfo, setFeaturedInfo] = useState<FeaturedProductDto | null>(null);
  const [loadingFeatured, setLoadingFeatured] = useState(isSupabaseConfigured);

  const loadFeatured = useCallback(() => {
    if (!isSupabaseConfigured) {
      setFeaturedInfo(null);
      setLoadingFeatured(false);
      return;
    }

    setLoadingFeatured(true);
    fetchFeaturedElixir()
      .then((data) => {
        if (data) setFeaturedInfo(data);
        markHomeSectionReady('featured', [data?.image]);
      })
      .catch(() => {
        markHomeSectionReady('featured');
      })
      .finally(() => {
        setLoadingFeatured(false);
      });
  }, []);

  useEffect(() => {
    loadFeatured();
    return subscribeToProducts(() => {
      loadFeatured();
    });
  }, [loadFeatured]);

  return (
    <section id="products" className="relative ambient-bg-dark py-20 lg:py-28">
      <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10">
        <div className="text-center fade-up visible mb-12 sm:mb-16">
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-4">
            {featuredInfo?.name ?? 'Elixir'}
            <span
              className="ml-3"
              style={{
                background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              -{featuredInfo?.type ?? 'Tuning Fork Level Switch for Liquids'}
            </span>
          </h2>
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 xl:gap-10 items-center">
            {/* Left: Featured Product Card */}
            <div className="fade-left visible flex flex-col items-center justify-center relative">
              <div
                className="w-full max-w-[500px] rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl shadow-[0_24px_80px_rgba(2,6,23,0.35)] p-3 sm:p-4 lg:p-6 xl:p-8 overflow-hidden"
                style={{
                  background:
                    'linear-gradient(160deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div>
                    <div className="text-white font-semibold text-sm uppercase tracking-wider">
                      {featuredInfo?.name ?? 'Elixir'}
                    </div>
                    <div className="text-gray-400 text-xs sm:text-sm">
                      {featuredInfo?.type ?? 'Tuning Fork Level Switch for Liquids'}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#08102A]/70 overflow-hidden flex items-center justify-center min-h-[360px] lg:min-h-[480px]">
                  {featuredInfo?.image ? (
                    <ShimmerImage
                      loading="lazy"
                      src={featuredInfo.image}
                      alt={featuredInfo.name}
                      wrapperClassName="w-full h-full min-h-[360px] lg:min-h-[480px]"
                      className="w-full h-full min-h-[360px] lg:min-h-[480px] max-h-[55vh] lg:max-h-[65vh] object-cover relative z-10 hover:scale-105 transition-transform duration-500"
                      decoding="async"
                      width="600"
                      height="800"
                    />
                  ) : loadingFeatured ? (
                    <div className="w-full min-h-[360px] lg:min-h-[480px] skeleton-shimmer" />
                  ) : (
                    <div className="text-xs text-gray-400 px-6 text-center">
                      Featured product preview unavailable.
                    </div>
                  )}
                </div>

                {featuredInfo?.videoUrl && (
                  <div className="mt-4">
                    <ProductVideoPlayer src={featuredInfo.videoUrl} title={featuredInfo.name} />
                  </div>
                )}

                {(featuredInfo?.datasheetUrl || featuredInfo?.instructionManualUrl) && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {featuredInfo.datasheetUrl && (
                      <a
                        href={featuredInfo.datasheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#06B6D4]/35 bg-[#06B6D4]/10 hover:bg-[#06B6D4]/20 px-3 py-2 text-xs font-semibold text-[#8DE3FF] transition-colors"
                      >
                        <FileText size={14} />
                        <span>Datasheet</span>
                        <Download size={12} />
                      </a>
                    )}
                    {featuredInfo.instructionManualUrl && (
                      <a
                        href={featuredInfo.instructionManualUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#4A6CF7]/35 bg-[#4A6CF7]/10 hover:bg-[#4A6CF7]/20 px-3 py-2 text-xs font-semibold text-[#A5BCFF] transition-colors"
                      >
                        <BookOpen size={14} />
                        <span>Manual</span>
                        <Download size={12} />
                      </a>
                    )}
                  </div>
                )}

                <a
                  href="/products"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('/products');
                  }}
                  className="btn-streak btn-dark mt-4 inline-flex w-full items-center justify-center gap-2 text-white font-semibold px-4 py-2.5 rounded-lg border border-white/10 hover:bg-white/5 transition-all whitespace-nowrap"
                >
                  View All Products <ArrowRight size={15} />
                </a>
              </div>
            </div>

            {/* Right: Key Features */}
            <div className="fade-right visible flex flex-col">
              <div className="mb-8">
                <div className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">
                  Key Features
                </div>
                {featuredInfo?.description ? (
                  <p className="text-gray-400 text-sm leading-relaxed mb-6">
                    {featuredInfo.description}
                  </p>
                ) : loadingFeatured ? (
                  <div className="space-y-2 mb-6">
                    <div className="h-4 w-full rounded skeleton-shimmer" />
                    <div className="h-4 w-4/5 rounded skeleton-shimmer" />
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm leading-relaxed mb-6">
                    Featured product details unavailable.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {(featuredInfo?.features ?? []).map((feature, index) => (
                    <div
                      key={feature}
                      className="group relative overflow-hidden rounded-xl p-4 border border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10 hover:-translate-y-1 transition-all duration-300 cursor-default"
                      style={{ background: 'rgba(255,255,255,0.03)' }}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#4A6CF7] to-[#06B6D4] flex items-center justify-center flex-shrink-0 text-white text-xs font-bold">
                          {index + 1}
                        </div>
                        <span className="text-gray-300 text-xs sm:text-sm leading-tight pt-0.5">
                          {feature}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4">
                  <div className="text-white font-semibold text-sm mb-3">Other Details</div>
                  <ul className="space-y-2 text-xs sm:text-sm text-gray-300">
                    {(featuredInfo?.details ?? []).map((detail) => (
                      <li key={detail} className="leading-relaxed">
                        {detail}
                      </li>
                    ))}
                  </ul>
                  {featuredInfo?.learnMoreHref && (
                    <a
                      href={featuredInfo.learnMoreHref}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-1 text-[#06B6D4] text-xs sm:text-sm font-semibold hover:text-white transition-colors"
                    >
                      Learn more <ArrowRight size={14} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
