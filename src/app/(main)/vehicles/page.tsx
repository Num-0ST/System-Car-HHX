import { and, asc, eq, ilike, isNull, min } from "drizzle-orm";
import Link from "next/link";
import { ExpiryBadge, statusTone } from "@/components/ExpiryBadge";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser, STAFF } from "@/lib/auth";
import { fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { typeName } from "@/lib/names";

const V = schema.vehicles;

export default async function VehiclesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(STAFF);
  const { t, lang } = await getT();
  const sp = await searchParams;
  const rows = await db
    .select({ v: V, type: schema.vehicleTypes, driver: schema.drivers })
    .from(V)
    .innerJoin(schema.vehicleTypes, eq(V.typeId, schema.vehicleTypes.id))
    .leftJoin(schema.drivers, eq(V.currentDriverId, schema.drivers.id))
    .where(
      and(
        isNull(V.deletedAt),
        sp.q ? ilike(V.plateNo, `%${sp.q}%`) : undefined,
        sp.cat === "HEAVY" || sp.cat === "LIGHT" ? eq(schema.vehicleTypes.category, sp.cat) : undefined,
        sp.status && (schema.vehicleStatusEnum.enumValues as readonly string[]).includes(sp.status)
          ? eq(V.status, sp.status as "ACTIVE")
          : undefined,
      ),
    )
    .orderBy(asc(V.plateNo));

  // nearest document expiry per vehicle
  const docs = await db
    .select({ vehicleId: schema.vehicleDocuments.vehicleId, next: min(schema.vehicleDocuments.expiryDate) })
    .from(schema.vehicleDocuments)
    .where(isNull(schema.vehicleDocuments.deletedAt))
    .groupBy(schema.vehicleDocuments.vehicleId);
  const nextDoc = new Map(docs.map((d) => [d.vehicleId, d.next]));

  return (
    <>
      <PageHeader
        title={t("navVehicles")}
        actions={can(user, MANAGERS) && <Link href="/vehicles/new" className="btn-primary">+ {t("addVehicle")}</Link>}
      />
      <form className="card mb-4 flex flex-wrap items-end gap-3">
        <input name="q" defaultValue={sp.q} placeholder={t("plateNo")} className="input max-w-48" />
        <select name="cat" defaultValue={sp.cat ?? ""} className="input max-w-40">
          <option value="">{t("category")}: {t("all")}</option>
          <option value="HEAVY">{t("cat_HEAVY")}</option>
          <option value="LIGHT">{t("cat_LIGHT")}</option>
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-40">
          <option value="">{t("status")}: {t("all")}</option>
          {schema.vehicleStatusEnum.enumValues.map((s) => (
            <option key={s} value={s}>{t(`vs_${s}`)}</option>
          ))}
        </select>
        <button className="btn">{t("search")}</button>
      </form>
      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? (
          <Empty>{t("noData")}</Empty>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("plateNo")}</th>
                <th>{t("vehicleType")}</th>
                <th>{t("brand")} / {t("model")}</th>
                <th>{t("currentDriver")}</th>
                <th className="text-right">{t("currentOdometer")}</th>
                <th>{t("status")}</th>
                <th>{t("documents")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ v, type, driver }) => (
                <tr key={v.id}>
                  <td>
                    <Link href={`/vehicles/${v.id}`} className="link font-semibold">{v.plateNo}</Link>
                  </td>
                  <td>
                    {typeName(type, lang)} <Badge tone={type.category === "HEAVY" ? "blue" : "gray"}>{t(`cat_${type.category}`)}</Badge>
                  </td>
                  <td>{[v.brand, v.model].filter(Boolean).join(" ") || "-"}</td>
                  <td>{driver?.fullName ?? "-"}</td>
                  <td className="text-right tabular-nums">{fmtNum(v.currentOdometer)}</td>
                  <td><Badge tone={statusTone(v.status)}>{t(`vs_${v.status}`)}</Badge></td>
                  <td><ExpiryBadge date={nextDoc.get(v.id)} t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
