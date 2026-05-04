import { NextResponse } from "next/server";

export const ADMIN_COOKIE = "aurora_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 4;

const getAdminPassword = () => process.env.ADMIN_PASSWORD || "admin123";

export const verifyAdminPassword = (password: string) =>
  password === getAdminPassword();

export const isAuthorizedRequest = (request: Request) => {
  const cookieHeader = request.headers.get("cookie") || "";
  return cookieHeader.includes(`${ADMIN_COOKIE}=1`);
};

export const createAuthResponse = () => {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: "1",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS
  });
  return response;
};

export const attachSessionCookie = (response: NextResponse) => {
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: "1",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS
  });
  return response;
};

export const clearAuthResponse = () => {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });
  return response;
};
