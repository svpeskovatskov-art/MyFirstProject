"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

const ADMIN_PUBLIC_PATH = process.env.NEXT_PUBLIC_ADMIN_PATH || "/dashboard-ax7p9";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      if (!response.ok) {
        throw new Error("Неверный пароль.");
      }

      router.push(ADMIN_PUBLIC_PATH);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка входа");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="page container section">
      <div className="loginCard">
        <h1>Вход в админку</h1>
        <p>Введите пароль администратора.</p>
        {error ? <p className="errorText">{error}</p> : null}
        <form className="adminForm" onSubmit={onSubmit}>
          <label className="field">
            <span className="fieldLabel">Логин</span>
            <input value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label className="field">
            <span className="fieldLabel">Пароль</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="fieldHint">Используйте пароль выбранного admin-пользователя.</span>
          </label>
          <button className="button primary" type="submit" disabled={isLoading}>
            {isLoading ? "Проверяем..." : "Войти"}
          </button>
        </form>
      </div>
    </main>
  );
}
