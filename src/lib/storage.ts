import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");

export const ALLOWED_UPLOADS: Record<string, { ext: string; maxMb: number }> = {
  "image/jpeg": { ext: "jpg", maxMb: 8 },
  "image/png": { ext: "png", maxMb: 8 },
  "image/webp": { ext: "webp", maxMb: 8 },
  "image/gif": { ext: "gif", maxMb: 8 },
  "application/pdf": { ext: "pdf", maxMb: 100 },
};

export const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
};

/** Checks the first bytes of the file so a renamed file can't pass as an image or PDF. */
function matchesSignature(type: string, buf: Buffer): boolean {
  const hex = buf.subarray(0, 12).toString("hex");
  switch (type) {
    case "image/jpeg":
      return hex.startsWith("ffd8ff");
    case "image/png":
      return hex.startsWith("89504e47");
    case "image/gif":
      return hex.startsWith("47494638");
    case "image/webp":
      return hex.startsWith("52494646") && buf.subarray(8, 12).toString() === "WEBP";
    case "application/pdf":
      return buf.subarray(0, 5).toString() === "%PDF-";
    default:
      return false;
  }
}

export async function saveUpload(file: File): Promise<{ url: string; name: string; size: number }> {
  const rule = ALLOWED_UPLOADS[file.type];
  if (!rule) throw new Error("Only JPG, PNG, WEBP, GIF images and PDF files can be uploaded.");
  if (file.size > rule.maxMb * 1024 * 1024) throw new Error(`File is too large (limit ${rule.maxMb} MB).`);

  const buf = Buffer.from(await file.arrayBuffer());
  if (!matchesSignature(file.type, buf)) throw new Error("The file content does not match its type.");

  const now = new Date();
  const sub = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const dir = path.join(UPLOAD_ROOT, sub);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${rule.ext}`;
  await writeFile(path.join(dir, name), buf);
  return { url: `/uploads/${sub}/${name}`, name: file.name, size: file.size };
}
