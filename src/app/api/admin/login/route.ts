import { NextResponse } from "next/server";
import { createAuthResponse, verifyAdminCredentials } from "@/lib/admin-auth";

export const runtime = "nodejs";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

type AttemptState = {
  count: number;
  windowStartedAt: number;
  blockedUntil: number;
};

const attempts = new Map<string, AttemptState>();

const getClientKey = (request: Request) => {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  return request.headers.get("x-real-ip") || "unknown";
};

export async function POST(request: Request) {
  const key = getClientKey(request);
  const now = Date.now();
  const current = attempts.get(key);

  if (current && current.blockedUntil > now) {
    const waitSeconds = Math.ceil((current.blockedUntil - now) / 1000);
    return NextResponse.json(
      { error: `Слишком много попыток. Повтори через ${waitSeconds} сек.` },
      { status: 429 }
    );
  }

  const body = (await request.json()) as { username?: string; password?: string };
  const session =
    body.username && body.password ? verifyAdminCredentials(body.username, body.password) : null;
  if (!session) {
    const state = attempts.get(key);
    if (!state || now - state.windowStartedAt > WINDOW_MS) {
      attempts.set(key, { count: 1, windowStartedAt: now, blockedUntil: 0 });
    } else {
      state.count += 1;
      if (state.count >= MAX_ATTEMPTS) {
        state.blockedUntil = now + BLOCK_MS;
      }
      attempts.set(key, state);
    }

    return NextResponse.json({ error: "Неверный пароль." }, { status: 401 });
  }

  attempts.delete(key);
  return createAuthResponse(session, request);
}
