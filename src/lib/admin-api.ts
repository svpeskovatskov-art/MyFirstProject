import { NextResponse } from "next/server";
import { getSessionFromRequest, type AdminSession } from "@/lib/admin-auth";

export const requireAdminSession = (request: Request): AdminSession | NextResponse => {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Требуется вход в админку." }, { status: 401 });
  }
  return session;
};
