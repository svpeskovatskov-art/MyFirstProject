import { NextResponse } from "next/server";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import db from "@/lib/db";

export const ADMIN_COOKIE = "aurora_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 4;

export type AdminSession = {
  userId: string;
  username: string;
  exp: number;
};

type AdminUser = {
  id: string;
  username: string;
  password_hash: string;
};

const getSessionSecret = () => process.env.ADMIN_SESSION_SECRET || "dev-admin-session-secret";
const hashPassword = (password: string) => createHash("sha256").update(password).digest("hex");

const shouldUseSecureCookie = (request?: Request) => {
  if (process.env.NODE_ENV !== "production") {
    return false;
  }

  if (!request) {
    return true;
  }

  const host = (request.headers.get("host") || "").toLowerCase();
  const forwardedProto = (request.headers.get("x-forwarded-proto") || "").toLowerCase();
  const isLocalHost =
    host.includes("localhost") || host.startsWith("127.0.0.1") || host.startsWith("::1");

  if (isLocalHost) {
    return false;
  }

  if (forwardedProto && forwardedProto !== "https") {
    return false;
  }

  return true;
};

const readConfiguredUsers = () => {
  const u1 = (process.env.ADMIN_USER_1_USERNAME || "owner").trim();
  const p1 = process.env.ADMIN_USER_1_PASSWORD || process.env.ADMIN_PASSWORD || "admin123";
  const u2 = (process.env.ADMIN_USER_2_USERNAME || "manager").trim();
  const p2 = process.env.ADMIN_USER_2_PASSWORD || "manager123";
  return [
    { username: u1, passwordHash: hashPassword(p1) },
    { username: u2, passwordHash: hashPassword(p2) }
  ];
};

const ensureSeededUsers = () => {
  const configured = readConfiguredUsers();
  const existing = db.prepare("SELECT id, username, password_hash FROM admin_users").all() as AdminUser[];
  const byUsername = new Map(existing.map((row) => [row.username, row]));
  const now = Date.now();

  for (const user of configured) {
    const current = byUsername.get(user.username);
    if (!current) {
      db.prepare(
        `INSERT INTO admin_users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)`
      ).run(randomUUID(), user.username, user.passwordHash, now);
      continue;
    }

    if (current.password_hash !== user.passwordHash) {
      db.prepare("UPDATE admin_users SET password_hash = ? WHERE id = ?").run(
        user.passwordHash,
        current.id
      );
    }
  }
};

const encode = (value: string) => Buffer.from(value, "utf-8").toString("base64url");
const decode = (value: string) => Buffer.from(value, "base64url").toString("utf-8");

const sign = (payload: string) =>
  createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");

const toToken = (session: AdminSession) => {
  const payload = encode(JSON.stringify(session));
  const signature = sign(payload);
  return `${payload}.${signature}`;
};

const fromToken = (token: string): AdminSession | null => {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) {
    return null;
  }
  if (!timingSafeEqual(providedBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const session = JSON.parse(decode(payload)) as AdminSession;
    if (!session.userId || !session.username || !session.exp) {
      return null;
    }
    if (session.exp <= Date.now()) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
};

export const verifyAdminCredentials = (username: string, password: string): AdminSession | null => {
  ensureSeededUsers();
  const normalized = username.trim();
  const row = db
    .prepare("SELECT id, username, password_hash FROM admin_users WHERE username = ? LIMIT 1")
    .get(normalized) as AdminUser | undefined;
  if (!row) return null;

  if (hashPassword(password) !== row.password_hash) {
    return null;
  }

  return {
    userId: row.id,
    username: row.username,
    exp: Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000
  };
};

export const getSessionFromRequest = (request: Request): AdminSession | null => {
  const cookieHeader = request.headers.get("cookie") || "";
  const target = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE}=`));
  if (!target) return null;
  const raw = target.slice(`${ADMIN_COOKIE}=`.length);
  return fromToken(raw);
};

export const createAuthResponse = (session: AdminSession, request?: Request) => {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: toToken(session),
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS
  });
  return response;
};

export const attachSessionCookie = (response: NextResponse, request?: Request) => {
  const existing = request?.headers.get("cookie") || "";
  const target = existing
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE}=`));
  const raw = target?.slice(`${ADMIN_COOKIE}=`.length);
  const session = raw ? fromToken(raw) : null;
  if (!session) {
    return response;
  }

  session.exp = Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000;
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: toToken(session),
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS
  });
  return response;
};

export const clearAuthResponse = (request?: Request) => {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 0
  });
  return response;
};
