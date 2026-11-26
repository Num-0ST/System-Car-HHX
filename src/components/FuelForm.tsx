import { addFuelAction } from "@/app/actions/fuel";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { PhotoInput } from "@/components/PhotoInput";
import { Field } from "@/components/ui";
import type { TFn } from "@/i18n/dict";
import { fmtNum, toDateTimeLocal } from "@/lib/format";

export function FuelForm({
  t,
  vehicles,
  selected,
  isDriver,
  currency,
}: {
  t: TFn;
  vehicles: { id: number; label: string; km: number }[];
  selected?: number;
  isDriver: boolean;
  currency: string;
}) {
  const one = vehicles.length === 1 ? vehicles[0] : null;
  return (
    <ActionForm action={addFuelAction} className="space-y-4">
      {one ? (
        <>
          <input type="hidden" name="vehicleId" value={one.id} />
          <div className="rounded-lg bg-blue-50 p-3 text-lg font-bold">{one.label}</div>
        </>
      ) : (
        <Field label={t("vehicle")} required>
          <select name="vehicleId" className="input" defaultValue={selected ?? ""} required>
            <option value="">{t("select")}</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} ({fmtNum(v.km)} {t("km")})
              </option>
            ))}
          </select>
        </Field>
      )}
      {!isDriver && (
        <Field label={t("filledAt")}>
          <input name="filledAt" type="datetime-local" className="input" defaultValue={toDateTimeLocal(new Date())} />
        </Field>
      )}
      <div>
        <span className="label text-base">{t("odometerKm")} <span className="text-red-500">*</span></span>
        <input name="odometerKm" type="number" inputMode="numeric" className="input-big" placeholder={one ? String(one.km) : ""} required />
        {one && <span className="mt-1 block text-sm text-slate-500">{t("lastOdometer", { km: fmtNum(one.km) })}</span>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("liters")} required>
          <input name="liters" type="number" step="0.01" inputMode="decimal" className="input text-lg" required />
        </Field>
        <Field label={`${t("pricePerLiter")} (${currency})`} required>
          <input name="pricePerLiter" type="number" step="0.01" inputMode="decimal" className="input text-lg" required />
        </Field>
      </div>
      {!isDriver && (
        <Field label={t("totalAmount")} hint={`= ${t("liters")} × ${t("pricePerLiter")}`}>
          <input name="totalAmount" type="number" step="0.01" className="input" />
        </Field>
      )}
      <Field label={t("station")}>
        <input name="station" className="input" />
      </Field>
      <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3">
        <input type="checkbox" name="isFullTank" defaultChecked className="mt-0.5 h-6 w-6" />
        <span>
          <span className="font-semibold">{t("isFullTank")}</span>
          <span className="block text-sm text-slate-600">{t("fullTankHint")}</span>
        </span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <PhotoInput name="odoPhoto" label={t("photo") + " " + t("odometerPhoto")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} required={isDriver} />
        <PhotoInput name="receipt" label={t("photo") + " " + t("receiptPhoto")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} required={isDriver} />
      </div>
      <Field label={t("note")}>
        <input name="note" className="input" />
      </Field>
      <SubmitButton label={t("save")} pendingLabel={t("saving")} className="btn-big bg-blue-600 hover:bg-blue-700" />
    </ActionForm>
  );
}
