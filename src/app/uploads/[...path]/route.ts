import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPES, UPLOAD_ROOT } from "@/lib/storage";

export const runtime = "nodejs";

// Serves files from UPLOAD_DIR at /uploads/... (covers, article images, PDFs)
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const filePath = path.resolve(UPLOAD_ROOT, ...parts);
  if (!filePath.startsWith(UPLOAD_ROOT + path.sep)) return new Response("Not found", { status: 404 });

  const ext = path.extname(filePath).slice(1).toLowerCase();
  const type = CONTENT_TYPES[ext];
  if (!type) return new Response("Not found", { status: 404 });

  try {
    const info = await stat(filePath);
    if (!info.isFile()) return new Response("Not found", { status: 404 });
    const data = await readFile(filePath);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Content-Length": String(info.size),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
