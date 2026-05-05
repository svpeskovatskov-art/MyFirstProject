import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-api";
import { anonymizeOrdersOlderThanDays } from "@/lib/order-repository";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const body = (await request.json().catch(() => ({}))) as { days?: number };
  const days = typeof body.days === "number" && Number.isFinite(body.days) ? Math.floor(body.days) : 180;
  const affected = anonymizeOrdersOlderThanDays(days);

  logAdminAction({
    session: auth,
    action: "order.bulk_anonymize",
    entityType: "order",
    details: { days, affected }
  });

  return NextResponse.json({ ok: true, days, affected });
}
