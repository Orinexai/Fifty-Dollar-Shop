import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatCurrencyAmount } from '../../lib/currency';
import type {
  AdminOrderRecord,
  AdminOrdersResponse,
  AdminOrderStatus,
  AdminOrderUpdateInput,
} from '../../types/woocommerce';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

type OrderStatusFilter = 'All' | 'Processing' | 'Shipped' | 'Delivered';

interface OrdersTabProps {
  ordersData: AdminOrdersResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onUpdateOrder: (id: number, patch: AdminOrderUpdateInput) => Promise<void>;
  onDeleteOrder: (id: number) => Promise<void>;
  onRestoreDemoOrders: () => Promise<void>;
  onOpenInvoice: (order: AdminOrderRecord) => void;
}

function getStatusClasses(status: AdminOrderStatus): string {
  switch (status) {
    case 'Processing':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Shipped':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Delivered':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Cancelled':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-zinc-100 text-zinc-800 border-zinc-200';
  }
}

export function OrdersTab({
  ordersData,
  loading,
  onRefresh,
  onUpdateOrder,
  onDeleteOrder,
  onRestoreDemoOrders,
  onOpenInvoice,
}: OrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const [awbInput, setAwbInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);
  const [awbBusy, setAwbBusy] = useState(false);
  const [notesBusy, setNotesBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);

  const [awbCopied, setAwbCopied] = useState(false);
  const [chargeCopied, setChargeCopied] = useState(false);

  const [deletingOrder, setDeletingOrder] = useState<AdminOrderRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const allOrders = useMemo(() => ordersData?.orders || [], [ordersData]);

  const counts = ordersData?.counts || {
    all: allOrders.length,
    processing: allOrders.filter((o) => o.status === 'Processing').length,
    shipped: allOrders.filter((o) => o.status === 'Shipped').length,
    delivered: allOrders.filter((o) => o.status === 'Delivered').length,
    cancelled: allOrders.filter((o) => o.status === 'Cancelled').length,
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allOrders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.city.toLowerCase().includes(q)
      );
    });
  }, [allOrders, statusFilter, searchQuery]);

  const selectedOrder = useMemo(() => {
    if (allOrders.length === 0) return null;
    const match = allOrders.find((o) => o.id === selectedOrderId);
    if (match) return match;
    return filteredOrders[0] || allOrders[0];
  }, [allOrders, filteredOrders, selectedOrderId]);

  useEffect(() => {
    if (selectedOrder) {
      setAwbInput(selectedOrder.awbTrackingNumber || '');
      setNotesInput(selectedOrder.adminNotes || '');
    } else {
      setAwbInput('');
      setNotesInput('');
    }
  }, [selectedOrder?.id, selectedOrder?.awbTrackingNumber, selectedOrder?.adminNotes]);

  const handleCopyText = async (value: string, target: 'awb' | 'charge') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      if (target === 'awb') {
        setAwbCopied(true);
        setTimeout(() => setAwbCopied(false), 1800);
      } else {
        setChargeCopied(true);
        setTimeout(() => setChargeCopied(false), 1800);
      }
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleStatusChange = async (nextStatus: AdminOrderStatus) => {
    if (!selectedOrder) return;
    setStatusBusy(true);
    try {
      await onUpdateOrder(selectedOrder.id, { status: nextStatus });
    } finally {
      setStatusBusy(false);
    }
  };

  const handleSaveAwb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setAwbBusy(true);
    try {
      await onUpdateOrder(selectedOrder.id, { awbTrackingNumber: awbInput.trim() });
    } finally {
      setAwbBusy(false);
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setNotesBusy(true);
    try {
      await onUpdateOrder(selectedOrder.id, { adminNotes: notesInput });
    } finally {
      setNotesBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingOrder) return;
    setDeleteBusy(true);
    try {
      const removedId = deletingOrder.id;
      await onDeleteOrder(removedId);
      if (selectedOrderId === removedId) {
        setSelectedOrderId(null);
      }
      setDeletingOrder(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleRestoreDemo = async () => {
    setRestoreBusy(true);
    try {
      await onRestoreDemoOrders();
    } finally {
      setRestoreBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-zinc-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Filter Tabs with Live Counts */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-md">
            {(
              [
                { id: 'All', label: 'All Orders', count: counts.all },
                { id: 'Processing', label: 'Processing', count: counts.processing },
                { id: 'Shipped', label: 'Shipped', count: counts.shipped },
                { id: 'Delivered', label: 'Delivered', count: counts.delivered },
              ] as Array<{ id: OrderStatusFilter; label: string; count: number }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  ({tab.count})
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={loading}
              className="whitespace-nowrap shrink-0 h-10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Orders
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestoreDemo}
              disabled={restoreBusy}
              className="whitespace-nowrap shrink-0 h-10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {restoreBusy ? 'Restoring...' : 'Restore Sample Orders'}
            </Button>
          </div>
        </div>

        {/* Real-time Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID, customer name, or city..."
              className="w-full h-10 pl-9 pr-9 text-sm border border-zinc-300 rounded-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear order search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="text-xs text-zinc-500 tabular-nums">
            Showing {filteredOrders.length} of {allOrders.length} orders
          </p>
        </div>
      </div>

      {/* Main Split Workspace: Orders Table + Selected Order Control Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Live Orders Table */}
        <div className="xl:col-span-7 bg-white border border-zinc-200 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Customer &amp; City</th>
                <th className="py-3 px-4 font-medium">AWB Tracking</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {loading && allOrders.length === 0 ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="py-4 px-4">
                      <div className="h-8 bg-zinc-100 animate-pulse rounded-sm" />
                    </td>
                  </tr>
                ))
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center space-y-3">
                    <p className="text-sm text-zinc-600">
                      {allOrders.length === 0
                        ? 'No orders currently in store history.'
                        : 'No orders match your active filter or search.'}
                    </p>
                    <div className="flex justify-center gap-2">
                      {(searchQuery || statusFilter !== 'All') && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearchQuery('');
                            setStatusFilter('All');
                          }}
                        >
                          Clear Filters
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleRestoreDemo}
                        disabled={restoreBusy}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore Sample Orders
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const isSelected = selectedOrder?.id === order.id;
                  const shortDate = new Date(order.createdAt).toLocaleDateString('en-AU', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-zinc-100/90' : 'hover:bg-zinc-50'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono font-semibold text-[#0F172A]">{order.orderId}</p>
                        <p className="text-[11px] text-zinc-500">{shortDate}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded-sm ${getStatusClasses(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#0F172A]">{order.customerName}</p>
                        <p className="text-[11px] text-zinc-500">{order.city}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] whitespace-nowrap">
                        {order.awbTrackingNumber ? (
                          <span className="text-[#0F172A] font-medium">
                            {order.awbTrackingNumber}
                          </span>
                        ) : (
                          <span className="text-zinc-400">Pending</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
                        <p className="font-semibold text-[#0F172A]">
                          {formatCurrencyAmount(order.total, order.currency, true)}
                        </p>
                        <p className="text-[10px] font-mono text-zinc-500">{order.currency}</p>
                      </td>
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setDeletingOrder(order)}
                          aria-label={`Delete order ${order.orderId}`}
                          className="inline-flex items-center justify-center p-1.5 border border-red-200 rounded-sm text-red-700 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Right: Selected Order Fulfillment Control Panel */}
        <div className="xl:col-span-5 bg-white border border-zinc-200 p-6 space-y-6">
          {!selectedOrder ? (
            <div className="py-12 text-center space-y-2 text-xs text-zinc-500">
              <Truck className="h-6 w-6 mx-auto text-zinc-300" />
              <p>Select an order from the list to manage fulfillment, tracking, and invoice slip.</p>
            </div>
          ) : (
            <>
              {/* Panel Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-200">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                    Fulfillment Control Panel
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                    Order {selectedOrder.orderId}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Placed {new Date(selectedOrder.createdAt).toLocaleString('en-AU')}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onOpenInvoice(selectedOrder)}
                  className="whitespace-nowrap shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Packing Slip / Invoice
                </Button>
              </div>

              {/* Update Order Status */}
              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-[#0F172A] block">Fulfillment Status</label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedOrder.status}
                    disabled={statusBusy}
                    onChange={(e) => handleStatusChange(e.target.value as AdminOrderStatus)}
                    className="flex-1 h-10 rounded-sm border border-zinc-300 bg-white px-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  >
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                  {statusBusy && <span className="text-zinc-500">Saving...</span>}
                </div>
              </div>

              {/* AWB Tracking Number */}
              <form onSubmit={handleSaveAwb} className="space-y-1.5 text-xs">
                <label className="font-semibold text-[#0F172A] block">
                  Tracking Number (AWB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={awbInput}
                    onChange={(e) => setAwbInput(e.target.value)}
                    placeholder="Pending — enter courier AWB"
                    className="flex-1 min-w-[160px] h-10 font-mono text-xs"
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    disabled={awbBusy}
                    className="h-10 whitespace-nowrap"
                  >
                    {awbBusy ? 'Updating...' : 'Update'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!selectedOrder.awbTrackingNumber && !awbInput.trim()}
                    onClick={() =>
                      handleCopyText(
                        awbInput.trim() || selectedOrder.awbTrackingNumber,
                        'awb'
                      )
                    }
                    className="h-10 whitespace-nowrap"
                  >
                    {awbCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </form>

              {/* Internal Admin Notes */}
              <form onSubmit={handleSaveNotes} className="space-y-1.5 text-xs">
                <label className="font-semibold text-[#0F172A] block">
                  Internal Admin Notes
                </label>
                <textarea
                  rows={2}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Private dispatch instructions or carrier notes..."
                  className="w-full rounded-sm border border-zinc-300 bg-white p-2.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                />
                <div className="flex justify-end">
                  <Button type="submit" variant="outline" size="sm" disabled={notesBusy}>
                    {notesBusy ? 'Saving Notes...' : 'Save Notes'}
                  </Button>
                </div>
              </form>

              {/* Customer & Delivery Details */}
              <div className="border-t border-zinc-200 pt-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Customer &amp; Delivery Details
                  </p>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-mono font-semibold border rounded-sm ${
                      selectedOrder.customerType === 'VIP MEMBER'
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                    }`}
                  >
                    {selectedOrder.customerType}
                  </span>
                </div>
                <div className="bg-zinc-50 border border-zinc-200 p-3.5 space-y-1">
                  <p className="font-semibold text-[#0F172A]">{selectedOrder.customerName}</p>
                  <p className="text-zinc-600">{selectedOrder.email}</p>
                  {selectedOrder.phone && (
                    <p className="text-zinc-600 font-mono">{selectedOrder.phone}</p>
                  )}
                  <p className="text-zinc-700 pt-1">
                    {selectedOrder.address}, {selectedOrder.city}
                    {selectedOrder.state ? `, ${selectedOrder.state}` : ''}{' '}
                    {selectedOrder.postalCode}
                  </p>
                  <p className="text-zinc-500">{selectedOrder.country}</p>
                </div>
              </div>

              {/* Payment Verification Record */}
              <div className="border-t border-zinc-200 pt-4 space-y-2 text-xs">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                  Payment Verification Record
                </p>
                <div className="bg-zinc-50 border border-zinc-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0F172A]">
                      {selectedOrder.paymentMethodTitle}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {selectedOrder.paymentVerified ? 'Payment Recorded' : 'Pending'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-200">
                    <span className="font-mono text-[11px] text-zinc-600 truncate">
                      {selectedOrder.paymentReference || 'Pending ID'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(selectedOrder.paymentReference, 'charge')}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-zinc-300 bg-white rounded-sm text-[11px] font-medium text-[#0F172A] hover:bg-zinc-100 shrink-0"
                    >
                      {chargeCopied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy ID
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Order Items Breakdown */}
              <div className="border-t border-zinc-200 pt-4 space-y-2.5 text-xs">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                  Order Items ({selectedOrder.items.length})
                </p>
                <div className="divide-y divide-zinc-200 border border-zinc-200">
                  {selectedOrder.items.map((item, idx) => (
                    <div
                      key={`${item.sku}-${idx}`}
                      className="p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate">{item.name}</p>
                        <p className="text-[11px] text-zinc-500 font-mono">
                          {item.variant ? `${item.variant} · ` : ''}
                          {item.sku} · Qty {item.quantity} ×{' '}
                          {formatCurrencyAmount(item.unitPrice, selectedOrder.currency, true)}
                        </p>
                      </div>
                      <span className="font-semibold text-[#0F172A] tabular-nums shrink-0">
                        {formatCurrencyAmount(item.lineTotal, selectedOrder.currency, true)}
                      </span>
                    </div>
                  ))}
                </div>

                <dl className="space-y-1 pt-2 tabular-nums">
                  <div className="flex justify-between text-zinc-600">
                    <dt>Subtotal</dt>
                    <dd>{formatCurrencyAmount(selectedOrder.subtotal, selectedOrder.currency, true)}</dd>
                  </div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Coupon {selectedOrder.couponCode ? `(${selectedOrder.couponCode})` : ''}</dt>
                      <dd>-{formatCurrencyAmount(selectedOrder.discount, selectedOrder.currency, true)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-zinc-600">
                    <dt>Shipping</dt>
                    <dd className="text-emerald-700 font-medium">
                      Free ({formatCurrencyAmount(0, selectedOrder.currency, true)})
                    </dd>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-[#0F172A] pt-1 border-t border-zinc-200">
                    <dt>Total ({selectedOrder.currency})</dt>
                    <dd>{formatCurrencyAmount(selectedOrder.total, selectedOrder.currency, true)}</dd>
                  </div>
                </dl>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Order Confirmation Modal */}
      {deletingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-zinc-200 rounded-sm w-full max-w-md p-6 space-y-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wider text-red-700 font-semibold">
                Confirm Order Removal
              </p>
              <h2 className="font-editorial text-xl font-semibold text-[#0F172A]">
                Delete Order {deletingOrder.orderId}?
              </h2>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              This permanently removes order {deletingOrder.orderId} for{' '}
              <strong>{deletingOrder.customerName}</strong> from the store operations ledger.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingOrder(null)}
                disabled={deleteBusy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteBusy}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                {deleteBusy ? 'Deleting...' : 'Delete Order'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
