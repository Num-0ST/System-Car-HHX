import { and, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addDocumentAction, deleteDocumentAction } from "@/app/actions/vehicles";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ExpiryBadge, statusTone, tripTone } from "@/components/ExpiryBadge";
import { PhotoInput } from "@/components/PhotoInput";
import { Badge, Empty, Field, PageHeader, Photo, Section } from "@/components/ui";
import { db, schema } from "@/db";
import { can, MANAGERS, requireUser, STAFF } from "@/lib/auth";
import { fmtDate, fmtDateTime, fmtMoney, fmtNum } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { typeName } from "@/lib/names";
import { getSettings } from "@/lib/settings";

export default async function VehicleDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(STAFF);
  const { t, lang } = await getT();
  const s = await getSettings();
  const id = Number((await params).id);
  const v = await db.query.vehicles.findFirst({
    where: and(eq(schema.vehicles.id, id), isNull(schema.vehicles.deletedAt)),
    with: {
      type: true,
      currentDriver: true,
      documents: { where: isNull(schema.vehicleDocuments.deletedAt), orderBy: schema.vehicleDocuments.expiryDate },
      driverHistory: { with: { driver: true }, orderBy: desc(schema.vehicleDriverHistory.startDate), limit: 10 },
      trips: { where: isNull(schema.trips.deletedAt), orderBy: desc(schema.trips.startedAt), limit: 10 },
      fuelLogs: { where: isNull(schema.fuelLogs.deletedAt), orderBy: desc(schema.fuelLogs.filledAt), limit: 10 },
      readings: { where: isNull(schema.odometerReadings.deletedAt), orderBy: desc(schema.odometerReadings.recordedAt), limit: 20 },
    },
  });
  if (!v) notFound();
  const isManager = can(user, MANAGERS);
  const kplL = v.kplLoaded ?? v.type.defaultKplLoaded;
  const kplE = v.kplEmpty ?? v.type.defaultKplEmpty;

  const info: [string, React.ReactNode][] = [
    [t("vehicleType"), `${typeName(v.type, lang)} (${t(`cat_${v.type.category}`)})`],
    [t("brand") + " / " + t("model"), [v.brand, v.model].filter(Boolean).join(" ") || "-"],
    [t("year"), v.year ?? "-"],
    [t("vin"), v.vin ?? "-"],
    [t("engineNo"), v.engineNo ?? "-"],
    [t("color"), v.color ?? "-"],
    [t("currentDriver"), v.currentDriver ? <Link className="link" href={`/drivers/${v.currentDriver.id}/edit`}>{v.currentDriver.fullName}</Link> : "-"],
    [t("currentOdometer"), <b key="o" className="text-lg">{fmtNum(v.currentOdometer)} {t("km")}</b>],
    [t("fuelType"), t(`fuel_${v.fuelType}`)],
    [t("tankCapacity"), fmtNum(v.tankCapacityL)],
    [t("kplLoaded"), fmtNum(kplL, 2)],
    [t("kplEmpty"), fmtNum(kplE, 2)],
    [t("maxLoad"), fmtNum(v.maxLoadTon ?? v.type.defaultMaxLoadTon, 1)],
    [t("purchasePrice"), fmtMoney(v.purchasePrice, s.currency)],
    [t("purchaseDate"), fmtDate(v.purchaseDate)],
    [t("usefulLife"), v.usefulLifeYears ?? "-"],
    [t("salvageValue"), fmtMoney(v.salvageValue, s.currency)],
    [t("marketValue"), <span key="m">{fmtMoney(v.marketValue, s.currency)} {v.marketValueUpdatedAt && <span className="text-xs text-slate-400">({fmtDate(v.marketValueUpdatedAt)})</span>}</span>],
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        back="/vehicles"
        title={
          <span className="flex items-center gap-2">
            {v.plateNo} <Badge tone={statusTone(v.status)}>{t(`vs_${v.status}`)}</Badge>
          </span>
        }
        actions={isManager && <Link href={`/vehicles/${v.id}/edit`} className="btn">{t("edit")}</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title={t("vehicleInfo")}>
          <div className="flex gap-4">
            <Photo path={v.photoPath} className="h-28 w-28" />
            <dl className="grid flex-1 grid-cols-1 gap-x-4 gap-y-1 text-sm">
              {info.map(([k, val]) => (
                <div key={k} className="flex justify-between gap-2 border-b border-slate-100 py-1">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="text-right font-medium">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
          {v.notes && <p className="mt-3 text-sm text-slate-600">{v.notes}</p>}
        </Section>

        <div className="space-y-4 lg:col-span-2">
          <Section title={t("documents")}>
            {v.documents.length === 0 ? (
              <Empty>{t("noData")}</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t("docType")}</th>
                      <th>{t("docNo")}</th>
                      <th>{t("expiryDate")}</th>
                      <th></th>
                      <th>{t("file")}</th>
                      {isManager && <th></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {v.documents.map((d) => (
                      <tr key={d.id}>
                        <td>{t(`doc_${d.docType}`)}</td>
                        <td>{d.docNo ?? "-"}</td>
                        <td>{fmtDate(d.expiryDate)}</td>
                        <td><ExpiryBadge date={d.expiryDate} t={t} /></td>
                        <td><Photo path={d.filePath} className="h-10 w-10" /></td>
                        {isManager && (
                          <td>
                            <form action={deleteDocumentAction}>
                              <input type="hidden" name="id" value={d.id} />
                              <button className="text-xs text-red-600 hover:underline">{t("delete")}</button>
                            </form>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {isManager && (
              <details className="mt-3">
                <summary className="btn cursor-pointer">+ {t("addDocument")}</summary>
                <ActionForm action={addDocumentAction.bind(null, v.id)} resetOnOk className="mt-3 space-y-3">
                  <div className="grid-form">
                    <Field label={t("docType")} required>
                      <select name="docType" className="input">
                        {schema.docTypeEnum.enumValues.map((d) => (
                          <option key={d} value={d}>{t(`doc_${d}`)}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label={t("docNo")}>
                      <input name="docNo" className="input" />
                    </Field>
                    <Field label={t("issueDate")}>
                      <input name="issueDate" type="date" className="input" />
                    </Field>
                    <Field label={t("expiryDate")} required>
                      <input name="expiryDate" type="date" className="input" required />
                    </Field>
                    <Field label={t("note")}>
                      <input name="note" className="input" />
                    </Field>
                    <PhotoInput name="file" label={t("file")} takeLabel={t("takePhoto") + " / PDF"} retakeLabel={t("retakePhoto")} accept="image/*,application/pdf" />
                  </div>
                  <SubmitButton label={t("save")} pendingLabel={t("saving")} />
                </ActionForm>
              </details>
            )}
          </Section>

          <Section title={t("recentTrips")} actions={<Link href={`/trips?vehicle=${v.id}`} className="link text-sm">{t("all")} →</Link>}>
            {v.trips.length === 0 ? (
              <Empty>{t("noData")}</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t("tripNo")}</th>
                      <th>{t("startedAt")}</th>
                      <th>{t("destination")}</th>
                      <th className="text-right">{t("outboundKm")}</th>
                      <th className="text-right">{t("returnKm")}</th>
                      <th className="text-right">{t("total")}</th>
                      <th>{t("status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.trips.map((tr) => (
                      <tr key={tr.id}>
                        <td><Link href={`/trips/${tr.id}`} className="link">{tr.tripNo}</Link></td>
                        <td>{fmtDateTime(tr.startedAt)}</td>
                        <td>{tr.destination ?? "-"}</td>
                        <td className="text-right tabular-nums">{fmtNum(tr.outboundKm)}</td>
                        <td className="text-right tabular-nums">{fmtNum(tr.returnKm)}</td>
                        <td className="text-right font-semibold tabular-nums">{fmtNum(tr.totalKm)}</td>
                        <td><Badge tone={tripTone(tr.status)}>{t(`ts_${tr.status}`)}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <Section title={t("fuelLog")} actions={<Link href={`/fuel?vehicle=${v.id}`} className="link text-sm">{t("all")} →</Link>}>
            {v.fuelLogs.length === 0 ? (
              <Empty>{t("noData")}</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t("filledAt")}</th>
                      <th className="text-right">{t("odometerKm")}</th>
                      <th className="text-right">{t("liters")}</th>
                      <th className="text-right">{t("totalAmount")}</th>
                      <th className="text-right">{t("kmPerLiter")}</th>
                      <th className="text-right">{t("expectedKpl")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.fuelLogs.map((f) => (
                      <tr key={f.id}>
                        <td>{fmtDateTime(f.filledAt)}</td>
                        <td className="text-right tabular-nums">{fmtNum(f.odometerKm)}</td>
                        <td className="text-right tabular-nums">{fmtNum(f.liters, 2)}</td>
                        <td className="text-right tabular-nums">{fmtMoney(f.totalAmount, s.currency)}</td>
                        <td className={`text-right tabular-nums ${f.anomaly ? "font-bold text-red-600" : ""}`}>{fmtNum(f.kmPerLiter, 2)}</td>
                        <td className="text-right tabular-nums text-slate-500">{fmtNum(f.expectedKmPerLiter, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <div className="grid gap-4 md:grid-cols-2">
            <Section title={t("odometerTimeline")}>
              {v.readings.length === 0 ? (
                <Empty>{t("noData")}</Empty>
              ) : (
                <ul className="space-y-2 text-sm">
                  {v.readings.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <div className="font-semibold tabular-nums">{fmtNum(r.km)} {t("km")}</div>
                        <div className="text-xs text-slate-500">
                          {fmtDateTime(r.recordedAt)} · {r.kind === "FUEL" ? t("navFuel") : r.kind === "TRIP_START" ? t("startedAt") : r.kind === "TRIP_ARRIVE" ? t("arrivedAt") : r.kind === "TRIP_END" ? t("endedAt") : "-"}
                        </div>
                      </div>
                      <Photo path={r.photoPath} className="h-12 w-12" />
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title={t("driverHistory")}>
              {v.driverHistory.length === 0 ? (
                <Empty>{t("noData")}</Empty>
              ) : (
                <ul className="space-y-2 text-sm">
                  {v.driverHistory.map((h) => (
                    <li key={h.id} className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="font-medium">{h.driver.fullName}</span>
                      <span className="text-slate-500">
                        {fmtDate(h.startDate)} – {h.endDate ? fmtDate(h.endDate) : "…"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
