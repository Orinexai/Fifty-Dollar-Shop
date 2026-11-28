import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useStoreBootstrap } from '../hooks/useWooCommerce';
import { useSeo } from '../hooks/useSeo';
import { wcApi } from '../services/api';
import type { WCProduct } from '../types/woocommerce';
import { safeUrl, stripHtml } from '../lib/utils';
import { metaPixel } from '../lib/metaPixel';
import { useCartStore } from '../store/cartStore';
import { usePriceFormatter } from '../store/currencyStore';
import { useStoreConfigStore } from '../store/storeConfigStore';
import { useWishlistStore } from '../store/wishlistStore';
import { ProductCard } from '../components/store/ProductCard';
import { ProductGridSkeleton } from '../components/store/ProductGridSkeleton';
import { ConnectionBanner } from '../components/store/ConnectionBanner';
import { QuickViewModal } from '../components/layout/QuickViewModal';

const CLIENT_TESTIMONIALS = [
  {
    name: 'Elena Vance',
    role: 'Principal Architect · Zurich',
    acquired: 'Premium Wireless Headphones',
    acquiredSlug: 'premium-wireless-headphones',
    portrait: '/src/assets/images/client_portrait_elena_1795814765028.jpg',
    quote:
      'Every tactile detail—from the anodized aluminum yokes to the weighted acoustic tuning—feels composed for quiet studio focus rather than passing trends.',
  },
  {
    name: 'Marcus Sterling',
    role: 'Creative Director · Copenhagen',
    acquired: 'Analog Watch',
    acquiredSlug: 'analog-watch',
    portrait: '/src/assets/images/client_portrait_marcus_1795814764643.jpg',
    quote:
      'Fifty Dollar Shop edits out the noise. Unboxing felt closer to visiting an architectural gallery than ordering online, with next-morning delivery to my studio.',
  },
  {
    name: 'Claire Moreau',
    role: 'Industrial Designer · Paris',
    acquired: 'Sculpted Bouclé Lounge Chair',
    acquiredSlug: 'sculpted-boucle-lounge-chair',
    portrait: '/src/assets/images/client_portrait_claire_1795814764818.jpg',
    quote:
      'The Belgian bouclé upholstery and kiln-dried oak joinery transformed our reading corner. Honest materials that age gracefully with daily use.',
  },
];

