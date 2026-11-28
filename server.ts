import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { wcCache } from './server/cache.js';
import {
  clearSessionCookie,
  consumePasswordResetToken,
  createPasswordResetToken,
  extractSession,
  getCustomerCredential,
  requireAuth,
  saveCustomerCredential,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.js';
import {
  WooCommerceApiError,
  WooCommerceConfigError,
  createOrder,
  createProductReview,
  createWooCommerceCustomer,
  findCustomerByEmail,
  getAttributesWithTerms,
  getCategoryBySlug,
  getCustomerById,
  getCustomerOrders,
  getOrderById,
  getPaymentGateways,
  getPrimaryCategories,
  getProductBySlugOrId,
  getProducts,
  getShippingMethods,
  getStoreMeta,
  isWooCommerceConfigured,
  proxyWooCommerceRequest,
  searchCatalog,
  tryWpJwtLogin,
  updateWooCommerceCustomer,
  validateCoupon,
} from './server/woocommerce.js';
import {
  DEMO_ATTRIBUTES,
  DEMO_CATEGORIES,
  DEMO_PAYMENT_GATEWAYS,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
  DEMO_SHIPPING_METHODS,
  DEMO_VARIATIONS,
  demoOrdersStore,
  queryDemoProducts,
  validateDemoCoupon,
} from './server/demoCatalog.js';
import {
  extractAdminBearerToken,
  requireAdminAuth,
  signAdminSessionToken,
  verifyAdminSecretInput,
  verifyAdminSessionToken,
} from './server/adminAuth.js';
import { getPublicSiteOrigin } from './server/commerceConfig.js';
import {
  deleteAdminProduct,
  editAdminProduct,
  getAdminProductsCatalog,
  getEffectiveCategories,
  getEffectiveProductDetail,
  getEffectiveStorefrontCatalog,
  importProductsFromMeta,
  queryCatalogProducts,
  resetAdminCatalogToDefaults,
  syncCatalogFromWooCommerce,
} from './server/catalogStore.js';
import { getWooSyncSnapshot, syncWooInventory } from './server/wooSync.js';
import {
  deleteAdminOrder,
  getAdminOrders,
  getPublicStoreConfig,
  getSocialLinksConfig,
  getStoreSettingsConfig,
  recordPlacedCheckoutOrder,
  resetSocialLinksConfig,
  restoreSampleDemoOrders,
  updateAdminOrder,
  updateSocialLinksConfig,
  updateStoreSettingsConfig,
} from './server/adminOpsStore.js';
import { calculateAuthoritativeOrder } from './server/couponEngine.js';
import {
  removeProductFromMetaCatalog,
  resolveMetaAndStoreIds,
  syncAllCatalogProductsToMeta,
  syncProductToMetaCatalog,
} from './server/metaCatalog.js';
import { renderCheckoutSsrHtml, resolveCheckoutQueryState } from './server/checkoutSsr.js';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function handleWcError(err: unknown, res: Response): void {
  if (err instanceof WooCommerceConfigError) {
    res.status(200).json({
      configured: false,
      connected: false,
      code: err.code,
      message: err.message,
      requiredEnvVars: err.requiredEnvVars,
    });
    return;
  }
  if (err instanceof WooCommerceApiError) {
    res.status(err.status).json({
      configured: true,
      connected: false,
      code: err.code,
      error: err.message,
    });
    return;
  }
  res.status(500).json({
    error: (err as Error)?.message || 'Unexpected server error.',
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // ==========================================
  // WooCommerce Health & Storefront Bootstrap
  // ==========================================
  app.get('/api/wc/health', async (_req: Request, res: Response) => {
    if (!isWooCommerceConfigured()) {
      res.json({
        configured: true,
        connected: true,
        previewMode: true,
        currency: 'AUD',
        currencySymbol: 'A$',
        categoryCount: DEMO_CATEGORIES.length,
      });
      return;
    }

    try {
      const [meta, categories] = await Promise.all([getStoreMeta(), getPrimaryCategories()]);
      res.json({
        configured: true,
        connected: true,
        currency: meta.currency,
        currencySymbol: meta.currencySymbol,
        categoryCount: categories.length,
      });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/bootstrap', async (req: Request, res: Response) => {
    const origin = getPublicSiteOrigin(
      (req.headers['x-forwarded-host'] as string) || req.headers.host,
      (req.headers['x-forwarded-proto'] as string) || req.protocol
    );
    try {
      const catalog = await getEffectiveStorefrontCatalog(origin);
      const categories = await getEffectiveCategories(catalog.products);
      const featured = catalog.products.filter((p) => p.featured);
      const bestSelling = [...catalog.products]
        .sort((a, b) => b.total_sales - a.total_sales)
        .slice(0, 6);
      const newArrivals = [...catalog.products]
        .sort((a, b) => b.date_created.localeCompare(a.date_created))
        .slice(0, 6);
      const trending = featured.length > 0 ? featured : bestSelling;

      let currency = 'AUD';
      let currencySymbol = 'A$';
      if (isWooCommerceConfigured()) {
        const meta = await getStoreMeta().catch(() => ({ currency: 'AUD', currencySymbol: 'A$' }));
        currency = meta.currency;
        currencySymbol = meta.currencySymbol;
      }

      res.json({
        configured: true,
        connected: true,
        previewMode: !isWooCommerceConfigured(),
        currency,
        currencySymbol,
        categories,
        trending,
        bestSelling,
        newArrivals,
      });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  // ==========================================
  // Categories, Products, Search & Attributes
  // ==========================================
  app.get('/api/wc/categories', async (req: Request, res: Response) => {
    const origin = getPublicSiteOrigin(
      (req.headers['x-forwarded-host'] as string) || req.headers.host,
      (req.headers['x-forwarded-proto'] as string) || req.protocol
    );
    try {
      const catalog = await getEffectiveStorefrontCatalog(origin);
      const categories = await getEffectiveCategories(catalog.products);
      res.json({ configured: true, categories });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/categories/:slug', async (req: Request, res: Response) => {
    const origin = getPublicSiteOrigin(
      (req.headers['x-forwarded-host'] as string) || req.headers.host,
      (req.headers['x-forwarded-proto'] as string) || req.protocol
    );
    try {
      const catalog = await getEffectiveStorefrontCatalog(origin);
      const categories = await getEffectiveCategories(catalog.products);
      const category = categories.find((c) => c.slug === req.params.slug) || null;
      if (!category) {
        if (isWooCommerceConfigured()) {
          const wcCat = await getCategoryBySlug(String(req.params.slug)).catch(() => null);
          if (wcCat) {
            res.json({ configured: true, category: wcCat });
            return;
          }
        }
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ configured: true, category });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/products', async (req: Request, res: Response) => {
    const origin = getPublicSiteOrigin(
      (req.headers['x-forwarded-host'] as string) || req.headers.host,
      (req.headers['x-forwarded-proto'] as string) || req.protocol
    );
    const q = req.query;
    const parsedParams = {
      page: q.page ? Number(q.page) : 1,
      perPage: q.per_page ? Number(q.per_page) : 12,
      category: typeof q.category === 'string' ? q.category : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
      minPrice: typeof q.min_price === 'string' ? q.min_price : undefined,
      maxPrice: typeof q.max_price === 'string' ? q.max_price : undefined,
      stockStatus: typeof q.stock_status === 'string' ? q.stock_status : undefined,
      onSale: q.on_sale === 'true',
      featured: q.featured === 'true',
      sort: typeof q.sort === 'string' ? q.sort : 'latest',
      attribute: typeof q.attribute === 'string' ? q.attribute : undefined,
      attributeTerm: typeof q.attribute_term === 'string' ? q.attribute_term : undefined,
    };

    try {
      const catalog = await getEffectiveStorefrontCatalog(origin);
      res.json({ configured: true, ...queryCatalogProducts(catalog.products, parsedParams) });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/products/:slugOrId', async (req: Request, res: Response) => {
    const origin = getPublicSiteOrigin(
      (req.headers['x-forwarded-host'] as string) || req.headers.host,
      (req.headers['x-forwarded-proto'] as string) || req.protocol
    );
    const slugOrId = String(req.params.slugOrId);
    try {
      const detail = await getEffectiveProductDetail(slugOrId, origin);
      if (detail) {
        res.json({ configured: true, ...detail });
        return;
      }
      if (isWooCommerceConfigured()) {
        const wcDetail = await getProductBySlugOrId(slugOrId);
        if (wcDetail && wcDetail.product.status === 'publish') {
          res.json({ configured: true, ...wcDetail });
          return;
        }
      }
      res.status(404).json({ error: 'Product not found.' });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.post('/api/wc/products/:id/reviews', async (req: Request, res: Response) => {
    try {
      const productId = Number(req.params.id);
      const { reviewer, reviewerEmail, review, rating } = req.body || {};

      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      if (
        typeof reviewer !== 'string' ||
        reviewer.trim().length < 2 ||
        typeof reviewerEmail !== 'string' ||
        !reviewerEmail.includes('@') ||
        typeof review !== 'string' ||
        review.trim().length < 5
      ) {
        res.status(400).json({ error: 'Please complete your name, valid email, and review text.' });
        return;
      }
      const numRating = Math.min(5, Math.max(1, Number(rating) || 5));

      if (!isWooCommerceConfigured() || productId >= 90000) {
        const created = {
          id: Date.now(),
          date_created: new Date().toISOString(),
          product_id: productId,
          status: 'approved',
          reviewer: reviewer.trim(),
          review: `<p>${review.trim()}</p>`,
          rating: numRating,
          verified: true,
        };
        if (!DEMO_REVIEWS[productId]) DEMO_REVIEWS[productId] = [];
        DEMO_REVIEWS[productId].unshift(created);
        res.status(201).json({ review: created });
        return;
      }

      const created = await createProductReview({
        productId,
        reviewer: reviewer.trim(),
        reviewerEmail: reviewerEmail.trim(),
        review: review.trim(),
        rating: numRating,
      });

      res.status(201).json({ review: created });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/attributes', async (_req: Request, res: Response) => {
    if (!isWooCommerceConfigured()) {
      res.json({ configured: true, attributes: DEMO_ATTRIBUTES });
      return;
    }
    try {
      const attributes = await getAttributesWithTerms();
      res.json({ configured: true, attributes });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/search', async (req: Request, res: Response) => {
    const origin = getPublicSiteOrigin(
      (req.headers['x-forwarded-host'] as string) || req.headers.host,
      (req.headers['x-forwarded-proto'] as string) || req.protocol
    );
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const lower = q.trim().toLowerCase();
    if (!lower) {
      res.json({ configured: true, products: [], categories: [] });
      return;
    }
    try {
      const catalog = await getEffectiveStorefrontCatalog(origin);
      const allCategories = await getEffectiveCategories(catalog.products);
      const categories = allCategories.filter(
        (c) => c.name.toLowerCase().includes(lower) || c.description.toLowerCase().includes(lower)
      );
      const products = queryCatalogProducts(catalog.products, { search: q, perPage: 8 }).products;
      res.json({ configured: true, products, categories });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  // ==========================================
  // Coupons, Shipping, Payment Gateways & Checkout
  // ==========================================
  app.post('/api/wc/coupons/validate', async (req: Request, res: Response) => {
    try {
      const { code, items, currency } = req.body || {};
      if (typeof code !== 'string' || !Array.isArray(items)) {
        res.status(400).json({ error: 'Coupon code and cart items are required.' });
        return;
      }
      const sanitizedItems = items.map(
        (item: { productId: unknown; variationId?: unknown; price: unknown; quantity: unknown }) => ({
          productId: Number(item.productId),
          variationId: item.variationId ? Number(item.variationId) : undefined,
          price: Number(item.price),
          quantity: Number(item.quantity),
        })
      );

      if (currency) {
        const math = await calculateAuthoritativeOrder({
          items: sanitizedItems,
          currency,
          couponCode: code,
        });
        if (!math.coupon) {
          res.status(404).json({ error: 'Coupon not found. Try LUXE20 or WELCOME15.' });
          return;
        }
        res.json({ coupon: math.coupon });
        return;
      }

      if (!isWooCommerceConfigured()) {
        const coupon = validateDemoCoupon(code, sanitizedItems);
        if (!coupon) {
          res.status(404).json({ error: 'Coupon not found. Try LUXE20 or WELCOME15.' });
          return;
        }
        res.json({ coupon });
        return;
      }

      const coupon = await validateCoupon(code, sanitizedItems);
      res.json({ coupon });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/wc/checkout/options', async (_req: Request, res: Response) => {
    const zeroCostShipping = DEMO_SHIPPING_METHODS.map((m) => ({
      ...m,
      cost: 0,
      title: m.title.includes('Free') ? m.title : `${m.title} (Complimentary)`,
    }));

    if (!isWooCommerceConfigured()) {
      res.json({
        configured: true,
        shippingMethods: zeroCostShipping,
        paymentGateways: DEMO_PAYMENT_GATEWAYS,
      });
      return;
    }
    try {
      const [shippingMethods, paymentGateways] = await Promise.all([
        getShippingMethods(),
        getPaymentGateways(),
      ]);
      res.json({
        configured: true,
        shippingMethods: shippingMethods.map((m) => ({ ...m, cost: 0 })),
        paymentGateways,
      });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.post('/api/wc/checkout', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const {
        billing,
        shipping,
        lineItems,
        couponCode,
        paymentMethod,
        paymentMethodTitle,
        customerNote,
        currency,
      } = body;

      if (
        !billing?.first_name ||
        !billing?.last_name ||
        !billing?.email ||
        !billing?.address_1 ||
        !billing?.city ||
        !billing?.postcode ||
        !billing?.country
      ) {
        res.status(400).json({ error: 'Please complete all required billing address fields.' });
        return;
      }
      if (!Array.isArray(lineItems) || lineItems.length === 0) {
        res.status(400).json({ error: 'Your cart is empty.' });
        return;
      }
      if (!paymentMethod) {
        res.status(400).json({ error: 'Please select a payment method.' });
        return;
      }

      const session = extractSession(req);
      const math = await calculateAuthoritativeOrder({
        items: lineItems.map((i: { productId: unknown; variationId?: unknown; quantity: unknown }) => ({
          productId: Number(i.productId),
          variationId: i.variationId ? Number(i.variationId) : undefined,
          quantity: Math.max(1, Number(i.quantity) || 1),
        })),
        currency: currency || getStoreSettingsConfig().baseCurrency || 'AUD',
        couponCode,
      });

      const recordedLineItems = math.items.map((item) => ({
        name: item.name,
        sku: item.sku || String(item.productId),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      }));

      if (!isWooCommerceConfigured()) {
        const orderId = 1044 + demoOrdersStore.length + 1;
        const createdOrder = {
          id: orderId,
          number: String(orderId),
          order_key: `wc_order_${crypto.randomBytes(6).toString('hex')}`,
          status: 'processing',
          currency: math.currency,
          date_created: new Date().toISOString(),
          total: math.total.toFixed(2),
          subtotal: math.subtotal.toFixed(2),
          discount_total: math.discount.toFixed(2),
          shipping_total: '0.00',
          total_tax: '0.00',
          payment_method: String(paymentMethod),
          payment_method_title: String(paymentMethodTitle || paymentMethod),
          customer_id: session?.customerId || 0,
          customer_note: typeof customerNote === 'string' ? customerNote : '',
          billing,
          shipping: shipping || billing,
          line_items: math.items.map((item, idx) => ({
            id: idx + 1,
            name: item.name,
            product_id: item.productId,
            variation_id: item.variationId,
            quantity: item.quantity,
            subtotal: item.lineTotal.toFixed(2),
            total: item.lineTotal.toFixed(2),
            sku: item.sku,
            price: item.unitPrice,
          })),
          shipping_lines: [
            { id: 1, method_title: 'Complimentary Delivery', method_id: 'free_shipping', total: '0.00' },
          ],
          coupon_lines: math.coupon
            ? [{ id: 1, code: math.coupon.code, discount: math.discount.toFixed(2) }]
            : [],
        };
        demoOrdersStore.unshift(createdOrder);
        recordPlacedCheckoutOrder({
          order: createdOrder,
          customerId: session?.customerId,
          currency: math.currency,
          subtotal: math.subtotal,
          discount: math.discount,
          total: math.total,
          couponCode: math.coupon?.code,
          items: recordedLineItems,
        });
        res.status(201).json({ order: createdOrder });
        return;
      }

      const order = await createOrder({
        customerId: session?.customerId,
        billing,
        shipping: shipping || billing,
        lineItems: lineItems.map((i: { productId: unknown; variationId?: unknown; quantity: unknown }) => ({
          product_id: Number(i.productId),
          variation_id: i.variationId ? Number(i.variationId) : undefined,
          quantity: Math.max(1, Number(i.quantity) || 1),
        })),
        shippingLine: {
          method_id: 'free_shipping',
          method_title: 'Complimentary Delivery',
          total: '0.00',
        },
        couponCode,
        paymentMethod: String(paymentMethod),
        paymentMethodTitle: String(paymentMethodTitle || paymentMethod),
        customerNote: typeof customerNote === 'string' ? customerNote : '',
      });

      recordPlacedCheckoutOrder({
        order,
        customerId: session?.customerId,
        currency: math.currency,
        subtotal: math.subtotal,
        discount: math.discount,
        total: math.total,
        couponCode: math.coupon?.code,
        items: recordedLineItems,
      });

      res.status(201).json({ order });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  // ==========================================
  // WooCommerce Webhook Revalidation
  // ==========================================
  app.post('/api/wc/revalidate', (req: Request, res: Response) => {
    const webhookSecret = (process.env.WC_WEBHOOK_SECRET || '').trim();
    if (webhookSecret) {
      const sig = req.headers['x-wc-webhook-signature'];
      const rawBody = JSON.stringify(req.body || {});
      const expected = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('base64');
      if (typeof sig !== 'string' || sig !== expected) {
        res.status(401).json({ error: 'Invalid webhook signature.' });
        return;
      }
    } else if (req.headers['x-requested-with'] !== 'XMLHttpRequest') {
      res.status(403).json({ error: 'Missing required verification header.' });
      return;
    }
    wcCache.clearAll();
    res.json({ revalidated: true, timestamp: new Date().toISOString() });
  });

  // ==========================================
  // Customer Authentication & Account
  // ==========================================
  const previewCustomers = new Map<number, {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    username: string;
    billing: Record<string, string>;
    shipping: Record<string, string>;
  }>();

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const session = extractSession(req);
    if (!session) {
      res.json({ authenticated: false, user: null });
      return;
    }
    try {
      if (!isWooCommerceConfigured()) {
        const previewUser = previewCustomers.get(session.customerId) || {
          id: session.customerId,
          email: session.email,
          first_name: session.email.split('@')[0],
          last_name: '',
          username: session.email.split('@')[0],
          billing: {},
          shipping: {},
        };
        res.json({
          authenticated: true,
          user: previewUser,
        });
        return;
      }
      const customer = await getCustomerById(session.customerId);
      res.json({ authenticated: true, user: customer });
    } catch {
      res.json({ authenticated: false, user: null });
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const { email, password, firstName, lastName } = req.body || {};
      if (
        typeof email !== 'string' ||
        !email.includes('@') ||
        typeof password !== 'string' ||
        password.length < 8 ||
        typeof firstName !== 'string' ||
        !firstName.trim() ||
        typeof lastName !== 'string' ||
        !lastName.trim()
      ) {
        res.status(400).json({
          error: 'First name, last name, valid email, and password (min 8 chars) are required.',
        });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (!isWooCommerceConfigured()) {
        if (getCustomerCredential(normalizedEmail)) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        const customerId = Math.floor(10000 + Math.random() * 90000);
        const customer = {
          id: customerId,
          email: normalizedEmail,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          username: normalizedEmail.split('@')[0],
          billing: {},
          shipping: {},
        };
        previewCustomers.set(customerId, customer);
        saveCustomerCredential(normalizedEmail, customerId, password);
        const token = signSessionToken({ customerId, email: normalizedEmail });
        setSessionCookie(res, token);
        res.status(201).json({ authenticated: true, user: customer });
        return;
      }

      const existing = await findCustomerByEmail(normalizedEmail);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const customer = await createWooCommerceCustomer({
        email: normalizedEmail,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
      });

      saveCustomerCredential(normalizedEmail, customer.id, password);
      const token = signSessionToken({ customerId: customer.id, email: normalizedEmail });
      setSessionCookie(res, token);

      res.status(201).json({ authenticated: true, user: customer });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();

      if (!isWooCommerceConfigured()) {
        const cred = getCustomerCredential(normalizedEmail);
        if (!cred || !verifyPassword(password, cred.passwordHash)) {
          res.status(401).json({ error: 'Invalid email or password.' });
          return;
        }
        const customer = previewCustomers.get(cred.customerId) || {
          id: cred.customerId,
          email: normalizedEmail,
          first_name: normalizedEmail.split('@')[0],
          last_name: '',
          username: normalizedEmail.split('@')[0],
          billing: {},
          shipping: {},
        };
        const token = signSessionToken({ customerId: cred.customerId, email: normalizedEmail });
        setSessionCookie(res, token);
        res.json({ authenticated: true, user: customer });
        return;
      }

      // 1. Try WordPress JWT Auth plugin if enabled
      const wpJwt = await tryWpJwtLogin(normalizedEmail, password);
      if (wpJwt) {
        const customer = await findCustomerByEmail(wpJwt.user_email || normalizedEmail);
        if (customer) {
          saveCustomerCredential(normalizedEmail, customer.id, password);
          const token = signSessionToken({ customerId: customer.id, email: normalizedEmail });
          setSessionCookie(res, token);
          res.json({ authenticated: true, user: customer });
          return;
        }
      }

      // 2. Verify against server-side scrypt credential store synced with WooCommerce
      const cred = getCustomerCredential(normalizedEmail);
      if (!cred || !verifyPassword(password, cred.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const customer = await getCustomerById(cred.customerId);
      const token = signSessionToken({ customerId: customer.id, email: normalizedEmail });
      setSessionCookie(res, token);
      res.json({ authenticated: true, user: customer });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    try {
      const { email } = req.body || {};
      if (typeof email !== 'string' || !email.includes('@')) {
        res.status(400).json({ error: 'Valid email is required.' });
        return;
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (isWooCommerceConfigured()) {
        const customer = await findCustomerByEmail(normalizedEmail);
        if (customer) {
          const cred = getCustomerCredential(normalizedEmail);
          if (!cred) {
            saveCustomerCredential(normalizedEmail, customer.id, crypto.randomBytes(16).toString('hex'));
          }
          createPasswordResetToken(normalizedEmail);
        }
      } else if (getCustomerCredential(normalizedEmail)) {
        createPasswordResetToken(normalizedEmail);
      }
      res.json({
        message: 'If an account matches that email, password reset instructions have been issued.',
      });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const { email, token, newPassword } = req.body || {};
      if (
        typeof email !== 'string' ||
        typeof token !== 'string' ||
        typeof newPassword !== 'string' ||
        newPassword.length < 8
      ) {
        res.status(400).json({ error: 'Email, reset token, and password (8+ chars) are required.' });
        return;
      }

      const updated = consumePasswordResetToken(email, token, newPassword);
      if (!updated) {
        res.status(400).json({ error: 'Invalid or expired password reset token.' });
        return;
      }

      if (isWooCommerceConfigured()) {
        await updateWooCommerceCustomer(updated.customerId, { password: newPassword });
      }
      res.json({ message: 'Password updated successfully. You may now sign in.' });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res);
    res.json({ authenticated: false });
  });

  app.get('/api/account/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!isWooCommerceConfigured()) {
        const user = previewCustomers.get(req.session!.customerId) || {
          id: req.session!.customerId,
          email: req.session!.email,
          first_name: '',
          last_name: '',
          username: req.session!.email.split('@')[0],
          billing: {},
          shipping: {},
        };
        res.json({ user });
        return;
      }
      const customer = await getCustomerById(req.session!.customerId);
      res.json({ user: customer });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.put('/api/account/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { first_name, last_name, billing, shipping } = req.body || {};
      if (!isWooCommerceConfigured()) {
        const current = previewCustomers.get(req.session!.customerId) || {
          id: req.session!.customerId,
          email: req.session!.email,
          first_name: '',
          last_name: '',
          username: req.session!.email.split('@')[0],
          billing: {},
          shipping: {},
        };
        const updated = {
          ...current,
          first_name: first_name ?? current.first_name,
          last_name: last_name ?? current.last_name,
          billing: billing ?? current.billing,
          shipping: shipping ?? current.shipping,
        };
        previewCustomers.set(req.session!.customerId, updated);
        res.json({ user: updated });
        return;
      }
      const updated = await updateWooCommerceCustomer(req.session!.customerId, {
        first_name,
        last_name,
        billing,
        shipping,
      });
      res.json({ user: updated });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/account/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!isWooCommerceConfigured()) {
        const orders = demoOrdersStore.filter((o) => o.customer_id === req.session!.customerId);
        res.json({ orders });
        return;
      }
      const orders = await getCustomerOrders(req.session!.customerId);
      res.json({ orders });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  app.get('/api/account/orders/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }
      if (!isWooCommerceConfigured()) {
        const order = demoOrdersStore.find((o) => o.id === orderId);
        if (!order) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }
        if (order.customer_id !== req.session!.customerId) {
          res.status(403).json({ error: 'You do not have permission to view this order.' });
          return;
        }
        res.json({ order });
        return;
      }
      const order = await getOrderById(orderId);
      if (order.customer_id !== req.session!.customerId) {
        res.status(403).json({ error: 'You do not have permission to view this order.' });
        return;
      }
      res.json({ order });
    } catch (err) {
      handleWcError(err, res);
    }
  });

  // ==========================================
  // Newsletter Subscription
  // ==========================================
  app.post('/api/newsletter', (req: Request, res: Response) => {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const dataDir = path.resolve(process.cwd(), '.data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const file = path.join(dataDir, 'newsletter.json');
    let list: Array<{ email: string; subscribedAt: string }> = [];
    if (fs.existsSync(file)) {
      try {
        list = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch {
        list = [];
      }
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!list.some((item) => item.email === cleanEmail)) {
      list.push({ email: cleanEmail, subscribedAt: new Date().toISOString() });
      fs.writeFileSync(file, JSON.stringify(list, null, 2));
    }

    res.status(201).json({ subscribed: true, email: cleanEmail });
  });

  // ==========================================
  // SEO: robots.txt and dynamic sitemap.xml
  // ==========================================
  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /account\nDisallow: /checkout\nDisallow: /cart\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const urls: string[] = [
      `${origin}/`,
      `${origin}/shop`,
      `${origin}/wishlist`,
    ];

    try {
      const catalog = await getEffectiveStorefrontCatalog(origin);
      const categories = await getEffectiveCategories(catalog.products);
      for (const cat of categories) {
        urls.push(`${origin}/category/${cat.slug}`);
      }
      for (const prod of catalog.products) {
        urls.push(`${origin}/product/${prod.slug}`);
      }
    } catch {
      // Fallback to core static routes
    }

    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${escapeXml(u)}</loc><changefreq>daily</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // ==========================================
  // Admin Session Authentication
  // ==========================================
  app.get('/api/admin-session', (req: Request, res: Response) => {
    const token = extractAdminBearerToken(req.headers);
    const verified = verifyAdminSessionToken(token);
    res.json({
      authenticated: Boolean(verified),
      expiresAt: verified?.exp || null,
      configured: Boolean((process.env.ADMIN_SECRET_TOKEN || '').trim()),
    });
  });

  app.post('/api/admin-session', (req: Request, res: Response) => {
    const candidate =
      typeof req.body?.token === 'string'
        ? req.body.token
        : typeof req.body?.secret === 'string'
          ? req.body.secret
          : '';
    const check = verifyAdminSecretInput(candidate);
    if (!check.configured) {
      res.status(503).json({ error: check.reason, code: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    if (!check.ok) {
      res.status(401).json({ error: check.reason, code: 'ADMIN_UNAUTHORIZED' });
      return;
    }
    const session = signAdminSessionToken();
    res.json({
      authenticated: true,
      token: session.token,
      sessionToken: session.token,
      expiresAt: session.expiresAt,
    });
  });

  // ==========================================
  // Admin Product Catalog CRUD (Admin Protected)
  // ==========================================
  app.get('/api/admin/products', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const data = await getAdminProductsCatalog(origin);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to load catalog.' });
    }
  });

  app.patch('/api/admin/products/:id', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const productId = Number(req.params.id);
      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Valid numeric product ID is required.' });
        return;
      }
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const updated = await editAdminProduct(productId, req.body || {}, origin);
      res.json({ product: updated });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Product update failed.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const productId = Number(req.params.id);
      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Valid numeric product ID is required.' });
        return;
      }
      const result = await deleteAdminProduct(productId);
      res.json({ deleted: true, ...result });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Product deletion failed.' });
    }
  });

  app.post('/api/admin/catalog/reset', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const data = await resetAdminCatalogToDefaults(origin);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to reset catalog.' });
    }
  });

  app.get('/api/admin/wc-sync', requireAdminAuth, (_req: Request, res: Response) => {
    const snapshot = getWooSyncSnapshot();
    res.json({
      hasSnapshot: Boolean(snapshot),
      syncedAt: snapshot?.syncedAt || null,
      storeUrl: snapshot?.storeUrl || null,
      summary: snapshot?.summary || null,
      categories: snapshot?.categories || [],
      inventory: snapshot?.inventory || [],
    });
  });

  app.post('/api/admin/wc-sync', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const body = (req.body || {}) as { productIds?: number[]; inventoryOnly?: boolean };
      if (body.inventoryOnly || (Array.isArray(body.productIds) && body.productIds.length > 0)) {
        const invResult = await syncWooInventory(body.productIds, origin);
        res.json(invResult);
        return;
      }
      const result = await syncCatalogFromWooCommerce(origin);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'WooCommerce sync failed.' });
    }
  });

  // ==========================================
  // Public Storefront Config & Admin Orders / Social / Settings
  // ==========================================
  app.get('/api/store-config', (_req: Request, res: Response) => {
    res.json(getPublicStoreConfig());
  });

  app.get('/api/admin/orders', requireAdminAuth, async (_req: Request, res: Response) => {
    try {
      const data = await getAdminOrders();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to load orders.' });
    }
  });

  app.post('/api/admin/orders/restore-demo', requireAdminAuth, async (_req: Request, res: Response) => {
    try {
      const data = await restoreSampleDemoOrders();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to restore sample orders.' });
    }
  });

  app.patch('/api/admin/orders/:id', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        res.status(400).json({ error: 'Valid numeric order ID is required.' });
        return;
      }
      const order = await updateAdminOrder(orderId, req.body || {});
      res.json({ order });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Failed to update order.' });
    }
  });

  app.delete('/api/admin/orders/:id', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        res.status(400).json({ error: 'Valid numeric order ID is required.' });
        return;
      }
      const result = await deleteAdminOrder(orderId);
      res.json({ deleted: true, ...result });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Failed to delete order.' });
    }
  });

  app.get('/api/admin/social-links', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ socialConfig: getSocialLinksConfig() });
  });

  app.put('/api/admin/social-links', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const socialConfig = updateSocialLinksConfig(req.body || {});
      res.json({ socialConfig });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Invalid social links configuration.' });
    }
  });

  app.post('/api/admin/social-links/reset', requireAdminAuth, (_req: Request, res: Response) => {
    const socialConfig = resetSocialLinksConfig();
    res.json({ socialConfig });
  });

  app.get('/api/admin/settings', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({
      settings: getStoreSettingsConfig(),
      authMode: {
        provider: 'ADMIN_SECRET_TOKEN',
        serverVerified: true,
        envConfigured: Boolean((process.env.ADMIN_SECRET_TOKEN || '').trim()),
      },
    });
  });

  app.put('/api/admin/settings', requireAdminAuth, (req: Request, res: Response) => {
    try {
      const settings = updateStoreSettingsConfig(req.body || {});
      res.json({
        settings,
        authMode: {
          provider: 'ADMIN_SECRET_TOKEN',
          serverVerified: true,
          envConfigured: Boolean((process.env.ADMIN_SECRET_TOKEN || '').trim()),
        },
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Failed to save settings.' });
    }
  });

  // ==========================================
  // Meta Commerce Catalog Sync & ID Resolution (Admin Protected)
  // ==========================================
  app.post('/api/meta/sync-product', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const result = await syncProductToMetaCatalog(req.body || {}, origin);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Meta catalog sync failed.' });
    }
  });

  app.post('/api/meta/sync-all', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const result = await syncAllCatalogProductsToMeta(req.body || {}, origin);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Meta bulk sync failed.' });
    }
  });

  app.post('/api/meta/import-from-meta', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const body = req.body || {};
      const result = await importProductsFromMeta({
        items: Array.isArray(body.items) ? body.items : undefined,
        catalogId: typeof body.catalogId === 'string' ? body.catalogId : undefined,
        pushToWoo: Boolean(body.pushToWoo),
        origin,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Meta product import failed.' });
    }
  });

  app.post('/api/meta/remove-product', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const result = await removeProductFromMetaCatalog(req.body || {});
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Meta catalog removal failed.' });
    }
  });

  app.post('/api/meta/resolve-ids', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const rawIds = Array.isArray(req.body?.ids)
        ? req.body.ids.map(String)
        : req.body?.id
          ? [String(req.body.id)]
          : [];
      if (rawIds.length === 0) {
        res.status(400).json({ error: 'Provide ids array to resolve.' });
        return;
      }
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const items = await resolveMetaAndStoreIds(rawIds, origin);
      res.json({ resolved: items, items });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'ID resolution failed.' });
    }
  });

  // ==========================================
  // Checkout URL Handoff Resolution & SSR Endpoint
  // ==========================================
  app.get('/api/checkout-resolve', async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const state = await resolveCheckoutQueryState(req.query as Record<string, unknown>, origin);
      res.json(state);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Checkout resolution failed.' });
    }
  });

  app.get('/api/checkout-ssr', async (req: Request, res: Response) => {
    try {
      const origin = getPublicSiteOrigin(
        (req.headers['x-forwarded-host'] as string) || req.headers.host,
        (req.headers['x-forwarded-proto'] as string) || req.protocol
      );
      const html = await renderCheckoutSsrHtml(req.query as Record<string, unknown>, origin);
      res.type('text/html').send(html);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Checkout SSR failed.' });
    }
  });

  // Generic WooCommerce REST v3 / Store API Server-Side Proxy Catch-All
  app.all('/api/wc/*', async (req: Request, res: Response) => {
    const subPath = String(req.params[0] || '');
    if (!isWooCommerceConfigured()) {
      res.status(503).json({
        configured: false,
        error: 'WooCommerce credentials are not configured on the server.',
        requiredEnvVars: ['WOOCOMMERCE_URL', 'WOOCOMMERCE_CONSUMER_KEY', 'WOOCOMMERCE_CONSUMER_SECRET'],
      });
      return;
    }
    try {
      const queryRecord: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(req.query || {})) {
        queryRecord[k] = Array.isArray(v) ? String(v[0]) : typeof v === 'string' ? v : undefined;
      }
      const result = await proxyWooCommerceRequest({
        method: req.method,
        subPath,
        query: queryRecord,
        body: !['GET', 'HEAD'].includes(req.method.toUpperCase()) ? req.body : undefined,
        cartToken: typeof req.headers['cart-token'] === 'string' ? req.headers['cart-token'] : undefined,
      });
      for (const [hk, hv] of Object.entries(result.headers)) {
        res.setHeader(hk, hv);
      }
      res.status(result.status).json(result.data);
    } catch (err) {
      handleWcError(err, res);
    }
  });

  // Error handler for unmatched /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  // ==========================================
  // Vite Dev Middleware or Static Production
  // ==========================================
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(['/checkout', '/checkout/'], async (req: Request, res: Response) => {
      try {
        const origin = getPublicSiteOrigin(
          (req.headers['x-forwarded-host'] as string) || req.headers.host,
          (req.headers['x-forwarded-proto'] as string) || req.protocol
        );
        const html = await renderCheckoutSsrHtml(req.query as Record<string, unknown>, origin);
        res.type('text/html').send(html);
      } catch {
        res.sendFile(path.join(distDir, 'index.html'));
      }
    });
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fifty Dollar Shop server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
