import { clearAuthResponse } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return clearAuthResponse(request);
}
