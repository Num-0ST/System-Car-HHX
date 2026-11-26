import { and, count, desc, eq, gte, isNull, lt, sum } from "drizzle-orm";
import Link from "next/link";
import { deleteFuelAction } from "@/app/actions/fuel";
import { SubmitButton } from "@/components/ActionForm";
import { Pager } from "@/components/Pager";
import { Badge, Empty, PageHeader, Photo } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser, STAFF } from "@/lib/auth";
import { dateRange, pageOf, PAGE_SIZE } from "@/lib/filters";
import { fmtDateTime, fmtMoney, fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { vehicleOptions } from "@/lib/options";
import { getSettings } from "@/lib/settings";

const F = schema.fuelLogs;

export default async function FuelPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(STAFF);
  const { t } = await getT();
  const s = await getSettings();
  const sp = await searchParams;
  const { from, to } = dateRange(sp);
  const { page, offset } = pageOf(sp);
  const where = and(
    isNull(F.deletedAt),
    sp.vehicle ? eq(F.vehicleId, Number(sp.vehicle)) : undefined,
    from ? gte(F.filledAt, from) : undefined,
    to ? lt(F.filledAt, to) : undefined,
    sp.anomaly ? eq(F.anomaly, true) : undefined,
  );
  const rows = await db
    .select({ f: F, plate: schema.vehicles.plateNo, driver: schema.drivers.fullName })
    .from(F)
    .innerJoin(schema.vehicles, eq(F.vehicleId, schema.vehicles.id))
    .leftJoin(schema.drivers, eq(F.driverId, schema.drivers.id))
    .where(where)
    .orderBy(desc(F.filledAt))
    .limit(PAGE_SIZE)
    .offset(offset);
  const [tot] = await db
    .select({ n: count(), l: sum(F.liters).mapWith(Number), amt: sum(F.totalAmount).mapWith(Number) })
    .from(F)
    .where(where);
  const vehicles = await vehicleOptions();
  const canAdd = can(user, ["ADMIN", "MANAGER", "ACCOUNTANT"]);
  const isManager = can(user, MANAGERS);

  return (
    <>
      <PageHeader title={t("fuelLog")} actions={canAdd && <Link href={`/fuel/new${sp.vehicle ? `?vehicle=${sp.vehicle}` : ""}`} className="btn-primary">{t("addFuel")}</Link>} />
      <form className="card mb-4 flex flex-wrap items-end gap-3">
        <select name="vehicle" defaultValue={sp.vehicle ?? ""} className="input max-w-44">
          <option value="">{t("vehicle")}: {t("all")}</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>{v.label}</option>
          ))}
        </select>
        <label className="text-sm">{t("from")} <input type="date" name="from" defaultValue={sp.from} className="input" /></label>
        <label className="text-sm">{t("to")} <input type="date" name="to" defaultValue={sp.to} className="input" /></label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="anomaly" value="1" defaultChecked={!!sp.anomaly} /> {t("onlyFlagged")}
        </label>
        <button className="btn">{t("filter")}</button>
      </form>
      <div className="mb-3 text-sm font-medium text-slate-600">
        {t("fuelSummary", { l: fmtNum(tot?.l ?? 0, 2), amt: fmtMoney(tot?.amt ?? 0, s.currency) })}
      </div>
      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? (
          <Empty>{t("noData")}</Empty>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("filledAt")}</th>
                <th>{t("vehicle")}</th>
                <th>{t("driver")}</th>
                <th className="text-right">{t("odometerKm")}</th>
                <th className="text-right">{t("liters")}</th>
                <th className="text-right">{t("pricePerLiter")}</th>
                <th className="text-right">{t("totalAmount")}</th>
                <th>{t("isFullTank")}</th>
                <th className="text-right">{t("kmPerLiter")}</th>
                <th className="text-right">{t("expectedKpl")}</th>
                <th>{t("photo")}</th>
                {isManager && <th></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ f, plate, driver }) => (
                <tr key={f.id} className={f.anomaly ? "bg-red-50" : ""}>
                  <td className="whitespace-nowrap">{fmtDateTime(f.filledAt)}</td>
                  <td className="whitespace-nowrap"><Link href={`/vehicles/${f.vehicleId}`} className="link">{plate}</Link></td>
                  <td>{driver ?? "-"}</td>
                  <td className="text-right tabular-nums">{fmtNum(f.odometerKm)}</td>
                  <td className="text-right tabular-nums">{fmtNum(f.liters, 2)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(f.pricePerLiter, s.currency)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(f.totalAmount, s.currency)}</td>
                  <td>{f.isFullTank ? "✓" : ""}</td>
                  <td className="text-right tabular-nums">
                    {f.kmPerLiter != null ? (
                      <span className={f.anomaly ? "font-bold text-red-600" : ""}>{fmtNum(f.kmPerLiter, 2)}</span>
                    ) : f.isFullTank ? "-" : <span className="text-xs text-slate-400">{t("pending")}</span>}
                    {f.anomaly && <div><Badge tone="red">{t("fuelAnomaly")}</Badge></div>}
                  </td>
                  <td className="text-right tabular-nums text-slate-500">{fmtNum(f.expectedKmPerLiter, 2)}</td>
                  <td>
                    <div className="flex gap-1">
                      <Photo path={f.odometerPhotoPath} className="h-9 w-9" />
                      <Photo path={f.receiptPhotoPath} className="h-9 w-9" />
                    </div>
                  </td>
                  {isManager && (
                    <td>
                      <form action={deleteFuelAction}>
                        <input type="hidden" name="id" value={f.id} />
                        <SubmitButton label={t("delete")} pendingLabel="..." className="text-xs text-red-600 hover:underline" confirm={t("confirmDelete")} />
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pager t={t} base="/fuel" sp={sp} page={page} total={tot?.n ?? 0} />
    </>
  );
}
