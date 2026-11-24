/**
 * The visitor's IP address, as reported by the reverse proxy (Nginx) in front of the app.
 *
 * Nginx must set `proxy_set_header X-Real-IP $remote_addr;` — that header is replaced by Nginx on
 * every request, so a visitor cannot fake it. X-Forwarded-For is only used as a fallback, and then
 * its LAST entry (the one added by our own proxy), because everything before it is sent by the
 * visitor and can be anything. Without a proxy in front, the app cannot see the real address at all,
 * which is why the deployment guide requires one.
 */
export function clientIp(h: Headers): string {
  const real = h.get("x-real-ip")?.trim();
  if (real && isIp(real)) return real;
  const fwd = h.get("x-forwarded-for");
  if (fwd) {
    const last = fwd.split(",").map((s) => s.trim()).filter(Boolean).pop();
    if (last && isIp(last)) return last;
  }
  return "unknown";
}

function isIp(v: string) {
  return v.length <= 45 && (/^\d{1,3}(\.\d{1,3}){3}$/.test(v) || /^[0-9a-f:.]+$/i.test(v));
}
