import db from "@/lib/db";
import { randomUUID } from "node:crypto";
import { formatOrderNumber } from "@/lib/order-number";
import { listAuditByOrderId } from "@/lib/admin-audit";
import { findLatestPaymentByOrderId, listLatestPaymentsByOrderIds } from "@/lib/payment-repository";
import { findShipmentByOrderId } from "@/lib/shipment-repository";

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

type ProductRow = { id: string; name: string; price_rub: number; stock_qty: number };

type OrderRow = {
  id: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  customer_comment: string | null;
  total_rub: number;
  idempotency_key: string | null;
  consent_version: string | null;
  consent_at: number | null;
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

type OrderHistoryRow = {
  id: string;
  order_id: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: number;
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
  consentVersion: string | null;
  consentAt: number | null;
  createdAt: number;
  items: OrderItem[];
  history: OrderStatusHistoryItem[];
  audit: Array<{
    id: string;
    action: string;
    adminUsername: string;
    createdAt: number;
  }>;
  paymentStatus: "pending" | "succeeded" | "failed" | "cancelled" | null;
  shipment: {
    provider: string;
    trackingNo: string | null;
    status: "pending" | "created" | "in_transit" | "delivered" | "failed" | "cancelled";
  } | null;
};

export const ORDER_STATUSES = ["new", "processing", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderStatusHistoryItem = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: number;
};

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  new: ["processing", "cancelled"],
  processing: ["completed", "cancelled"],
  completed: [],
  cancelled: []
};

const isOrderStatus = (value: string): value is OrderStatus => {
  return (ORDER_STATUSES as readonly string[]).includes(value);
};

const mapOrder = (
  orderRow: OrderRow,
  itemRows: OrderItemRow[],
  historyRows: OrderHistoryRow[],
  paymentStatus?: "pending" | "succeeded" | "failed" | "cancelled" | null
): Order => ({
  id: orderRow.id,
  orderNumber: formatOrderNumber(orderRow.id, orderRow.created_at),
  status: orderRow.status,
  customerName: orderRow.customer_name,
  customerPhone: orderRow.customer_phone,
  customerAddress: orderRow.customer_address,
  customerComment: orderRow.customer_comment,
  totalRub: orderRow.total_rub,
  idempotencyKey: orderRow.idempotency_key,
  consentVersion: orderRow.consent_version,
  consentAt: orderRow.consent_at,
  createdAt: orderRow.created_at,
  items: itemRows.map((item) => ({
    id: item.id,
    productId: item.product_id,
    productName: item.product_name,
    priceRub: item.price_rub,
    quantity: item.quantity,
    lineTotalRub: item.line_total_rub
  })),
  history: historyRows.map((history) => ({
    id: history.id,
    fromStatus: history.from_status,
    toStatus: history.to_status,
    note: history.note,
    createdAt: history.created_at
  })),
  audit: listAuditByOrderId(orderRow.id).map((row) => ({
    id: row.id,
    action: row.action,
    adminUsername: row.admin_username,
    createdAt: row.created_at
  })),
  paymentStatus: paymentStatus ?? findLatestPaymentByOrderId(orderRow.id)?.status ?? null
  ,
  shipment: (() => {
    const shipment = findShipmentByOrderId(orderRow.id);
    if (!shipment) return null;
    return {
      provider: shipment.provider,
      trackingNo: shipment.trackingNo,
      status: shipment.status
    };
  })()
});

const listOrderHistoryRows = (orderId: string) =>
  db
    .prepare(
      `
      SELECT id, order_id, from_status, to_status, note, created_at
      FROM order_status_history
      WHERE order_id = ?
      ORDER BY created_at ASC
    `
    )
    .all(orderId) as OrderHistoryRow[];

export const findOrderByIdempotencyKey = (idempotencyKey: string) => {
  const orderRow = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, consent_version, consent_at, created_at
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

  const historyRows = listOrderHistoryRows(orderRow.id);
  return mapOrder(orderRow, itemRows, historyRows);
};

