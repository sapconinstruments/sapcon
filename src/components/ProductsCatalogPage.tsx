import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  Film,
  LayoutGrid,
  List,
  MessageSquare,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchProducts,
  subscribeToProducts,
  type CatalogProductDto,
  type HighlightedProductDto,
  type ProductSpec,
} from '../lib/api';
import { PRODUCT_TYPES, SENSING_TYPES } from '../lib/classification';
import { preloadImages } from '../lib/siteLoader';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  buildProductShareUrl,
  navigateTo,
  requestQuoteForProduct,
} from '../lib/navigation';
import { CatalogGridSkeleton, ShimmerImage } from './SiteSkeleton';

type GroupMode = 'sensing' | 'productType' | 'media' | 'all';
type ViewMode = 'grid' | 'list';

type UnifiedProductCard = {
  key: string;
  code: string;
  name: string;
  image: string;
  category: string;
  productType: string;
  sensingType: string;
  application: string;
  specs: ProductSpec[];
  videoUrl?: string;
  datasheetUrl?: string;
  instructionManualUrl?: string;
  kind: 'catalog' | 'highlighted';
  subtitle: string;
  officialHref?: string;
};

type ProductsCatalogPageProps = {
  initialApplication?: string;
  initialSegment?: string;
  initialSensing?: string;
  initialCategory?: string;
};

const MEDIA_OPTIONS = ['Liquid', 'Solid'] as const;
const RESOURCE_OPTIONS = ['Video', 'Datasheet', 'Manual'] as const;

const deduplicateByCode = (items: CatalogProductDto[]) =>
  items.filter(
    (product, index, allProducts) =>
      index ===
      allProducts.findIndex(
        (candidate) => candidate.itemCode.toUpperCase() === product.itemCode.toUpperCase(),
      ),
  );

function matchesMedia(productApp: string, selectedMedia: string[]): boolean {
  if (selectedMedia.length === 0) return true;
  const lower = productApp.toLowerCase();
  return selectedMedia.some((media) => lower.includes(media.toLowerCase()));
}

