import { and, asc, eq, isNull } from "drizzle-orm";
import { saveVehicleAction } from "@/app/actions/vehicles";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { PhotoInput } from "@/components/PhotoInput";
import { Field, Photo } from "@/components/ui";
import { db, schema } from "@/db";
import { getT } from "@/lib/i18n";
import { typeName } from "@/lib/names";

type V = typeof schema.vehicles.$inferSelect;

export async function VehicleForm({ vehicle }: { vehicle?: V }) {
  const { t, lang } = await getT();
  const types = await db.select().from(schema.vehicleTypes).where(isNull(schema.vehicleTypes.deletedAt)).orderBy(asc(schema.vehicleTypes.id));
  const drivers = await db
    .select()
    .from(schema.drivers)
    .where(and(isNull(schema.drivers.deletedAt), eq(schema.drivers.active, true)))
    .orderBy(asc(schema.drivers.fullName));
  const v = vehicle;
  const action = saveVehicleAction.bind(null, v?.id ?? null);
  const n = (x: number | null | undefined) => (x == null ? "" : String(x));

  return (
    <ActionForm action={action} className="space-y-4">
      <section className="card">
        <h2 className="h2">{t("vehicleInfo")}</h2>
        <div className="grid-form">
          <Field label={t("plateNo")} required>
            <input name="plateNo" className="input uppercase" defaultValue={v?.plateNo} required />
          </Field>
          <Field label={t("vehicleType")} required>
            <select name="typeId" className="input" defaultValue={v?.typeId ?? ""} required>
              <option value="">{t("select")}</option>
              {types.map((ty) => (
                <option key={ty.id} value={ty.id}>
                  {typeName(ty, lang)} ({t(`cat_${ty.category}`)})
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("status")}>
            <select name="status" className="input" defaultValue={v?.status ?? "ACTIVE"}>
              {schema.vehicleStatusEnum.enumValues.map((s) => (
                <option key={s} value={s}>
                  {t(`vs_${s}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("brand")}>
            <input name="brand" className="input" defaultValue={v?.brand ?? ""} />
          </Field>
          <Field label={t("model")}>
            <input name="model" className="input" defaultValue={v?.model ?? ""} />
          </Field>
          <Field label={t("year")}>
            <input name="year" type="number" className="input" defaultValue={n(v?.year)} />
          </Field>
          <Field label={t("vin")}>
            <input name="vin" className="input" defaultValue={v?.vin ?? ""} />
          </Field>
          <Field label={t("engineNo")}>
            <input name="engineNo" className="input" defaultValue={v?.engineNo ?? ""} />
          </Field>
          <Field label={t("color")}>
            <input name="color" className="input" defaultValue={v?.color ?? ""} />
          </Field>
          <Field label={t("currentDriver")}>
            <select name="currentDriverId" className="input" defaultValue={v?.currentDriverId ?? ""}>
              <option value="">{t("none")}</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("initialOdometer")}>
            <input name="initialOdometer" type="number" inputMode="numeric" className="input" defaultValue={n(v?.initialOdometer)} />
          </Field>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <PhotoInput name="photo" label={t("vehiclePhoto")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} />
            </div>
            <Photo path={v?.photoPath} />
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="h2">{t("fuelInfo")}</h2>
        <div className="grid-form">
          <Field label={t("fuelType")}>
            <select name="fuelType" className="input" defaultValue={v?.fuelType ?? "DIESEL"}>
              <option value="DIESEL">{t("fuel_DIESEL")}</option>
              <option value="GASOLINE">{t("fuel_GASOLINE")}</option>
            </select>
          </Field>
          <Field label={t("tankCapacity")}>
            <input name="tankCapacityL" type="number" step="0.01" className="input" defaultValue={n(v?.tankCapacityL)} />
          </Field>
          <Field label={t("maxLoad")}>
            <input name="maxLoadTon" type="number" step="0.01" className="input" defaultValue={n(v?.maxLoadTon)} />
          </Field>
          <Field label={t("kplLoaded")} hint={t("kplHint")}>
            <input name="kplLoaded" type="number" step="0.01" className="input" defaultValue={n(v?.kplLoaded)} />
          </Field>
          <Field label={t("kplEmpty")} hint={t("kplHint")}>
            <input name="kplEmpty" type="number" step="0.01" className="input" defaultValue={n(v?.kplEmpty)} />
          </Field>
        </div>
      </section>

      <section className="card">
        <h2 className="h2">{t("costInfo")}</h2>
        <div className="grid-form">
          <Field label={t("purchasePrice")}>
            <input name="purchasePrice" type="number" step="0.01" className="input" defaultValue={n(v?.purchasePrice)} />
          </Field>
          <Field label={t("purchaseDate")}>
            <input name="purchaseDate" type="date" className="input" defaultValue={v?.purchaseDate ?? ""} />
          </Field>
          <Field label={t("usefulLife")}>
            <input name="usefulLifeYears" type="number" className="input" defaultValue={n(v?.usefulLifeYears)} />
          </Field>
          <Field label={t("salvageValue")}>
            <input name="salvageValue" type="number" step="0.01" className="input" defaultValue={n(v?.salvageValue)} />
          </Field>
          <Field label={t("marketValue")}>
            <input name="marketValue" type="number" step="0.01" className="input" defaultValue={n(v?.marketValue)} />
          </Field>
        </div>
        <Field label={t("note")} className="mt-4">
          <textarea name="notes" className="input" rows={2} defaultValue={v?.notes ?? ""} />
        </Field>
      </section>

      <div className="flex justify-end">
        <SubmitButton label={t("save")} pendingLabel={t("saving")} className="btn-primary px-8 py-3" />
      </div>
    </ActionForm>
  );
}
