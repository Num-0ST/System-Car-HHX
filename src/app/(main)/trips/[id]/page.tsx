import { and, asc, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelTripAction, editTripAction } from "@/app/actions/trips";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { tripTone } from "@/components/ExpiryBadge";
import { TripArriveForm, TripEndForm } from "@/components/TripForms";
import { Badge, Field, PageHeader, Photo, Section } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser, STAFF } from "@/lib/auth";
import { fmtDateTime, fmtMoney, fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { customerOptions, driverOptions, routeOptions } from "@/lib/options";
import { getSettings } from "@/lib/settings";

export default async function TripDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(STAFF);
  const { t } = await getT();
  const s = await getSettings();
  const id = Number((await params).id);
  const tr = await db.query.trips.findFirst({
    where: and(eq(schema.trips.id, id), isNull(schema.trips.deletedAt)),
    with: {
      vehicle: true,
      driver: true,
      route: true,
      customer: true,
      readings: { where: isNull(schema.odometerReadings.deletedAt), orderBy: asc(schema.odometerReadings.recordedAt) },
    },
  });
  if (!tr) notFound();
  const isManager = can(user, MANAGERS);
  const photoOf = (k: string) => tr.readings.find((r) => r.kind === k)?.photoPath;
  const history = await db.query.auditLogs.findMany({
    where: and(eq(schema.auditLogs.entity, "trip"), eq(schema.auditLogs.entityId, String(id))),
    with: { user: true },
    orderBy: desc(schema.auditLogs.createdAt),
  });

  const steps = [
    { label: t("startedAt"), km: tr.kmStart, at: tr.startedAt, photo: photoOf("TRIP_START") },
    { label: t("arrivedAt"), km: tr.kmArrive, at: tr.arrivedAt, photo: photoOf("TRIP_ARRIVE") },
    { label: t("endedAt"), km: tr.kmEnd, at: tr.endedAt, photo: photoOf("TRIP_END") },
  ];
  const n = (x: number | null | undefined) => (x == null ? "" : String(x));
  const open = tr.status === "STARTED" || tr.status === "ARRIVED";

  return (
    <div className="space-y-4">
      <PageHeader
        back="/trips"
        title={
          <span className="flex items-center gap-2">
            {tr.tripNo} <Badge tone={tripTone(tr.status)}>{t(`ts_${tr.status}`)}</Badge>
          </span>
        }
      />
      {(tr.flagGap || tr.flagOutboundDistance || tr.flagReturnDistance) && (
        <div className="flex flex-wrap gap-2 rounded-lg border border-red-200 bg-red-50 p-3">
          ⚠️
          {tr.flagGap && <Badge tone="red">{t("flagGap", { km: tr.gapKm })}</Badge>}
          {tr.flagOutboundDistance && <Badge tone="red">{t("flagOutbound")} ({t("standardDistance", { km: tr.route?.outboundDistanceKm ?? "-" })})</Badge>}
          {tr.flagReturnDistance && <Badge tone="red">{t("flagReturn")} ({t("standardDistance", { km: tr.route?.returnDistanceKm ?? "-" })})</Badge>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title={t("details")}>
          <dl className="space-y-1 text-sm">
            {(
              [
                [t("vehicle"), <Link key="v" href={`/vehicles/${tr.vehicleId}`} className="link">{tr.vehicle.plateNo}</Link>],
                [t("driver"), tr.driver?.fullName ?? "-"],
                [t("route"), tr.route?.name ?? "-"],
                [t("origin"), tr.origin ?? "-"],
                [t("destination"), tr.destination ?? "-"],
                [t("customer"), tr.customer?.name ?? "-"],
                [t("cargo"), tr.cargo ?? "-"],
                [t("weightTon"), fmtNum(tr.weightTon, 2)],
                [t("outboundKm"), tr.outboundLoaded ? t("loaded") : t("empty")],
                [t("returnKm"), tr.returnLoaded ? t("loaded") : t("empty")],
                [t("revenue"), fmtMoney(tr.revenue, s.currency)],
                [t("tollCost"), fmtMoney(tr.tollCost, s.currency)],
                [t("allowance"), fmtMoney(tr.allowance, s.currency)],
                [t("otherCost"), fmtMoney(tr.otherCost, s.currency)],
                [t("note"), tr.note ?? "-"],
              ] as [string, React.ReactNode][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-slate-100 py-1">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <div className="space-y-4 lg:col-span-2">
          <Section title={t("odometerTimeline")}>
            <div className="grid gap-3 sm:grid-cols-3">
              {steps.map((st) => (
                <div key={st.label} className="rounded-lg border border-slate-200 p-3">
                  <div className="text-sm text-slate-500">{st.label}</div>
                  <div className="text-xl font-bold tabular-nums">{st.km != null ? fmtNum(st.km) : "—"}</div>
                  <div className="mb-2 text-xs text-slate-500">{fmtDateTime(st.at)}</div>
                  {st.photo ? <Photo path={st.photo} className="h-32 w-full" /> : st.km != null && <span className="text-xs text-slate-400">{t("noPhoto")}</span>}
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-3 text-center">
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-xs text-slate-500">{t("outboundKm")}</div>
                <div className="text-lg font-bold tabular-nums">{fmtNum(tr.outboundKm)}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-xs text-slate-500">{t("returnKm")}</div>
                <div className="text-lg font-bold tabular-nums">{fmtNum(tr.returnKm)}</div>
              </div>
              <div className="rounded-lg bg-blue-50 p-2">
                <div className="text-xs text-slate-500">{t("total")}</div>
                <div className="text-lg font-bold tabular-nums text-blue-700">{fmtNum(tr.totalKm)}</div>
              </div>
              <div className={`rounded-lg p-2 ${tr.flagGap ? "bg-red-50" : "bg-slate-50"}`}>
                <div className="text-xs text-slate-500">{t("gapKm")}</div>
                <div className="text-lg font-bold tabular-nums">{fmtNum(tr.gapKm)}</div>
              </div>
            </div>
          </Section>

          {isManager && open && (
            <Section title={tr.status === "STARTED" ? t("arriveTrip") : t("endTrip")}>
              {tr.status === "STARTED" ? (
                <TripArriveForm t={t} tripId={tr.id} lastKm={tr.vehicle.currentOdometer} photoRequired={false} />
              ) : (
                <TripEndForm t={t} tripId={tr.id} lastKm={tr.vehicle.currentOdometer} photoRequired={false} returnLoaded={tr.returnLoaded} showMoney />
              )}
            </Section>
          )}

          {isManager && (
            <details className="card">
              <summary className="cursor-pointer font-semibold">✏️ {t("editTrip")}</summary>
              <ActionForm action={editTripAction.bind(null, tr.id)} className="mt-4 space-y-4">
                <div className="grid-form">
                  <Field label={t("kmStart")} required>
                    <input name="kmStart" type="number" className="input" defaultValue={tr.kmStart} required />
                  </Field>
                  <Field label={t("kmArrive")}>
                    <input name="kmArrive" type="number" className="input" defaultValue={n(tr.kmArrive)} disabled={tr.status === "STARTED"} />
                  </Field>
                  <Field label={t("kmEnd")}>
                    <input name="kmEnd" type="number" className="input" defaultValue={n(tr.kmEnd)} disabled={tr.status !== "COMPLETED" && tr.status !== "CANCELLED"} />
                  </Field>
                  <Field label={t("driver")}>
                    <select name="driverId" className="input" defaultValue={tr.driverId ?? ""}>
                      <option value="">{t("none")}</option>
                      {(await driverOptions()).map((d) => (
                        <option key={d.id} value={d.id}>{d.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t("route")}>
                    <select name="routeId" className="input" defaultValue={tr.routeId ?? ""}>
                      <option value="">{t("none")}</option>
                      {(await routeOptions()).map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t("customer")}>
                    <select name="customerId" className="input" defaultValue={tr.customerId ?? ""}>
                      <option value="">{t("none")}</option>
                      {(await customerOptions()).map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t("origin")}>
                    <input name="origin" className="input" defaultValue={tr.origin ?? ""} />
                  </Field>
                  <Field label={t("destination")}>
                    <input name="destination" className="input" defaultValue={tr.destination ?? ""} />
                  </Field>
                  <Field label={t("cargo")}>
                    <input name="cargo" className="input" defaultValue={tr.cargo ?? ""} />
                  </Field>
                  <Field label={t("weightTon")}>
                    <input name="weightTon" type="number" step="0.01" className="input" defaultValue={n(tr.weightTon)} />
                  </Field>
                  <Field label={t("revenue")}>
                    <input name="revenue" type="number" step="0.01" className="input" defaultValue={n(tr.revenue)} />
                  </Field>
                  <Field label={t("tollCost")}>
                    <input name="tollCost" type="number" step="0.01" className="input" defaultValue={n(tr.tollCost)} />
                  </Field>
                  <Field label={t("allowance")}>
                    <input name="allowance" type="number" step="0.01" className="input" defaultValue={n(tr.allowance)} />
                  </Field>
                  <Field label={t("otherCost")}>
                    <input name="otherCost" type="number" step="0.01" className="input" defaultValue={n(tr.otherCost)} />
                  </Field>
                  <Field label={t("note")}>
                    <input name="note" className="input" defaultValue={tr.note ?? ""} />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2"><input type="checkbox" name="outboundLoaded" defaultChecked={tr.outboundLoaded} className="h-5 w-5" /> {t("outboundLoaded")}</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="returnLoaded" defaultChecked={tr.returnLoaded} className="h-5 w-5" /> {t("returnLoaded")}</label>
                </div>
                <Field label={t("reason")} required>
                  <input name="reason" className="input" required />
                </Field>
                <SubmitButton label={t("save")} pendingLabel={t("saving")} />
              </ActionForm>
              {tr.status !== "CANCELLED" && (
                <ActionForm action={cancelTripAction.bind(null, tr.id)} className="mt-6 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-4">
                  <Field label={t("reason")} className="flex-1" required>
                    <input name="reason" className="input" required />
                  </Field>
                  <SubmitButton label={t("cancelTrip")} pendingLabel="..." className="btn-danger" confirm={t("cancelTrip") + "?"} />
                </ActionForm>
              )}
            </details>
          )}

          {history.length > 0 && (
            <Section title={t("navAudit")}>
              <ul className="space-y-2 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="border-b border-slate-100 pb-2">
                    <div className="text-slate-500">
                      {fmtDateTime(h.createdAt)} · {h.user?.fullName ?? "-"} · {h.action}
                    </div>
                    {h.reason && <div>{t("reason")}: <b>{h.reason}</b></div>}
                    {h.action === "UPDATE" && h.after != null && (
                      <code className="block text-xs break-all text-slate-600">
                        {JSON.stringify(h.before)} → {JSON.stringify(h.after)}
                      </code>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