export const findOrderById = (id: string) => {
  const orderRow = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, consent_version, consent_at, created_at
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
  const historyRows = listOrderHistoryRows(orderRow.id);
  return mapOrder(orderRow, itemRows, historyRows);
};

export const listOrders = (limit = 50) => {
  const orderRows = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, consent_version, consent_at, created_at
      FROM orders
      ORDER BY created_at DESC
      LIMIT ?
    `
    )
    .all(limit) as OrderRow[];

  const orderIds = orderRows.map((row) => row.id);
  const latestPaymentsByOrderId = listLatestPaymentsByOrderIds(orderIds);
  const itemRows =
    orderIds.length === 0
      ? []
      : (db
          .prepare(
            `
      SELECT id, order_id, product_id, product_name, price_rub, quantity, line_total_rub
      FROM order_items
      WHERE order_id IN (${orderIds.map(() => "?").join(", ")})
      ORDER BY created_at ASC
    `
          )
          .all(...orderIds) as OrderItemRow[]);

  const itemsByOrderId = new Map<string, OrderItemRow[]>();
  for (const item of itemRows) {
    const current = itemsByOrderId.get(item.order_id) || [];
    current.push(item);
    itemsByOrderId.set(item.order_id, current);
  }

  return orderRows.map((row) => {
    const historyRows = listOrderHistoryRows(row.id);
    return mapOrder(
      row,
      itemsByOrderId.get(row.id) || [],
      historyRows,
      latestPaymentsByOrderId.get(row.id)?.status ?? null
    );
  });
};

export const updateOrderStatus = (id: string, status: string) => {
  if (!isOrderStatus(status)) {
    throw new Error("Невалидный статус заказа.");
  }

  const orderRow = db
    .prepare(
      `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, consent_version, consent_at, created_at
      FROM orders
      WHERE id = ?
      LIMIT 1
    `
    )
    .get(id) as OrderRow | undefined;

  if (!orderRow) return null;
  const currentStatus = orderRow.status as OrderStatus;
  if (!isOrderStatus(currentStatus)) {
    throw new Error("Текущий статус заказа некорректен.");
  }

  if (currentStatus === status) {
    const sameHistory = listOrderHistoryRows(orderRow.id);
    const sameItems = db
      .prepare(
        `
      SELECT id, order_id, product_id, product_name, price_rub, quantity, line_total_rub
      FROM order_items
      WHERE order_id = ?
      ORDER BY created_at ASC
    `
      )
      .all(orderRow.id) as OrderItemRow[];
    return mapOrder(orderRow, sameItems, sameHistory);
  }

  if (!allowedTransitions[currentStatus].includes(status)) {
    throw new Error("Недопустимый переход статуса.");
  }

  const now = Date.now();
  const tx = db.transaction(() => {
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

    db.prepare(
      `
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, created_at)
      VALUES (@id, @orderId, @fromStatus, @toStatus, @note, @createdAt)
    `
    ).run({
      id: randomUUID(),
      orderId: id,
      fromStatus: currentStatus,
      toStatus: status,
      note: "Статус обновлен в админке",
      createdAt: now
    });

    const updatedOrder = db
      .prepare(
        `
      SELECT id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, consent_version, consent_at, created_at
      FROM orders
      WHERE id = ?
      LIMIT 1
    `
      )
      .get(id) as OrderRow | undefined;

    return updatedOrder || null;
  });

  const updatedRow = tx();
  if (!updatedRow) return null;

  const itemRows = db
    .prepare(
      `
      SELECT id, order_id, product_id, product_name, price_rub, quantity, line_total_rub
      FROM order_items
      WHERE order_id = ?
      ORDER BY created_at ASC
    `
    )
    .all(updatedRow.id) as OrderItemRow[];
  const historyRows = listOrderHistoryRows(updatedRow.id);
  return mapOrder(updatedRow, itemRows, historyRows);
};

export const createOrder = (input: {
  customer: CheckoutCustomer;
  items: CheckoutRequestItem[];
  idempotencyKey?: string | null;
  consent: {
    version: string;
    acceptedAt: number;
  };
}) => {
  const normalizedItems = input.items
    .filter((item) => item.quantity > 0)
    .map((item) => ({
      productId: item.productId,
      quantity: Math.min(Math.max(Math.floor(item.quantity), 1), 99)
    }));
  const mergedByProductId = new Map<string, number>();
  for (const item of normalizedItems) {
    mergedByProductId.set(item.productId, (mergedByProductId.get(item.productId) || 0) + item.quantity);
  }
  const dedupedItems = Array.from(mergedByProductId.entries()).map(([productId, quantity]) => ({
    productId,
    quantity: Math.min(quantity, 99)
  }));

  if (dedupedItems.length === 0) {
    throw new Error("Корзина пуста.");
  }

  const ids = dedupedItems.map((item) => item.productId);
  const placeholders = ids.map(() => "?").join(", ");
  const products = db
    .prepare(`SELECT id, name, price_rub, stock_qty FROM products WHERE id IN (${placeholders})`)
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
    INSERT INTO orders (id, status, customer_name, customer_phone, customer_address, customer_comment, total_rub, idempotency_key, consent_version, consent_at, created_at)
    VALUES (@id, @status, @customerName, @customerPhone, @customerAddress, @customerComment, @totalRub, @idempotencyKey, @consentVersion, @consentAt, @createdAt)
  `);

  const result = db.transaction(() => {
    let totalRub = 0;
    const orderItems: OrderItem[] = [];

    for (const item of dedupedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new Error("Некоторые товары недоступны.");
      }
      if (product.stock_qty < item.quantity) {
        throw new Error(`Недостаточно остатка для товара «${product.name}».`);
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

    for (const item of dedupedItems) {
      const updateResult = db
        .prepare(
          `
          UPDATE products
          SET stock_qty = stock_qty - @quantity
          WHERE id = @productId AND stock_qty >= @quantity
        `
        )
        .run({ productId: item.productId, quantity: item.quantity });
      if (updateResult.changes === 0) {
        throw new Error("Остаток изменился. Проверь корзину и попробуй снова.");
      }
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
      consentVersion: input.consent.version,
      consentAt: input.consent.acceptedAt,
      createdAt: now
    });

    const initialHistoryId = randomUUID();
    db.prepare(
      `
      INSERT INTO order_status_history (id, order_id, from_status, to_status, note, created_at)
      VALUES (@id, @orderId, @fromStatus, @toStatus, @note, @createdAt)
    `
    ).run({
      id: initialHistoryId,
      orderId,
      fromStatus: null,
      toStatus: "new",
      note: "Заказ создан клиентом",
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
      consentVersion: input.consent.version,
      consentAt: input.consent.acceptedAt,
      createdAt: now,
      items: orderItems,
      history: [
        {
          id: initialHistoryId,
          fromStatus: null,
          toStatus: "new",
          note: "Заказ создан клиентом",
          createdAt: now
        }
      ],
      audit: []
      ,
      paymentStatus: null,
      shipment: null
    } satisfies Order;
  });

  return result();
};

export const getAllowedStatusTransitions = (status: OrderStatus): OrderStatus[] => {
  return allowedTransitions[status];
};

export const anonymizeOrderPersonalData = (id: string) => {
  const result = db
    .prepare(
      `
      UPDATE orders
      SET customer_name = 'ANONYMIZED',
          customer_phone = '',
          customer_address = '',
          customer_comment = NULL
      WHERE id = @id
    `
    )
    .run({ id });
  if (result.changes === 0) return null;
  return findOrderById(id);
};

export const anonymizeOrdersOlderThanDays = (days: number) => {
  const cutoff = Date.now() - Math.max(days, 1) * 24 * 60 * 60 * 1000;
  const result = db
    .prepare(
      `
      UPDATE orders
      SET customer_name = 'ANONYMIZED',
          customer_phone = '',
          customer_address = '',
          customer_comment = NULL
      WHERE created_at < @cutoff
        AND (customer_phone != '' OR customer_address != '' OR customer_name != 'ANONYMIZED')
    `
    )
    .run({ cutoff });
  return result.changes;
};
