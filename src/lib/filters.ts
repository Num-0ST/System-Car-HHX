import { parseLocalDateTime } from "./format";

/** date range from ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive, app timezone) */
export function dateRange(sp: { from?: string; to?: string }) {
  const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const from = ok(sp.from) ? parseLocalDateTime(sp.from + "T00:00") : null;
  const to = ok(sp.to) ? new Date(parseLocalDateTime(sp.to + "T00:00").getTime() + 86_400_000) : null;
  return { from, to };
}

export const PAGE_SIZE = 50;
export function pageOf(sp: { page?: string }) {
  const p = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  return { page: p, offset: (p - 1) * PAGE_SIZE };
}

export function withParams(base: string, sp: Record<string, string | undefined>, patch: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v != null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
