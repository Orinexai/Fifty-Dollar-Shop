import { useEffect, useState } from 'react';
import { Check, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { ALLOWED_CURRENCIES, CURRENCY_CONFIG, type SupportedCurrency } from '../../lib/currency';
import type { AdminSettingsResponse, StoreSettingsConfig } from '../../types/woocommerce';
import { Button } from '../ui/Button';

interface SettingsTabProps {
  settings: StoreSettingsConfig;
  authMode: AdminSettingsResponse['authMode'] | null;
  onSaveSettings: (patch: Partial<StoreSettingsConfig>) => Promise<void>;
  onRestoreDemoOrders: () => Promise<void>;
  onResetCatalog: () => Promise<void>;
}

export function SettingsTab({
  settings,
  authMode,
  onSaveSettings,
  onRestoreDemoOrders,
  onResetCatalog,
}: SettingsTabProps) {
  const [baseCurrency, setBaseCurrency] = useState<SupportedCurrency>(settings.baseCurrency);
  const [autoGenerateAwb, setAutoGenerateAwb] = useState<boolean>(settings.autoGenerateAwb);
  const [saveBusy, setSaveBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [restoreOrdersBusy, setRestoreOrdersBusy] = useState(false);
  const [resetCatalogBusy, setResetCatalogBusy] = useState(false);

  useEffect(() => {
    setBaseCurrency(settings.baseCurrency);
    setAutoGenerateAwb(settings.autoGenerateAwb);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveBusy(true);
    setSavedNotice(false);
    try {
      await onSaveSettings({ baseCurrency, autoGenerateAwb });
      setSavedNotice(true);
    } finally {
      setSaveBusy(false);
    }
  };

  const handleRestoreOrders = async () => {
    setRestoreOrdersBusy(true);
    try {
      await onRestoreDemoOrders();
    } finally {
      setRestoreOrdersBusy(false);
    }
  };

  const handleResetCatalog = async () => {
    setResetCatalogBusy(true);
    try {
      await onResetCatalog();
    } finally {
      setResetCatalogBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Configuration Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 bg-white border border-zinc-200 p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-1 pb-4 border-b border-zinc-200">
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
            Store &amp; Inventory Settings
          </p>
          <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
            Settlement Currency &amp; Dispatch Rules
          </h2>
        </div>

        {/* Base Currency Selector */}
        <div className="space-y-2 text-xs">
          <label className="font-semibold text-[#0F172A] block">
            Store Base Currency (6 Supported Markets)
          </label>
          <select
            value={baseCurrency}
            onChange={(e) => {
              setSavedNotice(false);
              setBaseCurrency(e.target.value as SupportedCurrency);
            }}
            className="w-full max-w-sm h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
          >
            {ALLOWED_CURRENCIES.map((code) => {
              const cfg = CURRENCY_CONFIG[code];
              return (
                <option key={code} value={code}>
                  {code} — {cfg.name} ({cfg.symbol})
                </option>
              );
            })}
          </select>
          <p className="text-zinc-500 leading-relaxed">
            Default settlement currency for Analytics normalization and storefront initialization. All
            orders dispatch with complimentary global shipping (no shipping fees or thresholds).
          </p>
        </div>

        {/* Auto AWB Generator Toggle */}
        <div className="pt-4 border-t border-zinc-200 space-y-2 text-xs">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={autoGenerateAwb}
              onChange={(e) => {
                setSavedNotice(false);
                setAutoGenerateAwb(e.target.checked);
              }}
              className="mt-0.5 h-4 w-4 accent-[#0F172A]"
            />
            <span className="space-y-1">
              <span className="font-semibold text-[#0F172A] block">
                Automatic AWB Courier Generator
              </span>
              <span className="text-zinc-500 block leading-relaxed">
                When enabled, new orders placed via Checkout automatically receive a courier
                tracking number (e.g. <span className="font-mono">TRK-AU8492014</span>). When
                disabled, new orders remain marked as <span className="font-mono">Pending</span>{' '}
                until assigned in Orders Management.
              </span>
            </span>
          </label>
        </div>

        {/* Read-only Auth Mode Indicator */}
        <div className="pt-4 border-t border-zinc-200 space-y-2 text-xs">
          <p className="font-semibold text-[#0F172A]">Admin Authentication Mode</p>
          <div className="bg-zinc-50 border border-zinc-200 p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-800 font-medium">
              <ShieldCheck className="h-4 w-4" />
              <span>{authMode?.provider || 'Server Secret Token Session (/api/admin-session)'}</span>
            </div>
            <span className="font-mono text-[11px] text-zinc-600">
              {authMode?.serverVerified ? 'ADMIN_SECRET_TOKEN Verified' : 'Session Active'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-200">
          <div className="text-xs text-emerald-700 flex items-center gap-1.5">
            {savedNotice && (
              <>
                <Check className="h-4 w-4" />
                Configuration saved and synchronized.
              </>
            )}
          </div>
          <Button type="submit" disabled={saveBusy}>
            {saveBusy ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </form>

      {/* Storefront Reset & Recovery Actions */}
      <aside className="lg:col-span-5 bg-white border border-zinc-200 p-6 sm:p-8 space-y-5">
        <div className="space-y-1 pb-4 border-b border-zinc-200">
          <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
            Data &amp; Catalog Recovery
          </p>
          <h3 className="font-editorial text-xl font-semibold text-[#0F172A]">
            Reset Tools
          </h3>
        </div>

        <div className="space-y-4 text-xs">
          <div className="border border-zinc-200 p-4 space-y-3 bg-zinc-50/40">
            <div>
              <p className="font-semibold text-[#0F172A]">Sample Demo Orders</p>
              <p className="text-zinc-500 mt-0.5 leading-relaxed">
                Restore the four curated verification orders across Processing, Shipped, and
                Delivered fulfillment stages.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestoreOrders}
              disabled={restoreOrdersBusy}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {restoreOrdersBusy ? 'Restoring...' : 'Restore Sample Demo Orders'}
            </Button>
          </div>

          <div className="border border-zinc-200 p-4 space-y-3 bg-zinc-50/40">
            <div>
              <p className="font-semibold text-[#0F172A]">Default Product Catalog</p>
              <p className="text-zinc-500 mt-0.5 leading-relaxed">
                Clear custom visibility overrides, manual catalog edits, and Meta import entries to
                restore the clean default store catalog.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetCatalog}
              disabled={resetCatalogBusy}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resetCatalogBusy ? 'animate-spin' : ''}`} />
              {resetCatalogBusy ? 'Restoring...' : 'Restore Default Product Catalog'}
            </Button>
          </div>
        </div>
      </aside>
    </div>
  );
}
