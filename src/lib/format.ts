// Display helpers (server & client safe)
const TZ = process.env.APP_TZ || "Asia/Vientiane";

export function fmtNum(n: number | null | undefined, digits = 0) {
  if (n == null || Number.isNaN(n)) return "-";
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const CUR: Record<string, { sym: string; digits: number }> = {
  LAK: { sym: "₭", digits: 0 },
  THB: { sym: "฿", digits: 2 },
  USD: { sym: "$", digits: 2 },
};

export function fmtMoney(n: number | null | undefined, currency = "LAK") {
  if (n == null) return "-";
  const c = CUR[currency] ?? CUR.LAK;
  return `${c.sym}${fmtNum(n, c.digits)}`;
}

function parts(d: Date) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { y: g("year"), m: g("month"), d: g("day"), h: g("hour"), min: g("minute") };
}

export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "-";
  const x = parts(new Date(d));
  return `${x.d}/${x.m}/${x.y} ${x.h}:${x.min}`;
}

export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "-";
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
  }
  const x = parts(new Date(d));
  return `${x.d}/${x.m}/${x.y}`;
}

/** value for <input type="datetime-local"> in app timezone */
export function toDateTimeLocal(d: Date) {
  const x = parts(d);
  return `${x.y}-${x.m}-${x.d}T${x.h}:${x.min}`;
}

/** today's date (YYYY-MM-DD) in app timezone */
export function todayStr(d = new Date()) {
  const x = parts(d);
  return `${x.y}-${x.m}-${x.d}`;
}

/** first instant of current month in app timezone, as Date */
export function monthStart(d = new Date()) {
  const x = parts(d);
  return parseLocalDateTime(`${x.y}-${x.m}-01T00:00`);
}

/** parse "YYYY-MM-DDTHH:mm" as wall-clock time in app timezone */
export function parseLocalDateTime(s: string): Date {
  const asUtc = new Date(s + ":00Z");
  // offset of TZ at that moment
  const x = parts(asUtc);
  const shown = Date.UTC(+x.y, +x.m - 1, +x.d, +x.h, +x.min);
  return new Date(asUtc.getTime() - (shown - asUtc.getTime()));
}
