import { Printer, X } from 'lucide-react';
import { formatCurrencyAmount } from '../../lib/currency';
import type { AdminOrderRecord } from '../../types/woocommerce';
import { Button } from '../ui/Button';

interface PrintableInvoiceModalProps {
  order: AdminOrderRecord | null;
  onClose: () => void;
}

export function PrintableInvoiceModal({ order, onClose }: PrintableInvoiceModalProps) {
  if (!order) return null;

  const formattedDate = new Date(order.createdAt).toLocaleString('en-AU', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label={`Packing slip and invoice for order ${order.orderId}`}
    >
      <div className="bg-white border border-zinc-200 rounded-sm w-full max-w-3xl max-h-[92vh] overflow-y-auto print:max-h-none print:overflow-visible print:border-none print:w-full print:max-w-none">
        {/* Modal Chrome - hidden in print */}
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-zinc-200 bg-zinc-50 sticky top-0 z-10">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">
              Commercial Invoice &amp; Packing Slip
            </p>
            <h2 className="font-editorial text-xl font-semibold text-[#0F172A]">
              Order {order.orderId}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print Slip / Invoice
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-500 hover:text-zinc-900"
              aria-label="Close invoice preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Commercial Invoice Content */}
        <div id="printable-invoice-slip" className="p-6 sm:p-10 space-y-8 text-xs text-[#0F172A]">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-zinc-200">
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                Fifty Dollar Shop · Official Dispatch Document
              </p>
              <h3 className="font-editorial text-3xl font-semibold text-[#0F172A]">
                Commercial Invoice / Packing Slip
              </h3>
              <p className="text-zinc-600">
                Date Issued: <span className="font-medium text-[#0F172A]">{formattedDate}</span>
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <p className="font-mono text-base font-semibold">{order.orderId}</p>
              <p className="text-zinc-600">
                Fulfillment Status:{' '}
                <span className="font-semibold text-[#0F172A]">{order.status}</span>
              </p>
              <p className="text-zinc-600 font-mono">
                AWB Tracking: {order.awbTrackingNumber || 'Pending Assignment'}
              </p>
              <p className="text-zinc-600 font-mono">Currency: {order.currency}</p>
            </div>
          </div>

          {/* Recipient & Verification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="border border-zinc-200 p-4 space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500 font-semibold">
                Ship To ({order.customerType})
              </p>
              <p className="font-semibold text-sm text-[#0F172A]">{order.customerName}</p>
              <p className="text-zinc-700">{order.address}</p>
              <p className="text-zinc-700">
                {[order.city, order.state, order.postalCode].filter(Boolean).join(', ')}
              </p>
              <p className="text-zinc-700">{order.country}</p>
              <p className="text-zinc-500 pt-1">
                {order.email} {order.phone ? `· ${order.phone}` : ''}
              </p>
            </div>

            <div className="border border-zinc-200 p-4 space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500 font-semibold">
                Payment Verification Record
              </p>
              <p className="font-semibold text-sm text-[#0F172A]">{order.paymentMethodTitle}</p>
              <p className="text-zinc-700">
                Verification:{' '}
                <span className="font-medium text-emerald-700">
                  {order.paymentVerified ? 'Order Verified' : 'Recorded'}
                </span>
              </p>
              <p className="font-mono text-[11px] text-zinc-600 break-all">
                Payment Reference: {order.paymentReference || 'N/A'}
              </p>
              <p className="text-zinc-600">
                Shipping Terms: Complementary Global Dispatch (No Shipping Charge)
              </p>
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-zinc-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">Variant / SKU</th>
                  <th className="py-3 px-4 font-semibold text-right">Qty</th>
                  <th className="py-3 px-4 font-semibold text-right">Unit Price</th>
                  <th className="py-3 px-4 font-semibold text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 tabular-nums">
                {order.items.map((item, idx) => (
                  <tr key={`${item.sku}-${idx}`}>
                    <td className="py-3 px-4 font-medium text-[#0F172A]">{item.name}</td>
                    <td className="py-3 px-4 text-zinc-600 font-mono text-[11px]">
                      {item.variant ? `${item.variant} · ` : ''}
                      {item.sku || 'Standard'}
                    </td>
                    <td className="py-3 px-4 text-right font-medium">{item.quantity}</td>
                    <td className="py-3 px-4 text-right">
                      {formatCurrencyAmount(item.unitPrice, order.currency, true)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium">
                      {formatCurrencyAmount(item.lineTotal, order.currency, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="flex justify-end">
            <dl className="w-full sm:w-80 space-y-2 border border-zinc-200 p-4 bg-zinc-50/50 tabular-nums">
              <div className="flex justify-between">
                <dt className="text-zinc-600">Subtotal</dt>
                <dd className="font-medium">
                  {formatCurrencyAmount(order.subtotal, order.currency, true)}
                </dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>
                    Coupon{order.couponCode ? ` (${order.couponCode})` : ''}
                  </dt>
                  <dd className="font-medium">
                    -{formatCurrencyAmount(order.discount, order.currency, true)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-zinc-600">Shipping</dt>
                <dd className="font-medium text-emerald-700">
                  Free ({formatCurrencyAmount(0, order.currency, true)})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-600">Settlement Currency</dt>
                <dd className="font-mono font-medium">{order.currency}</dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-zinc-200 text-sm font-semibold text-[#0F172A]">
                <dt>Final Total</dt>
                <dd>{formatCurrencyAmount(order.total, order.currency, true)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
