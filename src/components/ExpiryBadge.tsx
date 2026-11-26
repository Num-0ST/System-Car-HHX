import type { TFn } from "@/i18n/dict";
import { daysUntil } from "@/lib/calc";
import { todayStr } from "@/lib/format";
import { Badge } from "./ui";

export function ExpiryBadge({ date, t, warnDays = 30 }: { date: string | null | undefined; t: TFn; warnDays?: number }) {
  if (!date) return null;
  const n = daysUntil(date, new Date(todayStr() + "T00:00:00"));
  if (n < 0) return <Badge tone="red">{t("expired", { n: -n })}</Badge>;
  if (n <= warnDays) return <Badge tone="yellow">{t("expiresIn", { n })}</Badge>;
  return <Badge tone="green">{t("expiresIn", { n })}</Badge>;
}

export const statusTone = (s: string) =>
  (({ ACTIVE: "green", IN_REPAIR: "red", IDLE: "yellow", SOLD: "gray" }) as const)[s as "ACTIVE"] ?? "gray";

export const tripTone = (s: string) =>
  (({ STARTED: "blue", ARRIVED: "yellow", COMPLETED: "green", CANCELLED: "gray" }) as const)[s as "STARTED"] ?? "gray";
