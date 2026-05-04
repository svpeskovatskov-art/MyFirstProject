import db from "@/lib/db";
import { Product, initialProducts } from "@/lib/products";

type ProductRow = {
  id: string;
  name: string;
  category: string;
  description: string;
  price_rub: number;
  image_url: string | null;
  bestseller: number;
};

const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  name: row.name,
  category: row.category,
  description: row.description,
  priceRub: row.price_rub,
  imageUrl: row.image_url,
  bestseller: Boolean(row.bestseller)
});

export const ensureSeedProducts = () => {
  const row = db.prepare("SELECT COUNT(*) as count FROM products").get() as {
    count: number;
  };

  if (row.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO products (id, name, category, description, price_rub, image_url, bestseller, created_at)
    VALUES (@id, @name, @category, @description, @priceRub, @imageUrl, @bestseller, @createdAt)
  `);

  const now = Date.now();
  const tx = db.transaction((products: Product[]) => {
    for (const [index, product] of products.entries()) {
      insert.run({
        id: product.id,
        name: product.name,
        category: product.category,
        description: product.description,
        priceRub: product.priceRub,
        imageUrl: product.imageUrl ?? null,
        bestseller: product.bestseller ? 1 : 0,
        createdAt: now + index
      });
    }
  });

  tx(initialProducts);
};

export const listProducts = (): Product[] => {
  ensureSeedProducts();

  const rows = db
    .prepare(
      "SELECT id, name, category, description, price_rub, image_url, bestseller FROM products ORDER BY created_at DESC"
    )
    .all() as ProductRow[];

  return rows.map(toProduct);
};

export const createProduct = (input: Omit<Product, "id">): Product => {
  const id = `${Date.now()}-${input.name.toLowerCase().replaceAll(" ", "-")}`;
  const createdAt = Date.now();

  db.prepare(
    `
    INSERT INTO products (id, name, category, description, price_rub, image_url, bestseller, created_at)
    VALUES (@id, @name, @category, @description, @priceRub, @imageUrl, @bestseller, @createdAt)
  `
  ).run({
    id,
    name: input.name,
    category: input.category,
    description: input.description,
    priceRub: input.priceRub,
    imageUrl: input.imageUrl ?? null,
    bestseller: input.bestseller ? 1 : 0,
    createdAt
  });

  return {
    id,
    ...input
  };
};

export const deleteProduct = (id: string): boolean => {
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(id);
  return result.changes > 0;
};

export const updateProduct = (
  id: string,
  input: Omit<Product, "id">
): Product | null => {
  const result = db
    .prepare(
      `
      UPDATE products
      SET name = @name,
          category = @category,
          description = @description,
          price_rub = @priceRub,
          image_url = @imageUrl,
          bestseller = @bestseller
      WHERE id = @id
    `
    )
    .run({
      id,
      name: input.name,
      category: input.category,
      description: input.description,
      priceRub: input.priceRub,
      imageUrl: input.imageUrl ?? null,
      bestseller: input.bestseller ? 1 : 0
    });

  if (result.changes === 0) return null;

  const row = db
    .prepare(
      "SELECT id, name, category, description, price_rub, image_url, bestseller FROM products WHERE id = ?"
    )
    .get(id) as ProductRow | undefined;

  return row ? toProduct(row) : null;
};

export const setBestseller = (
  id: string,
  bestseller: boolean
): Product | null => {
  const result = db
    .prepare("UPDATE products SET bestseller = ? WHERE id = ?")
    .run(bestseller ? 1 : 0, id);

  if (result.changes === 0) return null;

  const row = db
    .prepare(
      "SELECT id, name, category, description, price_rub, image_url, bestseller FROM products WHERE id = ?"
    )
    .get(id) as ProductRow | undefined;

  return row ? toProduct(row) : null;
};
