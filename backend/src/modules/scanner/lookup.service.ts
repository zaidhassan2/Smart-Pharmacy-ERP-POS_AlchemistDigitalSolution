import { z } from "zod";

/**
 * External product-identification providers.
 *
 * Provider-adapter architecture: each provider implements `lookup(gtin)` and
 * returns normalised product fields. Providers are tried in order; the first
 * hit wins. All calls are server-side, timeouts are enforced, results are
 * cached briefly, and lookups are rate-limited per caller.
 *
 * IMPORTANT: providers only return fields the source actually reports. Missing
 * data stays missing — nothing is invented.
 */

export interface ExternalProduct {
  gtin: string;
  name?: string | undefined;
  genericName?: string | undefined;
  brand?: string | undefined;
  strength?: string | undefined;
  dosageForm?: string | undefined;
  activeIngredient?: string | undefined;
  manufacturer?: string | undefined;
  packSize?: string | undefined;
  description?: string | undefined;
  imageUrl?: string | undefined;
  registrationNumber?: string | undefined;
}

export interface ProductLookupHit {
  provider: string;
  product: ExternalProduct;
}

export interface ProductLookupProvider {
  name: string;
  lookup(gtin: string): Promise<ExternalProduct | null>;
}

const FETCH_TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Rate limiting (in-memory sliding window; sufficient for a single instance)
// ---------------------------------------------------------------------------

const hits = new Map<string, number[]>();

export function consumeLookupQuota(key: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const list = (hits.get(key) ?? []).filter((t) => t > windowStart);
  if (list.length >= RATE_LIMIT_MAX) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}

// ---------------------------------------------------------------------------
// Result cache
// ---------------------------------------------------------------------------

const cache = new Map<string, { hit: ProductLookupHit | null; expiresAt: number }>();

function cacheGet(gtin: string): ProductLookupHit | null | undefined {
  const entry = cache.get(gtin);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cache.delete(gtin);
    return undefined;
  }
  return entry.hit;
}

function cacheSet(gtin: string, hit: ProductLookupHit | null): void {
  cache.set(gtin, {
    hit,
    expiresAt: Date.now() + (hit ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS),
  });
  if (cache.size > 5_000) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

// ---------------------------------------------------------------------------
// Open Food Facts / Open Beauty Facts adapters
// ---------------------------------------------------------------------------

const obfProductSchema = z.object({
  code: z.string().optional(),
  product_name: z.string().nullish(),
  generic_name: z.string().nullish(),
  brands: z.string().nullish(),
  ingredients_text: z.string().nullish(),
  quantity: z.string().nullish(),
  image_url: z.string().nullish(),
  image_front_url: z.string().nullish(),
});

const obfResponseSchema = z.object({
  status: z.number(),
  product: obfProductSchema.nullish(),
});

function mapObfProduct(provider: string, gtin: string, data: z.infer<typeof obfProductSchema>): ExternalProduct {
  const product: ExternalProduct = { gtin };
  const name = data.product_name?.trim();
  if (name) product.name = name;
  const generic = data.generic_name?.trim();
  if (generic) product.genericName = generic;
  const brands = data.brands?.split(",").map((b) => b.trim()).filter(Boolean);
  if (brands?.length) product.brand = brands[0];
  const ingredients = data.ingredients_text?.trim();
  if (ingredients) product.activeIngredient = ingredients.slice(0, 500);
  const quantity = data.quantity?.trim();
  if (quantity) product.packSize = quantity;
  const image = data.image_front_url ?? data.image_url;
  if (image?.startsWith("https://")) product.imageUrl = image;
  return product;
}

function createObfProvider(name: string, baseUrl: string): ProductLookupProvider {
  return {
    name,
    async lookup(gtin) {
      const url = `${baseUrl}/api/v2/product/${encodeURIComponent(gtin)}.json?fields=product_name,generic_name,brands,ingredients_text,quantity,image_url,image_front_url`;
      const response = await fetch(url, {
        headers: { "user-agent": "MediFlow-ERP/1.0 (pharmacy inventory; contact: admin)" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!response.ok) return null;
      const parsed = obfResponseSchema.safeParse(await response.json());
      if (!parsed.success || parsed.data.status !== 1 || !parsed.data.product) return null;
      const product = mapObfProduct(name, gtin, parsed.data.product);
      // Require at least a name or generic name to count as an identification.
      if (!product.name && !product.genericName) return null;
      return product;
    },
  };
}

const PROVIDERS: ProductLookupProvider[] = [
  createObfProvider("openfoodfacts", "https://world.openfoodfacts.org"),
  createObfProvider("openbeautyfacts", "https://world.openbeautyfacts.org"),
];

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Look up a GTIN across configured external providers.
 * Returns the first hit, or null when nothing is found / lookup is unavailable.
 * Never throws — provider failures degrade to null.
 */
export async function lookupExternalProduct(gtin: string): Promise<ProductLookupHit | null> {
  const cached = cacheGet(gtin);
  if (cached !== undefined) return cached;

  for (const provider of PROVIDERS) {
    try {
      const product = await provider.lookup(gtin);
      if (product) {
        const hit: ProductLookupHit = { provider: provider.name, product };
        cacheSet(gtin, hit);
        return hit;
      }
    } catch {
      // Provider unreachable/misconfigured — try the next one.
    }
  }
  cacheSet(gtin, null);
  return null;
}
