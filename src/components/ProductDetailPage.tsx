import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  Film,
  Layers,
  MessageSquare,
  PlayCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  fetchProductByCode,
  fetchProducts,
  subscribeToProducts,
  type CatalogProductDto,
  type HighlightedProductDto,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { preloadImages } from '../lib/siteLoader';
import {
  buildProductShareUrl,
  navigateTo,
  requestQuoteForProduct,
} from '../lib/navigation';
import { ProductVideoPlayer } from './ProductVideoPlayer';
import { ProductDetailSkeleton, ShimmerImage } from './SiteSkeleton';

type ProductDetailPageProps = {
  code: string;
};

type ResolvedProduct =
  | { kind: 'catalog'; product: CatalogProductDto }
  | { kind: 'highlighted'; product: HighlightedProductDto };

const SENSING_PRINCIPLE_GUIDE: Record<string, string> = {
  Capacitive:
    'Measures changes in electrical capacitance formed between the sensing probe and metallic vessel wall as process material replaces air around the electrode.',
  Admittance:
    'Combines RF capacitance with active shield-electrode compensation to measure true material presence even when sticky coatings or buildup accumulate on the probe.',
  'Vibrating Fork':
    'Piezoelectric crystal oscillates balanced tuning fork tines at resonant frequency; contact with material dampens vibration to trigger reliable point-level switching.',
  'Vibrating Rod':
    'Single-rod piezoelectric acoustic resonator detects frequency dampening when bulk solids cover the sensing element without material bridging between tines.',
  Electromechanical:
    'Motor-driven rotary paddle or mechanical sensor detects physical resistance/stall from bulk solids or speed rotation in material-handling equipment.',
  Float:
    'Counterweight-balanced float tracks liquid surface height via buoyancy and drives continuous mechanical gauge readout without external power.',
  Conductive:
    'Senses low-voltage electrical conductivity paths between probe electrodes and vessel ground through conductive liquids for multi-point switching.',
  Pressure:
    'Measures hydrostatic head pressure or diaphragm deflection proportional to liquid column height and converts it to a standard 4–20mA / relay signal.',
  'Open Channel Monitoring':
    'Monitors upstream/downstream differential water head or open-channel weir height to calculate head loss and volumetric flow rate.',
  'Transmitter De-oiled Toaster Application':
    'Engineered with rugged mechanical float-shaft coupling driving high-temperature capacitance sensing inside solvent-extraction de-oiled toaster vessels.',
  Ultrasonic:
    'Non-contact acoustic pulse echoes off the liquid surface; microprocessor transit-time measurement computes continuous distance and tank level.',
  Radar:
    'High-frequency FMCW microwave pulses measure distance to liquid or bulk solid surfaces unaffected by vapor, dust, or pressure swings.',
  Electromagnetic:
    'Faraday induction generates a voltage across flowing conductive fluid proportional to velocity inside an insulated flow tube with zero moving parts.',
};

