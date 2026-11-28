import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Heart, Minus, Plus, ShoppingBag, Star, ZoomIn } from 'lucide-react';
import { useProductDetail } from '../hooks/useWooCommerce';
import { useSeo } from '../hooks/useSeo';
import { wcApi } from '../services/api';
import type { WCProduct, WCVariation } from '../types/woocommerce';
import { computeDiscountPercent, safeUrl, stripHtml } from '../lib/utils';
import { metaPixel } from '../lib/metaPixel';
import { useCartStore } from '../store/cartStore';
import { usePriceFormatter } from '../store/currencyStore';
import { useWishlistStore } from '../store/wishlistStore';
import { useRecentlyViewedStore } from '../store/recentlyViewedStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { RichText } from '../components/ui/RichText';
import { Skeleton } from '../components/ui/Skeleton';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../components/ui/Accordion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/Tabs';
import { ProductCard } from '../components/store/ProductCard';
import { QuickViewModal } from '../components/layout/QuickViewModal';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useProductDetail(slug);
  const { currency, formatBase, convertBase } = usePriceFormatter();

  const product = data?.product;
  const variations = data?.variations || [];
  const reviews = data?.reviews || [];
  const relatedProducts = data?.relatedProducts || [];

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomPos, setZoomPos] = useState<{ x: number; y: number } | null>(null);
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [quickViewProduct, setQuickViewProduct] = useState<WCProduct | null>(null);

  // Review form state
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerEmail, setReviewerEmail] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewStatus, setReviewStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [reviewError, setReviewError] = useState('');

  const addItem = useCartStore((s) => s.addItem);
  const { toggleItem, hasItem } = useWishlistStore();
  const { items: recentItems, recordView } = useRecentlyViewedStore();

  useEffect(() => {
    if (product) {
      recordView(product);
      const defaults: Record<string, string> = {};
      for (const def of product.default_attributes || []) {
        defaults[def.name] = def.option;
      }
      setSelectedAttrs(defaults);
      setActiveImageIdx(0);
      setQuantity(1);
      metaPixel.viewContent({
        contentId: product.sku || String(product.id),
        contentName: product.name,
        value: convertBase(product.price || product.regular_price || 0),
        currency,
      });
    }
  }, [product?.id]);

  const variationAttributes = useMemo(
    () => (product?.attributes || []).filter((a) => a.variation),
    [product]
  );

  const matchedVariation: WCVariation | undefined = useMemo(() => {
    if (!product || product.type !== 'variable' || variations.length === 0) {
      return undefined;
    }
    return variations.find((v) =>
      v.attributes.every((attr) => {
        const chosen = selectedAttrs[attr.name];
        return chosen && chosen.toLowerCase() === attr.option.toLowerCase();
      })
    );
  }, [product, variations, selectedAttrs]);

  useSeo({
    title: product ? product.name : 'Product Details',
    description: product
      ? stripHtml(product.short_description || product.description).slice(0, 160)
      : 'View product specifications, variations, and live availability.',
    jsonLd: product
      ? {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: product.images?.map((i) => i.src) || [],
          description: stripHtml(product.short_description || product.description),
          sku: matchedVariation?.sku || product.sku,
          offers: {
            '@type': 'Offer',
            priceCurrency: currency,
            price: convertBase(matchedVariation?.price || product.price || product.regular_price),
            availability:
              (matchedVariation?.stock_status || product.stock_status) === 'instock'
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
          },
        }
      : undefined,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <Skeleton className="lg:col-span-7 aspect-[4/3]" />
          <div className="lg:col-span-5 space-y-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-semibold text-[#0F172A]">
          Product Unavailable
        </h1>
        <p className="text-sm text-zinc-600 max-w-md mx-auto">
          {(error as Error)?.message ||
            'This product could not be loaded from WooCommerce. Please return to the catalog.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/shop">Return to Catalog</Link>
        </Button>
      </div>
    );
  }

  const galleryImages = [...(product.images || [])];
  if (matchedVariation?.image && !galleryImages.some((i) => i.src === matchedVariation.image?.src)) {
    galleryImages.unshift(matchedVariation.image);
  }

  const currentImageUrl = safeUrl(
    matchedVariation?.image?.src || galleryImages[activeImageIdx]?.src
  );

  const activePrice = matchedVariation
    ? matchedVariation.price || matchedVariation.regular_price
    : product.price || product.regular_price;
  const activeRegularPrice = matchedVariation
    ? matchedVariation.regular_price
    : product.regular_price;
  const discount = computeDiscountPercent(activeRegularPrice, activePrice);
  const stockStatus = matchedVariation
    ? matchedVariation.stock_status
    : product.stock_status;
  const stockQty = matchedVariation
    ? matchedVariation.stock_quantity
    : product.stock_quantity;
  const needsSelection =
    product.type === 'variable' && variationAttributes.length > 0 && !matchedVariation;
  const isOutOfStock = stockStatus === 'outofstock';
  const isWishlisted = hasItem(product.id);
  const rating = parseFloat(product.average_rating || '0');

  const handleAddToCart = (redirectToCheckout = false) => {
    if (needsSelection || isOutOfStock) return;
    const basePriceUsd = Number(activePrice || 0);
    const baseRegularUsd = Number(activeRegularPrice || activePrice || 0);
    addItem(
      {
        productId: product.id,
        variationId: matchedVariation?.id,
        name: product.name,
        slug: product.slug,
        sku: matchedVariation?.sku || product.sku || '',
        price: basePriceUsd,
        regularPrice: baseRegularUsd,
        basePriceUsd,
        baseRegularPriceUsd: baseRegularUsd,
        image: currentImageUrl,
        attributes: Object.entries(selectedAttrs).map(([name, option]) => ({ name, option })),
        quantity,
        maxStock: matchedVariation?.manage_stock
          ? matchedVariation.stock_quantity
          : product.manage_stock
            ? product.stock_quantity
            : null,
      },
      !redirectToCheckout
    );
    metaPixel.addToCart({
      contentId: matchedVariation?.sku || product.sku || String(product.id),
      contentName: product.name,
      value: convertBase(basePriceUsd * quantity),
      currency,
      quantity,
    });
    if (redirectToCheckout) {
      navigate('/checkout');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewStatus('submitting');
    setReviewError('');
    try {
      await wcApi.submitReview(product.id, {
        reviewer: reviewerName,
        reviewerEmail,
        review: reviewText,
        rating: reviewRating,
      });
      setReviewStatus('done');
      setReviewerName('');
      setReviewerEmail('');
      setReviewText('');
      refetch();
    } catch (err) {
      setReviewStatus('error');
      setReviewError((err as Error).message || 'Could not submit review.');
    }
  };

  const filteredRecent = recentItems.filter((r) => r.id !== product.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 lg:py-14 pb-24 lg:pb-16">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-zinc-500 flex items-center gap-2 mb-8">
        <Link to="/" className="hover:text-[#141414]">
          Home
        </Link>
        <span>/</span>
        {product.categories?.[0] && (
          <>
            <Link to={`/category/${product.categories[0].slug}`} className="hover:text-[#141414]">
              {product.categories[0].name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-[#0F172A] font-medium truncate">{product.name}</span>
      </nav>

      {/* Main Sticky Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Gallery with Interactive Zoom */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y });
            }}
            onMouseLeave={() => setZoomPos(null)}
            className="relative aspect-[4/3] bg-[#F2F3F5] border border-zinc-200/80 rounded-sm overflow-hidden cursor-zoom-in"
          >
            {currentImageUrl ? (
              <img
                src={currentImageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                style={
                  zoomPos
                    ? {
                        transform: 'scale(1.85)',
                        transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                      }
                    : undefined
                }
                className="h-full w-full object-cover transition-transform duration-150 ease-out"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-zinc-400">
                <ShoppingBag className="h-12 w-12" />
              </div>
            )}
            <span className="absolute right-3 bottom-3 bg-white/90 border border-zinc-200 px-2.5 py-1 text-[11px] text-zinc-700 flex items-center gap-1 pointer-events-none">
              <ZoomIn className="h-3 w-3" />
              Hover to zoom
            </span>
          </div>

          {galleryImages.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img.id}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square bg-[#F2F3F5] rounded-sm overflow-hidden border transition-all cursor-pointer ${
                    activeImageIdx === idx
                      ? 'border-[#141414] ring-1 ring-[#141414]'
                      : 'border-zinc-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={safeUrl(img.src)}
                    alt={img.alt || `${product.name} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-zinc-200/80 p-6 sm:p-8 rounded-sm space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="uppercase tracking-wider">
                {product.categories?.[0]?.name || 'Collection'}
                {matchedVariation?.sku || product.sku
                  ? ` · SKU ${matchedVariation?.sku || product.sku}`
                  : ''}
              </span>
              <span className={isOutOfStock ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
                {isOutOfStock
                  ? 'Out of Stock'
                  : stockQty !== null
                    ? `${stockQty} in stock`
                    : 'In Stock'}
              </span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
              {product.name}
            </h1>

            {rating > 0 && (
              <div className="flex items-center gap-2 text-xs text-zinc-600 pt-1">
                <div className="flex items-center gap-0.5 text-[#C9972C]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < Math.round(rating) ? 'fill-current' : 'text-zinc-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="tabular-nums">
                  {rating.toFixed(1)} ({product.rating_count} reviews)
                </span>
              </div>
            )}
          </div>

          <div className="flex items-baseline gap-3 pt-2 border-t border-zinc-100 tabular-nums">
            <span className="text-2xl font-semibold text-[#0F172A]">
              {formatBase(activePrice)}
            </span>
            {activeRegularPrice && activeRegularPrice !== activePrice && (
              <span className="text-sm text-zinc-400 line-through">
                {formatBase(activeRegularPrice)}
              </span>
            )}
            {discount > 0 && (
              <span className="text-xs font-medium text-[#141414]">Save {discount}%</span>
            )}
          </div>

          <RichText html={product.short_description} />

          {/* Variable Product Attribute Selectors */}
          {variationAttributes.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-zinc-100">
              {variationAttributes.map((attr) => (
                <div key={attr.name} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A]">{attr.name}</span>
                    <span className="text-zinc-500">
                      {selectedAttrs[attr.name] || 'Select an option'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {attr.options.map((opt) => {
                      const active = selectedAttrs[attr.name] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setSelectedAttrs((prev) => ({ ...prev, [attr.name]: opt }))
                          }
                          className={`px-3.5 py-2 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#141414] text-white border-[#141414]'
                              : 'bg-white text-zinc-700 border-zinc-300 hover:border-[#141414]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {matchedVariation && (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" />
                  Selected configuration ready to ship
                </p>
              )}
            </div>
          )}

          {/* Quantity + Primary CTAs */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-zinc-300 rounded-sm h-12">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="h-full px-3.5 text-zinc-600 hover:text-[#141414] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="h-full px-3.5 text-zinc-600 hover:text-[#141414] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <Button
                size="lg"
                className="flex-1"
                disabled={needsSelection || isOutOfStock}
                onClick={() => handleAddToCart(false)}
              >
                {isOutOfStock
                  ? 'Out of Stock'
                  : needsSelection
                    ? 'Select Options'
                    : 'Add to Bag'}
              </Button>

              <Button
                variant="outline"
                size="icon"
                className="h-12 w-12"
                aria-label="Save to wishlist"
                onClick={() => toggleItem(product)}
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted ? 'fill-[#141414] text-[#141414]' : ''}`}
                />
              </Button>
            </div>

            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              disabled={needsSelection || isOutOfStock}
              onClick={() => handleAddToCart(true)}
            >
              Buy Now
            </Button>
          </div>

          <Accordion type="single" collapsible className="pt-2 border-t border-zinc-100">
            {product.attributes && product.attributes.length > 0 && (
              <AccordionItem value="specs">
                <AccordionTrigger>Specifications &amp; Attributes</AccordionTrigger>
                <AccordionContent>
                  <dl className="space-y-2 text-xs">
                    {product.attributes.map((attr) => (
                      <div key={attr.name} className="flex justify-between gap-4">
                        <dt className="font-medium text-[#0F172A]">{attr.name}</dt>
                        <dd className="text-zinc-600 text-right">{attr.options.join(', ')}</dd>
                      </div>
                    ))}
                    {product.weight && (
                      <div className="flex justify-between gap-4">
                        <dt className="font-medium text-[#0F172A]">Weight</dt>
                        <dd className="text-zinc-600">{product.weight}</dd>
                      </div>
                    )}
                  </dl>
                </AccordionContent>
              </AccordionItem>
            )}
            <AccordionItem value="shipping">
              <AccordionTrigger>Delivery &amp; Returns</AccordionTrigger>
              <AccordionContent>
                Complimentary tracked worldwide delivery on every order with zero shipping fees. Returns are accepted within 30 days of delivery in original condition.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      {/* Description & Reviews Tabs */}
      <section className="mt-16 pt-12 border-t border-zinc-200">
        <Tabs defaultValue="description">
          <TabsList>
            <TabsTrigger value="description">Product Narrative</TabsTrigger>
            <TabsTrigger value="reviews">Customer Reviews ({reviews.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="description" className="max-w-3xl">
            <RichText html={product.description || product.short_description} />
          </TabsContent>

          <TabsContent value="reviews">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-7 space-y-4">
                {reviews.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    No customer reviews yet. Share the first impression of this piece.
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="bg-white border border-zinc-200 p-6 rounded-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#0F172A]">{rev.reviewer}</span>
                        <span className="text-xs text-zinc-400 tabular-nums">
                          {new Date(rev.date_created).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 text-[#C9972C]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${i < rev.rating ? 'fill-current' : 'text-zinc-300'}`}
                          />
                        ))}
                      </div>
                      <RichText html={rev.review} />
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitReview}
                className="lg:col-span-5 bg-white border border-zinc-200 p-6 rounded-sm space-y-4 h-fit"
              >
                <h3 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                  Write a Review
                </h3>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700">Rating</label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= reviewRating
                              ? 'fill-[#C9972C] text-[#C9972C]'
                              : 'text-zinc-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <Input
                  required
                  placeholder="Your Name"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                />
                <Input
                  required
                  type="email"
                  placeholder="Email Address"
                  value={reviewerEmail}
                  onChange={(e) => setReviewerEmail(e.target.value)}
                />
                <textarea
                  required
                  rows={4}
                  placeholder="Share your experience with this product..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="w-full rounded-sm border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-zinc-400 focus-visible:outline-none focus-visible:border-[#0A1D37]"
                />
                <Button type="submit" disabled={reviewStatus === 'submitting'} className="w-full">
                  {reviewStatus === 'submitting' ? 'Submitting...' : 'Submit Review'}
                </Button>
                {reviewStatus === 'done' && (
                  <p className="text-xs text-emerald-700">
                    Thank you! Your review has been submitted to WooCommerce.
                  </p>
                )}
                {reviewStatus === 'error' && (
                  <p className="text-xs text-red-700">{reviewError}</p>
                )}
              </form>
            </div>
          </TabsContent>
        </Tabs>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-zinc-200 space-y-8">
          <h2 className="font-editorial text-3xl font-semibold text-[#0F172A]">
            Related Pieces
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {filteredRecent.length > 0 && (
        <section className="mt-16 pt-12 border-t border-zinc-200 space-y-6">
          <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            {filteredRecent.map((item) => (
              <Link
                key={item.id}
                to={`/product/${item.slug}`}
                className="group bg-white border border-zinc-200/80 rounded-sm overflow-hidden hover:-translate-y-0.5 transition-all"
              >
                <div className="aspect-[4/3] bg-[#F2F3F5] overflow-hidden">
                  {safeUrl(item.image) ? (
                    <img
                      src={safeUrl(item.image)}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-zinc-400">
                      <ShoppingBag className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-xs text-zinc-500 truncate">{item.categoryName}</p>
                  <p className="text-sm font-medium text-[#0F172A] truncate">{item.name}</p>
                  <p className="text-xs font-semibold text-[#0F172A] tabular-nums">
                    {formatBase(item.price || item.regular_price)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Compact Mobile Bottom Sticky Bar (<= 64px) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-zinc-200 px-4 py-2.5 flex items-center justify-between gap-3 lg:hidden">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#0F172A] truncate">{product.name}</p>
          <p className="text-sm font-semibold text-[#0A1D37] tabular-nums">
            {formatBase(activePrice)}
          </p>
        </div>
        <Button
          size="sm"
          disabled={needsSelection || isOutOfStock}
          onClick={() => handleAddToCart(false)}
        >
          {isOutOfStock ? 'Sold Out' : needsSelection ? 'Choose Options' : 'Add to Bag'}
        </Button>
      </div>

      <QuickViewModal
        product={quickViewProduct}
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => {
          if (!open) setQuickViewProduct(null);
        }}
      />
    </div>
  );
}
