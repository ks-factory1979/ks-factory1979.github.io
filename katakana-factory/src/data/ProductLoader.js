import { PRODUCT_CATALOG } from './catalog.js';

export function validateProducts(manifest, sizes, expected = PRODUCT_CATALOG.count) {
  const products = manifest?.products;
  if (!Array.isArray(products) || products.length !== expected || new Set(products.map(p => p.id)).size !== expected || new Set(products.map(p => p.label)).size !== expected)
    throw new Error(`正式${expected}語の商品データがそろっていません。`);
  for (const p of products) {
    const bounds = sizes?.[p.id]?.bounds;
    if (!p.id || !p.label || !p.category || !/^assets\/products\/[a-z]+\.png$/.test(p.image) ||
      !Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite) || bounds[0] < 0 || bounds[1] < 0 || bounds[2] > 512 || bounds[3] > 512 || bounds[2] <= bounds[0] || bounds[3] <= bounds[1])
      throw new Error('商品データに不足があります。');
  }
  return { products, sizes };
}

export async function loadProducts() {
  const [manifestResponse, sizesResponse] = await Promise.all([fetch(PRODUCT_CATALOG.manifest), fetch(PRODUCT_CATALOG.sizes)]);
  if (!manifestResponse.ok || !sizesResponse.ok) throw new Error('商品データを読み込めませんでした。ページを開きなおしてください。');
  const manifest = await manifestResponse.json(), sizes = await sizesResponse.json();
  return validateProducts(manifest, sizes);
}
