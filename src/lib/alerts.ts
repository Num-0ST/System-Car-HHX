import type { TFn } from "@/i18n/dict";
import { fmtNum } from "./format";

export function alertText(t: TFn, type: string, params: Record<string, string | number>) {
  const p = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === "number" ? fmtNum(v, Number.isInteger(v) ? 0 : 2) : v]));
  return t(`alert_${type}`, p);
}
