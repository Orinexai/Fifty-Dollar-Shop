import fs from 'node:fs';
import path from 'node:path';

export interface MetaCatalogMapEntry {
  metaCatalogItemId?: string;
  retailerId: string;
  itemGroupId: string;
  productId: number;
  variationId?: number;
  sku: string;
  slug: string;
  name: string;
  image_link: string;
  additional_image_link: string[];
  source: 'native' | 'woocommerce' | 'meta';
  syncedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const META_MAP_FILE = path.join(DATA_DIR, 'meta-catalog-map.json');
const memoryMetaMap = new Map<string, MetaCatalogMapEntry>();

export function loadMetaMap(): Record<string, MetaCatalogMapEntry> {
  try {
    if (fs.existsSync(META_MAP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(META_MAP_FILE, 'utf8')) as Record<
        string,
        MetaCatalogMapEntry
      >;
      for (const [k, v] of Object.entries(parsed)) {
        memoryMetaMap.set(k, v);
      }
      return parsed;
    }
  } catch {
    // Ignore read issues in read-only serverless filesystems
  }
  return Object.fromEntries(memoryMetaMap.entries());
}

export function saveMetaMapEntries(entries: MetaCatalogMapEntry[]): void {
  const existing = loadMetaMap();
  for (const entry of entries) {
    existing[entry.retailerId] = entry;
    memoryMetaMap.set(entry.retailerId, entry);
    if (entry.metaCatalogItemId) {
      existing[`meta:${entry.metaCatalogItemId}`] = entry;
      memoryMetaMap.set(`meta:${entry.metaCatalogItemId}`, entry);
    }
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(META_MAP_FILE, JSON.stringify(existing, null, 2));
  } catch {
    // Serverless runtime may have read-only fs; in-memory still holds state
  }
}

export function removeMetaMapEntries(retailerIds: string[]): void {
  const existing = loadMetaMap();
  const ridSet = new Set(retailerIds);
  for (const [key, entry] of Object.entries(existing)) {
    if (ridSet.has(key) || ridSet.has(entry.retailerId)) {
      delete existing[key];
      memoryMetaMap.delete(key);
    }
  }
  try {
    if (fs.existsSync(META_MAP_FILE)) {
      fs.writeFileSync(META_MAP_FILE, JSON.stringify(existing, null, 2));
    }
  } catch {
    // ignore
  }
}

export function getMetaCredentials(): { accessToken: string; catalogId: string } {
  const accessToken = (process.env.META_ACCESS_TOKEN || '').trim();
  const catalogId = (process.env.META_CATALOG_ID || '').trim();
  return { accessToken, catalogId };
}
