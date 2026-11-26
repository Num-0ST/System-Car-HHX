import { and, count, desc, eq } from "drizzle-orm";
import { Pager } from "@/components/Pager";
import { Empty, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { pageOf, PAGE_SIZE } from "@/lib/filters";
import { fmtDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n";

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const sp = await searchParams;
  const A = schema.auditLogs;
  const { page, offset } = pageOf(sp);
  const where = and(sp.entity ? eq(A.entity, sp.entity) : undefined, sp.action ? eq(A.action, sp.action) : undefined);
  const rows = await db.query.auditLogs.findMany({ where, with: { user: true }, orderBy: desc(A.createdAt), limit: PAGE_SIZE, offset });
  const [tot] = await db.select({ n: count() }).from(A).where(where);
  const entities = await db.selectDistinct({ e: A.entity }).from(A);
  return (
    <>
      <PageHeader title={t("navAudit")} />
      <form className="card mb-4 flex flex-wrap gap-3">
        <select name="entity" defaultValue={sp.entity ?? ""} className="input max-w-48">
          <option value="">{t("entity")}: {t("all")}</option>
          {entities.map(({ e }) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
        <select name="action" defaultValue={sp.action ?? ""} className="input max-w-40">
          <option value="">{t("action")}: {t("all")}</option>
          {["CREATE", "UPDATE", "DELETE", "LOGIN"].map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <button className="btn">{t("filter")}</button>
      </form>
      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? (
          <Empty>{t("noData")}</Empty>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("time")}</th>
                <th>{t("user")}</th>
                <th>{t("action")}</th>
                <th>{t("entity")}</th>
                <th>{t("reason")}</th>
                <th>{t("changes")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                  <td>{r.user?.fullName ?? "-"}</td>
                  <td>{r.action}</td>
                  <td className="whitespace-nowrap">{r.entity} #{r.entityId}</td>
                  <td>{r.reason ?? ""}</td>
                  <td className="max-w-xl">
                    {r.action === "UPDATE" ? (
                      <code className="block text-xs break-all">
                        {JSON.stringify(r.before)} → {JSON.stringify(r.after)}
                      </code>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pager t={t} base="/audit" sp={sp} page={page} total={tot?.n ?? 0} />
    </>
  );
}
