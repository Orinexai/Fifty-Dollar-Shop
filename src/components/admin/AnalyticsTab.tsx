import { useMemo } from 'react';
import { BarChart3, CheckCircle2, Clock, Package, ShoppingBag, Truck } from 'lucide-react';
import {
  convertAmountBetweenCurrencies,
  formatCurrencyAmount,
  type SupportedCurrency,
} from '../../lib/currency';
import type { AdminOrderRecord, AdminProductItem } from '../../types/woocommerce';

interface AnalyticsTabProps {
  orders: AdminOrderRecord[];
  products: AdminProductItem[];
  baseCurrency: SupportedCurrency;
}

export function AnalyticsTab({ orders, products, baseCurrency }: AnalyticsTabProps) {
  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
    const grossRevenue = activeOrders.reduce((acc, order) => {
      const normalized = convertAmountBetweenCurrencies(
        Number(order.total || 0),
        order.currency,
        baseCurrency
      );
      return acc + normalized;
    }, 0);

    const totalOrders = orders.length;
    const processingCount = orders.filter((o) => o.status === 'Processing').length;
    const shippedCount = orders.filter((o) => o.status === 'Shipped').length;
    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
    const awbAssignedCount = orders.filter((o) => Boolean(o.awbTrackingNumber?.trim())).length;

    const totalProducts = products.length;
    const activeProducts = products.filter((p) => !p.hidden && p.status === 'publish').length;

    const pct = (count: number) =>
      totalOrders > 0 ? Math.round((count / totalOrders) * 1000) / 10 : 0;

    return {
      grossRevenue,
      verifiedCount: activeOrders.length,
      totalOrders,
      processingCount,
      shippedCount,
      deliveredCount,
      awbAssignedCount,
      totalProducts,
      activeProducts,
      processingPct: pct(processingCount),
      shippedPct: pct(shippedCount),
      deliveredPct: pct(deliveredCount),
    };
  }, [orders, products, baseCurrency]);

  const distributionRows = [
    {
      label: 'Processing',
      count: metrics.processingCount,
      pct: metrics.processingPct,
      barColor: 'bg-amber-600',
      icon: Clock,
      description: 'Verified orders awaiting courier pickup or AWB release',
    },
    {
      label: 'Shipped',
      count: metrics.shippedCount,
      pct: metrics.shippedPct,
      barColor: 'bg-indigo-700',
      icon: Truck,
      description: 'In-transit parcels dispatched with carrier tracking',
    },
    {
      label: 'Delivered',
      count: metrics.deliveredCount,
      pct: metrics.deliveredPct,
      barColor: 'bg-emerald-700',
      icon: CheckCircle2,
      description: 'Completed customer deliveries',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-zinc-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-zinc-200">
        <div className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Total Gross Revenue</span>
            <BarChart3 className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
            {formatCurrencyAmount(metrics.grossRevenue, baseCurrency, true)}
          </p>
          <p className="text-xs text-zinc-500">
            Normalized to {baseCurrency} · {metrics.verifiedCount} active order(s)
          </p>
        </div>

        <div className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Total Store Orders</span>
            <ShoppingBag className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
            {metrics.totalOrders}
          </p>
          <p className="text-xs text-zinc-500">Domestic &amp; international volume</p>
        </div>

        <div className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Dispatched / Shipped</span>
            <Truck className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
            {metrics.shippedCount}
          </p>
          <p className="text-xs text-zinc-500">
            {metrics.awbAssignedCount} order(s) with AWB assigned
          </p>
        </div>

        <div className="p-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Active Products Catalog</span>
            <Package className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
            {metrics.activeProducts}
            <span className="text-zinc-400 font-normal mx-1.5">/</span>
            {metrics.totalProducts}
          </p>
          <p className="text-xs text-zinc-500">Visible live items vs. total catalog</p>
        </div>
      </div>

      {/* Fulfillment Distribution Breakdown */}
      <section className="bg-white border border-zinc-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-zinc-200">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
              Operations Telemetry
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
              Fulfillment Distribution Breakdown
            </h2>
          </div>
          <p className="text-xs text-zinc-500 tabular-nums">
            Computed across {metrics.totalOrders} store order(s)
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {distributionRows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="border border-zinc-200 p-5 space-y-4 bg-zinc-50/40"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                    <Icon className="h-4 w-4 text-zinc-600" />
                    {row.label}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                    {row.pct}%
                  </span>
                </div>

                <div className="h-2 w-full bg-zinc-200 overflow-hidden">
                  <div
                    className={`h-full ${row.barColor} transition-all duration-300`}
                    style={{ width: `${Math.min(100, row.pct)}%` }}
                  />
                </div>

                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {row.count}
                  </span>
                  <span className="text-zinc-500 text-right">{row.description}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
