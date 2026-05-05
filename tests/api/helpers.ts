import { listProducts, updateProduct } from "@/lib/product-repository";

export const ensureTestProduct = (minStock = 10) => {
  const products = listProducts();
  const candidate =
    products
      .slice()
      .sort((a, b) => (b.stockQty || 0) - (a.stockQty || 0))
      .find(Boolean) || products[0];
  if (!candidate) {
    throw new Error("No products available for tests.");
  }

  const currentStock = candidate.stockQty || 0;
  if (currentStock < minStock) {
    const updated = updateProduct(candidate.id, {
      name: candidate.name,
      category: candidate.category,
      description: candidate.description,
      priceRub: candidate.priceRub,
      imageUrl: candidate.imageUrl || null,
      bestseller: Boolean(candidate.bestseller),
      stockQty: minStock
    });
    if (updated) {
      return updated;
    }
  }

  return candidate;
};
