import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { motion } from 'motion/react';
import type { WCProduct } from '../../types/woocommerce';
import { computeDiscountPercent, safeUrl } from '../../lib/utils';
import { metaPixel } from '../../lib/metaPixel';
import { useCartStore } from '../../store/cartStore';
import { useCurrencyStore, usePriceFormatter } from '../../store/currencyStore';
import { useWishlistStore } from '../../store/wishlistStore';

interface ProductCardProps {
  product: WCProduct;
  currencySymbol?: string;
  onQuickView?: (product: WCProduct) => void;
  compact?: boolean;
}

export function ProductCard({
  product,
  onQuickView,
  compact = false,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const addItem = useCartStore((s) => s.addItem);
  const { formatBase, convertBase } = usePriceFormatter();
  const currency = useCurrencyStore((s) => s.currency);
  const { toggleItem, hasItem } = useWishlistStore();
  const isWishlisted = hasItem(product.id);

  const primaryImage = safeUrl(product.images?.[0]?.src);
  const secondaryImage = safeUrl(product.images?.[1]?.src);
  const displayImage = hovered && secondaryImage ? secondaryImage : primaryImage;

  const discount = computeDiscountPercent(product.regular_price, product.sale_price);
  const categoryName = product.categories?.[0]?.name || 'Collection';
  const isOutOfStock = product.stock_status === 'outofstock';
  const rating = parseFloat(product.average_rating || '0');

  const handleAddToBag = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (product.type === 'variable' && onQuickView) {
      onQuickView(product);
      return;
    }

    if (isOutOfStock) return;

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
      image: primaryImage,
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

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleItem(product);
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onQuickView?.(product);
  };

  return (
    <motion.article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="group flex flex-col bg-transparent transition-transform duration-200 hover:-translate-y-0.5"
    >
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-[4/5] w-full overflow-hidden bg-[#EFEAE2] border border-black/[0.06] block"
      >
        {displayImage && !imgError ? (
          <img
            src={displayImage}
            alt={product.images?.[0]?.alt || product.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-[#EFEAE2] p-6 text-center">
            <ShoppingBag className="h-7 w-7 text-zinc-500 mb-2" />
            <span className="text-xs font-medium text-zinc-600 line-clamp-2">{product.name}</span>
          </div>
        )}

        {/* Single unboxed status tag */}
        {isOutOfStock ? (
          <span className="absolute left-3.5 top-3.5 text-[11px] font-medium uppercase tracking-[0.14em] bg-[#0C0C0D] text-[#FAF8F5] px-2.5 py-1">
            Sold Out
          </span>
        ) : discount > 0 ? (
          <span className="absolute left-3.5 top-3.5 text-[11px] font-mono font-medium tracking-[0.08em] bg-[#0C0C0D] text-[#C8A876] px-2.5 py-1 tabular-nums">
            -{discount}%
          </span>
        ) : null}

        {/* Minimal Wishlist & Quick View controls */}
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            className={`h-9 w-9 flex items-center justify-center border transition-colors duration-150 cursor-pointer ${
              isWishlisted
                ? 'bg-[#0C0C0D] border-[#0C0C0D] text-[#C8A876]'
                : 'bg-[#FAF8F5]/90 border-black/10 text-[#0C0C0D] hover:bg-[#0C0C0D] hover:text-white'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          {onQuickView && (
            <button
              type="button"
              onClick={handleQuickView}
              aria-label={`Quick view ${product.name}`}
              className="h-9 w-9 flex items-center justify-center bg-[#FAF8F5]/90 border border-black/10 text-[#0C0C0D] hover:bg-[#0C0C0D] hover:text-white transition-all duration-150 opacity-100 md:opacity-0 md:group-hover:opacity-100 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Subtle Quick Add Bar on Hover */}
        {!compact && (
          <div className="hidden md:block absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-200 ease-out">
            <button
              type="button"
              onClick={handleAddToBag}
              disabled={isOutOfStock}
              className="w-full h-11 bg-[#0C0C0D]/95 backdrop-blur-sm text-[#FAF8F5] hover:text-[#C8A876] text-[11px] font-medium uppercase tracking-[0.18em] transition-colors cursor-pointer disabled:bg-zinc-300 disabled:text-zinc-600"
            >
              {isOutOfStock
                ? 'Out of Stock'
                : product.type === 'variable'
                  ? 'Select Options'
                  : 'Add to Bag'}
            </button>
          </div>
        )}
      </Link>

      <div className="pt-4 flex flex-1 flex-col justify-between space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-zinc-500">
            <span className="truncate">{categoryName}</span>
            {rating > 0 && (
              <span className="inline-flex items-center gap-1 text-[#0C0C0D] tabular-nums shrink-0 font-mono">
                <Star className="h-3 w-3 fill-[#C8A876] text-[#C8A876]" />
                {rating.toFixed(1)}
              </span>
            )}
          </div>

          <Link to={`/product/${product.slug}`} className="block">
            <h3 className="text-[15px] sm:text-base font-medium text-[#0C0C0D] leading-snug line-clamp-2 group-hover:text-[#9A7B4F] transition-colors">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1 border-t border-black/[0.08]">
          <div className="flex items-baseline gap-2.5 tabular-nums font-mono text-sm">
            {product.on_sale && product.regular_price && product.regular_price !== product.price && (
              <span className="text-xs text-zinc-400 line-through">
                {formatBase(product.regular_price)}
              </span>
            )}
            <span className="font-medium text-[#0C0C0D]">
              {formatBase(product.price || product.regular_price)}
            </span>
          </div>

          {!compact && (
            <button
              type="button"
              onClick={handleAddToBag}
              disabled={isOutOfStock}
              className="md:hidden text-[11px] font-medium uppercase tracking-[0.14em] text-[#0C0C0D] underline underline-offset-4 cursor-pointer disabled:text-zinc-400"
            >
              {product.type === 'variable' ? 'Options' : 'Add'}
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
