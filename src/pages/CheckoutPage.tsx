import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CreditCard, Lock, ShoppingBag, Tag } from 'lucide-react';
import { useCheckoutOptions } from '../hooks/useWooCommerce';
import { useSeo } from '../hooks/useSeo';
import { checkoutApi, wcApi } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { computeCartTotals, getItemUnitPrice, useCartStore } from '../store/cartStore';
import { useCurrencyStore, usePriceFormatter } from '../store/currencyStore';
import {
  ALLOWED_CURRENCIES,
  DELIVERY_COUNTRIES,
  formatCurrencyAmount,
  isAllowedCurrency,
  normalizeCurrency,
} from '../lib/currency';
import { metaPixel } from '../lib/metaPixel';
import type { CheckoutResolveResponse, WCOrder } from '../types/woocommerce';
import { safeUrl } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export function CheckoutPage() {
  const location = useLocation();
  const { data: checkoutOpts, isLoading: optsLoading } = useCheckoutOptions();
  const user = useAuthStore((s) => s.user);
  const currency = useCurrencyStore((s) => s.currency);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const { formatConverted } = usePriceFormatter();

  const {
    items,
    coupon,
    cartOrigin,
    applyCoupon,
    removeCoupon,
    clearCart,
    hydrateFromCheckoutHandoff,
  } = useCartStore();

  const [billing, setBilling] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    address_1: '',
    address_2: '',
    city: '',
    state: '',
    postcode: '',
    country: 'AU',
  });
  const [dialCode, setDialCode] = useState('+61');

  const [sameAsBilling, setSameAsBilling] = useState(true);
  const [shipping, setShipping] = useState({
    first_name: '',
    last_name: '',
    address_1: '',
    address_2: '',
    city: '',
    state: '',
    postcode: '',
    country: 'AU',
  });

  const [paymentMethodId, setPaymentMethodId] = useState('cod');
  const [customerNote, setCustomerNote] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<WCOrder | null>(null);

  const [hydratingMeta, setHydratingMeta] = useState(false);
  const [unresolvedIds, setUnresolvedIds] = useState<string[]>([]);

  useSeo({
    title: confirmedOrder ? `Order #${confirmedOrder.number} Confirmed` : 'Checkout',
    description:
      'Complete your order with authoritative server pricing, multi-currency checkout, and complimentary delivery.',
  });

  // Sync dial code when country changes
  const handleBillingCountryChange = (countryCode: string) => {
    const match = DELIVERY_COUNTRIES.find((c) => c.code === countryCode);
    setBilling((prev) => ({ ...prev, country: countryCode }));
    if (match) {
      setDialCode(match.dialCode);
    }
  };

  // Prefill from logged-in customer profile
  useEffect(() => {
    if (user) {
      const nextCountry = user.billing?.country || 'AU';
      const match = DELIVERY_COUNTRIES.find((c) => c.code === nextCountry);
      if (match) setDialCode(match.dialCode);
      setBilling((prev) => ({
        ...prev,
        first_name: user.billing?.first_name || user.first_name || prev.first_name,
        last_name: user.billing?.last_name || user.last_name || prev.last_name,
        email: user.billing?.email || user.email || prev.email,
        phone: user.billing?.phone || prev.phone,
        address_1: user.billing?.address_1 || prev.address_1,
        address_2: user.billing?.address_2 || prev.address_2,
        city: user.billing?.city || prev.city,
        state: user.billing?.state || prev.state,
        postcode: user.billing?.postcode || prev.postcode,
        country: nextCountry,
      }));
    }
  }, [user]);

  // Hydrate Meta Checkout / SSR state once without duplicating cart items
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const currencyParam = params.get('currency');
    if (currencyParam && isAllowedCurrency(currencyParam)) {
      setCurrency(currencyParam);
    }

    const hasCheckoutQuery =
      params.has('products') ||
      params.has('product') ||
      params.has('add-to-cart') ||
      params.has('coupon');

    if (!hasCheckoutQuery) {
      setUnresolvedIds([]);
      return;
    }

    let cancelled = false;
    const applyResolvedState = (state: CheckoutResolveResponse) => {
      if (cancelled) return;
      setUnresolvedIds(state.unresolvedIds || []);
      if (state.currency && isAllowedCurrency(state.currency)) {
        setCurrency(state.currency);
      }
      if (state.items.length > 0) {
        hydrateFromCheckoutHandoff({
          items: state.items,
          coupon: state.coupon,
          cartOrigin: state.cartOrigin,
          handoffKey: location.search,
        });
      } else if (state.coupon) {
        applyCoupon(state.coupon, state.cartOrigin === 'meta' ? 'meta' : 'manual');
      }
    };

    // Check SSR state script embedded by /api/checkout-ssr first
    const ssrEl = document.getElementById('ssr-checkout-state');
    if (ssrEl?.textContent) {
      try {
        const parsed = JSON.parse(ssrEl.textContent) as CheckoutResolveResponse;
        if (parsed && Array.isArray(parsed.items)) {
          applyResolvedState(parsed);
          ssrEl.remove();
          return;
        }
      } catch {
        // Fallback to live API call
      }
    }

    setHydratingMeta(true);
    checkoutApi
      .resolveUrl(location.search)
      .then((res) => applyResolvedState(res))
      .catch(() => {
        if (!cancelled) {
          setUnresolvedIds(['Could not resolve checkout URL parameters']);
        }
      })
      .finally(() => {
        if (!cancelled) setHydratingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, [location.search, hydrateFromCheckoutHandoff, setCurrency, applyCoupon]);

  const paymentGateways = checkoutOpts?.paymentGateways || [];

  useEffect(() => {
    if (!paymentMethodId && paymentGateways.length > 0) {
      setPaymentMethodId(paymentGateways[0].id);
    }
  }, [paymentGateways, paymentMethodId]);

  const { subtotal, discount, total } = computeCartTotals(items, coupon, currency);

  // Fire deduplicated InitiateCheckout Meta Pixel event
  useEffect(() => {
    if (items.length > 0 && !confirmedOrder) {
      metaPixel.initiateCheckout({
        contentIds: items.map((i) => i.sku || String(i.productId)),
        value: total,
        currency,
        numItems: items.reduce((s, i) => s + i.quantity, 0),
      });
    }
  }, [items, total, currency, confirmedOrder]);

  const activeGateway =
    paymentGateways.find((g) => g.id === paymentMethodId) || paymentGateways[0];

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim() || items.length === 0) return;
    setCouponMsg('');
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
      setCouponMsg((err as Error).message || 'Invalid coupon.');
    }
  };

  const finalizeWooOrder = async (methodId: string, methodTitle: string) => {
    const fullPhone = billing.phone.startsWith('+')
      ? billing.phone
      : `${dialCode} ${billing.phone}`.trim();
    const normalizedBilling = { ...billing, phone: fullPhone };

    const res = await wcApi.createOrder({
      billing: normalizedBilling,
      shipping: sameAsBilling ? normalizedBilling : shipping,
      lineItems: items.map((i) => ({
        productId: i.productId,
        variationId: i.variationId,
        quantity: i.quantity,
      })),
      shippingLine: {
        method_id: 'free_shipping',
        method_title: 'Complimentary Delivery',
        total: '0.00',
      },
      couponCode: coupon?.code,
      paymentMethod: methodId,
      paymentMethodTitle: methodTitle,
      customerNote,
      currency,
    });

    metaPixel.purchase({
      orderKey: res.order.order_key || String(res.order.id),
      contentIds: items.map((i) => i.sku || String(i.productId)),
      value: Number(res.order.total || total),
      currency: res.order.currency || currency,
      numItems: items.reduce((s, i) => s + i.quantity, 0),
    });

    setConfirmedOrder(res.order);
    clearCart();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const gatewayId = activeGateway?.id || paymentMethodId || 'cod';
      const gatewayTitle = activeGateway?.title || 'Cash on Delivery';

      await finalizeWooOrder(gatewayId, gatewayTitle);
    } catch (err) {
      setSubmitError((err as Error).message || 'Unable to place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (hydratingMeta) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center text-sm text-zinc-500">
        Preparing your checkout from catalog link...
      </div>
    );
  }

  if (confirmedOrder) {
    const orderCurrency = normalizeCurrency(confirmedOrder.currency, currency);
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-zinc-200 p-8 sm:p-12 rounded-sm space-y-8">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="h-8 w-8 text-emerald-700 shrink-0 mt-1" />
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-wider text-zinc-500">
                Order Confirmation
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#0F172A]">
                Order #{confirmedOrder.number} Confirmed
              </h1>
              <p className="text-sm text-zinc-600">
                Status:{' '}
                <span className="capitalize font-medium text-[#0F172A]">
                  {confirmedOrder.status}
                </span>{' '}
                · Payment: {confirmedOrder.payment_method_title}
              </p>
            </div>
          </div>

          <div className="border-t border-b border-zinc-200 py-6 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Items Ordered
            </h2>
            <div className="space-y-3">
              {confirmedOrder.line_items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatCurrencyAmount(item.total, orderCurrency, true)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                Delivery &amp; Contact
              </p>
              <p className="font-medium text-[#0F172A]">
                {confirmedOrder.billing.first_name} {confirmedOrder.billing.last_name}
              </p>
              <p className="text-zinc-600">{confirmedOrder.billing.address_1}</p>
              <p className="text-zinc-600">
                {confirmedOrder.billing.city}, {confirmedOrder.billing.state}{' '}
                {confirmedOrder.billing.postcode}
              </p>
              <p className="text-zinc-600">{confirmedOrder.billing.email}</p>
            </div>

            <div className="sm:text-right space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                Order Total ({orderCurrency})
              </p>
              <p className="text-2xl font-semibold text-[#141414] tabular-nums">
                {formatCurrencyAmount(confirmedOrder.total, orderCurrency, true)}
              </p>
              <p className="text-xs text-emerald-700">Complimentary Delivery ($0.00)</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-4">
            <Button asChild>
              <Link to="/shop">Continue Shopping</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/account">View Order History</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center space-y-5">
        {unresolvedIds.length > 0 && (
          <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-sm text-xs text-left flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to load products from checkout link</p>
              <p className="mt-1">Unresolved identifiers: {unresolvedIds.join(', ')}</p>
            </div>
          </div>
        )}
        <ShoppingBag className="h-10 w-10 text-zinc-300 mx-auto" />
        <h1 className="font-editorial text-3xl font-semibold">No items to check out</h1>
        <Button asChild>
          <Link to="/shop">Return to Catalog</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="pb-8 mb-8 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
            Secure Checkout · Zero Shipping Fees
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#0F172A]">
            Checkout
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="checkout-currency" className="text-xs uppercase tracking-wider text-zinc-500">
              Currency
            </label>
            <select
              id="checkout-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 px-2.5 text-xs font-mono border border-zinc-300 bg-white rounded-sm text-[#0F172A]"
            >
              {ALLOWED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-zinc-500 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[#141414]" />
            Server-verified pricing
          </span>
        </div>
      </div>

      {unresolvedIds.length > 0 && (
        <div className="mb-8 bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-xs rounded-sm flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Some catalog identifiers could not be resolved</p>
            <p className="mt-0.5">Skipped IDs: {unresolvedIds.join(', ')}</p>
          </div>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Contact & Physical Delivery Address */}
          <section className="bg-white border border-zinc-200/80 p-6 sm:p-8 rounded-sm space-y-5">
            <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
              1. Contact &amp; Delivery Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                required
                placeholder="First Name"
                value={billing.first_name}
                onChange={(e) => setBilling({ ...billing, first_name: e.target.value })}
              />
              <Input
                required
                placeholder="Last Name"
                value={billing.last_name}
                onChange={(e) => setBilling({ ...billing, last_name: e.target.value })}
              />
              <Input
                required
                type="email"
                placeholder="Email Address"
                value={billing.email}
                onChange={(e) => setBilling({ ...billing, email: e.target.value })}
              />
              <div className="flex gap-2">
                <select
                  aria-label="Country dial code"
                  value={dialCode}
                  onChange={(e) => setDialCode(e.target.value)}
                  className="h-11 px-2.5 text-xs font-mono border border-zinc-300 rounded-sm bg-white text-[#0F172A] shrink-0"
                >
                  {DELIVERY_COUNTRIES.map((c) => (
                    <option key={`${c.code}-${c.dialCode}`} value={c.dialCode}>
                      {c.code} ({c.dialCode})
                    </option>
                  ))}
                </select>
                <Input
                  required
                  type="tel"
                  placeholder="Phone Number"
                  value={billing.phone}
                  onChange={(e) => setBilling({ ...billing, phone: e.target.value })}
                />
              </div>
            </div>
            <Input
              required
              placeholder="Street Address"
              value={billing.address_1}
              onChange={(e) => setBilling({ ...billing, address_1: e.target.value })}
            />
            <Input
              placeholder="Apartment, suite, unit (optional)"
              value={billing.address_2}
              onChange={(e) => setBilling({ ...billing, address_2: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                required
                placeholder="City"
                value={billing.city}
                onChange={(e) => setBilling({ ...billing, city: e.target.value })}
              />
              <Input
                required
                placeholder="State / Region"
                value={billing.state}
                onChange={(e) => setBilling({ ...billing, state: e.target.value })}
              />
              <Input
                required
                placeholder="Postal Code"
                value={billing.postcode}
                onChange={(e) => setBilling({ ...billing, postcode: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="billing-country" className="text-xs font-medium text-zinc-600 block">
                Country / Destination
              </label>
              <select
                id="billing-country"
                required
                value={billing.country}
                onChange={(e) => handleBillingCountryChange(e.target.value)}
                className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#141414]"
              >
                {DELIVERY_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Optional Separate Shipping Address (Zero Shipping Fee) */}
          <section className="bg-white border border-zinc-200/80 p-6 sm:p-8 rounded-sm space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                2. Shipping Recipient
              </h2>
              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sameAsBilling}
                  onChange={(e) => setSameAsBilling(e.target.checked)}
                  className="accent-[#141414] h-4 w-4"
                />
                Same as delivery address
              </label>
            </div>

            <div className="p-3.5 bg-[#FAFAFA] border border-zinc-200 rounded-sm flex items-center justify-between text-xs">
              <span className="font-medium text-[#0F172A]">
                Complimentary Tracked Dispatch
              </span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                Free ({formatConverted(0)})
              </span>
            </div>

            {!sameAsBilling && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    required
                    placeholder="First Name"
                    value={shipping.first_name}
                    onChange={(e) => setShipping({ ...shipping, first_name: e.target.value })}
                  />
                  <Input
                    required
                    placeholder="Last Name"
                    value={shipping.last_name}
                    onChange={(e) => setShipping({ ...shipping, last_name: e.target.value })}
                  />
                </div>
                <Input
                  required
                  placeholder="Street Address"
                  value={shipping.address_1}
                  onChange={(e) => setShipping({ ...shipping, address_1: e.target.value })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    required
                    placeholder="City"
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                  />
                  <Input
                    required
                    placeholder="State"
                    value={shipping.state}
                    onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                  />
                  <Input
                    required
                    placeholder="Postal Code"
                    value={shipping.postcode}
                    onChange={(e) => setShipping({ ...shipping, postcode: e.target.value })}
                  />
                </div>
                <select
                  aria-label="Shipping country"
                  required
                  value={shipping.country}
                  onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                  className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#141414]"
                >
                  {DELIVERY_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>

          {/* Payment Gateways */}
          <section className="bg-white border border-zinc-200/80 p-6 sm:p-8 rounded-sm space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                3. Payment
              </h2>
              <span className="text-xs text-zinc-500 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5" />
                Standard Checkout Methods
              </span>
            </div>

            {optsLoading ? (
              <p className="text-xs text-zinc-500">Loading payment methods...</p>
            ) : (
              <div className="space-y-2.5">
                {(paymentGateways.length > 0
                  ? paymentGateways
                  : [
                      {
                        id: 'cod',
                        title: 'Cash on Delivery',
                        description:
                          'Pay upon courier arrival with complimentary delivery.',
                      },
                    ]
                ).map((gw) => (
                  <label
                    key={gw.id}
                    className="flex items-start gap-3 p-3.5 border border-zinc-200 rounded-sm cursor-pointer hover:border-[#0A1D37]"
                  >
                    <input
                      type="radio"
                      name="payment-gateway"
                      checked={(activeGateway?.id || paymentMethodId) === gw.id}
                      onChange={() => setPaymentMethodId(gw.id)}
                      className="mt-1 accent-[#0A1D37]"
                    />
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">{gw.title}</p>
                      {gw.description && (
                        <p className="text-xs text-zinc-500 mt-0.5">{gw.description}</p>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            )}

            <div className="pt-2">
              <label className="text-xs font-medium text-zinc-700 block mb-1.5">
                Order Notes (optional)
              </label>
              <textarea
                rows={2}
                placeholder="Delivery instructions or gift note..."
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                className="w-full rounded-sm border border-zinc-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus-visible:outline-none focus-visible:border-[#0A1D37]"
              />
            </div>
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-white border border-zinc-200/80 p-6 sm:p-8 rounded-sm space-y-6 sticky top-24">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
              Order Summary
            </h2>
            {cartOrigin === 'meta' && (
              <span className="text-[10px] uppercase tracking-[0.14em] font-semibold px-2 py-0.5 bg-[#EFEAE2] text-[#9A7B4F]">
                Meta Checkout
              </span>
            )}
          </div>

          <div className="divide-y divide-zinc-100 max-h-80 overflow-y-auto">
            {items.map((item) => {
              const unitPrice = getItemUnitPrice(item, currency);
              return (
                <div key={item.key} className="py-3.5 flex items-center gap-4">
                  <div className="h-14 w-12 bg-[#F2F3F5] rounded-sm overflow-hidden shrink-0">
                    {safeUrl(item.image) ? (
                      <img
                        src={safeUrl(item.image)}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{item.name}</p>
                    <p className="text-xs text-zinc-500">
                      Qty {item.quantity}
                      {item.attributes.length > 0
                        ? ` · ${item.attributes.map((a) => a.option).join(', ')}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatConverted(unitPrice * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex gap-2">
            <Input
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="Coupon code"
            />
            <Button type="button" variant="outline" onClick={handleApplyCoupon}>
              Apply
            </Button>
          </div>
          {couponMsg && <p className="text-xs text-red-700">{couponMsg}</p>}
          {coupon && (
            <div className="flex items-center justify-between text-xs bg-[#FAFAFA] border border-zinc-200 px-3 py-2 rounded-sm">
              <span className="flex items-center gap-1.5 font-medium text-[#0A1D37]">
                <Tag className="h-3.5 w-3.5" />
                {coupon.code.toUpperCase()}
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

          <div className="space-y-2 pt-4 border-t border-zinc-200 text-sm">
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
            <div className="flex justify-between text-lg font-semibold text-[#0F172A] pt-3 border-t border-zinc-200">
              <span>Total</span>
              <span className="tabular-nums">{formatConverted(total)}</span>
            </div>
          </div>

          {submitError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-sm">
              {submitError}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Submitting Order...' : `Place Order · ${formatConverted(total)}`}
          </Button>
        </aside>
      </form>
    </div>
  );
}
