"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ADMIN_PUBLIC_PATH = process.env.NEXT_PUBLIC_ADMIN_PATH || "/dashboard-ax7p9";

export default function AdminNav() {
  const pathname = usePathname();

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = `${ADMIN_PUBLIC_PATH}/login`;
  };

  return (
    <div className="adminTop">
      <h1>Админка</h1>
      <div className="adminActions">
        <Link
          className={`button ghost ${pathname?.includes("/admin/catalog") ? "activeStatus" : ""}`}
          href="/admin/catalog"
        >
          Каталог
        </Link>
        <Link
          className={`button ghost ${pathname?.includes("/admin/orders") ? "activeStatus" : ""}`}
          href="/admin/orders"
        >
          Заказы
        </Link>
        <Link className="button ghost" href="/">
          На главную
        </Link>
        <button className="button ghost" type="button" onClick={logout}>
          Выйти
        </button>
      </div>
    </div>
  );
}
