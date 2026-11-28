import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { computeCartTotals, getItemUnitPrice, useCartStore } from '../../store/cartStore';
import { usePriceFormatter } from '../../store/currencyStore';
import { wcApi } from '../../services/api';
import { safeUrl } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export function CartDrawer({ currencySymbol: _unused }: { currencySymbol?: string }) {
  const {
    items,
    coupon,
    isDrawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    applyCoupon,
    removeCoupon,
  } = useCartStore();
  const { currency, formatConverted } = usePriceFormatter();

  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const navigate = useNavigate();

  const { subtotal, discount, total } = computeCartTotals(items, coupon, currency);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim() || items.length === 0) return;
    setCouponError(null);
    setCouponLoading(true);
    try {
      const res = await wcApi.validateCoupon(
        couponCode.trim(),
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
      setCouponCode('');
    } catch (err) {
      setCouponError((err as Error).message || 'Could not apply coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Shopping Bag"
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-white shadow-2xl border-l border-zinc-200 flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-200">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-[#141414]" />
                <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                  Shopping Bag ({items.reduce((sum, i) => sum + i.quantity, 0)})
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close bag"
                onClick={() => setDrawerOpen(false)}
                className="h-9 w-9 flex items-center justify-center rounded-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                  <ShoppingBag className="h-10 w-10 text-zinc-300" />
                  <div className="space-y-1">
                    <p className="text-base font-medium text-[#0F172A]">Your bag is empty</p>
                    <p className="text-sm text-zinc-500">
                      Explore our curated collections to add pieces to your bag.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('/shop');
                    }}
                  >
                    Browse Catalog
                  </Button>
                </div>
              ) : (
                items.map((item) => {
                  const img = safeUrl(item.image);
                  const unitPrice = getItemUnitPrice(item, currency);
                  return (
                    <div
                      key={item.key}
                      className="flex gap-4 pb-5 border-b border-zinc-100 last:border-b-0"
                    >
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="h-24 w-20 bg-[#F2F3F5] rounded-sm overflow-hidden shrink-0 flex items-center justify-center"
                      >
                        {img ? (
                          <img
                            src={img}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ShoppingBag className="h-5 w-5 text-zinc-400" />
                        )}
                      </Link>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/product/${item.slug}`}
                              onClick={() => setDrawerOpen(false)}
                              className="text-sm font-medium text-[#0F172A] hover:underline line-clamp-2"
                            >
                              {item.name}
                            </Link>
                            <button
                              type="button"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => removeItem(item.key)}
                              className="text-zinc-400 hover:text-red-700 p-1 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {item.attributes.length > 0 && (
                            <p className="text-xs text-zinc-500 mt-1">
                              {item.attributes.map((a) => `${a.name}: ${a.option}`).join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-3">
                          <div className="flex items-center border border-zinc-200 rounded-sm h-8">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              className="px-2 text-zinc-600 hover:text-[#141414] cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              className="px-2 text-zinc-600 hover:text-[#141414] cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <span className="text-sm font-semibold text-[#0F172A] tabular-nums">
                            {formatConverted(unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-zinc-200 px-6 py-5 bg-[#FAFAFA] space-y-4">
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <Input
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Coupon code"
                    className="h-10 text-xs"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    disabled={couponLoading}
                    className="h-10"
                  >
                    {couponLoading ? 'Applying...' : 'Apply'}
                  </Button>
                </form>

                {couponError && <p className="text-xs text-red-700">{couponError}</p>}

                {coupon && (
                  <div className="flex items-center justify-between text-xs bg-white border border-zinc-200 px-3 py-2 rounded-sm">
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

                <div className="space-y-1.5 text-sm">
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
                    <span className="text-emerald-700 font-medium">Complimentary</span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#0F172A] pt-2 border-t border-zinc-200">
                    <span>Estimated Total</span>
                    <span className="tabular-nums">{formatConverted(total)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('/cart');
                    }}
                  >
                    View Bag
                  </Button>
                  <Button
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('/checkout');
                    }}
                  >
                    Checkout
                  </Button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
