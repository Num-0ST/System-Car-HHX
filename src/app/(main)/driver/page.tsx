import { and, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { tripTone } from "@/components/ExpiryBadge";
import { TripArriveForm, TripEndForm, TripStartForm } from "@/components/TripForms";
import { Badge, Empty } from "@/components/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { customerOptions, routeOptions, vehicleOptions } from "@/lib/options";
import { openTripOf } from "@/lib/services/trips";

export default async function DriverHome({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const user = await requireUser(["DRIVER"]);
  const { t } = await getT();
  const vehicles = await vehicleOptions(user.driverId ?? -1);
  if (vehicles.length === 0)
    return <div className="card mx-auto mt-8 max-w-md text-center text-lg">🚫 {t("noVehicleAssigned")}</div>;

  const sp = await searchParams;
  const vehicle = vehicles.find((v) => String(v.id) === sp.v) ?? vehicles[0];
  const open = await db.transaction((tx) => openTripOf(tx, vehicle.id));
  const recent = await db
    .select()
    .from(schema.trips)
    .where(and(eq(schema.trips.vehicleId, vehicle.id), isNull(schema.trips.deletedAt)))
    .orderBy(desc(schema.trips.startedAt))
    .limit(5);

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {vehicles.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {vehicles.map((v) => (
            <Link key={v.id} href={`/driver?v=${v.id}`} className={v.id === vehicle.id ? "btn-primary" : "btn"}>
              {v.label}
            </Link>
          ))}
        </div>
      )}
      <div className="card flex items-center justify-between bg-blue-50">
        <div>
          <div className="text-sm text-slate-500">{t("navMyTruck")}</div>
          <div className="text-2xl font-bold">{vehicle.label}</div>
        </div>
        <div className="text-right">
          <div className="text-sm text-slate-500">{t("currentOdometer")}</div>
          <div className="text-xl font-bold tabular-nums">{fmtNum(vehicle.km)}</div>
        </div>
      </div>

      <section className="card">
        {!open && (
          <>
            <h2 className="h2">{t("newTrip")}</h2>
            <TripStartForm t={t} vehicles={[vehicle]} lastKm={vehicle.km} routes={await routeOptions()} customers={await customerOptions()} photoRequired />
          </>
        )}
        {open && (
          <>
            <div className="mb-4 rounded-lg bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{t("currentTrip")}: {open.tripNo}</span>
                <Badge tone={tripTone(open.status)}>{t(`ts_${open.status}`)}</Badge>
              </div>
              <div className="mt-1 text-sm text-slate-600">
                {open.origin ?? "-"} → {open.destination ?? "-"}
              </div>
              <div className="mt-1 text-sm text-slate-600">
                {t("kmStart")}: <b className="tabular-nums">{fmtNum(open.kmStart)}</b> · {fmtDateTime(open.startedAt)}
              </div>
              {open.kmArrive != null && (
                <div className="text-sm text-slate-600">
                  {t("outboundKm")}: <b className="tabular-nums">{fmtNum(open.outboundKm)} {t("km")}</b>
                </div>
              )}
            </div>
            {open.status === "STARTED" ? (
              <TripArriveForm t={t} tripId={open.id} lastKm={vehicle.km} photoRequired />
            ) : (
              <TripEndForm t={t} tripId={open.id} lastKm={vehicle.km} photoRequired returnLoaded={open.returnLoaded} showMoney={false} />
            )}
          </>
        )}
      </section>

      <Link href={`/driver/fuel?v=${vehicle.id}`} className="btn-big bg-slate-700 hover:bg-slate-800">
        {t("addFuel")}
      </Link>

      <section className="card">
        <h2 className="h2">{t("recentTrips")}</h2>
        {recent.length === 0 ? (
          <Empty>{t("noData")}</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.map((tr) => (
              <li key={tr.id} className="py-2 text-sm">
                <div className="flex justify-between">
                  <span className="font-medium">{tr.tripNo}</span>
                  <Badge tone={tripTone(tr.status)}>{t(`ts_${tr.status}`)}</Badge>
                </div>
                <div className="text-slate-500">
                  {fmtDateTime(tr.startedAt)} · {tr.destination ?? "-"}
                </div>
                <div className="tabular-nums">
                  {t("outboundKm")} {fmtNum(tr.outboundKm)} · {t("returnKm")} {fmtNum(tr.returnKm)} · <b>{t("total")} {fmtNum(tr.totalKm)} {t("km")}</b>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
