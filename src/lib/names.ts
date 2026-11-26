import type { Lang } from "@/i18n/dict";

export function typeName(vt: { nameLo: string; nameTh: string; nameEn: string } | null | undefined, lang: Lang) {
  if (!vt) return "-";
  return lang === "th" ? vt.nameTh : lang === "en" ? vt.nameEn : vt.nameLo;
}