export function HomePage() {
  const { data: bootstrap, isLoading, isFetching, refetch } = useStoreBootstrap();
  const [trendingOffset, setTrendingOffset] = useState(0);
  const [quickViewProduct, setQuickViewProduct] = useState<WCProduct | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'loading' | 'done' | 'error'>(
    'idle'
  );

  const addItem = useCartStore((s) => s.addItem);
  const { currency, formatBase, convertBase } = usePriceFormatter();
  const socialConfig = useStoreConfigStore((s) => s.socialConfig);
  const { toggleItem, hasItem } = useWishlistStore();

  useSeo({
    title: 'Fifty Dollar Shop — Discover the Art of Better Living',
    description:
      'Thoughtfully selected essentials across Electronics, Fashion, and Home & Living. Powered dynamically by WooCommerce.',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Fifty Dollar Shop',
      url: window.location.origin,
    },
  });

  const categories = bootstrap?.categories || [];
  const trending = bootstrap?.trending || [];
  const bestSelling = bootstrap?.bestSelling || [];
  const currencySymbol = bootstrap?.currencySymbol || '$';
  const isConfigured = bootstrap?.configured !== false;

  const visibleTrending = trending.slice(trendingOffset, trendingOffset + 4);

  // Build magazine-style Featured Edit from dynamic catalog items
  const catalogPool = [...trending, ...bestSelling].filter(
    (item, idx, arr) => arr.findIndex((other) => other.id === item.id) === idx
  );
  const featuredLead = catalogPool[0] || null;
  const featuredSecondary = catalogPool.slice(1, 3);

  const flagshipBestseller = bestSelling[0] || catalogPool[0] || null;
  const secondaryBestsellers = bestSelling.slice(1, 5);

  const handleQuickAdd = (product: WCProduct) => {
    if (product.type === 'variable') {
      setQuickViewProduct(product);
      return;
    }
    if (product.stock_status === 'outofstock') return;
    const basePriceUsd = Number(
      product.price || product.sale_price || product.regular_price || 0
    );
    const baseRegularUsd = Number(product.regular_price || product.price || 0);

    addItem({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku || '',
      price: basePriceUsd,
      regularPrice: baseRegularUsd,
      basePriceUsd,
      baseRegularPriceUsd: baseRegularUsd,
      image: safeUrl(product.images?.[0]?.src),
      attributes: [],
      quantity: 1,
      maxStock: product.manage_stock ? product.stock_quantity : null,
    });

    metaPixel.addToCart({
      contentId: product.sku || String(product.id),
      contentName: product.name,
      value: convertBase(basePriceUsd),
      currency,
      quantity: 1,
    });
  };

  const handlePrevTrending = () => {
    setTrendingOffset((prev) => Math.max(0, prev - 4));
  };

  const handleNextTrending = () => {
    if (trendingOffset + 4 < trending.length) {
      setTrendingOffset((prev) => prev + 4);
    } else {
      setTrendingOffset(0);
    }
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterState('loading');
    try {
      await wcApi.subscribeNewsletter(newsletterEmail.trim());
      setNewsletterState('done');
      setNewsletterEmail('');
    } catch {
      setNewsletterState('error');
    }
  };

  return (
    <div className="bg-[#FAF8F5] text-[#0C0C0D]">
      {/* 02. CINEMATIC HERO EXPERIENCE */}
      <section className="relative min-h-[88vh] lg:min-h-[94vh] bg-[#0C0C0D] text-[#FAF8F5] overflow-hidden flex items-end pt-28 pb-14 sm:pb-20">
        {/* Asymmetric Full-Bleed Architectural Still-Life */}
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_editorial_still_life_1795814762634.jpg"
            alt="Fifty Dollar Shop sculptural acoustic headphones on carved travertine and dark obsidian"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-[72%_center] lg:object-right scale-[1.01]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0C0C0D] via-[#0C0C0D]/75 to-[#0C0C0D]/15"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0C0C0D] via-transparent to-[#0C0C0D]/40"
          />
        </div>

        {/* Overlapping Asymmetric Editorial Typography */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-8 space-y-7"
            >
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-[#C8A876]">
                <span>01. Curated Edition</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="text-zinc-300">Objects for Quiet Living</span>
              </div>

              <h1 className="font-editorial text-[44px] sm:text-6xl lg:text-[84px] xl:text-[96px] font-normal uppercase leading-[0.94] tracking-[-0.015em] text-[#FAF8F5] text-balance">
                Discover the Art{' '}
                <span className="italic font-normal text-[#C8A876]">of Better</span>{' '}
                Living.
              </h1>

              <div className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-10 pt-2">
                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-md">
                  Thoughtfully selected essentials. Exceptional design. A better everyday experience.
                </p>

                <Link
                  to="/shop"
                  className="inline-flex items-center justify-center gap-3 h-12 px-7 bg-[#C8A876] text-[#0C0C0D] hover:bg-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.18em] transition-colors whitespace-nowrap shrink-0"
                >
                  Explore the Collection
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            {/* Editorial Object Coordinate Detail */}
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <Link
                to="/product/premium-wireless-headphones"
                className="group inline-flex lg:flex-col items-start lg:items-end gap-4 lg:gap-2 border-t lg:border-t-0 lg:border-r border-white/20 pt-4 lg:pt-0 lg:pr-5 text-left lg:text-right hover:border-[#C8A876] transition-colors"
              >
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#C8A876]">
                  Featured Study
                </span>
                <span className="font-editorial text-xl sm:text-2xl text-[#FAF8F5] group-hover:text-[#C8A876] transition-colors">
                  Studio Acoustic Headphones
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-zinc-400 group-hover:text-white transition-colors">
                  Inspect Object
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 03. THREE SIGNATURE COLLECTIONS */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-20 lg:py-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 mb-12 border-b border-black/10">
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B4F] font-medium">
              02. The Three Departments
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-[#0C0C0D]">
              Three Signature Collections
            </h2>
          </div>
          <p className="text-sm text-zinc-600 max-w-sm leading-relaxed">
            Every object in our catalog belongs to one of three distinct architectural disciplines, fetched live from WooCommerce.
          </p>
        </div>

        {isLoading ? (
          <ProductGridSkeleton count={3} />
        ) : !isConfigured ? (
          <ConnectionBanner
            message={bootstrap?.message}
            requiredEnvVars={bootstrap?.requiredEnvVars}
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        ) : categories.length === 0 ? (
          <div className="border border-black/10 bg-[#EFEAE2] p-10 text-sm text-zinc-700">
            No parent categories were returned by WooCommerce. Configure three parent departments to populate this showcase.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Category 01: Tall Portrait Anchor (Electronics) */}
            {categories[0] && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5"
              >
                <Link
                  to={`/category/${categories[0].slug}`}
                  className="group block relative aspect-[4/5] overflow-hidden bg-[#18181A]"
                >
                  {safeUrl(categories[0].image?.src) ? (
                    <img
                      src={safeUrl(categories[0].image?.src)}
                      alt={categories[0].image?.alt || categories[0].name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="h-full w-full bg-[#18181A]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C0D]/90 via-[#0C0C0D]/25 to-transparent" />

                  <div className="absolute inset-x-0 bottom-0 p-7 sm:p-9 text-[#FAF8F5] space-y-3">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#C8A876] font-mono">
                      <span>01 · Department</span>
                      <span className="tabular-nums">{String(categories[0].count).padStart(2, '0')} Objects</span>
                    </div>
                    <h3 className="font-editorial text-4xl sm:text-5xl font-normal uppercase tracking-wide">
                      {categories[0].name}
                    </h3>
                    {stripHtml(categories[0].description) && (
                      <p className="text-xs sm:text-sm text-zinc-300 max-w-sm line-clamp-2">
                        {stripHtml(categories[0].description)}
                      </p>
                    )}
                    <span className="inline-flex items-center gap-2 pt-2 text-xs uppercase tracking-[0.18em] text-[#FAF8F5] group-hover:text-[#C8A876] transition-colors">
                      Enter Collection
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            )}

            {/* Right Asymmetric Stack: Category 02 (Fashion) & Category 03 (Home & Living) */}
            <div className="lg:col-span-7 flex flex-col gap-8 lg:gap-12">
              {categories[1] && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Link
                    to={`/category/${categories[1].slug}`}
                    className="group block relative aspect-[16/9] overflow-hidden bg-[#18181A]"
                  >
                    {safeUrl(categories[1].image?.src) ? (
                      <img
                        src={safeUrl(categories[1].image?.src)}
                        alt={categories[1].image?.alt || categories[1].name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="h-full w-full bg-[#18181A]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0C0C0D]/85 via-[#0C0C0D]/35 to-transparent" />

                    <div className="absolute inset-0 p-7 sm:p-10 flex flex-col justify-between text-[#FAF8F5]">
                      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#C8A876] font-mono">
                        <span>02 · Department</span>
                        <span className="tabular-nums">{String(categories[1].count).padStart(2, '0')} Objects</span>
                      </div>

                      <div className="space-y-2 max-w-md">
                        <h3 className="font-editorial text-4xl sm:text-5xl font-normal italic">
                          {categories[1].name}
                        </h3>
                        {stripHtml(categories[1].description) && (
                          <p className="text-xs sm:text-sm text-zinc-200 line-clamp-2">
                            {stripHtml(categories[1].description)}
                          </p>
                        )}
                        <span className="inline-flex items-center gap-2 pt-1 text-xs uppercase tracking-[0.18em] text-[#C8A876]">
                          Explore Fashion
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              )}

              {categories[2] && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:w-10/12 lg:ml-auto"
                >
                  <Link
                    to={`/category/${categories[2].slug}`}
                    className="group block border border-black/10 bg-[#EFEAE2] p-4 sm:p-5 transition-colors hover:border-[#0C0C0D]"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-[#18181A]">
                      {safeUrl(categories[2].image?.src) ? (
                        <img
                          src={safeUrl(categories[2].image?.src)}
                          alt={categories[2].image?.alt || categories[2].name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="h-full w-full bg-[#18181A]" />
                      )}
                    </div>
                    <div className="pt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9A7B4F]">
                          03 · {String(categories[2].count).padStart(2, '0')} Objects
                        </p>
                        <h3 className="font-editorial text-3xl sm:text-4xl font-normal text-[#0C0C0D]">
                          {categories[2].name}
                        </h3>
                        {stripHtml(categories[2].description) && (
                          <p className="text-xs sm:text-sm text-zinc-600 line-clamp-1">
                            {stripHtml(categories[2].description)}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-[#0C0C0D] group-hover:text-[#9A7B4F] whitespace-nowrap shrink-0">
                        View Space
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 04. FEATURED COLLECTION — EDITORIAL MONOGRAPH */}
      {featuredLead && (
        <section className="bg-[#EFEAE2] border-y border-black/[0.08] py-20 lg:py-28">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B4F] font-medium">
                  03. Featured Collection
                </p>
                <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-[#0C0C0D]">
                  The Atelier Edit
                </h2>
              </div>
              <Link
                to="/shop"
                className="text-xs uppercase tracking-[0.18em] font-medium text-[#0C0C0D] hover:text-[#9A7B4F] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                View Complete Archive
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              {/* Large Editorial Lead Piece */}
              <div className="lg:col-span-7 space-y-6">
                <Link
                  to={`/product/${featuredLead.slug}`}
                  className="group relative block aspect-[4/3] overflow-hidden bg-[#FAF8F5] border border-black/[0.08]"
                >
                  {safeUrl(featuredLead.images?.[0]?.src) && (
                    <img
                      src={safeUrl(featuredLead.images?.[0]?.src)}
                      alt={featuredLead.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      toggleItem(featuredLead);
                    }}
                    aria-label="Toggle wishlist"
                    className={`absolute top-4 right-4 h-10 w-10 flex items-center justify-center border transition-colors cursor-pointer ${
                      hasItem(featuredLead.id)
                        ? 'bg-[#0C0C0D] border-[#0C0C0D] text-[#C8A876]'
                        : 'bg-[#FAF8F5]/90 border-black/10 text-[#0C0C0D] hover:bg-[#0C0C0D] hover:text-white'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${hasItem(featuredLead.id) ? 'fill-current' : ''}`} />
                  </button>
                </Link>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start pt-2">
                  <div className="sm:col-span-7 space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-zinc-600">
                      {featuredLead.categories?.[0]?.name || 'Collection'} · SKU {featuredLead.sku || 'LM-01'}
                    </p>
                    <Link to={`/product/${featuredLead.slug}`} className="block">
                      <h3 className="font-editorial text-3xl sm:text-4xl font-normal text-[#0C0C0D] hover:text-[#9A7B4F] transition-colors">
                        {featuredLead.name}
                      </h3>
                    </Link>
                    <p className="text-sm text-zinc-700 leading-relaxed line-clamp-2">
                      {stripHtml(featuredLead.short_description || featuredLead.description)}
                    </p>
                  </div>

                  <div className="sm:col-span-5 flex flex-col sm:items-end justify-between gap-4">
                    <div className="flex items-baseline gap-3 font-mono tabular-nums">
                      {featuredLead.on_sale &&
                        featuredLead.regular_price &&
                        featuredLead.regular_price !== featuredLead.price && (
                          <span className="text-sm text-zinc-500 line-through">
                            {formatBase(featuredLead.regular_price)}
                          </span>
                        )}
                      <span className="text-xl font-medium text-[#0C0C0D]">
                        {formatBase(featuredLead.price || featuredLead.regular_price)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(featuredLead)}
                        className="flex-1 sm:flex-initial h-11 px-6 bg-[#0C0C0D] text-[#FAF8F5] hover:bg-[#9A7B4F] text-xs font-medium uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {featuredLead.type === 'variable' ? 'Select Finish' : 'Add to Bag'}
                      </button>
                      <Link
                        to={`/product/${featuredLead.slug}`}
                        className="h-11 px-4 border border-black/20 inline-flex items-center justify-center text-xs uppercase tracking-[0.14em] text-[#0C0C0D] hover:border-[#0C0C0D] transition-colors whitespace-nowrap"
                      >
                        Details
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* Complementary Stacked Editorial Pair */}
              <div className="lg:col-span-5 space-y-8">
                {featuredSecondary.map((item, idx) => (
                  <div
                    key={item.id}
                    className="border-t border-black/15 pt-8 grid grid-cols-12 gap-5 items-center"
                  >
                    <Link
                      to={`/product/${item.slug}`}
                      className="col-span-5 aspect-[4/5] bg-[#FAF8F5] border border-black/[0.08] overflow-hidden block group"
                    >
                      {safeUrl(item.images?.[0]?.src) && (
                        <img
                          src={safeUrl(item.images?.[0]?.src)}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      )}
                    </Link>

                    <div className="col-span-7 space-y-2.5">
                      <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                        0{idx + 2} · {item.categories?.[0]?.name || 'Edition'}
                      </p>
                      <Link to={`/product/${item.slug}`} className="block">
                        <h3 className="font-editorial text-2xl font-normal text-[#0C0C0D] hover:text-[#9A7B4F] transition-colors leading-tight">
                          {item.name}
                        </h3>
                      </Link>
                      <p className="text-xs text-zinc-600 leading-relaxed line-clamp-2">
                        {stripHtml(item.short_description || item.description)}
                      </p>
                      <div className="flex items-center justify-between pt-2">
                        <span className="font-mono text-sm font-medium tabular-nums text-[#0C0C0D]">
                          {formatBase(item.price || item.regular_price)}
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setQuickViewProduct(item)}
                            className="text-[11px] uppercase tracking-[0.16em] text-zinc-600 hover:text-[#0C0C0D] underline underline-offset-4 cursor-pointer"
                          >
                            Quick View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(item)}
                            className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#0C0C0D] hover:text-[#9A7B4F] cursor-pointer"
                          >
                            + Bag
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 05. TRENDING NOW */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-20 lg:py-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-10 border-b border-black/10">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B4F] font-medium">
              04. In Circulation
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-[#0C0C0D]">
              Trending Now
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {trending.length > 4 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous trending products"
                  onClick={handlePrevTrending}
                  className="h-10 w-10 flex items-center justify-center border border-black/15 text-[#0C0C0D] hover:bg-[#0C0C0D] hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next trending products"
                  onClick={handleNextTrending}
                  className="h-10 w-10 flex items-center justify-center border border-black/15 text-[#0C0C0D] hover:bg-[#0C0C0D] hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
            <Link
              to="/shop?sort=popularity"
              className="text-xs uppercase tracking-[0.16em] font-medium text-[#0C0C0D] hover:text-[#9A7B4F] whitespace-nowrap"
            >
              View All
            </Link>
          </div>
        </div>

        {isLoading ? (
          <ProductGridSkeleton count={4} />
        ) : !isConfigured ? (
          <ConnectionBanner
            title="Trending Products Await WooCommerce Connection"
            message="Once connected, trending products stream live from your WooCommerce catalog into this showcase."
            requiredEnvVars={bootstrap?.requiredEnvVars}
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
            {visibleTrending.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                currencySymbol={currencySymbol}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* 06. SIGNATURE CAMPAIGN BANNER */}
      <section className="relative bg-[#0C0C0D] text-[#FAF8F5] overflow-hidden">
        <div className="relative min-h-[540px] lg:min-h-[620px] flex items-center">
          <img
            src="/src/assets/images/campaign_everyday_excellence_1795814763151.jpg"
            alt="Fifty Dollar Shop signature campaign objects on monolithic dark basalt"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0C0C0D]/95 via-[#0C0C0D]/60 to-[#0C0C0D]/25"
          />

          <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12 py-20">
            <div className="max-w-3xl space-y-6">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C8A876]">
                Signature Campaign · Seasonal Reductions
              </p>
              <h2 className="font-editorial text-4xl sm:text-6xl lg:text-7xl font-normal uppercase leading-[0.96] text-[#FAF8F5] text-balance">
                The Art of Everyday{' '}
                <span className="italic text-[#C8A876]">Excellence.</span>
              </h2>
              <p className="text-sm sm:text-base text-zinc-300 max-w-lg leading-relaxed">
                Discover exceptional products selected to elevate your lifestyle—including limited reductions up to 50% across curated studio editions.
              </p>
              <div className="pt-2">
                <Link
                  to="/shop?on_sale=true"
                  className="inline-flex items-center gap-3 h-12 px-8 border border-[#C8A876] bg-[#C8A876] text-[#0C0C0D] hover:bg-[#FAF8F5] hover:border-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.18em] transition-colors"
                >
                  Shop Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 07. BESTSELLER EXPERIENCE — UNCONVENTIONAL ASYMMETRIC LAYOUT */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-20 lg:py-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-12 border-b border-black/10">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B4F] font-medium">
              05. Most Acquired
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-[#0C0C0D]">
              Our Best Sellers
            </h2>
          </div>
          <Link
            to="/shop?sort=popularity"
            className="text-xs uppercase tracking-[0.16em] font-medium text-[#0C0C0D] hover:text-[#9A7B4F] inline-flex items-center gap-2"
          >
            Shop All Best Sellers
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <ProductGridSkeleton count={4} />
        ) : !isConfigured ? (
          <ConnectionBanner
            title="Best Sellers Feed Awaits Credentials"
            message="Best-selling items load dynamically from WooCommerce order popularity metrics."
            requiredEnvVars={bootstrap?.requiredEnvVars}
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left: Monumental Flagship Bestseller */}
            {flagshipBestseller && (
              <div className="lg:col-span-6 bg-[#EFEAE2] border border-black/[0.08] p-6 sm:p-8 space-y-6">
                <Link
                  to={`/product/${flagshipBestseller.slug}`}
                  className="group block aspect-[4/5] overflow-hidden bg-[#FAF8F5]"
                >
                  {safeUrl(flagshipBestseller.images?.[0]?.src) && (
                    <img
                      src={safeUrl(flagshipBestseller.images?.[0]?.src)}
                      alt={flagshipBestseller.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  )}
                </Link>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#9A7B4F] font-mono">
                    <span>No. 01 · Flagship Bestseller</span>
                    <span className="tabular-nums">
                      ★ {parseFloat(flagshipBestseller.average_rating || '4.8').toFixed(1)}
                    </span>
                  </div>

                  <Link to={`/product/${flagshipBestseller.slug}`} className="block">
                    <h3 className="font-editorial text-3xl sm:text-4xl font-normal text-[#0C0C0D] hover:text-[#9A7B4F] transition-colors">
                      {flagshipBestseller.name}
                    </h3>
                  </Link>

                  <p className="text-sm text-zinc-700 leading-relaxed line-clamp-2">
                    {stripHtml(flagshipBestseller.short_description || flagshipBestseller.description)}
                  </p>

                  <div className="pt-3 border-t border-black/10 flex flex-wrap items-center justify-between gap-4">
                    <span className="font-mono text-xl font-medium tabular-nums text-[#0C0C0D]">
                      {formatBase(
                        flagshipBestseller.price || flagshipBestseller.regular_price
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(flagshipBestseller)}
                        className="h-11 px-6 bg-[#0C0C0D] text-[#FAF8F5] hover:bg-[#9A7B4F] text-xs font-medium uppercase tracking-[0.16em] transition-colors cursor-pointer"
                      >
                        Add to Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleItem(flagshipBestseller)}
                        aria-label="Save to wishlist"
                        className={`h-11 w-11 flex items-center justify-center border transition-colors cursor-pointer ${
                          hasItem(flagshipBestseller.id)
                            ? 'bg-[#0C0C0D] border-[#0C0C0D] text-[#C8A876]'
                            : 'border-black/20 text-[#0C0C0D] hover:border-[#0C0C0D]'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${hasItem(flagshipBestseller.id) ? 'fill-current' : ''}`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Right: Curated 2x2 Arrangement */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10">
              {secondaryBestsellers.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  currencySymbol={currencySymbol}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 08. BRAND STORY SECTION */}
      <section id="discover" className="bg-[#EFEAE2] border-y border-black/[0.08] overflow-hidden">
        <div className="mx-auto max-w-[1440px]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 px-4 sm:px-8 lg:px-14 py-16 lg:py-24 flex flex-col justify-between space-y-10">
              <div className="space-y-6">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B4F] font-medium">
                  06. Brand Philosophy
                </p>
                <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-normal uppercase leading-[0.98] text-[#0C0C0D] text-balance">
                  Less Ordinary.{' '}
                  <span className="italic text-[#9A7B4F]">More Extraordinary.</span>
                </h2>
                <p className="text-sm sm:text-base text-zinc-700 leading-relaxed max-w-lg">
                  We believe exceptional products should make everyday life feel exceptional. Discover a carefully curated world of quality, design and timeless style.
                </p>
              </div>

              <div className="divide-y divide-black/10 border-y border-black/10">
                <div className="py-4 flex items-baseline justify-between gap-4">
                  <span className="text-xs uppercase tracking-[0.16em] font-semibold text-[#0C0C0D]">
                    Material Provenance
                  </span>
                  <span className="text-xs text-zinc-600 text-right">
                    Full-grain calfskin, titanium, Belgian bouclé
                  </span>
                </div>
                <div className="py-4 flex items-baseline justify-between gap-4">
                  <span className="text-xs uppercase tracking-[0.16em] font-semibold text-[#0C0C0D]">
                    Architectural Restraint
                  </span>
                  <span className="text-xs text-zinc-600 text-right">
                    Designed to clarify spaces, never clutter them
                  </span>
                </div>
                <div className="py-4 flex items-baseline justify-between gap-4">
                  <span className="text-xs uppercase tracking-[0.16em] font-semibold text-[#0C0C0D]">
                    Live Atelier Fulfillment
                  </span>
                  <span className="text-xs text-zinc-600 text-right">
                    Real-time inventory &amp; priority global dispatch
                  </span>
                </div>
              </div>

              <div>
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#0C0C0D] hover:text-[#9A7B4F] border-b border-[#0C0C0D] hover:border-[#9A7B4F] pb-1.5 transition-colors"
                >
                  Explore All Departments
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[380px] lg:min-h-[640px]">
              <img
                src="/src/assets/images/story_atelier_living_1795814763797.jpg"
                alt="Sunlit minimalist architectural interior with travertine plinth and sculpted ceramics"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 09. CUSTOMER EXPERIENCE */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-20 lg:py-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-12 border-b border-black/10">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B4F] font-medium">
              07. Client Perspectives
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-[#0C0C0D]">
              Voices of Experience
            </h2>
          </div>
          <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">
            {[socialConfig.communityTag, socialConfig.communityHashtag].filter(Boolean).join(' · ') ||
              'Verified Collector Notes'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
          {CLIENT_TESTIMONIALS.map((item) => (
            <article key={item.name} className="flex flex-col space-y-5">
              <div className="aspect-[3/4] w-full overflow-hidden bg-[#EFEAE2] border border-black/[0.06]">
                <img
                  src={item.portrait}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                />
              </div>

              <div className="flex items-center gap-1 text-[#C8A876]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-current" />
                ))}
              </div>

              <blockquote className="font-editorial text-xl sm:text-2xl font-normal leading-snug text-[#0C0C0D]">
                &ldquo;{item.quote}&rdquo;
              </blockquote>

              <div className="pt-3 border-t border-black/10 flex items-baseline justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#0C0C0D] uppercase tracking-[0.12em]">
                    {item.name}
                  </p>
                  <p className="text-zinc-500 mt-0.5">{item.role}</p>
                </div>
                <Link
                  to={`/product/${item.acquiredSlug}`}
                  className="text-[#9A7B4F] hover:text-[#0C0C0D] underline underline-offset-4 shrink-0"
                >
                  {item.acquired}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 10. NEWSLETTER EXPERIENCE */}
      <section className="bg-[#0C0C0D] text-[#FAF8F5] border-t border-white/10 py-20 lg:py-28">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C8A876]">
                08. The Dispatch {socialConfig.communityHashtag ? `· ${socialConfig.communityHashtag}` : ''}
              </p>
              <h2 className="font-editorial text-4xl sm:text-6xl lg:text-7xl font-normal uppercase leading-[0.95] text-[#FAF8F5] text-balance">
                Good Things{' '}
                <span className="italic text-[#C8A876]">Start Here.</span>
              </h2>
              <p className="text-sm text-zinc-400 max-w-md leading-relaxed">
                {socialConfig.communityDescription ||
                  'Private invitations to limited studio runs, seasonal monographs, and early access across all three collections.'}
              </p>
            </div>

            <div className="lg:col-span-5">
              <form
                onSubmit={handleNewsletter}
                className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4"
              >
                <div className="flex-1">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full h-12 bg-transparent border-b border-white/30 text-sm text-[#FAF8F5] placeholder:text-zinc-500 focus:outline-none focus:border-[#C8A876] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={newsletterState === 'loading'}
                  className="h-12 px-7 bg-[#C8A876] text-[#0C0C0D] hover:bg-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
                >
                  {newsletterState === 'done' ? (
                    <>
                      <Check className="h-4 w-4" />
                      Subscribed
                    </>
                  ) : (
                    'Subscribe'
                  )}
                </button>
              </form>

              {newsletterState === 'error' && (
                <p className="text-xs text-red-400 mt-3">
                  Please enter a valid email address.
                </p>
              )}
              {newsletterState === 'done' && (
                <p className="text-xs text-[#C8A876] mt-3">
                  Welcome to the Fifty Dollar Shop dispatch. Your invitation is confirmed.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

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
