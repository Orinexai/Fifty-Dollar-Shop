import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import {
  useAttributes,
  useCategories,
  useCategoryBySlug,
  useProducts,
  useStoreBootstrap,
} from '../hooks/useWooCommerce';
import { useSeo } from '../hooks/useSeo';
import type { WCProduct } from '../types/woocommerce';
import { safeUrl, stripHtml } from '../lib/utils';
import { usePriceFormatter } from '../store/currencyStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { ProductCard } from '../components/store/ProductCard';
import { ProductGridSkeleton } from '../components/store/ProductGridSkeleton';
import { ConnectionBanner } from '../components/store/ConnectionBanner';
import { QuickViewModal } from '../components/layout/QuickViewModal';

interface ShopPageProps {
  mode?: 'shop' | 'category' | 'search';
}

export function ShopPage({ mode = 'shop' }: ShopPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<WCProduct | null>(null);

  const page = Number(searchParams.get('page') || 1);
  const sort = searchParams.get('sort') || 'latest';
  const selectedCategory = mode === 'category' ? slug || '' : searchParams.get('category') || '';
  const searchQuery = searchParams.get('q') || '';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const stockStatus = searchParams.get('stock_status') || '';
  const onSale = searchParams.get('on_sale') === 'true';
  const selectedAttr = searchParams.get('attribute') || '';
  const selectedTerm = searchParams.get('attribute_term') || '';

  const [priceDraftMin, setPriceDraftMin] = useState(minPrice);
  const [priceDraftMax, setPriceDraftMax] = useState(maxPrice);
  const [searchDraft, setSearchDraft] = useState(searchQuery);

  const { data: bootstrap } = useStoreBootstrap();
  const { data: categoriesData } = useCategories();
  const { data: activeCategoryData } = useCategoryBySlug(mode === 'category' ? slug : undefined);
  const { data: attributesData } = useAttributes();

  const categories = categoriesData?.categories || bootstrap?.categories || [];
  const attributes = attributesData?.attributes || [];
  const { currency, config: currencyConfig } = usePriceFormatter();
  const currencySymbol = currencyConfig.symbol;

  const { data, isLoading, isFetching, refetch } = useProducts({
    page,
    perPage: 12,
    category: selectedCategory || undefined,
    search: searchQuery || undefined,
    minPrice: minPrice || undefined,
    maxPrice: maxPrice || undefined,
    stockStatus: stockStatus || undefined,
    onSale,
    sort,
    attribute: selectedAttr || undefined,
    attributeTerm: selectedTerm || undefined,
  });

  const activeCategory = activeCategoryData?.category;

  const pageTitle = useMemo(() => {
    if (mode === 'category' && activeCategory) return activeCategory.name;
    if (mode === 'search' && searchQuery) return `Search: ${searchQuery}`;
    return 'Shop All Products';
  }, [mode, activeCategory, searchQuery]);

  useSeo({
    title: pageTitle,
    description:
      activeCategory?.description
        ? stripHtml(activeCategory.description)
        : 'Browse all curated products with dynamic WooCommerce filtering, sorting, and live availability.',
  });

  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (!('page' in updates)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setPriceDraftMin('');
    setPriceDraftMax('');
    setSearchDraft('');
    setSearchParams({});
  };

  const isConfigured = data?.configured !== false;
  const products = data?.products || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  const filterSidebarContent = (
    <div className="space-y-8">
      {mode !== 'category' && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
            Departments
          </h3>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => updateParam({ category: null })}
              className={`block w-full text-left text-sm py-1.5 transition-colors cursor-pointer ${
                !selectedCategory
                  ? 'font-semibold text-[#141414]'
                  : 'text-zinc-600 hover:text-[#141414]'
              }`}
            >
              All Departments
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParam({ category: String(cat.id) })}
                className={`flex items-center justify-between w-full text-left text-sm py-1.5 transition-colors cursor-pointer ${
                  selectedCategory === String(cat.id) || selectedCategory === cat.slug
                    ? 'font-semibold text-[#141414]'
                    : 'text-zinc-600 hover:text-[#141414]'
                }`}
              >
                <span>{cat.name}</span>
                <span className="text-xs text-zinc-400 tabular-nums">{cat.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3 pt-6 border-t border-zinc-200">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
          Price Range ({currency} · {currencySymbol})
        </h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateParam({ min_price: priceDraftMin || null, max_price: priceDraftMax || null });
          }}
          className="space-y-2.5"
        >
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min={0}
              placeholder="Min"
              value={priceDraftMin}
              onChange={(e) => setPriceDraftMin(e.target.value)}
              className="h-9 text-xs tabular-nums"
            />
            <Input
              type="number"
              min={0}
              placeholder="Max"
              value={priceDraftMax}
              onChange={(e) => setPriceDraftMax(e.target.value)}
              className="h-9 text-xs tabular-nums"
            />
          </div>
          <Button type="submit" variant="outline" size="sm" className="w-full">
            Apply Price
          </Button>
        </form>
      </div>

      <div className="space-y-3 pt-6 border-t border-zinc-200">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
          Availability
        </h3>
        <div className="space-y-2">
          <label className="flex items-center gap-2.5 text-sm text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={stockStatus === 'instock'}
              onChange={(e) =>
                updateParam({ stock_status: e.target.checked ? 'instock' : null })
              }
              className="accent-[#141414] h-4 w-4"
            />
            In Stock Only
          </label>
          <label className="flex items-center gap-2.5 text-sm text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onSale}
              onChange={(e) => updateParam({ on_sale: e.target.checked ? 'true' : null })}
              className="accent-[#141414] h-4 w-4"
            />
            On Sale
          </label>
        </div>
      </div>

      {attributes.map((attr) => (
        <div key={attr.id} className="space-y-3 pt-6 border-t border-zinc-200">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
            {attr.name}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {attr.terms.map((term) => {
              const active =
                selectedAttr === attr.slug && selectedTerm === String(term.id);
              return (
                <button
                  key={term.id}
                  type="button"
                  onClick={() =>
                    active
                      ? updateParam({ attribute: null, attribute_term: null })
                      : updateParam({
                          attribute: attr.slug,
                          attribute_term: String(term.id),
                        })
                  }
                  className={`px-2.5 py-1 text-xs rounded-sm border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141414] text-white border-[#141414]'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:border-[#141414]'
                  }`}
                >
                  {term.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="pt-4 border-t border-zinc-200">
        <Button variant="ghost" size="sm" onClick={clearAllFilters} className="w-full">
          Reset All Filters
        </Button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Category / Shop Header */}
      {mode === 'category' && activeCategory ? (
        <div className="bg-white border border-zinc-200/80 rounded-sm p-6 sm:p-10 mb-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-8 space-y-3">
            <nav className="text-xs text-zinc-500 flex items-center gap-2">
              <Link to="/" className="hover:text-[#141414]">
                Home
              </Link>
              <span>/</span>
              <Link to="/shop" className="hover:text-[#141414]">
                Shop
              </Link>
              <span>/</span>
              <span className="text-[#0F172A] font-medium">{activeCategory.name}</span>
            </nav>
            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#0F172A]">
              {activeCategory.name}
            </h1>
            {activeCategory.description && (
              <p className="text-sm sm:text-base text-zinc-600 max-w-2xl leading-relaxed">
                {stripHtml(activeCategory.description)}
              </p>
            )}
            <p className="text-xs text-zinc-500 tabular-nums">
              {activeCategory.count} products in this department
            </p>
          </div>
          {safeUrl(activeCategory.image?.src) && (
            <div className="md:col-span-4 aspect-[4/3] bg-[#F2F3F5] rounded-sm overflow-hidden">
              <img
                src={safeUrl(activeCategory.image?.src)}
                alt={activeCategory.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="pb-8 mb-8 border-b border-zinc-200 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
              {mode === 'search' ? 'Catalog Search' : 'Complete Collection'}
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#0F172A]">
              {pageTitle}
            </h1>
          </div>

          {mode === 'search' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateParam({ q: searchDraft.trim() || null });
              }}
              className="flex gap-2 w-full md:w-96"
            >
              <Input
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Search products..."
              />
              <Button type="submit">Search</Button>
            </form>
          )}
        </div>
      )}

      {/* Toolbar: Count + Sort + Mobile Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </Button>
          <span className="text-sm text-zinc-600 tabular-nums">
            {isLoading ? 'Loading products...' : `${total} ${total === 1 ? 'product' : 'products'}`}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="sort-select" className="text-xs font-medium text-zinc-500">
            Sort by
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => updateParam({ sort: e.target.value })}
            className="h-9 rounded-sm border border-zinc-300 bg-white px-3 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#141414]"
          >
            <option value="latest">Latest Arrivals</option>
            <option value="popularity">Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Customer Rating</option>
          </select>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-zinc-200/80 p-6 rounded-sm sticky top-24">
          {filterSidebarContent}
        </aside>

        <div className="lg:col-span-9 space-y-10">
          {isLoading ? (
            <ProductGridSkeleton count={6} />
          ) : !isConfigured ? (
            <ConnectionBanner
              onRetry={() => refetch()}
              isRetrying={isFetching}
            />
          ) : products.length === 0 ? (
            <div className="bg-white border border-zinc-200 p-12 rounded-sm text-center space-y-4">
              <p className="font-editorial text-2xl font-semibold text-[#0F172A]">
                No products matched your selection
              </p>
              <p className="text-sm text-zinc-600">
                Try adjusting your price range, availability, or attribute filters.
              </p>
              <Button variant="outline" onClick={clearAllFilters}>
                Clear Filters
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    currencySymbol={currencySymbol}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-center gap-2 pt-6 border-t border-zinc-200"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => updateParam({ page: String(page - 1) })}
                  >
                    Previous
                  </Button>
                  <span className="px-4 text-xs text-zinc-600 tabular-nums">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => updateParam({ page: String(page + 1) })}
                  >
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={() => setMobileFiltersOpen(false)}
            className="fixed inset-0 bg-black/45"
          />
          <div className="fixed left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-white p-6 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-zinc-200">
              <h2 className="font-editorial text-2xl font-semibold">Filters</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterSidebarContent}
          </div>
        </div>
      )}

      <QuickViewModal
        product={quickViewProduct}
        currencySymbol={currencySymbol}
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => {
          if (!open) setQuickViewProduct(null);
        }}
      />
    </div>
  );
}
