import Link from "next/link";
import type { TFn } from "@/i18n/dict";
import { PAGE_SIZE, withParams } from "@/lib/filters";

export function Pager({ t, base, sp, page, total }: { t: TFn; base: string; sp: Record<string, string | undefined>; page: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-center gap-3 text-sm">
      {page > 1 && <Link className="btn" href={withParams(base, sp, { page: page - 1 })}>← {t("prev")}</Link>}
      <span>
        {t("page")} {page} / {pages}
      </span>
      {page < pages && <Link className="btn" href={withParams(base, sp, { page: page + 1 })}>{t("next")} →</Link>}
    </div>
  );
}
