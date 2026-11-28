import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { checkoutApi, wcApi } from '../services/api';
import { computeCartTotals, getItemUnitPrice, useCartStore } from '../store/cartStore';
import { useCurrencyStore, usePriceFormatter } from '../store/currencyStore';
import { isAllowedCurrency, normalizeCurrency } from '../lib/currency';
import { safeUrl } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export function CartPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const { currency, formatConverted } = usePriceFormatter();

  const {
    items,
    coupon,
    updateQuantity,
    removeItem,
    applyCoupon,
    removeCoupon,
    hydrateFromCheckoutHandoff,
  } = useCartStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [handoffUnresolved, setHandoffUnresolved] = useState<string[]>([]);
  const [hydrating, setHydrating] = useState(false);

  useSeo({
    title: 'Shopping Bag',
    description: 'Review items in your shopping bag, apply WooCommerce coupons, and proceed to checkout.',
  });

  // Support optional Meta / direct cart URL hydration on /cart/?products=... or ?add-to-cart=...
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const currencyParam = params.get('currency');
    if (currencyParam && isAllowedCurrency(currencyParam)) {
      setCurrency(currencyParam);
    }
    const hasCartQuery =
      params.has('products') || params.has('product') || params.has('add-to-cart');
    if (!hasCartQuery) return;

    let cancelled = false;
    setHydrating(true);
    checkoutApi
      .resolveUrl(location.search)
      .then((res) => {
        if (cancelled) return;
        setHandoffUnresolved(res.unresolvedIds || []);
        if (res.items.length > 0) {
          hydrateFromCheckoutHandoff({
            items: res.items,
            coupon: res.coupon,
            cartOrigin: res.cartOrigin,
            handoffKey: `cart:${location.search}`,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHandoffUnresolved(['Unable to resolve cart link parameters']);
        }
      })
      .finally(() => {
        if (!cancelled) setHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [location.search, hydrateFromCheckoutHandoff]);

  const { subtotal, discount, total } = computeCartTotals(items, coupon, currency);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim() || items.length === 0) return;
    setCouponError('');
    setCouponBusy(true);
    try {
      const res = await wcApi.validateCoupon(
        couponInput.trim(),
        items.map((i) => ({
          productId: i.productId,
          price: i.basePriceUsd ?? i.price,
          quantity: i.quantity,
        }))
      );
      applyCoupon(
        {
          ...res.coupon,
          baseAmountUsd: res.coupon.amount,
          origin: 'manual',
        },
        'manual'
      );
      setCouponInput('');
    } catch (err) {
      setCouponError((err as Error).message || 'Invalid coupon.');
    } finally {
      setCouponBusy(false);
    }
  };

  if (hydrating) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-24 text-center text-sm text-zinc-500">
        Preparing your shopping bag...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-24 text-center space-y-5">
        {handoffUnresolved.length > 0 && (
          <div className="max-w-lg mx-auto bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-xs rounded-sm flex items-start gap-2 text-left">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Some catalog identifiers could not be resolved</p>
              <p className="mt-0.5">Unresolved IDs: {handoffUnresolved.join(', ')}</p>
            </div>
          </div>
        )}
        <ShoppingBag className="h-12 w-12 text-zinc-300 mx-auto" />
        <h1 className="font-editorial text-4xl font-semibold text-[#0F172A]">
          Your Shopping Bag is Empty
        </h1>
        <p className="text-sm text-zinc-600 max-w-md mx-auto">
          Browse our three curated departments to discover pieces with complimentary delivery.
        </p>
        <Button asChild size="lg">
          <Link to="/shop">Explore Catalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="pb-8 mb-8 border-b border-zinc-200 flex items-end justify-between">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">Review Order</p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#0F172A]">
            Shopping Bag
          </h1>
        </div>
        <Link to="/shop" className="text-sm font-medium text-[#141414] hover:underline">
          Continue Shopping
        </Link>
      </div>

      {handoffUnresolved.length > 0 && (
        <div className="mb-8 bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-xs rounded-sm flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unresolved product identifiers skipped:</p>
            <p>{handoffUnresolved.join(', ')}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 bg-white border border-zinc-200/80 rounded-sm divide-y divide-zinc-200">
          {items.map((item) => {
            const img = safeUrl(item.image);
            const unitPrice = getItemUnitPrice(item, normalizeCurrency(currency, 'AUD'));
            return (
              <div
                key={item.key}
                className="p-6 flex flex-col sm:flex-row sm:items-center gap-6"
              >
                <Link
                  to={`/product/${item.slug}`}
                  className="h-28 w-24 bg-[#F2F3F5] rounded-sm overflow-hidden shrink-0 flex items-center justify-center"
                >
                  {img ? (
                    <img
                      src={img}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ShoppingBag className="h-6 w-6 text-zinc-400" />
                  )}
                </Link>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <Link
                    to={`/product/${item.slug}`}
                    className="text-base font-semibold text-[#0F172A] hover:underline"
                  >
                    {item.name}
                  </Link>
                  {item.attributes.length > 0 && (
                    <p className="text-xs text-zinc-500">
                      {item.attributes.map((a) => `${a.name}: ${a.option}`).join(' · ')}
                    </p>
                  )}
                  {item.sku && (
                    <p className="text-xs font-mono text-zinc-400">SKU: {item.sku}</p>
                  )}
                  <p className="text-sm text-zinc-600 tabular-nums">
                    {formatConverted(unitPrice)} each
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6">
                  <div className="flex items-center border border-zinc-300 rounded-sm h-10">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => updateQuantity(item.key, item.quantity - 1)}
                      className="h-full px-3 text-zinc-600 hover:text-[#141414] cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => updateQuantity(item.key, item.quantity + 1)}
                      className="h-full px-3 text-zinc-600 hover:text-[#141414] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="text-base font-semibold text-[#0F172A] tabular-nums min-w-[80px] text-right">
                    {formatConverted(unitPrice * item.quantity)}
                  </span>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.key)}
                    className="text-zinc-400 hover:text-red-700 p-1.5 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="lg:col-span-4 bg-white border border-zinc-200/80 p-6 sm:p-8 rounded-sm space-y-6 sticky top-24">
          <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
            Order Summary
          </h2>

          <form onSubmit={handleApplyCoupon} className="space-y-2">
            <div className="flex gap-2">
              <Input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo / Coupon code"
              />
              <Button type="submit" variant="outline" disabled={couponBusy}>
                {couponBusy ? '...' : 'Apply'}
              </Button>
            </div>
            {couponError && <p className="text-xs text-red-700">{couponError}</p>}
          </form>

          {coupon && (
            <div className="flex items-center justify-between text-xs bg-[#FAFAFA] border border-zinc-200 px-3 py-2.5 rounded-sm">
              <span className="flex items-center gap-1.5 font-medium text-[#141414]">
                <Tag className="h-3.5 w-3.5" />
                {coupon.code.toUpperCase()}
                {coupon.origin === 'meta' && (
                  <span className="text-[10px] uppercase tracking-wider text-[#9A7B4F]">
                    · Meta
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={removeCoupon}
                className="text-zinc-500 hover:text-red-700 cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}

          <div className="space-y-2.5 pt-4 border-t border-zinc-200 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal ({currency})</span>
              <span className="tabular-nums">{formatConverted(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="tabular-nums">-{formatConverted(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>Delivery</span>
              <span className="text-emerald-700 font-medium tabular-nums">
                Complimentary ({formatConverted(0)})
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#0F172A] pt-3 border-t border-zinc-200">
              <span>Total</span>
              <span className="tabular-nums">{formatConverted(total)}</span>
            </div>
          </div>

          <Button size="lg" className="w-full" onClick={() => navigate('/checkout')}>
            Proceed to Checkout
            <ArrowRight className="h-4 w-4" />
          </Button>
        </aside>
      </div>
    </div>
  );
}
