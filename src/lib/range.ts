/** Parses a single "bytes=a-b" range. Multiple ranges are answered with the whole file. */
export function parseRange(header: string | null, size: number): [number, number] | null | "invalid" {
  if (!header || !header.startsWith("bytes=") || header.includes(",")) return null;
  const m = header.slice(6).trim().match(/^(\d*)-(\d*)$/);
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start: number;
  let end: number;
  if (m[1] === "") {
    const suffix = Number(m[2]);
    if (suffix === 0) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || end < start) return "invalid";
  return [start, end];
}
