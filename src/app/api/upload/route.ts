import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-api";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const getExtension = (mimeType: string) => {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return null;
};

export async function POST(request: Request) {
  const auth = requireAdminSession(request);
  if (auth instanceof NextResponse) {
    return auth;
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Файл не передан." }, { status: 400 });
  }

  const ext = getExtension(file.type);
  if (!ext) {
    return NextResponse.json(
      { error: "Поддерживаются только JPG, PNG, WEBP." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Максимальный размер 5MB." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });

  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const filepath = path.join(uploadsDir, filename);
  await fs.writeFile(filepath, bytes);
  logAdminAction({
    session: auth,
    action: "upload.image",
    entityType: "asset",
    entityId: filename
  });

  return NextResponse.json({ url: `/uploads/${filename}` });
}
