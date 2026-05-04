import db from "@/lib/db";
import { randomUUID } from "node:crypto";
import { formatOrderNumber } from "@/lib/order-number";

type CheckoutCustomer = {
  name: string;
  phone: string;
  address: string;
  comment?: string | null;
};

type CheckoutRequestItem = {
  productId: string;
  quantity: number;
};

type ProductRow = {
  id: string;
  name: string;
  price_rub: number;
};

type OrderRow = {
  id: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_comment: string | null;
  total_rub: number;
  idempotency_key: string | null;
  created_at: number;
};

type OrderItemRow = {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  price_rub: number;
  quantity: number;
  line_total_rub: number;
};

export type OrderItem = {
  id: string;
  productId: string;
  productName: string;
  priceRub: number;
  quantity: number;
  lineTotalRub: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  status: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerComment: string | null;
  totalRub: number;
  idempotencyKey: string | null;
  createdAt: number;
  items: OrderItem[];
};

export const ORDER_STATUSES = ["new", "processing", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const isOrderStatus = (value: string): value is OrderStatus => {
  return (ORDER_STATUSES as readonly string[]).includes(value);
};

const mapOrder = (orderRow: OrderRow, itemRows: OrderItemRow[]): Order => ({
  id: orderRow.id,
  orderNumber: formatOrderNumber(orderRow.id, orderRow.created_at),
  status: orderRow.status,
  customerName: orderRow.customer_name,
  customerPhone: orderRow.customer_phone,
  customerAddress: orderRow.customer_address,
  customerComment: orderRow.customer_comment,
  totalRub: orderRow.total_rub,
  idempotencyKey: orderRow.idempotency_key,
  createdAt: orderRow.created_at,
  items: itemRows.map((item) => ({
    id: item.id,
    productId: item.product_id,
    productName: item.product_name,
    priceRub: item.price_rub,
    quantity: item.quantity,
    lineTotalRub: item.line_total_rub
  }))
});

export const findOrderByIdempotencyKey = (idempotencyKey: string) => {
  const orderRow = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, created_at
      FROM orders
      WHERE idempotency_key = ?
      LIMIT 1
    `
    )
    .get(idempotencyKey) as OrderRow | undefined;

  if (!orderRow) return null;

  const itemRows = db
    .prepare(
      `
      SELECT id, order_id, product_id, product_name, price_rub, quantity, line_total_rub
      FROM order_items
      WHERE order_id = ?
      ORDER BY created_at ASC
    `
    )
    .all(orderRow.id) as OrderItemRow[];

  return mapOrder(orderRow, itemRows);
};

export const listOrders = (limit = 50) => {
  const orderRows = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, created_at
      FROM orders
      ORDER BY created_at DESC
      LIMIT ?
    `
    )
    .all(limit) as OrderRow[];

  const itemRows = db
    .prepare(
      `
      SELECT id, order_id, product_id, product_name, price_rub, quantity, line_total_rub
      FROM order_items
      ORDER BY created_at ASC
    `
    )
    .all() as OrderItemRow[];

  const itemsByOrderId = new Map<string, OrderItemRow[]>();
  for (const item of itemRows) {
    const current = itemsByOrderId.get(item.order_id) || [];
    current.push(item);
    itemsByOrderId.set(item.order_id, current);
  }

  return orderRows.map((row) => mapOrder(row, itemsByOrderId.get(row.id) || []));
};

export const updateOrderStatus = (id: string, status: string) => {
  if (!isOrderStatus(status)) {
    throw new Error("Невалидный статус заказа.");
  }

  const result = db
    .prepare(
      `
      UPDATE orders
      SET status = @status
      WHERE id = @id
    `
    )
    .run({ id, status });

  if (result.changes === 0) {
    return null;
  }

  const orderRow = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, created_at
      FROM orders
      WHERE id = ?
      LIMIT 1
    `
    )
    .get(id) as OrderRow | undefined;

  if (!orderRow) return null;

  const itemRows = db
    .prepare(
      `
      SELECT id, order_id, product_id, product_name, price_rub, quantity, line_total_rub
      FROM order_items
      WHERE order_id = ?
      ORDER BY created_at ASC
    `
    )
    .all(orderRow.id) as OrderItemRow[];

  return mapOrder(orderRow, itemRows);
};

export const createOrder = (input: {
  customer: CheckoutCustomer;
  items: CheckoutRequestItem[];
  idempotencyKey?: string | null;
}) => {
  const normalizedItems = input.items
    .filter((item) => item.quantity > 0)
    .map((item) => ({
      productId: item.productId,
      quantity: Math.min(Math.max(Math.floor(item.quantity), 1), 99)
    }));

  if (normalizedItems.length === 0) {
    throw new Error("Корзина пуста.");
  }

  const ids = normalizedItems.map((item) => item.productId);
  const placeholders = ids.map(() => "?").join(", ");
  const products = db
    .prepare(`SELECT id, name, price_rub FROM products WHERE id IN (${placeholders})`)
    .all(...ids) as ProductRow[];

  if (products.length !== ids.length) {
    throw new Error("Некоторые товары недоступны.");
  }

  const productMap = new Map(products.map((product) => [product.id, product]));
  const now = Date.now();
  const orderId = randomUUID();
  const itemInsert = db.prepare(`
    INSERT INTO order_items (id, order_id, product_id, product_name, price_rub, quantity, line_total_rub, created_at)
    VALUES (@id, @orderId, @productId, @productName, @priceRub, @quantity, @lineTotalRub, @createdAt)
  `);
  const orderInsert = db.prepare(`
    INSERT INTO orders (id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, created_at)
    VALUES (@id, @status, @customerName, @customerPhone, @customerAddress, @customerComment, @totalRub, @idempotencyKey, @createdAt)
  `);

  const result = db.transaction(() => {
    let totalRub = 0;
    const orderItems: OrderItem[] = [];

    for (const item of normalizedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new Error("Некоторые товары недоступны.");
      }

      const lineTotalRub = product.price_rub * item.quantity;
      totalRub += lineTotalRub;

      const orderItem: OrderItem = {
        id: randomUUID(),
        productId: product.id,
        productName: product.name,
        priceRub: product.price_rub,
        quantity: item.quantity,
        lineTotalRub
      };

      orderItems.push(orderItem);
    }

    orderInsert.run({
      id: orderId,
      status: "new",
      customerName: input.customer.name,
      customerPhone: input.customer.phone,
      customerAddress: input.customer.address,
      customerComment: input.customer.comment || null,
      totalRub,
      idempotencyKey: input.idempotencyKey || null,
      createdAt: now
    });

    for (const orderItem of orderItems) {
      itemInsert.run({
        id: orderItem.id,
        orderId,
        productId: orderItem.productId,
        productName: orderItem.productName,
        priceRub: orderItem.priceRub,
        quantity: orderItem.quantity,
        lineTotalRub: orderItem.lineTotalRub,
        createdAt: now
      });
    }

    return {
      id: orderId,
      orderNumber: formatOrderNumber(orderId, now),
      status: "new",
      customerName: input.customer.name,
      customerPhone: input.customer.phone,
      customerAddress: input.customer.address,
      customerComment: input.customer.comment || null,
      totalRub,
      idempotencyKey: input.idempotencyKey || null,
      createdAt: now,
      items: orderItems
    } satisfies Order;
  });

  return result();
};
