import "server-only";
import { makeT, type TFn } from "@/i18n/dict";
import { getT } from "./i18n";
import { UploadError } from "./upload";

export type ActionState = { error?: string; ok?: string } | null;

import { FormError } from "./errors";
export { FormError };

const PG_UNIQUE = "23505";

function tParams(t: TFn, p?: Record<string, string | number>) {
  if (!p) return p;
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "string" && v.startsWith("@") ? t(v.slice(1)) : v]));
}

/** Runs an action body, turning validation/DB errors into a translated message for the form. */
export async function handle(fn: (t: TFn) => Promise<ActionState | void>, uniqueField = "@code"): Promise<ActionState> {
  const { t } = await getT();
  try {
    return (await fn(t)) ?? { ok: t("saved") };
  } catch (e: unknown) {
    if (e instanceof FormError) return { error: t(e.key, tParams(t, e.params)) };
    if (e instanceof UploadError) return { error: t("photoInvalid") };
    const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
    if (code === PG_UNIQUE) return { error: t("duplicate", tParams(t, { field: uniqueField })) };
    throw e;
  }
}

export const isOk = (s: ActionState) => !!s && !s.error;

// ---- field readers ----
export function str(fd: FormData, name: string): string | null {
  const v = fd.get(name);
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s === "" ? null : s;
}

export function reqStr(fd: FormData, name: string, labelKey: string): string {
  const s = str(fd, name);
  if (!s) throw new FormError("required", { field: "@" + labelKey });
  return s;
}

export function num(fd: FormData, name: string, labelKey: string): number | null {
  const s = str(fd, name);
  if (s == null) return null;
  const n = Number(s.replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 0) throw new FormError("invalidNumber", { field: "@" + labelKey });
  return n;
}

export function reqNum(fd: FormData, name: string, labelKey: string): number {
  const n = num(fd, name, labelKey);
  if (n == null) throw new FormError("required", { field: "@" + labelKey });
  return n;
}

export function int(fd: FormData, name: string, labelKey: string): number | null {
  const n = num(fd, name, labelKey);
  if (n != null && !Number.isInteger(n)) throw new FormError("invalidNumber", { field: "@" + labelKey });
  return n;
}

export function reqInt(fd: FormData, name: string, labelKey: string): number {
  const n = int(fd, name, labelKey);
  if (n == null) throw new FormError("required", { field: "@" + labelKey });
  return n;
}

export function bool(fd: FormData, name: string) {
  const v = fd.get(name);
  return v === "on" || v === "true" || v === "1";
}

export function idParam(fd: FormData, name: string): number | null {
  const s = str(fd, name);
  if (!s) return null;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

export const enOnly = makeT("en");
