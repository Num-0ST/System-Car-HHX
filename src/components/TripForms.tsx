// The three odometer steps of a trip: depart → arrive → back at base
import { arriveTripAction, endTripAction, startTripAction } from "@/app/actions/trips";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { PhotoInput } from "@/components/PhotoInput";
import { Field } from "@/components/ui";
import type { TFn } from "@/i18n/dict";
import { fmtNum } from "@/lib/format";

type Opt = { id: number; label: string };

function KmInput({ t, label, lastKm }: { t: TFn; label: string; lastKm: number | null }) {
  return (
    <div>
      <span className="label text-base">{label} <span className="text-red-500">*</span></span>
      <input name="km" type="number" inputMode="numeric" min={0} step={1} className="input-big" placeholder={lastKm != null ? String(lastKm) : ""} required autoComplete="off" />
      {lastKm != null && <span className="mt-1 block text-sm text-slate-500">{t("lastOdometer", { km: fmtNum(lastKm) })}</span>}
    </div>
  );
}

export function TripStartForm({
  t,
  vehicles,
  lastKm,
  routes,
  customers,
  photoRequired,
}: {
  t: TFn;
  vehicles: (Opt & { km: number })[];
  lastKm: number;
  routes: (Opt & { out: number })[];
  customers: Opt[];
  photoRequired: boolean;
}) {
  return (
    <ActionForm action={startTripAction} className="space-y-4">
      {vehicles.length === 1 ? (
        <input type="hidden" name="vehicleId" value={vehicles[0].id} />
      ) : (
        <Field label={t("vehicle")} required>
          <select name="vehicleId" className="input" required>
            <option value="">{t("select")}</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} ({fmtNum(v.km)} {t("km")})
              </option>
            ))}
          </select>
        </Field>
      )}
      <KmInput t={t} label={t("kmStart")} lastKm={vehicles.length === 1 ? lastKm : null} />
      <PhotoInput name="photo" label={t("photo") + " " + t("odometerPhoto")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} required={photoRequired} big />
      <Field label={t("route")}>
        <select name="routeId" className="input">
          <option value="">{t("selectRoute")}</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} ({t("standardDistance", { km: r.out })})
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("origin")}>
          <input name="origin" className="input" />
        </Field>
        <Field label={t("destination")}>
          <input name="destination" className="input" />
        </Field>
      </div>
      <Field label={t("customer")}>
        <select name="customerId" className="input">
          <option value="">{t("selectCustomer")}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("cargo")}>
          <input name="cargo" className="input" />
        </Field>
        <Field label={t("weightTon")}>
          <input name="weightTon" type="number" step="0.01" inputMode="decimal" className="input" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-4 rounded-lg bg-slate-50 p-3">
        <label className="flex items-center gap-2 text-base">
          <input type="checkbox" name="outboundLoaded" defaultChecked className="h-6 w-6" /> {t("outboundLoaded")}
        </label>
        <label className="flex items-center gap-2 text-base">
          <input type="checkbox" name="returnLoaded" className="h-6 w-6" /> {t("returnLoaded")}
        </label>
      </div>
      <Field label={t("note")}>
        <input name="note" className="input" />
      </Field>
      <SubmitButton label={t("startTrip")} pendingLabel={t("saving")} className="btn-big bg-blue-600 hover:bg-blue-700" />
    </ActionForm>
  );
}

export function TripArriveForm({ t, tripId, lastKm, photoRequired }: { t: TFn; tripId: number; lastKm: number; photoRequired: boolean }) {
  return (
    <ActionForm action={arriveTripAction.bind(null, tripId)} className="space-y-4">
      <KmInput t={t} label={t("kmArrive")} lastKm={lastKm} />
      <PhotoInput name="photo" label={t("photo") + " " + t("odometerPhoto")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} required={photoRequired} big />
      <SubmitButton label={t("arriveTrip")} pendingLabel={t("saving")} className="btn-big bg-amber-500 hover:bg-amber-600" />
    </ActionForm>
  );
}

export function TripEndForm({
  t,
  tripId,
  lastKm,
  photoRequired,
  returnLoaded,
  showMoney,
}: {
  t: TFn;
  tripId: number;
  lastKm: number;
  photoRequired: boolean;
  returnLoaded: boolean;
  showMoney: boolean;
}) {
  return (
    <ActionForm action={endTripAction.bind(null, tripId)} className="space-y-4">
      <KmInput t={t} label={t("kmEnd")} lastKm={lastKm} />
      <PhotoInput name="photo" label={t("photo") + " " + t("odometerPhoto")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} required={photoRequired} big />
      <label className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-base">
        <input type="checkbox" name="returnLoaded" defaultChecked={returnLoaded} className="h-6 w-6" /> {t("returnLoaded")}
      </label>
      <div className="grid grid-cols-2 gap-3">
        {showMoney && (
          <Field label={t("revenue")}>
            <input name="revenue" type="number" step="0.01" inputMode="decimal" className="input" />
          </Field>
        )}
        <Field label={t("tollCost")}>
          <input name="tollCost" type="number" step="0.01" inputMode="decimal" className="input" />
        </Field>
        <Field label={t("allowance")}>
          <input name="allowance" type="number" step="0.01" inputMode="decimal" className="input" />
        </Field>
        <Field label={t("otherCost")}>
          <input name="otherCost" type="number" step="0.01" inputMode="decimal" className="input" />
        </Field>
      </div>
      <Field label={t("note")}>
        <input name="note" className="input" />
      </Field>
      <SubmitButton label={t("endTrip")} pendingLabel={t("saving")} className="btn-big bg-green-600 hover:bg-green-700" />
    </ActionForm>
  );
}
