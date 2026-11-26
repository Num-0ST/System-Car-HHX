import { asc, isNull } from "drizzle-orm";
import Link from "next/link";
import { deleteMasterAction, saveRouteAction } from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { SettingsTabs } from "@/components/SettingsTabs";
import { Field, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";

export default async function RoutesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const rows = await db.select().from(schema.routes).where(isNull(schema.routes.deletedAt)).orderBy(asc(schema.routes.name));
  const editId = Number((await searchParams).edit) || null;
  const e = rows.find((r) => r.id === editId);
  return (
    <>
      <PageHeader title={t("navSettings")} />
      <SettingsTabs t={t} active="/settings/routes" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card overflow-x-auto p-0 lg:col-span-2">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("name")}</th>
                <th>{t("origin")}</th>
                <th>{t("destination")}</th>
                <th className="text-right">{t("outboundKm")}</th>
                <th className="text-right">{t("returnKm")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{r.name}</td>
                  <td>{r.origin}</td>
                  <td>{r.destination}</td>
                  <td className="text-right">{fmtNum(r.outboundDistanceKm)}</td>
                  <td className="text-right">{fmtNum(r.returnDistanceKm)}</td>
                  <td className="flex gap-3">
                    <Link className="link" href={`?edit=${r.id}`}>{t("edit")}</Link>
                    <form action={deleteMasterAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="kind" value="route" />
                      <SubmitButton label={t("delete")} pendingLabel="..." className="text-red-600 hover:underline" confirm={t("confirmDelete")} />
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ActionForm key={e?.id ?? "new"} action={saveRouteAction.bind(null, e?.id ?? null)} className="card space-y-3">
          <h2 className="h2">{e ? t("edit") : t("add")}</h2>
          <Field label={t("origin")} required><input name="origin" className="input" defaultValue={e?.origin} required /></Field>
          <Field label={t("destination")} required><input name="destination" className="input" defaultValue={e?.destination} required /></Field>
          <Field label={t("name")}><input name="name" className="input" defaultValue={e?.name} /></Field>
          <Field label={t("outboundDistance")} required><input name="outboundDistanceKm" type="number" className="input" defaultValue={e?.outboundDistanceKm} required /></Field>
          <Field label={t("returnDistance")}><input name="returnDistanceKm" type="number" className="input" defaultValue={e?.returnDistanceKm} /></Field>
          <div className="flex gap-2">
            <SubmitButton label={t("save")} pendingLabel={t("saving")} />
            {e && <Link href="/settings/routes" className="btn">{t("cancel")}</Link>}
          </div>
        </ActionForm>
      </div>
    </>
  );
}
