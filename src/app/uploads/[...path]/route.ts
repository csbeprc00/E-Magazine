import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { CONTENT_TYPES, UPLOAD_ROOT } from "@/lib/storage";
import { parseRange } from "@/lib/range";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ path: string[] }> };

/**
 * Serves files from UPLOAD_DIR at /uploads/... (covers, article images, page images, PDFs).
 * Files are streamed (never read whole into memory) and byte ranges are supported, so large PDFs
 * can be resumed and opened page by page by the browser's PDF viewer.
 */
async function serve(req: Request, { params }: Ctx, head: boolean) {
  const parts = (await params).path;
  const filePath = path.resolve(UPLOAD_ROOT, ...parts);
  if (!filePath.startsWith(UPLOAD_ROOT + path.sep)) return notFound();

  const ext = path.extname(filePath).slice(1).toLowerCase();
  const type = CONTENT_TYPES[ext];
  if (!type) return notFound();

  let size: number;
  let mtime: Date;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return notFound();
    size = info.size;
    mtime = info.mtime;
  } catch {
    return notFound();
  }

  const etag = `"${size.toString(36)}-${mtime.getTime().toString(36)}"`;
  const base: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    ETag: etag,
    "Last-Modified": mtime.toUTCString(),
    // uploaded file names are random and never reused; page images keep their name but are only
    // re-made by a new split, so they get a shorter lifetime
    "Cache-Control": parts[0] === "issues" ? "public, max-age=86400" : "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
  };
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: base });

  const range = parseRange(req.headers.get("range"), size);
  if (range === "invalid") {
    return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
  }
  const [start, end] = range ?? [0, size - 1];
  const headers: Record<string, string> = { ...base, "Content-Length": String(size === 0 ? 0 : end - start + 1) };
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  const status = range ? 206 : 200;
  if (head || size === 0) return new Response(null, { status, headers });

  const stream = Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream;
  return new Response(stream, { status, headers });
}

function notFound() {
  return new Response("Not found", { status: 404 });
}

export function GET(req: Request, ctx: Ctx) {
  return serve(req, ctx, false);
}

export function HEAD(req: Request, ctx: Ctx) {
  return serve(req, ctx, true);
}
