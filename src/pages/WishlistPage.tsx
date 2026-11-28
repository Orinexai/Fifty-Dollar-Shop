import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { useWishlistStore } from '../store/wishlistStore';
import { useCartStore } from '../store/cartStore';
import { usePriceFormatter } from '../store/currencyStore';
import { safeUrl } from '../lib/utils';
import { Button } from '../components/ui/Button';

export function WishlistPage() {
  const { formatBase } = usePriceFormatter();
  const { items, removeItem, clearWishlist } = useWishlistStore();
  const addItem = useCartStore((s) => s.addItem);

  useSeo({
    title: 'Saved Wishlist',
    description: 'View and manage your saved products and move items directly to your shopping bag.',
  });

  const handleMoveToBag = (item: (typeof items)[number]) => {
    const basePriceUsd = Number(item.price || item.regular_price || 0);
    const baseRegularUsd = Number(item.regular_price || item.price || 0);
    addItem({
      productId: item.id,
      name: item.name,
      slug: item.slug,
      sku: '',
      price: basePriceUsd,
      regularPrice: baseRegularUsd,
      basePriceUsd,
      baseRegularPriceUsd: baseRegularUsd,
      image: item.image,
      attributes: [],
      quantity: 1,
      maxStock: null,
    });
    removeItem(item.id);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="pb-8 mb-8 border-b border-zinc-200 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">Personal Curation</p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#0F172A]">
            Wishlist ({items.length})
          </h1>
        </div>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clearWishlist}>
            Clear Wishlist
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-zinc-200 p-14 rounded-sm text-center space-y-4">
          <Heart className="h-10 w-10 text-zinc-300 mx-auto" />
          <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
            No saved items yet
          </h2>
          <p className="text-sm text-zinc-600 max-w-md mx-auto">
            Select the heart icon on any product card or detail page to save pieces for later.
          </p>
          <Button asChild>
            <Link to="/shop">Browse Catalog</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const img = safeUrl(item.image);
            const isOutOfStock = item.stock_status === 'outofstock';
            return (
              <div
                key={item.id}
                className="bg-white border border-zinc-200/80 rounded-sm overflow-hidden flex flex-col"
              >
                <Link
                  to={`/product/${item.slug}`}
                  className="aspect-[4/3] bg-[#F2F3F5] overflow-hidden block"
                >
                  {img ? (
                    <img
                      src={img}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-zinc-400">
                      <ShoppingBag className="h-8 w-8" />
                    </div>
                  )}
                </Link>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs text-zinc-500 uppercase tracking-wider">
                      {item.categoryName} · {isOutOfStock ? 'Unavailable' : 'In Stock'}
                    </p>
                    <Link
                      to={`/product/${item.slug}`}
                      className="text-base font-semibold text-[#0F172A] hover:underline block"
                    >
                      {item.name}
                    </Link>
                    <p className="text-sm font-semibold text-[#0F172A] tabular-nums">
                      {formatBase(item.price || item.regular_price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-zinc-100">
                    {item.type === 'variable' ? (
                      <Button asChild size="sm" className="flex-1">
                        <Link to={`/product/${item.slug}`}>Select Options</Link>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={isOutOfStock}
                        onClick={() => handleMoveToBag(item)}
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        {isOutOfStock ? 'Sold Out' : 'Move to Bag'}
                      </Button>
                    )}

                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
