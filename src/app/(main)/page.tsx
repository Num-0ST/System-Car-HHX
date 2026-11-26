import { and, asc, count, desc, eq, gte, inArray, isNull, lte, sum } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ExpiryBadge, tripTone } from "@/components/ExpiryBadge";
import { Badge, Empty, Section, Stat } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser } from "@/lib/auth";
import { alertText } from "@/lib/alerts";
import { fmtDate, fmtDateTime, fmtMoney, fmtNum, monthStart, todayStr } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";

export default async function Dashboard() {
  const user = await requireUser();
  if (user.role === "DRIVER") redirect("/driver");
  const { t } = await getT();
  const s = await getSettings();
  const V = schema.vehicles;
  const T = schema.trips;
  const F = schema.fuelLogs;
  const ms = monthStart();
  const in30 = todayStr(new Date(Date.now() + 30 * 86_400_000));

  const byStatus = await db.select({ status: V.status, n: count() }).from(V).where(isNull(V.deletedAt)).groupBy(V.status);
  const st = Object.fromEntries(byStatus.map((r) => [r.status, r.n])) as Record<string, number>;
  const totalVehicles = byStatus.filter((r) => r.status !== "SOLD").reduce((a, r) => a + r.n, 0);

  const activeTrips = await db
    .select({ tr: T, plate: V.plateNo, driver: schema.drivers.fullName })
    .from(T)
    .innerJoin(V, eq(T.vehicleId, V.id))
    .leftJoin(schema.drivers, eq(T.driverId, schema.drivers.id))
    .where(and(isNull(T.deletedAt), inArray(T.status, ["STARTED", "ARRIVED"])))
    .orderBy(asc(T.startedAt));

  const [month] = await db
    .select({ km: sum(T.totalKm).mapWith(Number), rev: sum(T.revenue).mapWith(Number) })
    .from(T)
    .where(and(isNull(T.deletedAt), eq(T.status, "COMPLETED"), gte(T.endedAt, ms)));
  const [fuel] = await db.select({ amt: sum(F.totalAmount).mapWith(Number) }).from(F).where(and(isNull(F.deletedAt), gte(F.filledAt, ms)));

  const docs = await db
    .select({ d: schema.vehicleDocuments, plate: V.plateNo })
    .from(schema.vehicleDocuments)
    .innerJoin(V, eq(schema.vehicleDocuments.vehicleId, V.id))
    .where(and(isNull(schema.vehicleDocuments.deletedAt), isNull(V.deletedAt), lte(schema.vehicleDocuments.expiryDate, in30)))
    .orderBy(asc(schema.vehicleDocuments.expiryDate));
  const licenses = await db
    .select()
    .from(schema.drivers)
    .where(and(isNull(schema.drivers.deletedAt), eq(schema.drivers.active, true), lte(schema.drivers.licenseExpiry, in30)))
    .orderBy(asc(schema.drivers.licenseExpiry));

  const isManager = can(user, MANAGERS);
  const alerts = isManager
    ? await db.select().from(schema.notifications).where(isNull(schema.notifications.resolvedAt)).orderBy(desc(schema.notifications.createdAt)).limit(8)
    : [];
  const [openAlerts] = isManager ? await db.select({ n: count() }).from(schema.notifications).where(isNull(schema.notifications.resolvedAt)) : [{ n: 0 }];

  return (
    <div className="space-y-4">
      <h1 className="h1">{t("navDashboard")} <span className="text-base font-normal text-slate-500">· {fmtDate(todayStr())}</span></h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={t("vehiclesTotal")} value={fmtNum(totalVehicles)} href="/vehicles" />
        <Stat label={t("onTheRoad")} value={fmtNum(activeTrips.length)} tone="blue" href="/trips?status=STARTED" />
        <Stat label={t("vs_IN_REPAIR")} value={fmtNum(st.IN_REPAIR ?? 0)} tone={st.IN_REPAIR ? "red" : undefined} href="/vehicles?status=IN_REPAIR" />
        <Stat label={t("vs_IDLE")} value={fmtNum(st.IDLE ?? 0)} href="/vehicles?status=IDLE" />
        <Stat label={t("kmThisMonth")} value={fmtNum(month?.km ?? 0)} />
        <Stat label={t("fuelThisMonth")} value={fmtMoney(fuel?.amt ?? 0, s.currency)} />
        <Stat label={t("revenueThisMonth")} value={fmtMoney(month?.rev ?? 0, s.currency)} tone="green" />
        {isManager && <Stat label={t("openAlerts")} value={fmtNum(openAlerts?.n ?? 0)} tone={openAlerts?.n ? "red" : undefined} href="/alerts" />}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t("activeTrips")}>
          {activeTrips.length === 0 ? (
            <Empty>{t("noData")}</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {activeTrips.map(({ tr, plate, driver }) => (
                <li key={tr.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <Link href={`/trips/${tr.id}`} className="link font-semibold">{plate}</Link> · {driver ?? "-"}
                    <div className="text-slate-500">{tr.origin ?? "-"} → {tr.destination ?? "-"} · {fmtDateTime(tr.startedAt)}</div>
                  </div>
                  <Badge tone={tripTone(tr.status)}>{t(`ts_${tr.status}`)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {isManager && (
          <Section title={t("openAlerts")} actions={<Link href="/alerts" className="link text-sm">{t("all")} →</Link>}>
            {alerts.length === 0 ? (
              <Empty>✅</Empty>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {alerts.map((a) => (
                  <li key={a.id} className="py-2">
                    <Link href={a.link ?? "/alerts"} className="hover:underline">⚠️ {alertText(t, a.type, a.params)}</Link>
                    <div className="text-xs text-slate-400">{fmtDateTime(a.createdAt)}</div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        <Section title={t("docsExpiring")}>
          {docs.length === 0 ? (
            <Empty>✅</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {docs.map(({ d, plate }) => (
                <li key={d.id} className="flex items-center justify-between py-2">
                  <span>
                    <Link href={`/vehicles/${d.vehicleId}`} className="link font-semibold">{plate}</Link> · {t(`doc_${d.docType}`)} · {fmtDate(d.expiryDate)}
                  </span>
                  <ExpiryBadge date={d.expiryDate} t={t} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={t("licensesExpiring")}>
          {licenses.length === 0 ? (
            <Empty>✅</Empty>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {licenses.map((d) => (
                <li key={d.id} className="flex items-center justify-between py-2">
                  <span>{d.fullName} · {fmtDate(d.licenseExpiry)}</span>
                  <ExpiryBadge date={d.licenseExpiry} t={t} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