function scrollTopSmooth() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export default function ProductDetailPage({ code }: ProductDetailPageProps) {
  const [resolved, setResolved] = useState<ResolvedProduct | null>(null);
  const [relatedCatalog, setRelatedCatalog] = useState<CatalogProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedSpecs, setCopiedSpecs] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [activeMediaTab, setActiveMediaTab] = useState<'image' | 'video'>('image');
  const loadSeqRef = useRef(0);

  const loadDetail = useCallback(async (silent = false) => {
    const seq = ++loadSeqRef.current;
    const clean = code.trim();
    if (!clean) {
      setResolved(null);
      setNotFound(true);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    if (!isSupabaseConfigured) {
      if (!silent) {
        setResolved(null);
        setNotFound(false);
        setErrorMsg('Product details could not be loaded right now. Please try again.');
      }
      setLoading(false);
      return;
    }

    if (!silent) {
      setLoading(true);
      setResolved(null);
      setRelatedCatalog([]);
      setNotFound(false);
      setErrorMsg(null);
      setActiveMediaTab('image');
    }
    try {
      const kindParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('kind')
          : null;
      const preferredKind =
        kindParam === 'highlighted' || kindParam === 'catalog' ? kindParam : undefined;
      const [found, list] = await Promise.all([
        fetchProductByCode(clean, preferredKind),
        fetchProducts().catch(() => ({ catalog: [], highlighted: [] })),
      ]);
      if (seq !== loadSeqRef.current) return;
      const targetApp = found?.product.application ?? '';
      const targetSeg = found?.product.segment ?? '';
      const scoreMatch = (item: CatalogProductDto) =>
        (item.application === targetApp ? 2 : 0) + (item.segment === targetSeg ? 1 : 0);
      const related = list.catalog
        .filter((p) => p.itemCode.toUpperCase() !== clean.toUpperCase())
        .sort((a, b) => scoreMatch(b) - scoreMatch(a))
        .slice(0, 4);
      if (!silent) {
        await preloadImages([
          found?.product.image,
          ...related.map((r) => r.image),
        ], 3000);
        if (seq !== loadSeqRef.current) return;
      }
      if (found) {
        setResolved(found);
        setNotFound(false);
      } else {
        setResolved(null);
        setNotFound(true);
      }
      setRelatedCatalog(related);
    } catch {
      if (seq !== loadSeqRef.current) return;
      if (!silent) {
        setResolved(null);
        setNotFound(false);
        setErrorMsg('Unable to load product details. Please try again.');
      }
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!resolved) return;
    const prevTitle = document.title;
    document.title = `${resolved.product.name} | Sapcon Instruments`;
    return () => {
      document.title = prevTitle;
    };
  }, [resolved]);

  useEffect(() => {
    const unsubscribe = subscribeToProducts(() => {
      void loadDetail(true);
    });
    const handleRefresh = () => {
      if (document.visibilityState === 'visible') {
        void loadDetail(true);
      }
    };
    window.addEventListener('focus', handleRefresh);
    document.addEventListener('visibilitychange', handleRefresh);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleRefresh);
      document.removeEventListener('visibilitychange', handleRefresh);
    };
  }, [loadDetail]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  const handleCopyShareLink = async (productCode: string) => {
    const url = buildProductShareUrl(productCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(productCode);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === productCode ? null : prev));
      }, 2500);
    } catch {
      window.prompt('Copy this product link:', url);
    }
  };

  const handleCopySpecSummary = async () => {
    if (!resolved) return;
    const p = resolved.product;
    const itemId = resolved.kind === 'catalog' ? resolved.product.itemCode : resolved.product.id;
    const lines = [
      `${p.name} (${itemId})`,
      ...(productCategory ? [`Category: ${productCategory}`] : []),
      `Product Type: ${p.segment}`,
      `Sensing Principle: ${p.sensingType}`,
      `Application Media: ${p.application}`,
      ...productSpecs.map((s) => `${s.label}: ${s.value}`),
      `Link: ${buildProductShareUrl(itemId)}`,
    ];
    if (p.datasheetUrl) lines.push(`Datasheet: ${p.datasheetUrl}`);
    if (p.instructionManualUrl) lines.push(`Instruction Manual: ${p.instructionManualUrl}`);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSpecs(true);
      window.setTimeout(() => setCopiedSpecs(false), 2500);
    } catch {
      window.prompt('Copy product specification summary:', lines.join('\n'));
    }
  };

  const activeCode = resolved
    ? resolved.kind === 'catalog'
      ? resolved.product.itemCode
      : resolved.product.id
    : '';

  const productCategory = resolved
    ? resolved.kind === 'catalog'
      ? resolved.product.productType.trim()
      : (resolved.product.category ?? '').trim()
    : '';

  const productSpecs = resolved ? resolved.product.specs ?? [] : [];

  return (
    <div className="min-h-screen ambient-bg-dark text-white">
      {/* Top Breadcrumb Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050B1F]/95 backdrop-blur-xl shadow-lg shadow-black/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => navigateTo('/products')}
              className="inline-flex items-center gap-1.5 text-gray-200 hover:text-white font-medium transition-colors whitespace-nowrap"
            >
              <ArrowLeft size={15} />
              <span>All Products</span>
            </button>
            <span className="text-white/25">/</span>
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="text-gray-400 hover:text-white transition-colors whitespace-nowrap hidden sm:inline"
            >
              Home
            </button>
            {resolved && (
              <>
                <span className="text-white/25 hidden md:inline">/</span>
                <button
                  type="button"
                  onClick={() =>
                    navigateTo(
                      `/products?sensing=${encodeURIComponent(resolved.product.sensingType)}`,
                    )
                  }
                  className="text-gray-400 hover:text-[#06B6D4] transition-colors whitespace-nowrap hidden md:inline truncate max-w-[180px]"
                >
                  {resolved.product.sensingType}
                </button>
                <span className="text-white/25">/</span>
                <span className="font-mono text-xs text-[#06B6D4] truncate">{activeCode}</span>
              </>
            )}
          </div>

          {resolved && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyShareLink(activeCode)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
              >
                {copiedCode === activeCode ? (
                  <Check size={13} className="text-emerald-400" />
                ) : (
                  <Share2 size={13} className="text-[#06B6D4]" />
                )}
                <span className="hidden sm:inline">
                  {copiedCode === activeCode ? 'Link Copied' : 'Share'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => requestQuoteForProduct(resolved.product.name, activeCode)}
                className="btn-streak inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white"
                style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
              >
                <MessageSquare size={13} />
                <span>Request Quote</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-10">
        {loading && <ProductDetailSkeleton />}

        {!loading && errorMsg && (
          <div className="max-w-xl mx-auto rounded-2xl border border-white/10 bg-[#0D1840] p-8 sm:p-12 text-center space-y-5">
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Unable to Load Product</h1>
            <p className="text-sm text-gray-300">{errorMsg}</p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void loadDetail()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/products')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-colors"
              >
                Browse All Products
              </button>
            </div>
          </div>
        )}

        {!loading && !errorMsg && notFound && (
          <div className="max-w-xl mx-auto rounded-2xl border border-white/10 bg-[#0D1840] p-8 sm:p-12 text-center space-y-5">
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Product Not Found</h1>
            <p className="text-sm text-gray-400">
              No product matched code <span className="font-mono text-[#06B6D4]">{code}</span>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateTo('/products')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
                style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
              >
                Browse All Products <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-colors"
              >
                Return Home
              </button>
            </div>
          </div>
        )}

        {!loading && !errorMsg && !notFound && resolved && (
          <>
            {/* AMAZON / FLIPKART 3-COLUMN PRODUCT DETAIL SHOWCASE */}
            <div id="pdp-overview" className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start scroll-mt-24">
              {/* LEFT COLUMN (5 cols): Sticky Vertical Thumbnail Rail + Zoomable Image / Video Stage */}
              <div className="lg:col-span-5 lg:sticky lg:top-24">
                <div className="flex flex-col-reverse sm:flex-row gap-3">
                  {/* Thumbnail Rail */}
                  <div className="flex sm:flex-col items-center gap-2.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveMediaTab('image')}
                      className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl bg-white p-1.5 flex items-center justify-center border-2 transition-all overflow-hidden ${
                        activeMediaTab === 'image'
                          ? 'border-[#06B6D4] shadow-[0_0_15px_rgba(6,182,212,0.35)]'
                          : 'border-white/15 opacity-75 hover:opacity-100'
                      }`}
                      title="Product Photo"
                    >
                      {resolved.product.image &&
                      resolved.product.image !== '/sapcon-fallback.png' ? (
                        <img
                          src={resolved.product.image}
                          alt={resolved.product.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400">Photo</span>
                      )}
                    </button>

                    {resolved.product.videoUrl && (
                      <button
                        type="button"
                        onClick={() => setActiveMediaTab('video')}
                        className={`w-16 h-16 sm:w-[72px] sm:h-[72px] px-1 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                          activeMediaTab === 'video'
                            ? 'bg-[#0D1840] border-[#06B6D4] text-[#06B6D4] shadow-[0_0_16px_rgba(6,182,212,0.35)]'
                            : 'bg-[#0A0F2C] border-[#4A6CF7]/40 text-[#8DE3FF] hover:border-[#06B6D4] hover:text-white'
                        }`}
                        title="Play Product Video"
                      >
                        <PlayCircle size={20} />
                        <span className="text-[10px] font-semibold leading-tight text-center">
                          Video
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Main Display Stage */}
                  <div
                    className={`relative flex-1 rounded-2xl border border-white/15 overflow-hidden shadow-2xl ${
                      activeMediaTab === 'video' ? 'bg-black' : 'bg-white'
                    }`}
                  >
                    {activeMediaTab === 'video' && resolved.product.videoUrl ? (
                      <ProductVideoPlayer
                        src={resolved.product.videoUrl}
                        title={resolved.product.name}
                        bare
                      />
                    ) : (
                      <div
                        onClick={() => {
                          if (resolved.product.image && resolved.product.image !== '/sapcon-fallback.png') {
                            setZoomOpen(true);
                          }
                        }}
                        className="h-[320px] sm:h-[390px] w-full p-6 sm:p-8 flex items-center justify-center group overflow-hidden cursor-zoom-in"
                        title="Click to zoom image"
                      >
                        {resolved.product.image &&
                        resolved.product.image !== '/sapcon-fallback.png' ? (
                          <ShimmerImage
                            src={resolved.product.image}
                            alt={resolved.product.name}
                            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                            skeletonClassName="skeleton-shimmer rounded-lg"
                          />
                        ) : (
                          <span className="text-sm text-slate-400">No product image uploaded</span>
                        )}
                      </div>
                    )}

                    {activeMediaTab === 'image' && resolved.kind === 'highlighted' && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-md bg-[#0A0F2C] px-2.5 py-1 text-[11px] font-semibold text-[#06B6D4] shadow">
                        <Sparkles size={12} /> Featured
                      </span>
                    )}

                    {/* Top-right Zoom + Share icon buttons on photo stage */}
                    {activeMediaTab === 'image' && (
                      <div className="absolute top-3 right-3 flex items-center gap-2">
                        {resolved.product.image &&
                          resolved.product.image !== '/sapcon-fallback.png' && (
                            <button
                              type="button"
                              onClick={() => setZoomOpen(true)}
                              className="w-9 h-9 rounded-full bg-[#0A0F2C] text-white hover:bg-[#4A6CF7] flex items-center justify-center shadow-lg transition-colors"
                              title="Zoom image"
                            >
                              <ZoomIn size={15} />
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink(activeCode)}
                          className="w-9 h-9 rounded-full bg-[#0A0F2C] text-white hover:bg-[#4A6CF7] flex items-center justify-center shadow-lg transition-colors"
                          title="Copy product link"
                        >
                          {copiedCode === activeCode ? (
                            <Check size={15} className="text-emerald-400" />
                          ) : (
                            <Share2 size={15} />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* CENTER COLUMN (4 cols): Title, Compact Classification Chips & Overview */}
              <div className="lg:col-span-4 space-y-5">
                <div className="border-b border-white/10 pb-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#0A0F2C] border border-[#4A6CF7]/40 text-[11px] font-mono text-[#8DE3FF]">
                      MODEL: {activeCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[11px] text-emerald-300 font-semibold">
                      <CheckCircle2 size={11} /> ISO 9001:2015
                    </span>
                    {resolved.kind === 'highlighted' &&
                      resolved.product.certs.map((cert) => (
                        <span
                          key={cert}
                          className="inline-flex items-center gap-1 rounded bg-white/5 border border-white/15 px-2 py-0.5 text-[11px] text-gray-200"
                        >
                          <ShieldCheck size={11} className="text-[#06B6D4]" /> {cert}
                        </span>
                      ))}
                  </div>

                  <h1 className="text-2xl sm:text-[28px] font-bold text-white leading-tight">
                    {resolved.product.name}
                  </h1>
                </div>

                {/* Compact Clickable Classification Chips */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {productCategory && (
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo(`/products?category=${encodeURIComponent(productCategory)}`)
                      }
                      className="text-left rounded-xl border border-white/15 bg-[#0A0F2C] hover:border-[#06B6D4] px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-gray-400">
                          Category
                        </div>
                        <div className="text-xs font-semibold text-white truncate">
                          {productCategory}
                        </div>
                      </div>
                      <ArrowRight size={13} className="text-[#06B6D4] flex-shrink-0" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      navigateTo(
                        `/products?segment=${encodeURIComponent(resolved.product.segment)}`,
                      )
                    }
                    className={`text-left rounded-xl border border-white/10 bg-[#0A0F2C] hover:border-[#4A6CF7] px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                      productCategory ? '' : 'sm:col-span-2'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-gray-400">
                        Product Type
                      </div>
                      <div className="text-xs font-semibold text-white truncate">
                        {resolved.product.segment}
                      </div>
                    </div>
                    <ArrowRight size={13} className="text-[#06B6D4] flex-shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigateTo(
                        `/products?sensing=${encodeURIComponent(resolved.product.sensingType)}`,
                      )
                    }
                    className="text-left rounded-xl border border-[#4A6CF7]/35 bg-[#4A6CF7]/10 hover:border-[#06B6D4] px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-[#A5BCFF]">
                        Sensing Principle
                      </div>
                      <div className="text-xs font-semibold text-white truncate">
                        {resolved.product.sensingType}
                      </div>
                    </div>
                    <ArrowRight size={13} className="text-[#06B6D4] flex-shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigateTo(
                        `/products?application=${encodeURIComponent(resolved.product.application)}`,
                      )
                    }
                    className="text-left rounded-xl border border-[#06B6D4]/35 bg-[#06B6D4]/10 hover:border-[#06B6D4] px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-[#8DE3FF]">
                        Application Media
                      </div>
                      <div className="text-xs font-semibold text-white truncate">
                        {resolved.product.application}
                      </div>
                    </div>
                    <ArrowRight size={13} className="text-[#06B6D4] flex-shrink-0" />
                  </button>
                </div>

                {/* Key Technical Specifications Quick Preview (when custom specs exist) */}
                {productSpecs.length > 0 && (
                  <div className="rounded-xl border border-[#4A6CF7]/25 bg-[#0A0F2C]/90 p-4 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#A5BCFF]">
                      Key Technical Specifications
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {productSpecs.slice(0, 4).map((spec) => (
                        <div
                          key={`${spec.label}-${spec.value}`}
                          className="rounded-lg bg-white/[0.03] border border-white/10 px-3 py-2"
                        >
                          <div className="text-[10px] uppercase tracking-wider text-gray-400 truncate">
                            {spec.label}
                          </div>
                          <div className="text-xs font-semibold text-white truncate">
                            {spec.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Meaningful Engineering Overview */}
                <div className="rounded-xl border border-white/10 bg-[#0A0F2C]/85 p-4 sm:p-5 space-y-3">
                  <h2 className="text-xs font-bold text-[#8DE3FF] uppercase tracking-wider">
                    About This Instrument
                  </h2>
                  {resolved.kind === 'highlighted' ? (
                    <>
                      <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                        {resolved.product.desc}
                      </p>
                      <ul className="space-y-2 pt-1">
                        {resolved.product.features.slice(0, 5).map((feature) => (
                          <li
                            key={feature}
                            className="flex items-start gap-2 text-xs text-gray-200 leading-relaxed"
                          >
                            <CheckCircle2
                              size={14}
                              className="text-[#06B6D4] flex-shrink-0 mt-0.5"
                            />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                        {SENSING_PRINCIPLE_GUIDE[resolved.product.sensingType] ??
                          `Industrial ${resolved.product.segment.toLowerCase()} engineered for reliable ${resolved.product.application.toLowerCase()} level & process automation.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => requestQuoteForProduct(resolved.product.name, activeCode)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06B6D4] hover:text-white transition-colors"
                      >
                        <span>Configure Probe Length &amp; Process Connection</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN (3 cols): Action & Quote Card */}
              <div className="lg:col-span-3 lg:sticky lg:top-24">
                <div className="rounded-2xl border border-[#4A6CF7]/35 bg-[#0D1840] p-5 space-y-4 shadow-2xl">
                  <div className="border-b border-white/10 pb-3.5 space-y-1">
                    {resolved.kind === 'highlighted' ? (
                      <>
                        <div className="text-xs uppercase tracking-wider text-[#06B6D4] font-bold">
                          {resolved.product.tagline}
                        </div>
                        <div className="text-xl font-bold text-white">
                          {resolved.product.highlight}
                        </div>
                      </>
                    ) : (
                      <div className="text-base font-bold text-white">Request Technical Quote</div>
                    )}
                    <div className="text-xs text-gray-400">
                      Direct from Sapcon Instruments, Indore
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => requestQuoteForProduct(resolved.product.name, activeCode)}
                      className="btn-streak w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white shadow-lg"
                      style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
                    >
                      <MessageSquare size={16} />
                      <span>Request Instant Quote</span>
                    </button>

                    {resolved.product.videoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMediaTab('video');
                          scrollTopSmooth();
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#4A6CF7]/40 bg-[#4A6CF7]/15 hover:bg-[#4A6CF7]/25 text-xs font-semibold text-white transition-colors"
                      >
                        <PlayCircle size={14} className="text-[#06B6D4]" />
                        <span>Watch Product Video</span>
                      </button>
                    )}

                    {resolved.product.datasheetUrl && (
                      <a
                        href={resolved.product.datasheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#06B6D4]/35 bg-[#06B6D4]/10 hover:bg-[#06B6D4]/20 text-xs font-semibold text-[#8DE3FF] transition-colors"
                      >
                        <FileText size={14} />
                        <span>Technical Datasheet (PDF)</span>
                        <Download size={13} />
                      </a>
                    )}

                    {resolved.product.instructionManualUrl && (
                      <a
                        href={resolved.product.instructionManualUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#4A6CF7]/35 bg-[#4A6CF7]/10 hover:bg-[#4A6CF7]/20 text-xs font-semibold text-[#A5BCFF] transition-colors"
                      >
                        <BookOpen size={14} />
                        <span>Instruction Manual (PDF)</span>
                        <Download size={13} />
                      </a>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => void handleCopySpecSummary()}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-[11px] font-medium text-gray-300 transition-colors"
                      >
                        {copiedSpecs ? (
                          <>
                            <Check size={12} className="text-emerald-400" />
                            <span className="text-emerald-300">Copied</span>
                          </>
                        ) : (
                          <>
                            <ClipboardCopy size={12} className="text-[#06B6D4]" />
                            <span>Copy Specs</span>
                          </>
                        )}
                      </button>

                      {resolved.kind === 'catalog' && resolved.product.href ? (
                        <a
                          href={resolved.product.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-[11px] font-medium text-gray-300 transition-colors"
                        >
                          <span>Official Page</span>
                          <ExternalLink size={11} />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink(activeCode)}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-[11px] font-medium text-gray-300 transition-colors"
                        >
                          <Share2 size={11} className="text-[#06B6D4]" />
                          <span>Share Link</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Fulfillment & Assurance Icons */}
                  <div className="border-t border-white/10 pt-3.5 space-y-2.5 text-xs text-gray-300">
                    <div className="flex items-start gap-2.5">
                      <Truck size={15} className="text-[#06B6D4] flex-shrink-0 mt-0.5" />
                      <span>Ships directly from Sapcon Indore Facility (Worldwide Export)</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck size={15} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span>40+ years process automation reliability &amp; QA calibrated</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Award size={15} className="text-[#4A6CF7] flex-shrink-0 mt-0.5" />
                      <span>Application engineering &amp; site commissioning support</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* BELOW FOLD: BALANCED SPECIFICATIONS + PDF DOCUMENTATION / WORKING PRINCIPLE */}
            <section id="pdp-specs" className="grid lg:grid-cols-12 gap-6 items-start scroll-mt-24">
              <div
                className={`${
                  resolved.kind === 'highlighted' ||
                  resolved.product.datasheetUrl ||
                  resolved.product.instructionManualUrl
                    ? 'lg:col-span-7'
                    : 'lg:col-span-12'
                } rounded-2xl border border-white/10 bg-[#0A0F2C] overflow-hidden`}
              >
                <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <Activity size={18} className="text-[#06B6D4]" />
                    <h2 className="text-lg font-bold text-white">Technical Specifications</h2>
                  </div>
                  <span className="text-[11px] font-mono text-gray-400">MODEL {activeCode}</span>
                </div>

                <div className="divide-y divide-white/10 text-sm">
                  <div className="grid grid-cols-12 px-5 sm:px-6 py-3 bg-white/[0.02]">
                    <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                      Item / Model Code
                    </div>
                    <div className="col-span-7 font-mono text-xs text-[#06B6D4] font-semibold">
                      {activeCode}
                    </div>
                  </div>
                  {productCategory && (
                    <div className="grid grid-cols-12 px-5 sm:px-6 py-3">
                      <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                        Category
                      </div>
                      <div className="col-span-7 text-gray-100 font-medium">
                        {productCategory}
                      </div>
                    </div>
                  )}
                  <div className={`grid grid-cols-12 px-5 sm:px-6 py-3 ${productCategory ? 'bg-white/[0.02]' : ''}`}>
                    <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                      Product Type
                    </div>
                    <div className="col-span-7 text-gray-100 font-medium">
                      {resolved.product.segment}
                    </div>
                  </div>
                  <div className={`grid grid-cols-12 px-5 sm:px-6 py-3 ${productCategory ? '' : 'bg-white/[0.02]'}`}>
                    <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                      Sensing Principle
                    </div>
                    <div className="col-span-7 text-gray-100 font-medium">
                      {resolved.product.sensingType}
                    </div>
                  </div>
                  <div className={`grid grid-cols-12 px-5 sm:px-6 py-3 ${productCategory ? 'bg-white/[0.02]' : ''}`}>
                    <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                      Application Media
                    </div>
                    <div className="col-span-7 text-gray-100 font-medium">
                      {resolved.product.application}
                    </div>
                  </div>
                  <div className={`grid grid-cols-12 px-5 sm:px-6 py-3 ${productCategory ? '' : 'bg-white/[0.02]'}`}>
                    <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                      Quality Compliance
                    </div>
                    <div className="col-span-7 text-gray-100 font-medium">
                      {resolved.kind === 'highlighted' && resolved.product.certs.length > 0
                        ? `ISO 9001:2015 · ${resolved.product.certs.join(', ')}`
                        : 'ISO 9001:2015 Manufacturing Quality'}
                    </div>
                  </div>

                  {productSpecs.length > 0 && (
                    <>
                      <div className="px-5 sm:px-6 py-2.5 bg-white/[0.04] text-[11px] font-bold uppercase tracking-wider text-[#A5BCFF]">
                        Detailed Technical Specifications
                      </div>
                      {productSpecs.map((spec, idx) => (
                        <div
                          key={`${spec.label}-${idx}`}
                          className={`grid grid-cols-12 px-5 sm:px-6 py-3 ${
                            idx % 2 === 0 ? 'bg-white/[0.02]' : ''
                          }`}
                        >
                          <div className="col-span-5 text-xs uppercase tracking-wider text-gray-400">
                            {spec.label}
                          </div>
                          <div className="col-span-7 text-gray-100 font-medium">{spec.value}</div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {(resolved.kind === 'highlighted' ||
                resolved.product.datasheetUrl ||
                resolved.product.instructionManualUrl) && (
                <div className="lg:col-span-5 space-y-5">
                  {(resolved.product.datasheetUrl || resolved.product.instructionManualUrl) && (
                    <div
                      id="pdp-docs"
                      className="rounded-2xl border border-white/10 bg-[#0A0F2C] p-5 space-y-3 scroll-mt-24"
                    >
                      <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                        <FileText size={16} className="text-[#06B6D4]" />
                        <span>Datasheet &amp; Manual (PDF)</span>
                      </h3>
                      <div className="space-y-2.5">
                        {resolved.product.datasheetUrl && (
                          <div className="rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/10 p-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText size={15} className="text-[#06B6D4] flex-shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white">
                                  Technical Datasheet
                                </div>
                                <div className="text-[11px] text-[#8DE3FF]/80 truncate">
                                  {activeCode} PDF
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <a
                                href={resolved.product.datasheetUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
                              >
                                View
                              </a>
                              <a
                                href={resolved.product.datasheetUrl}
                                download
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg bg-[#06B6D4]/20 hover:bg-[#06B6D4]/35 text-[#8DE3FF] transition-colors"
                                title="Download Datasheet PDF"
                              >
                                <Download size={14} />
                              </a>
                            </div>
                          </div>
                        )}

                        {resolved.product.instructionManualUrl && (
                          <div className="rounded-xl border border-[#4A6CF7]/30 bg-[#4A6CF7]/10 p-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <BookOpen size={15} className="text-[#A5BCFF] flex-shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white">
                                  Instruction Manual
                                </div>
                                <div className="text-[11px] text-[#A5BCFF]/80 truncate">
                                  {activeCode} Guide
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <a
                                href={resolved.product.instructionManualUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors"
                              >
                                View
                              </a>
                              <a
                                href={resolved.product.instructionManualUrl}
                                download
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg bg-[#4A6CF7]/25 hover:bg-[#4A6CF7]/40 text-[#A5BCFF] transition-colors"
                                title="Download Instruction Manual PDF"
                              >
                                <Download size={14} />
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {resolved.kind === 'highlighted' && (
                    <>
                      <div className="rounded-2xl border border-[#4A6CF7]/25 bg-gradient-to-br from-[#4A6CF7]/10 to-[#06B6D4]/10 p-5 space-y-2.5">
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <Layers size={17} className="text-[#06B6D4]" />
                          Working Principle &amp; Configuration
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                          {resolved.product.principle}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-[#0A0F2C] p-5 space-y-3">
                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          <Droplets size={17} className="text-[#4A6CF7]" />
                          Suitable Industries &amp; Applications
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {resolved.product.apps.map((app) => (
                            <span
                              key={app}
                              className="text-xs px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-gray-200"
                            >
                              {app}
                            </span>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>

            {/* SIMILAR & RELATED INSTRUMENTS (Amazon / Flipkart "Customers also viewed") */}
            {relatedCatalog.length > 0 && (
              <section id="pdp-similar" className="pt-4 border-t border-white/10 scroll-mt-24">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-white">
                      Similar Industrial Instruments
                    </h2>
                    <p className="text-xs text-gray-400">
                      Comparable sensing principles and process media options
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('/products')}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#06B6D4] hover:text-white transition-colors"
                  >
                    View All Products <ArrowRight size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {relatedCatalog.map((item) => (
                    <div
                      key={item.itemCode}
                      className="group rounded-xl border border-white/10 bg-[#0D1840]/85 hover:border-[#4A6CF7]/60 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-950/50 flex flex-col"
                    >
                      <a
                        href={`/product/${encodeURIComponent(item.itemCode)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo(`/product/${encodeURIComponent(item.itemCode)}`);
                        }}
                        className="relative h-48 w-full shrink-0 bg-white p-4 flex items-center justify-center overflow-hidden"
                      >
                        {item.image && item.image !== '/sapcon-fallback.png' ? (
                          <ShimmerImage
                            src={item.image}
                            alt={item.name}
                            className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-300"
                            skeletonClassName="skeleton-shimmer rounded-lg"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">No image</span>
                        )}
                      </a>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <span className="inline-block font-mono text-[11px] font-semibold text-[#06B6D4] truncate">
                            {item.itemCode}
                          </span>
                          <a
                            href={`/product/${encodeURIComponent(item.itemCode)}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateTo(`/product/${encodeURIComponent(item.itemCode)}`);
                            }}
                            className="block text-sm font-bold text-white group-hover:text-[#06B6D4] leading-snug line-clamp-2 min-h-[2.5rem] transition-colors"
                          >
                            {item.name}
                          </a>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            <span className="px-2 py-0.5 rounded bg-[#4A6CF7]/20 border border-[#4A6CF7]/30 text-[10px] font-medium text-[#A5BCFF]">
                              {item.sensingType}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[10px] font-medium text-[#8DE3FF]">
                              {item.application}
                            </span>
                            {item.videoUrl && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-white">
                                <Film size={10} /> Video
                              </span>
                            )}
                            {item.datasheetUrl && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-400/25 text-[10px] text-emerald-300">
                                <FileText size={10} /> Datasheet
                              </span>
                            )}
                            {item.instructionManualUrl && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 border border-white/15 text-[10px] text-gray-200">
                                <BookOpen size={10} /> Manual
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="pt-2.5 border-t border-white/10 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => requestQuoteForProduct(item.name, item.itemCode)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95"
                            style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
                          >
                            <MessageSquare size={13} />
                            <span>Get Quote</span>
                          </button>
                          <a
                            href={`/product/${encodeURIComponent(item.itemCode)}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateTo(`/product/${encodeURIComponent(item.itemCode)}`);
                            }}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors"
                          >
                            <span>View</span>
                            <ArrowRight size={13} />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {zoomOpen && resolved?.product.image && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl bg-white p-6 sm:p-10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#0A0F2C] text-white hover:bg-[#4A6CF7] flex items-center justify-center shadow"
              aria-label="Close zoom view"
            >
              <X size={16} />
            </button>
            <img
              src={resolved.product.image}
              alt={resolved.product.name}
              className="max-h-[75vh] w-full object-contain mx-auto"
            />
            <div className="mt-4 text-center text-xs font-semibold text-[#0A0F2C]">
              {resolved.product.name} ({activeCode})
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
