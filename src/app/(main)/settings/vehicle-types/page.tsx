import { asc, isNull } from "drizzle-orm";
import Link from "next/link";
import { saveVehicleTypeAction } from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { SettingsTabs } from "@/components/SettingsTabs";
import { Badge, Field, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { typeName } from "@/lib/names";

export default async function VehicleTypesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireUser(MANAGERS);
  const { t, lang } = await getT();
  const rows = await db.select().from(schema.vehicleTypes).where(isNull(schema.vehicleTypes.deletedAt)).orderBy(asc(schema.vehicleTypes.id));
  const editId = Number((await searchParams).edit) || null;
  const e = rows.find((r) => r.id === editId);
  const n = (x: number | null | undefined) => (x == null ? "" : String(x));
  return (
    <>
      <PageHeader title={t("navSettings")} />
      <SettingsTabs t={t} active="/settings/vehicle-types" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card overflow-x-auto p-0 lg:col-span-2">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("code")}</th>
                <th>{t("name")}</th>
                <th>{t("category")}</th>
                <th className="text-right">{t("wheels")}</th>
                <th className="text-right">{t("kplLoaded")}</th>
                <th className="text-right">{t("kplEmpty")}</th>
                <th className="text-right">{t("maxLoad")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono">{r.code}</td>
                  <td>{typeName(r, lang)}</td>
                  <td><Badge tone={r.category === "HEAVY" ? "blue" : "gray"}>{t(`cat_${r.category}`)}</Badge></td>
                  <td className="text-right">{r.wheels ?? "-"}</td>
                  <td className="text-right">{fmtNum(r.defaultKplLoaded, 2)}</td>
                  <td className="text-right">{fmtNum(r.defaultKplEmpty, 2)}</td>
                  <td className="text-right">{fmtNum(r.defaultMaxLoadTon, 1)}</td>
                  <td><Link className="link" href={`?edit=${r.id}`}>{t("edit")}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ActionForm key={e?.id ?? "new"} action={saveVehicleTypeAction.bind(null, e?.id ?? null)} className="card space-y-3">
          <h2 className="h2">{e ? t("edit") : t("add")}</h2>
          <Field label={t("code")} required><input name="code" className="input uppercase" defaultValue={e?.code} required /></Field>
          <Field label={t("nameLo")} required><input name="nameLo" className="input" defaultValue={e?.nameLo} required /></Field>
          <Field label={t("nameTh")}><input name="nameTh" className="input" defaultValue={e?.nameTh} /></Field>
          <Field label={t("nameEn")}><input name="nameEn" className="input" defaultValue={e?.nameEn} /></Field>
          <Field label={t("category")} required>
            <select name="category" className="input" defaultValue={e?.category ?? "HEAVY"}>
              <option value="HEAVY">{t("cat_HEAVY")}</option>
              <option value="LIGHT">{t("cat_LIGHT")}</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("wheels")}><input name="wheels" type="number" className="input" defaultValue={n(e?.wheels)} /></Field>
            <Field label={t("maxLoad")}><input name="defaultMaxLoadTon" type="number" step="0.01" className="input" defaultValue={n(e?.defaultMaxLoadTon)} /></Field>
            <Field label={t("kplLoaded")}><input name="defaultKplLoaded" type="number" step="0.01" className="input" defaultValue={n(e?.defaultKplLoaded)} /></Field>
            <Field label={t("kplEmpty")}><input name="defaultKplEmpty" type="number" step="0.01" className="input" defaultValue={n(e?.defaultKplEmpty)} /></Field>
          </div>
          <div className="flex gap-2">
            <SubmitButton label={t("save")} pendingLabel={t("saving")} />
            {e && <Link href="/settings/vehicle-types" className="btn">{t("cancel")}</Link>}
          </div>
        </ActionForm>
      </div>
    </>
  );
}
