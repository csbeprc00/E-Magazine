import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Downloads a file from an outside https:// link (Google Drive PDFs, cover pictures) with limits:
 * - only https, standard port;
 * - never to this server or the internal network (blocks loopback, private, link-local and
 *   cloud-metadata addresses), checked again after every redirect;
 * - a size limit and a time limit, so a huge or slow file cannot exhaust memory or hang a job.
 */
export async function safeFetchBytes(url: string, opts: { maxBytes: number; timeoutMs: number }): Promise<Uint8Array> {
  let current = url;
  const deadline = AbortSignal.timeout(opts.timeoutMs);
  for (let hop = 0; hop < 5; hop++) {
    await assertPublicHttps(current);
    const res = await fetch(current, { redirect: "manual", signal: deadline });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      current = new URL(res.headers.get("location")!, current).toString();
      continue;
    }
    if (!res.ok) throw new Error(`Could not download the file (HTTP ${res.status}).`);
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > opts.maxBytes) throw new Error(`The file is too large (limit ${Math.round(opts.maxBytes / 1048576)} MB).`);
    return await readLimited(res, opts.maxBytes);
  }
  throw new Error("Too many redirects.");
}

async function readLimited(res: Response, maxBytes: number) {
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`The file is too large (limit ${Math.round(maxBytes / 1048576)} MB).`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

export async function assertPublicHttps(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("Invalid link.");
  }
  if (u.protocol !== "https:") throw new Error("Only https:// links are allowed.");
  if (u.port && u.port !== "443") throw new Error("Links to non-standard ports are not allowed.");
  if (u.username || u.password) throw new Error("Links with a user name or password are not allowed.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  if (!addrs.length || addrs.some(isPrivateAddress)) throw new Error("Links to internal or private addresses are not allowed.");
}

export function isPrivateAddress(ip: string): boolean {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const s = ip.toLowerCase();
  return s === "::" || s === "::1" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe8") || s.startsWith("fe9") || s.startsWith("fea") || s.startsWith("feb");
}