export default function ProductsCatalogPage({
  initialApplication,
  initialSegment,
  initialSensing,
  initialCategory,
}: ProductsCatalogPageProps) {
  const [catalogList, setCatalogList] = useState<CatalogProductDto[]>([]);
  const [highlightedList, setHighlightedList] = useState<HighlightedProductDto[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [groupBy, setGroupBy] = useState<GroupMode>(
    initialSegment ? 'productType' : initialSensing ? 'sensing' : initialApplication ? 'media' : 'all',
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCategory ? [initialCategory] : [],
  );
  const [selectedProductTypes, setSelectedProductTypes] = useState<string[]>(
    initialSegment ? [initialSegment] : [],
  );
  const [selectedSensingTypes, setSelectedSensingTypes] = useState<string[]>(
    initialSensing ? [initialSensing] : [],
  );
  const [selectedMedia, setSelectedMedia] = useState<string[]>(() => {
    if (!initialApplication) return [];
    const lower = initialApplication.toLowerCase();
    const out: string[] = [];
    if (lower.includes('liquid')) out.push('Liquid');
    if (lower.includes('solid')) out.push('Solid');
    return out;
  });
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [selectedResources, setSelectedResources] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const searchRef = useRef(search);
  searchRef.current = search;
  const loadSeqRef = useRef(0);

  useEffect(() => {
    setSelectedCategories(initialCategory ? [initialCategory] : []);
    setSelectedProductTypes(initialSegment ? [initialSegment] : []);
    setSelectedSensingTypes(initialSensing ? [initialSensing] : []);
    if (initialApplication) {
      const lower = initialApplication.toLowerCase();
      const out: string[] = [];
      if (lower.includes('liquid')) out.push('Liquid');
      if (lower.includes('solid')) out.push('Solid');
      setSelectedMedia(out);
    } else {
      setSelectedMedia([]);
    }
    if (initialSegment) setGroupBy('productType');
    else if (initialSensing) setGroupBy('sensing');
    else if (initialApplication) setGroupBy('media');
    else setGroupBy('all');
  }, [initialApplication, initialCategory, initialSegment, initialSensing]);

  const loadProducts = useCallback((query: string, silent = false) => {
    const seq = ++loadSeqRef.current;

    if (!isSupabaseConfigured) {
      setCatalogList([]);
      setHighlightedList([]);
      setErrorMsg('Products could not be loaded right now. Please try again.');
      setLoading(false);
      return;
    }

    if (!silent) {
      setLoading(true);
      setErrorMsg(null);
    }
    fetchProducts(query)
      .then(async (data) => {
        if (seq !== loadSeqRef.current) return;
        const uniqueCatalog = deduplicateByCode(data.catalog);
        if (!silent) {
          await preloadImages(
            [
              ...data.highlighted.map((h) => h.image),
              ...uniqueCatalog.slice(0, 9).map((c) => c.image),
            ],
            3500,
          );
          if (seq !== loadSeqRef.current) return;
        }
        setCatalogList(uniqueCatalog);
        setHighlightedList(data.highlighted);
        setErrorMsg(null);
      })
      .catch(() => {
        if (seq !== loadSeqRef.current) return;
        if (!silent) {
          setErrorMsg('Products could not be loaded right now. Please try again.');
        }
      })
      .finally(() => {
        if (seq === loadSeqRef.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts(search);
    }, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [search, loadProducts]);

  useEffect(() => {
    const unsubscribe = subscribeToProducts(() => {
      loadProducts(searchRef.current, true);
    });
    const handleRefresh = () => {
      if (document.visibilityState === 'visible') {
        loadProducts(searchRef.current, true);
      }
    };
    window.addEventListener('focus', handleRefresh);
    document.addEventListener('visibilitychange', handleRefresh);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleRefresh);
      document.removeEventListener('visibilitychange', handleRefresh);
    };
  }, [loadProducts]);

  const allUnified = useMemo<UnifiedProductCard[]>(() => {
    const q = search.trim().toLowerCase();
    const catCards: UnifiedProductCard[] = catalogList
      .filter(
        (p) =>
          !q ||
          [
            p.name,
            p.itemCode,
            p.productType,
            p.application,
            p.segment,
            p.sensingType,
            ...(p.specs ?? []).flatMap((s) => [s.label, s.value]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .map((p) => ({
        key: `cat-${p.itemCode}`,
        code: p.itemCode,
        name: p.name,
        image: p.image,
        category: p.productType.trim() || p.segment,
        productType: p.segment,
        sensingType: p.sensingType,
        application: p.application,
        specs: p.specs ?? [],
        videoUrl: p.videoUrl,
        datasheetUrl: p.datasheetUrl,
        instructionManualUrl: p.instructionManualUrl,
        kind: 'catalog',
        subtitle: `Model: ${p.itemCode}`,
        officialHref: p.href,
      }));

    const hlCards: UnifiedProductCard[] = highlightedList
      .filter(
        (p) =>
          !q ||
          [
            p.name,
            p.id,
            p.category ?? '',
            p.tagline,
            p.highlight,
            p.segment,
            p.sensingType,
            p.application,
            ...p.specs.flatMap((s) => [s.label, s.value]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .map((p) => ({
        key: `hl-${p.id}`,
        code: p.id,
        name: p.name,
        image: p.image,
        category: (p.category ?? '').trim() || p.segment,
        productType: p.segment,
        sensingType: p.sensingType,
        application: p.application,
        specs: p.specs ?? [],
        videoUrl: p.videoUrl,
        datasheetUrl: p.datasheetUrl,
        instructionManualUrl: p.instructionManualUrl,
        kind: 'highlighted',
        subtitle: `${p.tagline} · ${p.highlight}`,
      }));

    return [...hlCards, ...catCards];
  }, [catalogList, highlightedList, search]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allUnified) {
      const cat = item.category.trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [allUnified]);

  const productTypeCounts = useMemo(() => {
    const ordered: string[] = [...PRODUCT_TYPES];
    const counts = new Map<string, number>();
    for (const item of allUnified) {
      counts.set(item.productType, (counts.get(item.productType) ?? 0) + 1);
      if (!ordered.includes(item.productType)) ordered.push(item.productType);
    }
    return ordered
      .filter((t) => (counts.get(t) ?? 0) > 0 || PRODUCT_TYPES.includes(t as (typeof PRODUCT_TYPES)[number]))
      .map((t) => [t, counts.get(t) ?? 0] as const);
  }, [allUnified]);

  const sensingTypeCounts = useMemo(() => {
    const ordered: string[] = [...SENSING_TYPES];
    const counts = new Map<string, number>();
    for (const item of allUnified) {
      counts.set(item.sensingType, (counts.get(item.sensingType) ?? 0) + 1);
      if (!ordered.includes(item.sensingType)) ordered.push(item.sensingType);
    }
    return ordered
      .filter((t) => (counts.get(t) ?? 0) > 0 || SENSING_TYPES.includes(t as (typeof SENSING_TYPES)[number]))
      .map((t) => [t, counts.get(t) ?? 0] as const);
  }, [allUnified]);

  const mediaCounts = useMemo(() => {
    return MEDIA_OPTIONS.map((media) => {
      const count = allUnified.filter((item) => matchesMedia(item.application, [media])).length;
      return [media, count] as const;
    });
  }, [allUnified]);

  const resourceCounts = useMemo(() => {
    return RESOURCE_OPTIONS.map((res) => {
      const count = allUnified.filter((item) =>
        res === 'Video'
          ? Boolean(item.videoUrl)
          : res === 'Datasheet'
            ? Boolean(item.datasheetUrl)
            : Boolean(item.instructionManualUrl),
      ).length;
      return [res, count] as const;
    });
  }, [allUnified]);

  const filteredProducts = useMemo(() => {
    return allUnified.filter((item) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(item.category)) {
        return false;
      }
      if (selectedProductTypes.length > 0 && !selectedProductTypes.includes(item.productType)) {
        return false;
      }
      if (selectedSensingTypes.length > 0 && !selectedSensingTypes.includes(item.sensingType)) {
        return false;
      }
      if (!matchesMedia(item.application, selectedMedia)) {
        return false;
      }
      if (selectedResources.length > 0) {
        const hasRequested = selectedResources.every((res) =>
          res === 'Video'
            ? Boolean(item.videoUrl)
            : res === 'Datasheet'
              ? Boolean(item.datasheetUrl)
              : Boolean(item.instructionManualUrl),
        );
        if (!hasRequested) return false;
      }
      return true;
    });
  }, [allUnified, selectedCategories, selectedProductTypes, selectedSensingTypes, selectedMedia, selectedResources]);

  const activeFilterCount =
    selectedCategories.length +
    selectedProductTypes.length +
    selectedSensingTypes.length +
    selectedMedia.length +
    selectedResources.length;

  const hasAnyFilter = activeFilterCount > 0 || search.trim().length > 0;

  useEffect(() => {
    if (!hasAnyFilter) {
      setGroupBy('all');
    }
  }, [hasAnyFilter]);

  const groupedSections = useMemo(() => {
    if (!hasAnyFilter || groupBy === 'all') {
      return [
        {
          title: hasAnyFilter ? 'All Matching Instruments' : 'All Products',
          items: filteredProducts,
        },
      ];
    }
    const groups = new Map<string, UnifiedProductCard[]>();
    for (const item of filteredProducts) {
      const bucket =
        groupBy === 'sensing'
          ? item.sensingType
          : groupBy === 'productType'
            ? item.productType
            : item.application;
      const list = groups.get(bucket);
      if (list) list.push(item);
      else groups.set(bucket, [item]);
    }
    return Array.from(groups.entries()).map(([title, items]) => ({ title, items }));
  }, [filteredProducts, groupBy, hasAnyFilter]);

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedProductTypes([]);
    setSelectedSensingTypes([]);
    setSelectedMedia([]);
    setSelectedResources([]);
    setSearch('');
    setGroupBy('all');
  };

  const toggleSelection = (value: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) => (prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]));
  };

  const handleCopyShareLink = async (code: string) => {
    const url = buildProductShareUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2500);
    } catch {
      window.prompt('Copy this product link:', url);
    }
  };

  const renderFilterSidebar = () => (
    <div className="rounded-xl border border-white/10 bg-[#0A0F2C]/95 p-5 space-y-5 shadow-xl">
      <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={15} className="text-[#06B6D4]" />
          <h2 className="text-base font-bold text-white tracking-tight">Filters</h2>
        </div>
        {(activeFilterCount > 0 || search) && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-semibold uppercase tracking-wide text-[#06B6D4] hover:text-white transition-colors"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Selected filter tags inside sidebar like Flipkart */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-1.5 pb-1">
          {selectedCategories.map((label) => (
            <button
              key={`chip-cat-${label}`}
              type="button"
              onClick={() => toggleSelection(label, setSelectedCategories)}
              className="inline-flex items-center gap-1 rounded bg-white/10 border border-white/20 px-2 py-0.5 text-[11px] text-white hover:bg-white/20"
            >
              <span>{label}</span>
              <X size={11} />
            </button>
          ))}
          {selectedProductTypes.map((label) => (
            <button
              key={`chip-pt-${label}`}
              type="button"
              onClick={() => toggleSelection(label, setSelectedProductTypes)}
              className="inline-flex items-center gap-1 rounded bg-[#4A6CF7]/25 border border-[#4A6CF7]/40 px-2 py-0.5 text-[11px] text-[#cfe0ff] hover:bg-[#4A6CF7]/40"
            >
              <span>{label}</span>
              <X size={11} />
            </button>
          ))}
          {selectedSensingTypes.map((label) => (
            <button
              key={`chip-st-${label}`}
              type="button"
              onClick={() => toggleSelection(label, setSelectedSensingTypes)}
              className="inline-flex items-center gap-1 rounded bg-[#06B6D4]/20 border border-[#06B6D4]/40 px-2 py-0.5 text-[11px] text-[#9deeff] hover:bg-[#06B6D4]/35"
            >
              <span>{label}</span>
              <X size={11} />
            </button>
          ))}
          {selectedMedia.map((label) => (
            <button
              key={`chip-md-${label}`}
              type="button"
              onClick={() => toggleSelection(label, setSelectedMedia)}
              className="inline-flex items-center gap-1 rounded bg-white/10 border border-white/20 px-2 py-0.5 text-[11px] text-gray-200 hover:bg-white/20"
            >
              <span>{label}</span>
              <X size={11} />
            </button>
          ))}
          {selectedResources.map((label) => (
            <button
              key={`chip-rs-${label}`}
              type="button"
              onClick={() => toggleSelection(label, setSelectedResources)}
              className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 text-[11px] text-emerald-200 hover:bg-emerald-500/25"
            >
              <span>{label}</span>
              <X size={11} />
            </button>
          ))}
        </div>
      )}

      {/* CATEGORY */}
      {categoryCounts.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
            Category
          </div>
          <div className="space-y-2">
            {categoryCounts.map(([label, count]) => {
              const checked = selectedCategories.includes(label);
              return (
                <label
                  key={label}
                  className="flex items-center justify-between gap-2.5 text-[13px] text-gray-300 hover:text-white cursor-pointer select-none"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelection(label, setSelectedCategories)}
                      className="h-4 w-4 rounded border-white/25 bg-[#050B1F] text-[#4A6CF7] focus:ring-[#06B6D4] cursor-pointer"
                    />
                    <span className={`truncate ${checked ? 'text-white font-medium' : ''}`}>
                      {label}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-gray-500">{count}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* PRODUCT TYPE */}
      <div className="border-t border-white/10 pt-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
          Product Type
        </div>
        <div className="space-y-2">
          {productTypeCounts.map(([label, count]) => {
            const checked = selectedProductTypes.includes(label);
            return (
              <label
                key={label}
                className="flex items-center justify-between gap-2.5 text-[13px] text-gray-300 hover:text-white cursor-pointer select-none"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelection(label, setSelectedProductTypes)}
                    className="h-4 w-4 rounded border-white/25 bg-[#050B1F] text-[#4A6CF7] focus:ring-[#06B6D4] cursor-pointer"
                  />
                  <span className={`truncate ${checked ? 'text-white font-medium' : ''}`}>
                    {label}
                  </span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-gray-500">{count}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
          Sensing Type (Principles)
        </div>
        <div className="space-y-2">
          {sensingTypeCounts.map(([label, count]) => {
            const checked = selectedSensingTypes.includes(label);
            return (
              <label
                key={label}
                className="flex items-center justify-between gap-2.5 text-[13px] text-gray-300 hover:text-white cursor-pointer select-none"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelection(label, setSelectedSensingTypes)}
                    className="h-4 w-4 rounded border-white/25 bg-[#050B1F] text-[#4A6CF7] focus:ring-[#06B6D4] cursor-pointer flex-shrink-0"
                  />
                  <span className={`leading-snug ${checked ? 'text-white font-medium' : ''}`}>
                    {label}
                  </span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-gray-500 flex-shrink-0">
                  {count}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
          Application Media
        </div>
        <div className="space-y-2">
          {mediaCounts.map(([label, count]) => {
            const checked = selectedMedia.includes(label);
            return (
              <label
                key={label}
                className="flex items-center justify-between gap-2.5 text-[13px] text-gray-300 hover:text-white cursor-pointer select-none"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelection(label, setSelectedMedia)}
                    className="h-4 w-4 rounded border-white/25 bg-[#050B1F] text-[#4A6CF7] focus:ring-[#06B6D4] cursor-pointer"
                  />
                  <span className={checked ? 'text-white font-medium' : ''}>{label}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-gray-500">{count}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
          Resources &amp; Media
        </div>
        <div className="space-y-2">
          {resourceCounts.map(([label, count]) => {
            const checked = selectedResources.includes(label);
            return (
              <label
                key={label}
                className="flex items-center justify-between gap-2.5 text-[13px] text-gray-300 hover:text-white cursor-pointer select-none"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelection(label, setSelectedResources)}
                    className="h-4 w-4 rounded border-white/25 bg-[#050B1F] text-[#4A6CF7] focus:ring-[#06B6D4] cursor-pointer"
                  />
                  <span className={checked ? 'text-white font-medium' : ''}>{label}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-gray-500">{count}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen ambient-bg-dark text-white">
      {/* Amazon / Flipkart Style Sticky Storefront Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050B1F]/95 backdrop-blur-xl shadow-lg shadow-black/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-5">
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-gray-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline font-semibold">Home</span>
            </button>
          </div>

          {/* Wide E-Commerce Search Bar */}
          <div className="flex-1 max-w-2xl">
            <div className="flex items-center rounded-lg overflow-hidden border border-white/15 bg-[#0A0F2C] focus-within:border-[#06B6D4] transition-colors">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search for instruments, sensing principles, or item codes..."
                className="w-full bg-transparent px-3.5 py-2 text-sm text-white placeholder-gray-400 outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="px-2 text-gray-400 hover:text-white"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <div
                className="px-3.5 py-2 text-white flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
              >
                <Search size={16} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-white"
            >
              <SlidersHorizontal size={14} className="text-[#06B6D4]" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('/', { scrollToId: 'contact' })}
              className="btn-streak hidden sm:inline-flex items-center gap-1.5 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-lg"
              style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
            >
              <MessageSquare size={14} />
              <span>Request Quote</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Filter Sidebar */}
          <aside
            className={`no-scrollbar lg:col-span-3 lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto ${
              mobileFiltersOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            {renderFilterSidebar()}
          </aside>

          {/* Right E-Commerce Shelf */}
          <div className="lg:col-span-9 space-y-5">
            {/* Flipkart-style Results & Group Tabs Bar */}
            <div className="rounded-xl border border-white/10 bg-[#0A0F2C]/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">
                  Showing{' '}
                  <span className="text-[#06B6D4] font-mono tabular-nums">
                    {filteredProducts.length}
                  </span>{' '}
                  of{' '}
                  <span className="font-mono tabular-nums">{allUnified.length}</span> products
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Inline Flipkart-style Sort/Group tabs (when filters active) */}
                {hasAnyFilter && (
                  <div className="flex items-center gap-1 border-b border-transparent sm:border-none overflow-x-auto">
                    {(
                      [
                        { id: 'all', label: 'All Products' },
                        { id: 'sensing', label: 'Principle' },
                        { id: 'productType', label: 'Type' },
                        { id: 'media', label: 'Media' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setGroupBy(mode.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          groupBy === mode.id
                            ? 'bg-[#4A6CF7] text-white'
                            : 'text-gray-300 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Grid / List Toggle */}
                <div className="flex items-center rounded-lg border border-white/10 bg-[#050B1F] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-[#4A6CF7] text-white'
                        : 'text-gray-400 hover:text-white'
                    }`}
                    title="Grid View"
                  >
                    <LayoutGrid size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === 'list'
                        ? 'bg-[#4A6CF7] text-white'
                        : 'text-gray-400 hover:text-white'
                    }`}
                    title="List View"
                  >
                    <List size={14} />
                  </button>
                </div>
              </div>
            </div>

            {loading && allUnified.length === 0 && <CatalogGridSkeleton count={6} />}

            {!loading && errorMsg && allUnified.length === 0 && (
              <div className="rounded-xl border border-white/10 bg-[#0A0F2C]/80 py-14 px-6 text-center space-y-3">
                <div className="text-sm text-gray-200 font-medium">{errorMsg}</div>
                <button
                  type="button"
                  onClick={() => loadProducts(search)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A6CF7] hover:bg-[#3b5ce0] text-white transition-colors"
                >
                  Try Again
                </button>
              </div>
            )}

            {!loading && !errorMsg && filteredProducts.length === 0 && (
              <div className="rounded-xl border border-white/10 bg-[#0A0F2C]/80 py-16 text-center space-y-3">
                <div className="text-sm text-gray-300">
                  {allUnified.length === 0 && !search && activeFilterCount === 0
                    ? 'No products are available in the catalog yet. Please check back soon.'
                    : 'No instruments match the current filters or search query.'}
                </div>
                {(search || activeFilterCount > 0) && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A6CF7] hover:bg-[#3b5ce0] text-white transition-colors"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            )}

            {!(loading && allUnified.length === 0) &&
              filteredProducts.length > 0 &&
              groupedSections.length > 0 && (
              <div className="space-y-8">
                {groupedSections.map((group) => (
                  <section key={group.title} className="space-y-3.5">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <div className="flex items-center gap-2.5">
                        <span className="h-5 w-1 rounded-full bg-gradient-to-b from-[#4A6CF7] to-[#06B6D4]" />
                        <h2 className="text-lg sm:text-xl font-bold text-white">{group.title}</h2>
                        <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[11px] font-mono text-[#06B6D4]">
                          {group.items.length}
                        </span>
                      </div>
                    </div>

                    {viewMode === 'grid' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {group.items.map((product) => (
                          <div
                            key={product.key}
                            className="group flex flex-col rounded-xl border border-white/10 bg-[#0D1840]/85 hover:border-[#4A6CF7]/60 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-950/50"
                          >
                            {/* Clean White Product Display Box */}
                            <div className="relative h-52 w-full shrink-0 bg-white p-5 flex items-center justify-center overflow-hidden">
                              <a
                                href={`/product/${encodeURIComponent(product.code)}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigateTo(`/product/${encodeURIComponent(product.code)}`);
                                }}
                                className="w-full h-full flex items-center justify-center"
                              >
                                {product.image && product.image !== '/sapcon-fallback.png' ? (
                                  <ShimmerImage
                                    src={product.image}
                                    alt={product.name}
                                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                                    skeletonClassName="skeleton-shimmer rounded-lg"
                                  />
                                ) : (
                                  <span className="text-xs text-slate-400">No image uploaded</span>
                                )}
                              </a>

                              {product.kind === 'highlighted' && (
                                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded bg-[#0A0F2C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#06B6D4] shadow">
                                  <Sparkles size={10} /> Featured
                                </span>
                              )}

                              <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                                {product.videoUrl && (
                                  <span
                                    className="inline-flex items-center gap-1 rounded bg-[#0A0F2C]/90 px-2 py-1 text-[10px] font-semibold text-[#8DE3FF]"
                                    title="Product Demo Video Available"
                                  >
                                    <Film size={11} /> Video
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleCopyShareLink(product.code)}
                                  className="w-7 h-7 rounded-full bg-[#0A0F2C]/85 text-white hover:bg-[#4A6CF7] flex items-center justify-center shadow transition-colors"
                                  title="Copy share link"
                                >
                                  {copiedCode === product.code ? (
                                    <Check size={12} className="text-emerald-400" />
                                  ) : (
                                    <Share2 size={12} />
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Product Info Body */}
                            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                              <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-block font-mono text-[11px] font-semibold text-[#06B6D4]">
                                    {product.code}
                                  </span>
                                  {product.category && (
                                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-medium text-gray-200 truncate max-w-[150px]">
                                      {product.category}
                                    </span>
                                  )}
                                </div>

                                <a
                                  href={`/product/${encodeURIComponent(product.code)}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigateTo(`/product/${encodeURIComponent(product.code)}`);
                                  }}
                                  className="block text-[15px] font-bold text-white hover:text-[#06B6D4] leading-snug line-clamp-2 min-h-[2.6rem] transition-colors"
                                >
                                  {product.name}
                                </a>

                                <div className="flex flex-wrap gap-1.5">
                                  <span className="px-2 py-0.5 rounded bg-[#4A6CF7]/20 border border-[#4A6CF7]/30 text-[11px] font-medium text-[#A5BCFF]">
                                    {product.sensingType}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[11px] font-medium text-[#8DE3FF]">
                                    {product.application}
                                  </span>
                                  {product.datasheetUrl && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-400/25 text-[11px] font-medium text-emerald-300">
                                      <FileText size={10} /> Datasheet
                                    </span>
                                  )}
                                  {product.instructionManualUrl && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/15 text-[11px] font-medium text-gray-200">
                                      <BookOpen size={10} /> Manual
                                    </span>
                                  )}
                                </div>

                                {product.specs.length > 0 && (
                                  <div className="rounded-lg bg-white/[0.03] border border-white/10 px-2.5 py-2 space-y-1">
                                    {product.specs.slice(0, 2).map((spec) => (
                                      <div
                                        key={`${spec.label}-${spec.value}`}
                                        className="flex items-center justify-between gap-2 text-[11px]"
                                      >
                                        <span className="text-gray-400 truncate">{spec.label}</span>
                                        <span className="text-gray-100 font-medium truncate">
                                          {spec.value}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Action Strip */}
                              <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => requestQuoteForProduct(product.name, product.code)}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95"
                                  style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
                                >
                                  <MessageSquare size={13} />
                                  <span>Get Quote</span>
                                </button>
                                <a
                                  href={`/product/${encodeURIComponent(product.code)}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigateTo(`/product/${encodeURIComponent(product.code)}`);
                                  }}
                                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors"
                                >
                                  <span>Details</span>
                                  <ArrowRight size={13} />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      /* Flipkart-Style Horizontal Product Row View */
                      <div className="space-y-3">
                        {group.items.map((product) => (
                          <div
                            key={product.key}
                            className="group rounded-xl border border-white/10 bg-[#0D1840]/85 hover:border-[#4A6CF7]/60 overflow-hidden transition-all flex flex-col sm:flex-row"
                          >
                            <a
                              href={`/product/${encodeURIComponent(product.code)}`}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateTo(`/product/${encodeURIComponent(product.code)}`);
                              }}
                              className="relative h-44 sm:h-40 sm:w-52 md:w-56 shrink-0 bg-white p-4 flex items-center justify-center overflow-hidden"
                            >
                              {product.image && product.image !== '/sapcon-fallback.png' ? (
                                <ShimmerImage
                                  src={product.image}
                                  alt={product.name}
                                  className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                                  skeletonClassName="skeleton-shimmer rounded-lg"
                                />
                              ) : (
                                <span className="text-xs text-slate-400">No image</span>
                              )}
                              {product.videoUrl && (
                                <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded bg-[#0A0F2C]/90 px-2 py-0.5 text-[10px] font-semibold text-[#8DE3FF]">
                                  <Film size={11} /> Video
                                </span>
                              )}
                            </a>

                            <div className="flex-1 p-4 sm:p-5 flex flex-col md:flex-row justify-between gap-4">
                              <div className="space-y-2 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 rounded bg-[#0A0F2C] border border-[#06B6D4]/30 text-[11px] font-mono text-[#06B6D4]">
                                    {product.code}
                                  </span>
                                  {product.datasheetUrl && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-400/25 text-[11px] font-medium text-emerald-300">
                                      <FileText size={10} /> Datasheet
                                    </span>
                                  )}
                                  {product.instructionManualUrl && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/15 text-[11px] font-medium text-gray-200">
                                      <BookOpen size={10} /> Manual
                                    </span>
                                  )}
                                </div>

                                <a
                                  href={`/product/${encodeURIComponent(product.code)}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigateTo(`/product/${encodeURIComponent(product.code)}`);
                                  }}
                                  className="block text-base sm:text-lg font-bold text-white hover:text-[#06B6D4] transition-colors"
                                >
                                  {product.name}
                                </a>

                                <ul className="space-y-1 text-xs text-gray-300 list-disc list-inside">
                                  <li>
                                    Category: <span className="text-white font-medium">{product.category}</span>
                                  </li>
                                  <li>
                                    Sensing Principle: <span className="text-white font-medium">{product.sensingType}</span>
                                  </li>
                                  <li>
                                    Application Media: <span className="text-white font-medium">{product.application}</span>
                                  </li>
                                  {product.specs.slice(0, 2).map((spec) => (
                                    <li key={`${spec.label}-${spec.value}`}>
                                      {spec.label}: <span className="text-white font-medium">{spec.value}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div className="md:w-48 flex flex-col justify-between gap-3 md:border-l md:border-white/10 md:pl-5 flex-shrink-0">
                                <div>
                                  <div className="text-xs font-semibold text-white">B2B Industrial Quote</div>
                                  <div className="text-[11px] text-emerald-400 mt-0.5">
                                    Custom probe &amp; OEM ready
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  <button
                                    type="button"
                                    onClick={() => requestQuoteForProduct(product.name, product.code)}
                                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold text-white"
                                    style={{ background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)' }}
                                  >
                                    <MessageSquare size={13} />
                                    <span>Request Quote</span>
                                  </button>
                                  <a
                                    href={`/product/${encodeURIComponent(product.code)}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      navigateTo(`/product/${encodeURIComponent(product.code)}`);
                                    }}
                                    className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-white"
                                  >
                                    <span>Open Full Page</span>
                                    <ArrowRight size={13} />
                                  </a>
                                  <div className="flex items-center justify-between pt-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyShareLink(product.code)}
                                      className="inline-flex items-center gap-1 text-[11px] text-gray-300 hover:text-white"
                                    >
                                      {copiedCode === product.code ? (
                                        <Check size={12} className="text-emerald-400" />
                                      ) : (
                                        <Share2 size={12} className="text-[#06B6D4]" />
                                      )}
                                      <span>{copiedCode === product.code ? 'Copied' : 'Share'}</span>
                                    </button>
                                    {product.officialHref && (
                                      <a
                                        href={product.officialHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] text-gray-300 hover:text-[#06B6D4]"
                                      >
                                        <span>Specs</span>
                                        <ExternalLink size={11} />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
