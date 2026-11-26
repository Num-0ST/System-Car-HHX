import { count, desc, isNotNull, isNull } from "drizzle-orm";
import Link from "next/link";
import { resolveAlertAction } from "@/app/actions/alerts";
import { SubmitButton } from "@/components/ActionForm";
import { Pager } from "@/components/Pager";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { alertText } from "@/lib/alerts";
import { pageOf, PAGE_SIZE } from "@/lib/filters";
import { fmtDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n";

export default async function AlertsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const sp = await searchParams;
  const N = schema.notifications;
  const where = sp.checked ? isNotNull(N.resolvedAt) : isNull(N.resolvedAt);
  const { page, offset } = pageOf(sp);
  const rows = await db.select().from(N).where(where).orderBy(desc(N.createdAt)).limit(PAGE_SIZE).offset(offset);
  const [tot] = await db.select({ n: count() }).from(N).where(where);
  return (
    <>
      <PageHeader
        title={t("navAlerts")}
        actions={
          <Link href={sp.checked ? "/alerts" : "/alerts?checked=1"} className="btn">
            {sp.checked ? t("openAlerts") : t("showChecked")}
          </Link>
        }
      />
      <div className="card p-0">
        {rows.length === 0 ? (
          <Empty>✅ {t("noData")}</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div>
                  <Link href={a.link ?? "#"} className="font-medium hover:underline">
                    {a.resolvedAt ? "✔️" : "⚠️"} {alertText(t, a.type, a.params)}
                  </Link>
                  <div className="text-xs text-slate-400">{fmtDateTime(a.createdAt)}</div>
                </div>
                {a.resolvedAt ? (
                  <Badge tone="green">{t("checked")} · {fmtDateTime(a.resolvedAt)}</Badge>
                ) : (
                  <form action={resolveAlertAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <SubmitButton label={t("markChecked")} pendingLabel="..." className="btn" />
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Pager t={t} base="/alerts" sp={sp} page={page} total={tot?.n ?? 0} />
    </>
  );
}
