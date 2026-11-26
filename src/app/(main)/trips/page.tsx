import { and, count, desc, eq, gte, isNull, lt, or, sum } from "drizzle-orm";
import Link from "next/link";
import { tripTone } from "@/components/ExpiryBadge";
import { Pager } from "@/components/Pager";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser, STAFF } from "@/lib/auth";
import { dateRange, pageOf, PAGE_SIZE } from "@/lib/filters";
import { fmtDateTime, fmtMoney, fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { driverOptions, vehicleOptions } from "@/lib/options";
import { getSettings } from "@/lib/settings";

const T = schema.trips;

export default async function TripsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser(STAFF);
  const { t } = await getT();
  const s = await getSettings();
  const sp = await searchParams;
  const { from, to } = dateRange(sp);
  const { page, offset } = pageOf(sp);
  const where = and(
    isNull(T.deletedAt),
    sp.vehicle ? eq(T.vehicleId, Number(sp.vehicle)) : undefined,
    sp.driver ? eq(T.driverId, Number(sp.driver)) : undefined,
    sp.status && (schema.tripStatusEnum.enumValues as readonly string[]).includes(sp.status) ? eq(T.status, sp.status as "STARTED") : undefined,
    from ? gte(T.startedAt, from) : undefined,
    to ? lt(T.startedAt, to) : undefined,
    sp.flag ? or(eq(T.flagGap, true), eq(T.flagOutboundDistance, true), eq(T.flagReturnDistance, true)) : undefined,
  );
  const rows = await db
    .select({ tr: T, plate: schema.vehicles.plateNo, driver: schema.drivers.fullName })
    .from(T)
    .innerJoin(schema.vehicles, eq(T.vehicleId, schema.vehicles.id))
    .leftJoin(schema.drivers, eq(T.driverId, schema.drivers.id))
    .where(where)
    .orderBy(desc(T.startedAt))
    .limit(PAGE_SIZE)
    .offset(offset);
  const [tot] = await db
    .select({
      n: count(),
      out: sum(T.outboundKm).mapWith(Number),
      ret: sum(T.returnKm).mapWith(Number),
      km: sum(T.totalKm).mapWith(Number),
      rev: sum(T.revenue).mapWith(Number),
    })
    .from(T)
    .where(where);

  return (
    <>
      <PageHeader title={t("navTrips")} actions={can(user, MANAGERS) && <Link href="/trips/new" className="btn-primary">+ {t("newTrip")}</Link>} />
      <form className="card mb-4 flex flex-wrap items-end gap-3">
        <select name="vehicle" defaultValue={sp.vehicle ?? ""} className="input max-w-40">
          <option value="">{t("vehicle")}: {t("all")}</option>
          {(await vehicleOptions()).map((v) => (
            <option key={v.id} value={v.id}>{v.label}</option>
          ))}
        </select>
        <select name="driver" defaultValue={sp.driver ?? ""} className="input max-w-44">
          <option value="">{t("driver")}: {t("all")}</option>
          {(await driverOptions()).map((d) => (
            <option key={d.id} value={d.id}>{d.label}</option>
          ))}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-44">
          <option value="">{t("status")}: {t("all")}</option>
          {schema.tripStatusEnum.enumValues.map((st) => (
            <option key={st} value={st}>{t(`ts_${st}`)}</option>
          ))}
        </select>
        <label className="text-sm">{t("from")} <input type="date" name="from" defaultValue={sp.from} className="input" /></label>
        <label className="text-sm">{t("to")} <input type="date" name="to" defaultValue={sp.to} className="input" /></label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="flag" value="1" defaultChecked={!!sp.flag} /> {t("onlyFlagged")}
        </label>
        <button className="btn">{t("filter")}</button>
      </form>
      <div className="mb-3 flex flex-wrap gap-4 text-sm font-medium text-slate-600">
        <span>{t("tripCount")}: {fmtNum(tot?.n)}</span>
        <span>{t("outboundKm")}: {fmtNum(tot?.out ?? 0)} {t("km")}</span>
        <span>{t("returnKm")}: {fmtNum(tot?.ret ?? 0)} {t("km")}</span>
        <span>{t("totalKm")}: {fmtNum(tot?.km ?? 0)} {t("km")}</span>
        <span>{t("revenue")}: {fmtMoney(tot?.rev ?? 0, s.currency)}</span>
      </div>
      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? (
          <Empty>{t("noData")}</Empty>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("tripNo")}</th>
                <th>{t("startedAt")}</th>
                <th>{t("vehicle")}</th>
                <th>{t("driver")}</th>
                <th>{t("origin")} → {t("destination")}</th>
                <th className="text-right">{t("outboundKm")}</th>
                <th className="text-right">{t("returnKm")}</th>
                <th className="text-right">{t("total")}</th>
                <th className="text-right">{t("revenue")}</th>
                <th>{t("status")}</th>
                <th>{t("flags")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ tr, plate, driver }) => (
                <tr key={tr.id}>
                  <td><Link href={`/trips/${tr.id}`} className="link font-semibold">{tr.tripNo}</Link></td>
                  <td className="whitespace-nowrap">{fmtDateTime(tr.startedAt)}</td>
                  <td className="whitespace-nowrap">{plate}</td>
                  <td>{driver ?? "-"}</td>
                  <td>{tr.origin ?? "-"} → {tr.destination ?? "-"}</td>
                  <td className="text-right tabular-nums">{fmtNum(tr.outboundKm)}{tr.outboundKm != null && <span className="ml-1 text-xs text-slate-400">{tr.outboundLoaded ? "📦" : "∅"}</span>}</td>
                  <td className="text-right tabular-nums">{fmtNum(tr.returnKm)}{tr.returnKm != null && <span className="ml-1 text-xs text-slate-400">{tr.returnLoaded ? "📦" : "∅"}</span>}</td>
                  <td className="text-right font-semibold tabular-nums">{fmtNum(tr.totalKm)}</td>
                  <td className="text-right tabular-nums">{fmtMoney(tr.revenue, s.currency)}</td>
                  <td><Badge tone={tripTone(tr.status)}>{t(`ts_${tr.status}`)}</Badge></td>
                  <td className="space-x-1">
                    {tr.flagGap && <Badge tone="red">{t("flagGap", { km: tr.gapKm })}</Badge>}
                    {tr.flagOutboundDistance && <Badge tone="red">{t("flagOutbound")}</Badge>}
                    {tr.flagReturnDistance && <Badge tone="red">{t("flagReturn")}</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pager t={t} base="/trips" sp={sp} page={page} total={tot?.n ?? 0} />
      <p className="mt-2 text-xs text-slate-400">📦 {t("loaded")} · ∅ {t("empty")}</p>
    </>
  );
}
