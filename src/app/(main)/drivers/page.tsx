import { and, asc, count, eq, isNull, sum } from "drizzle-orm";
import Link from "next/link";
import { ExpiryBadge } from "@/components/ExpiryBadge";
import { Badge, Empty, PageHeader, Photo } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser, STAFF } from "@/lib/auth";
import { fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";

export default async function DriversPage() {
  const user = await requireUser(STAFF);
  const { t } = await getT();
  const D = schema.drivers;
  const T = schema.trips;
  const F = schema.fuelLogs;
  const drivers = await db.query.drivers.findMany({
    where: isNull(D.deletedAt),
    orderBy: [asc(D.active), asc(D.fullName)],
    with: { user: true, vehicles: true },
  });
  const tripStats = await db
    .select({ driverId: T.driverId, n: count(), km: sum(T.totalKm).mapWith(Number) })
    .from(T)
    .where(and(isNull(T.deletedAt), eq(T.status, "COMPLETED")))
    .groupBy(T.driverId);
  // avg km/L = Σkm / Σliters over computed full-tank intervals is not stored per driver; use mean of computed values
  const fuelStats = await db
    .select({ driverId: F.driverId, kpl: sum(F.kmPerLiter).mapWith(Number), n: count(F.kmPerLiter) })
    .from(F)
    .where(isNull(F.deletedAt))
    .groupBy(F.driverId);
  const ts = new Map(tripStats.map((r) => [r.driverId, r]));
  const fs = new Map(fuelStats.map((r) => [r.driverId, r]));

  return (
    <>
      <PageHeader title={t("navDrivers")} actions={can(user, MANAGERS) && <Link href="/drivers/new" className="btn-primary">+ {t("addDriver")}</Link>} />
      <div className="card overflow-x-auto p-0">
        {drivers.length === 0 ? (
          <Empty>{t("noData")}</Empty>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th></th>
                <th>{t("fullName")}</th>
                <th>{t("phone")}</th>
                <th>{t("vehicle")}</th>
                <th>{t("licenseExpiry")}</th>
                <th className="text-right">{t("tripCount")}</th>
                <th className="text-right">{t("totalKm")}</th>
                <th className="text-right">{t("avgKpl")}</th>
                <th>{t("username")}</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => {
                const st = ts.get(d.id);
                const f = fs.get(d.id);
                return (
                  <tr key={d.id} className={d.active ? "" : "opacity-50"}>
                    <td><Photo path={d.photoPath} className="h-9 w-9" /></td>
                    <td>
                      {can(user, MANAGERS) ? <Link href={`/drivers/${d.id}/edit`} className="link font-semibold">{d.fullName}</Link> : d.fullName}
                      {!d.active && <> <Badge>{t("inactive")}</Badge></>}
                    </td>
                    <td>{d.phone ?? "-"}</td>
                    <td>
                      {d.vehicles.map((v) => (
                        <Link key={v.id} href={`/vehicles/${v.id}`} className="link mr-2">{v.plateNo}</Link>
                      ))}
                    </td>
                    <td>{d.licenseExpiry ? <ExpiryBadge date={d.licenseExpiry} t={t} /> : "-"}</td>
                    <td className="text-right tabular-nums">{fmtNum(st?.n ?? 0)}</td>
                    <td className="text-right tabular-nums">{fmtNum(st?.km ?? 0)}</td>
                    <td className="text-right tabular-nums">{f && f.n ? fmtNum(f.kpl / f.n, 2) : "-"}</td>
                    <td className="text-slate-500">{d.user?.username ?? "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
