import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CheckCircle2,
  CloudDownload,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { ALLOWED_CURRENCIES, formatCurrencyAmount, type SupportedCurrency } from '../lib/currency';
import { adminApi, ApiError } from '../services/api';
import { useAdminStore } from '../store/adminStore';
import { useCurrencyStore } from '../store/currencyStore';
import { useStoreConfigStore } from '../store/storeConfigStore';
import type {
  AdminOrderRecord,
  AdminOrdersResponse,
  AdminOrderUpdateInput,
  AdminProductItem,
  AdminProductsResponse,
  AdminSettingsResponse,
  MetaImportItemInput,
  MetaRemoveResponse,
  MetaResolveResponse,
  MetaSyncResponse,
  SocialLinksConfig,
  StoreSettingsConfig,
} from '../types/woocommerce';
import { AnalyticsTab } from '../components/admin/AnalyticsTab';
import { OrdersTab } from '../components/admin/OrdersTab';
import { PrintableInvoiceModal } from '../components/admin/PrintableInvoiceModal';
import { SettingsTab } from '../components/admin/SettingsTab';
import { SocialLinksTab } from '../components/admin/SocialLinksTab';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

type AdminTab = 'orders' | 'analytics' | 'catalog' | 'social' | 'settings' | 'resolver';
type CatalogFilter = 'all' | 'store' | 'meta' | 'synced' | 'hidden';

