import "server-only";
import { cookies } from "next/headers";
import { isLang, makeT, type Lang } from "@/i18n/dict";
import { getCurrentUser } from "./auth";

export const LANG_COOKIE = "lang";

export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  const u = await getCurrentUser();
  if (u && isLang(u.lang)) return u.lang;
  return "lo";
}

export async function getT() {
  const lang = await getLang();
  return { t: makeT(lang), lang };
}
