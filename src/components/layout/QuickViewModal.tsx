import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import type { WCProduct, WCVariation } from '../../types/woocommerce';
import { useProductDetail } from '../../hooks/useWooCommerce';
import { safeUrl, stripHtml } from '../../lib/utils';
import { metaPixel } from '../../lib/metaPixel';
import { useCartStore } from '../../store/cartStore';
import { usePriceFormatter } from '../../store/currencyStore';
import { useWishlistStore } from '../../store/wishlistStore';
import { Button } from '../ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/Dialog';
import { Skeleton } from '../ui/Skeleton';

interface QuickViewModalProps {
  product: WCProduct | null;
  currencySymbol?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuickViewModal({
  product,
  open,
  onOpenChange,
}: QuickViewModalProps) {
  const { data, isLoading } = useProductDetail(open && product ? String(product.id) : undefined);
  const fullProduct = data?.product || product;
  const variations = data?.variations || [];

  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);

  const addItem = useCartStore((s) => s.addItem);
  const { currency, formatBase, convertBase } = usePriceFormatter();
  const { toggleItem, hasItem } = useWishlistStore();

  useEffect(() => {
    if (fullProduct) {
      const defaults: Record<string, string> = {};
      for (const def of fullProduct.default_attributes || []) {
        defaults[def.name] = def.option;
      }
      setSelectedAttrs(defaults);
      setQuantity(1);
    }
  }, [fullProduct?.id]);

  const variationAttributes = useMemo(
    () => (fullProduct?.attributes || []).filter((a) => a.variation),
    [fullProduct]
  );

  const matchedVariation: WCVariation | undefined = useMemo(() => {
    if (!fullProduct || fullProduct.type !== 'variable' || variations.length === 0) {
      return undefined;
    }
    return variations.find((v) =>
      v.attributes.every((attr) => {
        const chosen = selectedAttrs[attr.name];
        return chosen && chosen.toLowerCase() === attr.option.toLowerCase();
      })
    );
  }, [fullProduct, variations, selectedAttrs]);

  if (!fullProduct) return null;

  const displayImage = safeUrl(
    matchedVariation?.image?.src || fullProduct.images?.[0]?.src
  );
  const activePrice = matchedVariation
    ? matchedVariation.price || matchedVariation.regular_price
    : fullProduct.price || fullProduct.regular_price;
  const activeRegularPrice = matchedVariation
    ? matchedVariation.regular_price
    : fullProduct.regular_price;
  const stockStatus = matchedVariation
    ? matchedVariation.stock_status
    : fullProduct.stock_status;
  const needsSelection =
    fullProduct.type === 'variable' &&
    variationAttributes.length > 0 &&
    !matchedVariation;
  const isOutOfStock = stockStatus === 'outofstock';
  const isWishlisted = hasItem(fullProduct.id);

  const handleAdd = () => {
    if (needsSelection || isOutOfStock) return;
    const basePriceUsd = Number(activePrice || 0);
    const baseRegularUsd = Number(activeRegularPrice || activePrice || 0);
    addItem({
      productId: fullProduct.id,
      variationId: matchedVariation?.id,
      name: fullProduct.name,
      slug: fullProduct.slug,
      sku: matchedVariation?.sku || fullProduct.sku || '',
      price: basePriceUsd,
      regularPrice: baseRegularUsd,
      basePriceUsd,
      baseRegularPriceUsd: baseRegularUsd,
      image: displayImage,
      attributes: Object.entries(selectedAttrs).map(([name, option]) => ({ name, option })),
      quantity,
      maxStock: matchedVariation?.manage_stock
        ? matchedVariation.stock_quantity
        : fullProduct.manage_stock
          ? fullProduct.stock_quantity
          : null,
    });
    metaPixel.addToCart({
      contentId: matchedVariation?.sku || fullProduct.sku || String(fullProduct.id),
      contentName: fullProduct.name,
      value: convertBase(basePriceUsd * quantity),
      currency,
      quantity,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="aspect-[4/3] md:aspect-square bg-[#F2F3F5] rounded-sm overflow-hidden">
            {displayImage ? (
              <img
                src={displayImage}
                alt={fullProduct.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-zinc-400">
                <ShoppingBag className="h-10 w-10" />
              </div>
            )}
          </div>

          <div className="space-y-5">
            <DialogHeader>
              <p className="text-xs uppercase tracking-wider text-zinc-500">
                {fullProduct.categories?.[0]?.name || 'Collection'}
                {fullProduct.sku ? ` · SKU ${matchedVariation?.sku || fullProduct.sku}` : ''}
              </p>
              <DialogTitle className="text-2xl md:text-3xl">{fullProduct.name}</DialogTitle>
              <DialogDescription className="sr-only">
                Quick product preview and variation selector
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-xl font-semibold text-[#0F172A]">
                {formatBase(activePrice)}
              </span>
              {activeRegularPrice && activeRegularPrice !== activePrice && (
                <span className="text-sm text-zinc-400 line-through">
                  {formatBase(activeRegularPrice)}
                </span>
              )}
              <span className="text-xs font-medium text-zinc-600 ml-auto">
                {isOutOfStock ? 'Out of Stock' : 'In Stock'}
              </span>
            </div>

            <p className="text-sm text-zinc-600 leading-relaxed line-clamp-3">
              {stripHtml(fullProduct.short_description || fullProduct.description)}
            </p>

            {isLoading && fullProduct.type === 'variable' ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              variationAttributes.map((attr) => (
                <div key={attr.name} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F172A]">{attr.name}</span>
                    <span className="text-zinc-500">{selectedAttrs[attr.name] || 'Choose an option'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {attr.options.map((option) => {
                      const active = selectedAttrs[attr.name] === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            setSelectedAttrs((prev) => ({ ...prev, [attr.name]: option }))
                          }
                          className={`px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#141414] bg-[#141414] text-white'
                              : 'border-zinc-300 bg-white text-zinc-700 hover:border-[#141414]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}

            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center border border-zinc-300 rounded-sm h-11">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="h-full px-3 text-zinc-600 hover:text-[#141414] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="h-full px-3 text-zinc-600 hover:text-[#141414] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <Button
                className="flex-1"
                disabled={needsSelection || isOutOfStock}
                onClick={handleAdd}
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
                aria-label="Toggle wishlist"
                onClick={() => toggleItem(fullProduct)}
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted ? 'fill-[#141414] text-[#141414]' : ''}`}
                />
              </Button>
            </div>

            {matchedVariation && (
              <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                Selected variation available
              </p>
            )}

            <Link
              to={`/product/${fullProduct.slug}`}
              onClick={() => onOpenChange(false)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A1D37] hover:underline pt-2"
            >
              View full product details
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
