import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

// Build-time script that compiles server/demoCatalog.ts in memory/temp and writes ssr-catalog.json
// so Vercel serverless SSR (/api/checkout-ssr.ts) and pre-built functions have full normalized catalog snapshots.
const demoPath = path.resolve(process.cwd(), 'server/demoCatalog.ts');
const distDir = path.resolve(process.cwd(), 'dist');
const dataDir = path.resolve(process.cwd(), '.data');
const tempMjs = path.resolve(process.cwd(), '.data/.tmp-demoCatalog.mjs');

async function main() {
  if (!fs.existsSync(demoPath)) {
    console.warn('[generate-ssr-catalog] server/demoCatalog.ts not found, skipping.');
    return;
  }

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  let catalogData = { products: [], variations: {} };
  try {
    await esbuild.build({
      entryPoints: [demoPath],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: tempMjs,
      logLevel: 'silent',
    });
    const mod = await import(`${pathToFileURL(tempMjs).href}?t=${Date.now()}`);
    const origin = (process.env.SITE_URL || process.env.APP_URL || 'https://fiftydollarshop.com')
      .trim()
      .replace(/\/$/, '');

    const toAbsHttps = (url) => {
      if (!url) return '';
      if (url.startsWith('/')) return `${origin}${url}`;
      if (url.startsWith('http://')) return `https://${url.slice(7)}`;
      return url;
    };

    const products = (mod.DEMO_PRODUCTS || []).map((p) => {
      const vars = (mod.DEMO_VARIATIONS?.[p.id] || []).map((v) => ({
        id: v.id,
        sku: v.sku,
        price: v.price,
        regular_price: v.regular_price,
        stock_status: v.stock_status,
        attributes: v.attributes,
        image_link: toAbsHttps(v.image?.src || p.images?.[0]?.src || ''),
      }));
      const primaryImage = toAbsHttps(p.images?.[0]?.src || vars[0]?.image_link || '');
      const additionalImages = (p.images || [])
        .map((img) => toAbsHttps(img.src))
        .filter((src) => src && src !== primaryImage);

      return {
        id: p.id,
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        type: p.type,
        price: p.price,
        regular_price: p.regular_price,
        stock_status: p.stock_status,
        image_link: primaryImage,
        additional_image_link: additionalImages,
        variations: vars,
      };
    });

    catalogData = { products, variations: mod.DEMO_VARIATIONS || {} };
  } finally {
    if (fs.existsSync(tempMjs)) {
      fs.unlinkSync(tempMjs);
    }
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'build-time-ssr-catalog',
    currencies: ['AUD', 'USD', 'GBP', 'EUR', 'ZAR', 'SLE'],
    defaultCurrency: 'AUD',
    shippingFee: 0,
    productCount: catalogData.products.length,
    products: catalogData.products,
  };

  for (const dir of [distDir, dataDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(path.join(dir, 'ssr-catalog.json'), JSON.stringify(payload, null, 2));
  }

  console.log(
    `[generate-ssr-catalog] Generated ssr-catalog.json (${catalogData.products.length} products)`
  );
}

main().catch((err) => {
  console.error('[generate-ssr-catalog] Failed:', err);
  process.exit(1);
});