function stripHtmlTags(html: string | undefined): string {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function AdminPage() {
  const queryClient = useQueryClient();
  const { sessionToken, expiresAt, authenticated, setSession, clearSession } = useAdminStore();

  const setStoreSocialConfig = useStoreConfigStore((s) => s.setSocialConfig);
  const socialConfig = useStoreConfigStore((s) => s.socialConfig);
  const setStoreSettings = useStoreConfigStore((s) => s.setStoreSettings);
  const storeSettings = useStoreConfigStore((s) => s.settings);
  const setGlobalCurrency = useCurrencyStore((s) => s.setCurrency);

  const [secretInput, setSecretInput] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');

  // Admin Catalog state
  const [catalogData, setCatalogData] = useState<AdminProductsResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<CatalogFilter>('all');
  const [syncCurrency, setSyncCurrency] = useState<SupportedCurrency>(storeSettings.baseCurrency || 'AUD');
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Admin Orders state
  const [ordersData, setOrdersData] = useState<AdminOrdersResponse | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<AdminOrderRecord | null>(null);

  // Admin Settings auth indicator
  const [settingsAuthMode, setSettingsAuthMode] = useState<AdminSettingsResponse['authMode'] | null>(
    null
  );

  // Per-row busy states
  const [rowBusyId, setRowBusyId] = useState<number | null>(null);
  const [wooSyncBusy, setWooSyncBusy] = useState(false);
  const [bulkSyncBusy, setBulkSyncBusy] = useState(false);
  const [pullMetaBusy, setPullMetaBusy] = useState(false);

  // Edit Modal state
  const [editingProduct, setEditingProduct] = useState<AdminProductItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editSku, setEditSku] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editRegularPrice, setEditRegularPrice] = useState('');
  const [editSalePrice, setEditSalePrice] = useState('');
  const [editCategorySlug, setEditCategorySlug] = useState('electronics');
  const [editStockStatus, setEditStockStatus] = useState<'instock' | 'outofstock' | 'onbackorder'>(
    'instock'
  );
  const [editStockQty, setEditStockQty] = useState('25');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editShortDesc, setEditShortDesc] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editFeatured, setEditFeatured] = useState(false);
  const [editHidden, setEditHidden] = useState(false);
  const [editSaveBusy, setEditSaveBusy] = useState(false);

  // Delete Confirmation Modal
  const [deletingProduct, setDeletingProduct] = useState<AdminProductItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Import / Add Meta Product Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importTab, setImportTab] = useState<'form' | 'json'>('form');
  const [metaFormName, setMetaFormName] = useState('');
  const [metaFormItemId, setMetaFormItemId] = useState('');
  const [metaFormRetailerId, setMetaFormRetailerId] = useState('');
  const [metaFormPrice, setMetaFormPrice] = useState('149.00');
  const [metaFormCurrency, setMetaFormCurrency] = useState<SupportedCurrency>('AUD');
  const [metaFormCategory, setMetaFormCategory] = useState('electronics');
  const [metaFormImageUrl, setMetaFormImageUrl] = useState(
    '/src/assets/images/prod_headphones_1795814193517.jpg'
  );
  const [metaFormDesc, setMetaFormDesc] = useState('');
  const [metaFormPushToWoo, setMetaFormPushToWoo] = useState(false);
  const [metaJsonInput, setMetaJsonInput] = useState(
    JSON.stringify(
      [
        {
          metaItemId: '99100234811',
          retailer_id: 'META-LUMEN-LAMP',
          name: 'Solstice Brass Desk Lamp',
          price: '165.00',
          currency: 'AUD',
          category: 'home-living',
          image_url: '/src/assets/images/cat_home_living_1795814193885.jpg',
          description: 'Warm brushed-brass architectural desk lamp synced from Meta Catalog.',
        },
      ],
      null,
      2
    )
  );
  const [importBusy, setImportBusy] = useState(false);

  // Legacy Resolver / Single Sync tools
  const [syncProductId, setSyncProductId] = useState('101');
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [syncResult, setSyncResult] = useState<MetaSyncResponse | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeResult, setRemoveResult] = useState<MetaRemoveResponse | null>(null);
  const [resolveInput, setResolveInput] = useState('101, LM-AUD-01, premium-wireless-headphones');
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolveResult, setResolveResult] = useState<MetaResolveResponse | null>(null);

  useSeo({
    title: 'Commerce Console',
    description:
      'Manage WooCommerce products, Meta Commerce catalog sync, product visibility, and orders.',
  });

  const invalidateStorefrontQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['wc'] });
  }, [queryClient]);

  const loadAdminProducts = useCallback(
    async (tok?: string) => {
      const authToken = tok || sessionToken;
      if (!authToken) return;
      setCatalogLoading(true);
      setCatalogError('');
      try {
        const res = await adminApi.getProducts(authToken);
        setCatalogData(res);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          return;
        }
        setCatalogError((err as Error).message || 'Failed to load store products.');
      } finally {
        setCatalogLoading(false);
      }
    },
    [sessionToken, clearSession]
  );

  const loadAdminOrders = useCallback(
    async (tok?: string) => {
      const authToken = tok || sessionToken;
      if (!authToken) return;
      setOrdersLoading(true);
      try {
        const res = await adminApi.getOrders(authToken);
        setOrdersData(res);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          return;
        }
        setActionBanner({
          type: 'error',
          text: (err as Error).message || 'Failed to load store orders.',
        });
      } finally {
        setOrdersLoading(false);
      }
    },
    [sessionToken, clearSession]
  );

  const loadStoreConfigAdmin = useCallback(
    async (tok?: string) => {
      const authToken = tok || sessionToken;
      if (!authToken) return;
      try {
        const [socialRes, settingsRes] = await Promise.all([
          adminApi.getSocialLinks(authToken),
          adminApi.getSettings(authToken),
        ]);
        setStoreSocialConfig(socialRes.socialConfig);
        setStoreSettings(settingsRes.settings);
        setSettingsAuthMode(settingsRes.authMode);
        setSyncCurrency(settingsRes.settings.baseCurrency);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
        }
      }
    },
    [sessionToken, clearSession, setStoreSocialConfig, setStoreSettings]
  );

  useEffect(() => {
    if (authenticated && sessionToken) {
      loadAdminProducts(sessionToken);
      loadAdminOrders(sessionToken);
      loadStoreConfigAdmin(sessionToken);
    }
  }, [authenticated, sessionToken, loadAdminProducts, loadAdminOrders, loadStoreConfigAdmin]);

  const handleUpdateOrder = async (id: number, patch: AdminOrderUpdateInput) => {
    if (!sessionToken) return;
    setActionBanner(null);
    try {
      const res = await adminApi.updateOrder(sessionToken, id, patch);
      setActionBanner({
        type: 'success',
        text: `Updated order ${res.order.orderId} (${res.order.status}).`,
      });
      await loadAdminOrders();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to update order.',
      });
    }
  };

  const handleDeleteOrder = async (id: number) => {
    if (!sessionToken) return;
    setActionBanner(null);
    try {
      await adminApi.deleteOrder(sessionToken, id);
      setActionBanner({
        type: 'success',
        text: 'Order removed from store ledger.',
      });
      await loadAdminOrders();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to delete order.',
      });
    }
  };

  const handleRestoreDemoOrders = async () => {
    if (!sessionToken) return;
    setActionBanner(null);
    try {
      const res = await adminApi.restoreDemoOrders(sessionToken);
      setOrdersData(res);
      setActionBanner({
        type: 'success',
        text: `Restored ${res.orders.length} store sample orders.`,
      });
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to restore sample orders.',
      });
    }
  };

  const handleSaveSocialLinks = async (next: SocialLinksConfig) => {
    if (!sessionToken) return;
    setActionBanner(null);
    const res = await adminApi.updateSocialLinks(sessionToken, next);
    setStoreSocialConfig(res.socialConfig);
    setActionBanner({
      type: 'success',
      text: 'Social links & community copy saved and synchronized to storefront.',
    });
  };

  const handleResetSocialLinks = async () => {
    if (!sessionToken) return;
    setActionBanner(null);
    try {
      const res = await adminApi.resetSocialLinks(sessionToken);
      setStoreSocialConfig(res.socialConfig);
      setActionBanner({
        type: 'success',
        text: 'Restored default social links and community copy.',
      });
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to reset social links.',
      });
    }
  };

  const handleSaveSettings = async (patch: Partial<StoreSettingsConfig>) => {
    if (!sessionToken) return;
    setActionBanner(null);
    try {
      const res = await adminApi.updateSettings(sessionToken, patch);
      setStoreSettings(res.settings);
      setSettingsAuthMode(res.authMode);
      setGlobalCurrency(res.settings.baseCurrency);
      setSyncCurrency(res.settings.baseCurrency);
      setActionBanner({
        type: 'success',
        text: `Store configuration saved (Base Currency: ${res.settings.baseCurrency}, Auto-AWB: ${
          res.settings.autoGenerateAwb ? 'Enabled' : 'Disabled'
        }).`,
      });
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to save store settings.',
      });
    }
  };

  const handleResetCatalog = async () => {
    if (!sessionToken) return;
    setActionBanner(null);
    try {
      const res = await adminApi.resetCatalog(sessionToken);
      setCatalogData(res);
      invalidateStorefrontQueries();
      setActionBanner({
        type: 'success',
        text: 'Restored default product catalog and cleared visibility overrides.',
      });
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to restore default catalog.',
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secretInput.trim()) return;
    setLoginError('');
    setLoginBusy(true);
    try {
      const res = await adminApi.loginSession(secretInput.trim());
      const tok = res.token || res.sessionToken || '';
      if (!tok) {
        throw new Error('Admin session token was not returned by the server.');
      }
      setSession(tok, res.expiresAt);
      setSecretInput('');
    } catch (err) {
      setLoginError((err as Error).message || 'Authentication failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const openEditModal = (item: AdminProductItem) => {
    setEditingProduct(item);
    setEditName(item.name);
    setEditSku(item.sku || '');
    setEditPrice(item.price || item.regular_price || '0');
    setEditRegularPrice(item.regular_price || item.price || '0');
    setEditSalePrice(item.sale_price || '');
    setEditCategorySlug(item.categories?.[0]?.slug || 'electronics');
    setEditStockStatus(item.stock_status || 'instock');
    setEditStockQty(item.stock_quantity !== null && item.stock_quantity !== undefined ? String(item.stock_quantity) : '');
    setEditImageUrl(item.images?.[0]?.src || '');
    setEditShortDesc(stripHtmlTags(item.short_description));
    setEditDesc(stripHtmlTags(item.description));
    setEditFeatured(Boolean(item.featured));
    setEditHidden(Boolean(item.hidden));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken || !editingProduct) return;
    setEditSaveBusy(true);
    setActionBanner(null);
    try {
      await adminApi.updateProduct(sessionToken, editingProduct.id, {
        name: editName.trim(),
        sku: editSku.trim(),
        price: editPrice,
        regular_price: editRegularPrice || editPrice,
        sale_price: editSalePrice.trim(),
        categorySlug: editCategorySlug,
        stock_status: editStockStatus,
        stock_quantity: editStockQty.trim() === '' ? null : Number(editStockQty),
        imageUrl: editImageUrl.trim(),
        short_description: editShortDesc,
        description: editDesc,
        featured: editFeatured,
        hidden: editHidden,
      });
      setEditingProduct(null);
      setActionBanner({
        type: 'success',
        text: `Updated "${editName.trim()}" and refreshed website storefront.`,
      });
      await loadAdminProducts();
      invalidateStorefrontQueries();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to save product updates.',
      });
    } finally {
      setEditSaveBusy(false);
    }
  };

  const handleToggleVisibility = async (item: AdminProductItem) => {
    if (!sessionToken) return;
    setRowBusyId(item.id);
    setActionBanner(null);
    try {
      const nextHidden = !item.hidden;
      await adminApi.updateProduct(sessionToken, item.id, { hidden: nextHidden });
      setActionBanner({
        type: 'success',
        text: nextHidden
          ? `"${item.name}" is now hidden from the public website.`
          : `"${item.name}" is now visible on the website.`,
      });
      await loadAdminProducts();
      invalidateStorefrontQueries();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Unable to change product visibility.',
      });
    } finally {
      setRowBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!sessionToken || !deletingProduct) return;
    setDeleteBusy(true);
    setActionBanner(null);
    try {
      await adminApi.deleteProduct(sessionToken, deletingProduct.id);
      const removedName = deletingProduct.name;
      setDeletingProduct(null);
      setActionBanner({
        type: 'success',
        text: `Deleted "${removedName}" from the store catalog and website.`,
      });
      await loadAdminProducts();
      invalidateStorefrontQueries();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Product deletion failed.',
      });
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleRowSyncToMeta = async (item: AdminProductItem) => {
    if (!sessionToken) return;
    setRowBusyId(item.id);
    setActionBanner(null);
    try {
      const res = await adminApi.syncMetaProduct(sessionToken, {
        productId: item.id,
        currency: syncCurrency,
      });
      setActionBanner({
        type: 'success',
        text: `Synced "${item.name}" (${res.syncedCount} item/variant) to Meta Commerce (${res.metaApiMode} mode).`,
      });
      await loadAdminProducts();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Meta sync failed.',
      });
    } finally {
      setRowBusyId(null);
    }
  };

  const handleRowUnsyncFromMeta = async (item: AdminProductItem) => {
    if (!sessionToken) return;
    setRowBusyId(item.id);
    setActionBanner(null);
    try {
      await adminApi.removeMetaProduct(sessionToken, { productId: item.id });
      setActionBanner({
        type: 'success',
        text: `Removed "${item.name}" from Meta Commerce sync mapping.`,
      });
      await loadAdminProducts();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Unable to unsync product from Meta.',
      });
    } finally {
      setRowBusyId(null);
    }
  };

  const handleSyncFromWooCommerce = async () => {
    if (!sessionToken) return;
    setWooSyncBusy(true);
    setActionBanner(null);
    try {
      const res = await adminApi.syncWooCommerce(sessionToken);
      setCatalogData(res.catalog);
      invalidateStorefrontQueries();
      if (res.connected) {
        setActionBanner({
          type: 'success',
          text: `Woo Sync complete: synced ${res.syncedCount} product(s), ${res.categoriesCount ?? 0} categories, and ${res.inventoryCount ?? 0} inventory record(s) from WooCommerce.`,
        });
      } else if (!res.configured) {
        setActionBanner({
          type: 'error',
          text: 'WooCommerce keys are not configured yet. Set WOOCOMMERCE_URL, WOOCOMMERCE_CONSUMER_KEY, and WOOCOMMERCE_CONSUMER_SECRET on the server.',
        });
      } else {
        setActionBanner({
          type: 'error',
          text: res.catalog.wcFallbackReason
            ? `WooCommerce sync failed: ${res.catalog.wcFallbackReason}`
            : 'WooCommerce API did not return products; showing native catalog.',
        });
      }
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'WooCommerce sync failed.',
      });
    } finally {
      setWooSyncBusy(false);
    }
  };

  const handleSyncAllVisible = async () => {
    if (!sessionToken) return;
    setBulkSyncBusy(true);
    setActionBanner(null);
    try {
      const res = await adminApi.syncAllMeta(sessionToken, {
        currency: syncCurrency,
        includeHidden: false,
      });
      setActionBanner({
        type: res.failed.length > 0 ? 'error' : 'success',
        text: `Synced ${res.syncedProducts} visible products (${res.totalItemsSynced} catalog entries) to Meta Commerce (${res.metaApiMode} mode).`,
      });
      await loadAdminProducts();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Bulk Meta sync failed.',
      });
    } finally {
      setBulkSyncBusy(false);
    }
  };

  const handlePullFromMeta = async () => {
    if (!sessionToken) return;
    setPullMetaBusy(true);
    setActionBanner(null);
    try {
      const res = await adminApi.importFromMeta(sessionToken, {});
      setActionBanner({
        type: 'success',
        text: `Imported ${res.importedCount} new and updated ${res.updatedCount} Meta Catalog product(s) onto the website (${res.mode.replace(/_/g, ' ')}).`,
      });
      await loadAdminProducts();
      invalidateStorefrontQueries();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Meta Catalog pull failed.',
      });
    } finally {
      setPullMetaBusy(false);
    }
  };

  const handleSubmitMetaImportModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    setImportBusy(true);
    setActionBanner(null);
    try {
      let items: MetaImportItemInput[] = [];
      if (importTab === 'form') {
        if (!metaFormName.trim()) {
          throw new Error('Product name is required.');
        }
        items = [
          {
            metaItemId: metaFormItemId.trim() || undefined,
            retailer_id: metaFormRetailerId.trim() || undefined,
            name: metaFormName.trim(),
            price: metaFormPrice.trim() || '49.00',
            currency: metaFormCurrency,
            category: metaFormCategory,
            image_url: metaFormImageUrl.trim(),
            description: metaFormDesc.trim() || metaFormName.trim(),
            availability: 'in stock',
          },
        ];
      } else {
        const parsed = JSON.parse(metaJsonInput);
        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('Paste a non-empty JSON array of Meta product items.');
        }
        items = parsed as MetaImportItemInput[];
      }

      const res = await adminApi.importFromMeta(sessionToken, {
        items,
        pushToWoo: metaFormPushToWoo,
      });

      setImportModalOpen(false);
      setMetaFormName('');
      setMetaFormItemId('');
      setMetaFormRetailerId('');
      setMetaFormDesc('');
      setActionBanner({
        type: 'success',
        text: `Imported ${res.importedCount + res.updatedCount} Meta product(s) — now live on the store website.`,
      });
      await loadAdminProducts();
      invalidateStorefrontQueries();
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: (err as Error).message || 'Failed to import Meta product.',
      });
    } finally {
      setImportBusy(false);
    }
  };

  const handleSyncMetaSingle = async () => {
    if (!sessionToken || !syncProductId.trim()) return;
    setSyncError('');
    setSyncResult(null);
    setSyncBusy(true);
    try {
      const res = await adminApi.syncMetaProduct(sessionToken, {
        productId: syncProductId.trim(),
        currency: syncCurrency,
      });
      setSyncResult(res);
      await loadAdminProducts();
    } catch (err) {
      setSyncError((err as Error).message || 'Catalog sync failed.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleRemoveMetaSingle = async () => {
    if (!sessionToken || !syncProductId.trim()) return;
    setSyncError('');
    setRemoveResult(null);
    setRemoveBusy(true);
    try {
      const res = await adminApi.removeMetaProduct(sessionToken, {
        productId: syncProductId.trim(),
      });
      setRemoveResult(res);
      await loadAdminProducts();
    } catch (err) {
      setSyncError((err as Error).message || 'Catalog removal failed.');
    } finally {
      setRemoveBusy(false);
    }
  };

  const handleResolveIds = async () => {
    if (!sessionToken) return;
    const ids = resolveInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length === 0) return;
    setResolveBusy(true);
    setResolveResult(null);
    try {
      const res = await adminApi.resolveMetaIds(sessionToken, ids);
      setResolveResult(res);
    } catch (err) {
      setSyncError((err as Error).message || 'Resolution failed.');
    } finally {
      setResolveBusy(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const all = catalogData?.products || [];
    const q = searchQuery.trim().toLowerCase();
    return all.filter((item) => {
      if (filterMode === 'store' && item.source === 'meta') return false;
      if (filterMode === 'meta' && item.source !== 'meta') return false;
      if (filterMode === 'synced' && !item.metaSynced) return false;
      if (filterMode === 'hidden' && !item.hidden) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        String(item.id).includes(q) ||
        item.categories.some((c) => c.name.toLowerCase().includes(q))
      );
    });
  }, [catalogData, searchQuery, filterMode]);

  const allAdminProducts = catalogData?.products || [];
  const allAdminOrders = ordersData?.orders || [];

  return (
    <>
    <div className="no-print mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-200 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs tracking-[0.14em] text-zinc-500 uppercase">Store Operations</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            Commerce Console
          </h1>
        </div>

        {authenticated && (
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs text-emerald-700 flex items-center gap-1.5 font-medium whitespace-nowrap">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Session active
              {expiresAt ? ` · Expires ${new Date(expiresAt).toLocaleTimeString()}` : ''}
            </span>
            <Link
              to="/shop"
              className="text-xs font-medium text-[#0F172A] hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              View Storefront
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Button variant="outline" size="sm" onClick={clearSession} className="whitespace-nowrap">
              <LogOut className="h-3.5 w-3.5" />
              Lock Console
            </Button>
          </div>
        )}
      </div>

      {!authenticated ? (
        <form
          onSubmit={handleLogin}
          className="max-w-md bg-white border border-zinc-200 p-8 rounded-sm space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[#141414]" />
            <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
              Administrator Verification
            </h2>
          </div>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Enter your server-configured admin token to manage orders, WooCommerce products, and Meta Catalog items. Session credentials stay in volatile memory only.
          </p>
          <Input
            type="password"
            required
            placeholder="Admin token"
            value={secretInput}
            onChange={(e) => setSecretInput(e.target.value)}
          />
          {loginError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-sm">
              {loginError}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={loginBusy}>
            {loginBusy ? 'Verifying...' : 'Unlock Console'}
          </Button>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Segmented Workspace Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
            <div className="inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-md overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('orders');
                  loadAdminOrders();
                }}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'orders'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Orders
                {ordersData && (
                  <span className="font-mono text-[11px] text-zinc-500">
                    ({ordersData.counts.all})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('analytics');
                  loadAdminOrders();
                  loadAdminProducts();
                }}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'analytics'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Analytics
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'catalog'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                Products &amp; Meta Sync
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('social')}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'social'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <Share2 className="h-3.5 w-3.5" />
                Social Links
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'settings'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <SettingsIcon className="h-3.5 w-3.5" />
                Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('resolver')}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'resolver'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-zinc-600 hover:text-[#0F172A]'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                Meta ID Resolver
              </button>
            </div>

            <div className="text-xs text-zinc-500 flex items-center gap-2">
              <span>
                Source:{' '}
                <strong className="text-[#0F172A]">
                  {catalogData?.source === 'woocommerce' ? 'WooCommerce REST' : 'Native Catalog'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Meta Graph:{' '}
                <strong className="text-[#0F172A]">
                  {catalogData?.metaLiveConfigured ? 'Live API' : 'Preview Sync Mode'}
                </strong>
              </span>
            </div>
          </div>

          {actionBanner && (
            <div
              className={`p-3.5 border rounded-sm text-xs flex items-center justify-between gap-4 ${
                actionBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{actionBanner.text}</span>
              <button
                type="button"
                onClick={() => setActionBanner(null)}
                className="text-zinc-500 hover:text-zinc-900 shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* ORDERS MANAGEMENT TAB */}
          {activeTab === 'orders' && (
            <OrdersTab
              ordersData={ordersData}
              loading={ordersLoading}
              onRefresh={() => loadAdminOrders()}
              onUpdateOrder={handleUpdateOrder}
              onDeleteOrder={handleDeleteOrder}
              onRestoreDemoOrders={handleRestoreDemoOrders}
              onOpenInvoice={(order) => setInvoiceOrder(order)}
            />
          )}

          {/* ANALYTICS TAB */}
          {activeTab === 'analytics' && (
            <AnalyticsTab
              orders={allAdminOrders}
              products={allAdminProducts}
              baseCurrency={storeSettings.baseCurrency}
            />
          )}

          {/* SOCIAL LINKS TAB */}
          {activeTab === 'social' && (
            <SocialLinksTab
              socialConfig={socialConfig}
              onSaveSocialLinks={handleSaveSocialLinks}
              onResetDefaults={handleResetSocialLinks}
            />
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <SettingsTab
              settings={storeSettings}
              authMode={settingsAuthMode}
              onSaveSettings={handleSaveSettings}
              onRestoreDemoOrders={handleRestoreDemoOrders}
              onResetCatalog={handleResetCatalog}
            />
          )}

          {/* TAB 1: PRODUCTS & META SYNC */}
          {activeTab === 'catalog' && (
            <div className="space-y-6">
              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 bg-white divide-y lg:divide-y-0 lg:divide-x divide-zinc-200">
                <div className="p-5 space-y-1">
                  <p className="text-xs text-zinc-500">Total Products</p>
                  <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {catalogData?.summary.total ?? '—'}
                  </p>
                  <p className="text-xs text-zinc-500">Active catalog entries</p>
                </div>
                <div className="p-5 space-y-1">
                  <p className="text-xs text-zinc-500">Store / WooCommerce</p>
                  <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {catalogData?.summary.baseCount ?? '—'}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {catalogData?.source === 'woocommerce' ? 'Live WC products' : 'Storefront base'}
                  </p>
                </div>
                <div className="p-5 space-y-1">
                  <p className="text-xs text-zinc-500">Meta Catalog Imports</p>
                  <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {catalogData?.summary.metaImportedCount ?? '—'}
                  </p>
                  <p className="text-xs text-zinc-500">Live on website</p>
                </div>
                <div className="p-5 space-y-1">
                  <p className="text-xs text-zinc-500">Meta Synced · Hidden</p>
                  <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {catalogData ? (
                      <>
                        {catalogData.summary.metaSyncedCount}
                        <span className="text-zinc-400 font-normal mx-1.5">/</span>
                        <span className="text-amber-700">{catalogData.summary.hiddenCount}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </p>
                  <p className="text-xs text-zinc-500">Synced vs. hidden items</p>
                </div>
              </div>

              {/* Controls Toolbar */}
              <div className="bg-white border border-zinc-200 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by name, SKU, ID, or category..."
                      className="w-full h-10 pl-9 pr-3 text-sm border border-zinc-300 rounded-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={syncCurrency}
                      onChange={(e) => setSyncCurrency(e.target.value as SupportedCurrency)}
                      aria-label="Sync currency"
                      className="h-10 rounded-sm border border-zinc-300 bg-white px-2.5 text-xs font-mono text-[#0F172A]"
                    >
                      {ALLOWED_CURRENCIES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => loadAdminProducts()}
                      disabled={catalogLoading}
                      className="whitespace-nowrap shrink-0 h-10"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${catalogLoading ? 'animate-spin' : ''}`} />
                      Refresh
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSyncFromWooCommerce}
                      disabled={wooSyncBusy}
                      className="whitespace-nowrap shrink-0 h-10 border-emerald-300 text-emerald-900 hover:bg-emerald-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${wooSyncBusy ? 'animate-spin' : ''}`} />
                      {wooSyncBusy ? 'Woo Syncing...' : 'Woo Sync'}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSyncAllVisible}
                      disabled={bulkSyncBusy || allAdminProducts.length === 0}
                      className="whitespace-nowrap shrink-0 h-10"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      {bulkSyncBusy ? 'Syncing All...' : 'Sync All to Meta'}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePullFromMeta}
                      disabled={pullMetaBusy}
                      className="whitespace-nowrap shrink-0 h-10"
                    >
                      <CloudDownload className="h-3.5 w-3.5" />
                      {pullMetaBusy ? 'Pulling...' : 'Pull from Meta'}
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setImportModalOpen(true)}
                      className="whitespace-nowrap shrink-0 h-10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Meta Product
                    </Button>
                  </div>
                </div>

                {/* Filter Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-md">
                    {(
                      [
                        { id: 'all', label: 'All Products' },
                        { id: 'store', label: 'WooCommerce / Store' },
                        { id: 'meta', label: 'Meta Imports' },
                        { id: 'synced', label: 'Synced to Meta' },
                        { id: 'hidden', label: 'Hidden' },
                      ] as Array<{ id: CatalogFilter; label: string }>
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterMode(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                          filterMode === tab.id
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-zinc-600 hover:text-[#0F172A]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    Showing {filteredProducts.length} of {allAdminProducts.length} products
                  </p>
                </div>
              </div>

              {catalogData && catalogData.source !== 'woocommerce' && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-sm flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {catalogData.wcFallbackReason
                      ? `WooCommerce connection notice: ${catalogData.wcFallbackReason}. Showing native store catalog.`
                      : 'Running on Native Catalog. Add WOOCOMMERCE_URL, WOOCOMMERCE_CONSUMER_KEY, and WOOCOMMERCE_CONSUMER_SECRET to server environment variables, then click "Woo Sync".'}
                  </span>
                </div>
              )}

              {catalogError && (
                <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-xs rounded-sm">
                  {catalogError}
                </div>
              )}

              {/* Products Data Table */}
              <div className="bg-white border border-zinc-200 overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[920px]">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500">
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">SKU / Retailer ID</th>
                      <th className="py-3 px-4 font-medium">Origin</th>
                      <th className="py-3 px-4 font-medium text-right">Price &amp; Stock</th>
                      <th className="py-3 px-4 font-medium">Website</th>
                      <th className="py-3 px-4 font-medium">Meta Catalog</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 text-xs">
                    {catalogLoading && allAdminProducts.length === 0 ? (
                      Array.from({ length: 5 }).map((_, idx) => (
                        <tr key={idx}>
                          <td colSpan={7} className="py-4 px-4">
                            <div className="h-9 bg-zinc-100 animate-pulse rounded-sm" />
                          </td>
                        </tr>
                      ))
                    ) : filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 px-4 text-center space-y-3">
                          <p className="text-sm text-zinc-600">
                            No products match your current filter.
                          </p>
                          <div className="flex justify-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSearchQuery('');
                                setFilterMode('all');
                              }}
                            >
                              Reset Filters
                            </Button>
                            <Button size="sm" onClick={handlePullFromMeta}>
                              Pull from Meta Catalog
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((item) => {
                        const isBusy = rowBusyId === item.id;
                        const thumb = item.images?.[0]?.src || '';
                        const categoryLabel =
                          item.categories?.map((c) => c.name).join(', ') || 'Uncategorized';
                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors hover:bg-zinc-50/70 ${
                              item.hidden ? 'opacity-70 bg-zinc-50/40' : ''
                            }`}
                          >
                            {/* Product */}
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="h-11 w-11 shrink-0 border border-zinc-200 bg-zinc-100 overflow-hidden flex items-center justify-center">
                                  {thumb ? (
                                    <img
                                      src={thumb}
                                      alt={item.name}
                                      referrerPolicy="no-referrer"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <Package className="h-4 w-4 text-zinc-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-medium text-[#0F172A] truncate max-w-[240px]">
                                    {!item.hidden ? (
                                      <Link
                                        to={`/product/${item.slug}`}
                                        className="hover:underline"
                                      >
                                        {item.name}
                                      </Link>
                                    ) : (
                                      <span>{item.name}</span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                                    <span className="font-mono tabular-nums">#{item.id}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate max-w-[140px]">{categoryLabel}</span>
                                    {item.featured && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-[#0F172A] font-medium">Featured</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* SKU */}
                            <td className="py-3 px-4 font-mono text-[11px] text-zinc-700 whitespace-nowrap">
                              {item.sku || `ID-${item.id}`}
                            </td>

                            {/* Source */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`font-medium ${
                                  item.source === 'meta'
                                    ? 'text-indigo-700'
                                    : item.source === 'woocommerce'
                                      ? 'text-emerald-700'
                                      : 'text-zinc-700'
                                }`}
                              >
                                {item.source === 'meta'
                                  ? 'Meta Catalog'
                                  : item.source === 'woocommerce'
                                    ? 'WooCommerce'
                                    : 'Store Catalog'}
                              </span>
                            </td>

                            {/* Price & Stock */}
                            <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                              <div className="font-medium text-[#0F172A]">
                                {formatCurrencyAmount(item.price || 0, syncCurrency)}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                USD ${Number(item.price || 0).toFixed(2)} ·{' '}
                                <span
                                  className={
                                    item.stock_status === 'instock'
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                  }
                                >
                                  {item.stock_status === 'instock'
                                    ? item.stock_quantity !== null
                                      ? `${item.stock_quantity} in stock`
                                      : 'In stock'
                                    : 'Out of stock'}
                                </span>
                              </div>
                            </td>

                            {/* Website Visibility */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleVisibility(item)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-sm text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  item.hidden
                                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                    : 'border-zinc-200 bg-white text-[#0F172A] hover:bg-zinc-100'
                                }`}
                              >
                                {item.hidden ? (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5" />
                                    Hidden · Show
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3.5 w-3.5 text-emerald-700" />
                                    Visible · Hide
                                  </>
                                )}
                              </button>
                            </td>

                            {/* Meta Sync */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRowSyncToMeta(item)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-sm text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                    item.metaSynced
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'border-zinc-300 bg-white text-[#0F172A] hover:bg-zinc-100'
                                  }`}
                                >
                                  <UploadCloud className="h-3.5 w-3.5" />
                                  {isBusy
                                    ? 'Working...'
                                    : item.metaSynced
                                      ? 'Synced · Re-sync'
                                      : 'Sync to Meta'}
                                </button>
                                {item.metaSynced && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleRowUnsyncFromMeta(item)}
                                    title="Remove from Meta sync map"
                                    className="p-1.5 text-zinc-400 hover:text-red-700 transition-colors"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Actions: Edit & Delete */}
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditModal(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-zinc-200 rounded-sm text-xs font-medium text-[#0F172A] hover:bg-zinc-100 transition-colors whitespace-nowrap"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setDeletingProduct(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 rounded-sm text-xs font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: META ID RESOLVER & MANUAL SYNC */}
          {activeTab === 'resolver' && (
            <section className="bg-white border border-zinc-200 p-6 sm:p-8 rounded-sm space-y-6 max-w-3xl">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.14em] text-zinc-500">
                  Meta Commerce Manager
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-[#0F172A]">
                  Single Product Sync &amp; ID Resolution
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-600 block mb-1">
                    Product ID, SKU, or Slug
                  </label>
                  {allAdminProducts.length > 0 ? (
                    <select
                      value={syncProductId}
                      onChange={(e) => setSyncProductId(e.target.value)}
                      className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm text-[#0F172A]"
                    >
                      {allAdminProducts.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          #{p.id} · {p.name} ({p.sku || p.slug})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      value={syncProductId}
                      onChange={(e) => setSyncProductId(e.target.value)}
                      placeholder="Product ID or SKU"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-600 block mb-1">
                    Catalog Currency
                  </label>
                  <select
                    value={syncCurrency}
                    onChange={(e) => setSyncCurrency(e.target.value as SupportedCurrency)}
                    className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm font-mono text-[#0F172A]"
                  >
                    {ALLOWED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="button" onClick={handleSyncMetaSingle} disabled={syncBusy}>
                  {syncBusy ? 'Syncing...' : 'Sync to Meta Catalog'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRemoveMetaSingle}
                  disabled={removeBusy}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {removeBusy ? 'Removing...' : 'Remove from Meta Catalog'}
                </Button>
              </div>

              {syncError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-sm">
                  {syncError}
                </p>
              )}

              {syncResult && (
                <div className="bg-[#FAFAFA] border border-zinc-200 p-4 rounded-sm space-y-2 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    Synced {syncResult.syncedCount} item(s) · Group: {syncResult.itemGroupId} (
                    {syncResult.metaApiMode})
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {syncResult.syncedVariants.map((v) => (
                      <div key={v.retailer_id} className="border-t border-zinc-200 pt-1.5 space-y-0.5">
                        <p className="font-mono font-medium">retailer_id: {v.retailer_id}</p>
                        <p className="text-zinc-600 truncate">image_link: {v.image_link}</p>
                        <p className="text-zinc-600 truncate">checkout_url: {v.checkout_url}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {removeResult && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-sm text-xs">
                  Removed retailer IDs: {removeResult.removedRetailerIds.join(', ')} (
                  {removeResult.metaApiMode})
                </div>
              )}

              <div className="pt-4 border-t border-zinc-200 space-y-3">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                  Resolve Store &amp; Meta Catalog Identifiers (comma-separated)
                </label>
                <div className="flex gap-2">
                  <Input
                    value={resolveInput}
                    onChange={(e) => setResolveInput(e.target.value)}
                    placeholder="e.g. 101, LM-AUD-01, 9821045110021"
                  />
                  <Button type="button" variant="outline" onClick={handleResolveIds} disabled={resolveBusy}>
                    {resolveBusy ? 'Resolving...' : 'Resolve'}
                  </Button>
                </div>

                {resolveResult && (
                  <div className="space-y-1.5 text-xs bg-[#FAFAFA] border border-zinc-200 p-3.5 rounded-sm">
                    {(resolveResult.resolved || resolveResult.items || []).map((entry) => (
                      <div key={entry.inputId} className="flex items-center justify-between gap-2">
                        <span className="font-mono">{entry.inputId}</span>
                        {entry.resolved ? (
                          <span className="text-emerald-700 truncate">
                            {entry.name} (#{entry.productId} · {entry.source})
                          </span>
                        ) : (
                          <span className="text-red-700">{entry.error || 'Unresolved'}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-zinc-200 rounded-sm w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Edit Product #{editingProduct.id}
                </p>
                <h2 className="font-editorial text-xl font-semibold text-[#0F172A]">
                  {editingProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900"
                aria-label="Close edit modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">Product Name</label>
                  <Input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">SKU / Retailer ID</label>
                  <Input
                    required
                    value={editSku}
                    onChange={(e) => setEditSku(e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">
                    Active Price (USD Base)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">
                    Regular Price (USD Base)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editRegularPrice}
                    onChange={(e) => setEditRegularPrice(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">
                    Sale Price (Optional)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editSalePrice}
                    onChange={(e) => setEditSalePrice(e.target.value)}
                    placeholder="None"
                    className="tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">Category</label>
                  <select
                    value={editCategorySlug}
                    onChange={(e) => setEditCategorySlug(e.target.value)}
                    className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm text-[#0F172A]"
                  >
                    <option value="electronics">Electronics</option>
                    <option value="fashion">Fashion</option>
                    <option value="home-living">Home &amp; Living</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">Stock Status</label>
                  <select
                    value={editStockStatus}
                    onChange={(e) =>
                      setEditStockStatus(
                        e.target.value as 'instock' | 'outofstock' | 'onbackorder'
                      )
                    }
                    className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm text-[#0F172A]"
                  >
                    <option value="instock">In Stock</option>
                    <option value="outofstock">Out of Stock</option>
                    <option value="onbackorder">On Backorder</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-zinc-700 block mb-1">Stock Quantity</label>
                  <Input
                    type="number"
                    min="0"
                    value={editStockQty}
                    onChange={(e) => setEditStockQty(e.target.value)}
                    placeholder="Unlimited"
                    className="tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-zinc-700 block mb-1">Primary Image URL</label>
                <div className="flex items-center gap-3">
                  <Input
                    value={editImageUrl}
                    onChange={(e) => setEditImageUrl(e.target.value)}
                    placeholder="https://... or /src/assets/images/..."
                  />
                  {editImageUrl && (
                    <img
                      src={editImageUrl}
                      alt="Preview"
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 object-cover border border-zinc-200 shrink-0"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="font-medium text-zinc-700 block mb-1">Short Description</label>
                <textarea
                  rows={2}
                  value={editShortDesc}
                  onChange={(e) => setEditShortDesc(e.target.value)}
                  className="w-full rounded-sm border border-zinc-300 bg-white p-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div>
                <label className="font-medium text-zinc-700 block mb-1">Full Description</label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-sm border border-zinc-300 bg-white p-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editFeatured}
                    onChange={(e) => setEditFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#0F172A]"
                  />
                  <span className="font-medium text-[#0F172A]">Featured on Homepage</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editHidden}
                    onChange={(e) => setEditHidden(e.target.checked)}
                    className="h-4 w-4 accent-amber-700"
                  />
                  <span className="font-medium text-amber-800">Hide from Website</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
                <Button type="button" variant="outline" onClick={() => setEditingProduct(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={editSaveBusy}>
                  {editSaveBusy ? 'Saving Changes...' : 'Save Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-zinc-200 rounded-sm w-full max-w-md p-6 space-y-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wider text-red-700 font-semibold">
                Confirm Deletion
              </p>
              <h2 className="font-editorial text-xl font-semibold text-[#0F172A]">
                Delete "{deletingProduct.name}"?
              </h2>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              This removes product #{deletingProduct.id} ({deletingProduct.sku || 'no SKU'}) from the public website, WooCommerce (when connected), and any Meta Commerce sync mapping.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDeletingProduct(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteBusy}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                {deleteBusy ? 'Deleting...' : 'Delete Product'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT / ADD META PRODUCT MODAL */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-zinc-200 rounded-sm w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Meta Commerce Import
                </p>
                <h2 className="font-editorial text-xl font-semibold text-[#0F172A]">
                  Publish Meta Product to Website
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900"
                aria-label="Close import modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitMetaImportModal} className="p-6 space-y-4 text-xs">
              <div className="inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setImportTab('form')}
                  className={`px-3 py-1.5 text-xs font-medium rounded ${
                    importTab === 'form' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  Single Item Form
                </button>
                <button
                  type="button"
                  onClick={() => setImportTab('json')}
                  className={`px-3 py-1.5 text-xs font-medium rounded ${
                    importTab === 'json' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  JSON Feed Batch
                </button>
              </div>

              {importTab === 'form' ? (
                <div className="space-y-3">
                  <div>
                    <label className="font-medium text-zinc-700 block mb-1">Product Name</label>
                    <Input
                      required
                      value={metaFormName}
                      onChange={(e) => setMetaFormName(e.target.value)}
                      placeholder="e.g. Atelier Brass Chrono Watch"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-medium text-zinc-700 block mb-1">
                        Meta Catalog Item ID (Optional)
                      </label>
                      <Input
                        value={metaFormItemId}
                        onChange={(e) => setMetaFormItemId(e.target.value)}
                        placeholder="e.g. 9821045110099"
                        className="font-mono"
                      />
                    </div>
                    <div>
                      <label className="font-medium text-zinc-700 block mb-1">
                        Retailer ID / SKU
                      </label>
                      <Input
                        value={metaFormRetailerId}
                        onChange={(e) => setMetaFormRetailerId(e.target.value)}
                        placeholder="e.g. META-WATCH-09"
                        className="font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-medium text-zinc-700 block mb-1">Price</label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={metaFormPrice}
                        onChange={(e) => setMetaFormPrice(e.target.value)}
                        className="tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="font-medium text-zinc-700 block mb-1">Currency</label>
                      <select
                        value={metaFormCurrency}
                        onChange={(e) => setMetaFormCurrency(e.target.value as SupportedCurrency)}
                        className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm font-mono text-[#0F172A]"
                      >
                        {ALLOWED_CURRENCIES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-medium text-zinc-700 block mb-1">Category</label>
                      <select
                        value={metaFormCategory}
                        onChange={(e) => setMetaFormCategory(e.target.value)}
                        className="w-full h-11 rounded-sm border border-zinc-300 bg-white px-3 text-sm text-[#0F172A]"
                      >
                        <option value="electronics">Electronics</option>
                        <option value="fashion">Fashion</option>
                        <option value="home-living">Home &amp; Living</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-medium text-zinc-700 block mb-1">Image URL</label>
                    <Input
                      value={metaFormImageUrl}
                      onChange={(e) => setMetaFormImageUrl(e.target.value)}
                      placeholder="https://... or /src/assets/images/..."
                    />
                  </div>
                  <div>
                    <label className="font-medium text-zinc-700 block mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={metaFormDesc}
                      onChange={(e) => setMetaFormDesc(e.target.value)}
                      placeholder="Product description shown on storefront product page"
                      className="w-full rounded-sm border border-zinc-300 bg-white p-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="font-medium text-zinc-700 block">
                    Meta Commerce JSON Items Array
                  </label>
                  <textarea
                    rows={10}
                    value={metaJsonInput}
                    onChange={(e) => setMetaJsonInput(e.target.value)}
                    className="w-full rounded-sm border border-zinc-300 bg-white p-3 font-mono text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
              )}

              {catalogData?.source === 'woocommerce' && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metaFormPushToWoo}
                    onChange={(e) => setMetaFormPushToWoo(e.target.checked)}
                    className="h-4 w-4 accent-[#0F172A]"
                  />
                  <span className="font-medium text-[#0F172A]">
                    Also create imported product(s) inside connected WooCommerce store
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
                <Button type="button" variant="outline" onClick={() => setImportModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={importBusy}>
                  {importBusy ? 'Importing...' : 'Import to Website'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    <PrintableInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </>
  );
}
