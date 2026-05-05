"use client";

import { useEffect, useMemo, useState } from "react";
import AdminNav from "@/components/admin-nav";
import { formatRub } from "@/lib/products";

const ORDER_STATUSES = ["new", "processing", "completed", "cancelled"] as const;

type AdminOrderItem = {
  id: string;
  productId: string;
  productName: string;
  priceRub: number;
  quantity: number;
  lineTotalRub: number;
};

type AdminOrderHistory = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: number;
};

type AdminOrder = {
  id: string;
  orderNumber: string;
  status: (typeof ORDER_STATUSES)[number];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerComment: string | null;
  consentVersion: string | null;
  consentAt: number | null;
  paymentStatus: "pending" | "succeeded" | "failed" | "cancelled" | null;
  shipment: {
    provider: string;
    trackingNo: string | null;
    status: "pending" | "created" | "in_transit" | "delivered" | "failed" | "cancelled";
  } | null;
  totalRub: number;
  createdAt: number;
  items: AdminOrderItem[];
  history: AdminOrderHistory[];
  audit: Array<{
    id: string;
    action: string;
    adminUsername: string;
    createdAt: number;
  }>;
};

const SHIPMENT_STATUSES = [
  "pending",
  "created",
  "in_transit",
  "delivered",
  "failed",
  "cancelled"
] as const;

const statusLabel: Record<(typeof ORDER_STATUSES)[number], string> = {
  new: "Новый",
  processing: "В обработке",
  completed: "Завершен",
  cancelled: "Отменен"
};

const statusRank: Record<(typeof ORDER_STATUSES)[number], number> = {
  new: 0,
  processing: 1,
  completed: 2,
  cancelled: 3
};

const allowedTransitions: Record<(typeof ORDER_STATUSES)[number], (typeof ORDER_STATUSES)[number][]> = {
  new: ["processing", "cancelled"],
  processing: ["completed", "cancelled"],
  completed: [],
  cancelled: []
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [isOrdersLoading, setIsOrdersLoading] = useState(true);
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState<"all" | (typeof ORDER_STATUSES)[number]>(
    "all"
  );
  const [orderDateSort, setOrderDateSort] = useState<"newest" | "oldest">("newest");
  const [orderStateSort, setOrderStateSort] = useState<"none" | "asc" | "desc">("none");
  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const response = await fetch("/api/admin/orders", { cache: "no-store" });
        if (!response.ok) throw new Error("Не удалось загрузить заказы");
        const data = (await response.json()) as { orders: AdminOrder[] };
        setOrders(data.orders);
        if (data.orders.length > 0) {
          setSelectedOrderId((prev) => prev || data.orders[0].id);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки заказов");
      } finally {
        setIsOrdersLoading(false);
      }
    };
    void loadOrders();
  }, []);

  const updateOrderStatus = async (orderId: string, status: (typeof ORDER_STATUSES)[number]) => {
    setError("");
    setStatusSavingId(orderId);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      if (!response.ok) throw new Error("Не удалось обновить статус заказа");
      const data = (await response.json()) as { order: AdminOrder };
      setOrders((prev) => prev.map((item) => (item.id === data.order.id ? data.order : item)));
      setSelectedOrderId(data.order.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка обновления заказа");
    } finally {
      setStatusSavingId(null);
    }
  };

  const updateShipment = async (
    orderId: string,
    payload: { status?: (typeof SHIPMENT_STATUSES)[number]; action?: "sync" }
  ) => {
    setError("");
    setStatusSavingId(orderId);
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/shipment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error("Не удалось обновить доставку");
      const data = (await response.json()) as { order: AdminOrder };
      setOrders((prev) => prev.map((item) => (item.id === data.order.id ? data.order : item)));
      setSelectedOrderId(data.order.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка обновления доставки");
    } finally {
      setStatusSavingId(null);
    }
  };

  const exportOrderPersonalData = async (orderId: string) => {
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/personal-data`);
      if (!response.ok) throw new Error("Не удалось выгрузить данные заказа.");
      const data = (await response.json()) as { export: unknown };
      const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `order-${orderId}-personal-data.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка экспорта данных");
    }
  };

  const eraseOrderPersonalData = async (orderId: string) => {
    setError("");
    if (!window.confirm("Стереть ПДн по этому заказу? Действие необратимо.")) return;
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/personal-data`, {
        method: "DELETE"
      });
      if (!response.ok) throw new Error("Не удалось удалить ПДн заказа.");
      const data = (await response.json()) as { order: AdminOrder };
      setOrders((prev) => prev.map((item) => (item.id === data.order.id ? data.order : item)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка удаления ПДн");
    }
  };

  const anonymizeOldOrders = async () => {
    setError("");
    const raw = window.prompt("Анонимизировать заказы старше N дней", "180");
    if (!raw) return;
    const days = Number(raw);
    if (!Number.isFinite(days) || days <= 0) {
      setError("N должно быть числом больше 0.");
      return;
    }
    try {
      const response = await fetch("/api/admin/orders/anonymize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: Math.floor(days) })
      });
      if (!response.ok) throw new Error("Не удалось запустить анонимизацию.");
      const reload = await fetch("/api/admin/orders", { cache: "no-store" });
      if (reload.ok) {
        const payload = (await reload.json()) as { orders: AdminOrder[] };
        setOrders(payload.orders);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка анонимизации");
    }
  };

  const ordersTotal = useMemo(
    () => orders.reduce((sum, order) => sum + order.totalRub, 0),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    const filteredByStatus =
      orderStatusFilter === "all"
        ? [...orders]
        : orders.filter((order) => order.status === orderStatusFilter);

    const search = orderSearch.trim().toLowerCase();
    const filtered =
      search.length === 0
        ? filteredByStatus
        : filteredByStatus.filter((order) => {
            return (
              order.orderNumber.toLowerCase().includes(search) ||
              order.customerName.toLowerCase().includes(search) ||
              order.customerPhone.toLowerCase().includes(search) ||
              order.id.toLowerCase().includes(search)
            );
          });

    filtered.sort((a, b) => {
      if (orderStateSort !== "none") {
        const diff = statusRank[a.status] - statusRank[b.status];
        if (diff !== 0) {
          return orderStateSort === "asc" ? diff : -diff;
        }
      }
      return orderDateSort === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
    });
    return filtered;
  }, [orders, orderStatusFilter, orderDateSort, orderStateSort, orderSearch]);

  const selectedOrder =
    visibleOrders.find((order) => order.id === selectedOrderId) || visibleOrders[0] || null;

  return (
    <main className="page container section">
      <AdminNav />
      <section className="adminOrdersSection">
        <h2>Заказы</h2>
        <p>
          Всего: <strong>{orders.length}</strong> | Сумма: <strong>{formatRub(ordersTotal)}</strong>
        </p>
        <button className="button ghost" type="button" onClick={anonymizeOldOrders}>
          Анонимизировать старые заказы
        </button>
        {isOrdersLoading ? <p>Загружаем заказы...</p> : null}
        {error ? <p className="errorText">{error}</p> : null}

        <div className="orderFilters">
          <label className="field compactField">
            <span className="fieldLabel">Поиск заказа</span>
            <input
              placeholder="Номер, имя, телефон, ID"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
            />
          </label>
          <label className="field compactField">
            <span className="fieldLabel">Фильтр по статусу</span>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value as "all" | (typeof ORDER_STATUSES)[number])}
            >
              <option value="all">Все</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusLabel[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="field compactField">
            <span className="fieldLabel">Сортировка по дате</span>
            <select
              value={orderDateSort}
              onChange={(e) => setOrderDateSort(e.target.value as "newest" | "oldest")}
            >
              <option value="newest">Сначала новые</option>
              <option value="oldest">Сначала старые</option>
            </select>
          </label>
          <label className="field compactField">
            <span className="fieldLabel">Сортировка по состоянию</span>
            <select
              value={orderStateSort}
              onChange={(e) => setOrderStateSort(e.target.value as "none" | "asc" | "desc")}
            >
              <option value="none">Без сортировки</option>
              <option value="asc">По прогрессу: новый {"->"} завершен</option>
              <option value="desc">По прогрессу: завершен {"->"} новый</option>
            </select>
          </label>
        </div>

        <div className="ordersWorkspace">
          <div className="ordersListPanel">
            <h3>Список заказов</h3>
            <div className="ordersList">
              {visibleOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className={`orderListItem ${selectedOrder?.id === order.id ? "orderListItemActive" : ""}`}
                  onClick={() => setSelectedOrderId(order.id)}
                >
                  <p className="cardTag">{order.orderNumber}</p>
                  <p>{order.customerName}</p>
                  <p>{new Date(order.createdAt).toLocaleString("ru-RU")}</p>
                  <p>{formatRub(order.totalRub)}</p>
                  <p>{statusLabel[order.status]}</p>
                </button>
              ))}
            </div>
          </div>

          {selectedOrder ? (
            <article className="card orderDetailsCard">
              <p className="cardTag">{selectedOrder.orderNumber}</p>
              <h3>{selectedOrder.customerName}</h3>
              <p>{new Date(selectedOrder.createdAt).toLocaleString("ru-RU")}</p>
              <p>Телефон: {selectedOrder.customerPhone}</p>
              <p>Адрес: {selectedOrder.customerAddress}</p>
              {selectedOrder.customerComment ? <p>Комментарий: {selectedOrder.customerComment}</p> : null}
              <p>Версия согласия ПДн: {selectedOrder.consentVersion || "не зафиксирована"}</p>
              <p>
                Дата согласия:{" "}
                {selectedOrder.consentAt
                  ? new Date(selectedOrder.consentAt).toLocaleString("ru-RU")
                  : "не зафиксирована"}
              </p>
              <p className="price">{formatRub(selectedOrder.totalRub)}</p>
              <p>Оплата: {selectedOrder.paymentStatus || "не создана"}</p>
              <p>
                Доставка:{" "}
                {selectedOrder.shipment
                  ? `${selectedOrder.shipment.status} (${selectedOrder.shipment.provider})`
                  : "не создана"}
              </p>
              {selectedOrder.shipment?.trackingNo ? <p>Трек-номер: {selectedOrder.shipment.trackingNo}</p> : null}
              <p>
                Статус: <strong>{statusLabel[selectedOrder.status]}</strong>
              </p>
              <div className="statusButtons">
                {ORDER_STATUSES.map((status) => (
                  <button
                    key={status}
                    className={`button ghost ${selectedOrder.status === status ? "activeStatus" : ""}`}
                    type="button"
                    disabled={
                      statusSavingId === selectedOrder.id ||
                      (selectedOrder.status !== status &&
                        !allowedTransitions[selectedOrder.status].includes(status))
                    }
                    onClick={() => updateOrderStatus(selectedOrder.id, status)}
                  >
                    {statusLabel[status]}
                  </button>
                ))}
              </div>
              <div className="statusButtons">
                {!selectedOrder.shipment ? (
                  <button
                    className="button ghost"
                    type="button"
                    disabled={statusSavingId === selectedOrder.id}
                    onClick={() => updateShipment(selectedOrder.id, {})}
                  >
                    Создать доставку
                  </button>
                ) : null}
                {selectedOrder.shipment ? (
                  <>
                    <button
                      className="button ghost"
                      type="button"
                      disabled={statusSavingId === selectedOrder.id}
                      onClick={() => updateShipment(selectedOrder.id, { action: "sync" })}
                    >
                      Синхронизировать доставку
                    </button>
                    {SHIPMENT_STATUSES.map((shipmentStatus) => (
                      <button
                        key={shipmentStatus}
                        className={`button ghost ${
                          selectedOrder.shipment?.status === shipmentStatus ? "activeStatus" : ""
                        }`}
                        type="button"
                        disabled={statusSavingId === selectedOrder.id}
                        onClick={() => updateShipment(selectedOrder.id, { status: shipmentStatus })}
                      >
                        {shipmentStatus}
                      </button>
                    ))}
                  </>
                ) : null}
              </div>
              <div className="statusButtons">
                <button
                  className="button ghost"
                  type="button"
                  onClick={() => exportOrderPersonalData(selectedOrder.id)}
                >
                  Экспорт ПДн (JSON)
                </button>
                <button
                  className="button danger"
                  type="button"
                  onClick={() => eraseOrderPersonalData(selectedOrder.id)}
                >
                  Стереть ПДн заказа
                </button>
              </div>
              <div className="orderItemsList">
                {selectedOrder.items.map((item) => (
                  <p key={item.id}>
                    {item.productName} x {item.quantity} = {formatRub(item.lineTotalRub)}
                  </p>
                ))}
              </div>
              <div className="orderHistoryList">
                <h4>История статусов</h4>
                {selectedOrder.history.map((row) => (
                  <p key={row.id}>
                    {new Date(row.createdAt).toLocaleString("ru-RU")} :{" "}
                    {row.fromStatus ? statusLabel[row.fromStatus as (typeof ORDER_STATUSES)[number]] : "создан"} {"->"}{" "}
                    {statusLabel[row.toStatus as (typeof ORDER_STATUSES)[number]]}
                    {row.note ? ` (${row.note})` : ""}
                  </p>
                ))}
              </div>
              <div className="orderHistoryList">
                <h4>Аудит админки</h4>
                {selectedOrder.audit.length === 0 ? <p>Записей пока нет.</p> : null}
                {selectedOrder.audit.map((row) => (
                  <p key={row.id}>
                    {new Date(row.createdAt).toLocaleString("ru-RU")} : {row.adminUsername} — {row.action}
                  </p>
                ))}
              </div>
            </article>
          ) : null}
        </div>
      </section>
    </main>
  );
}
