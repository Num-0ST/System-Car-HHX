import { saveDriverAction } from "@/app/actions/drivers";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { PhotoInput } from "@/components/PhotoInput";
import { Field, Photo } from "@/components/ui";
import { schema } from "@/db";
import { getT } from "@/lib/i18n";

export async function DriverForm({ driver, username }: { driver?: typeof schema.drivers.$inferSelect; username?: string | null }) {
  const { t } = await getT();
  const d = driver;
  return (
    <ActionForm action={saveDriverAction.bind(null, d?.id ?? null)} className="space-y-4">
      <section className="card">
        <div className="grid-form">
          <Field label={t("fullName")} required>
            <input name="fullName" className="input" defaultValue={d?.fullName} required />
          </Field>
          <Field label={t("phone")}>
            <input name="phone" type="tel" className="input" defaultValue={d?.phone ?? ""} />
          </Field>
          <Field label={t("licenseNo")}>
            <input name="licenseNo" className="input" defaultValue={d?.licenseNo ?? ""} />
          </Field>
          <Field label={t("licenseType")}>
            <input name="licenseType" className="input" defaultValue={d?.licenseType ?? ""} />
          </Field>
          <Field label={t("licenseExpiry")}>
            <input name="licenseExpiry" type="date" className="input" defaultValue={d?.licenseExpiry ?? ""} />
          </Field>
          {d && (
            <label className="flex items-center gap-2 self-end pb-2">
              <input type="checkbox" name="active" defaultChecked={d.active} className="h-5 w-5" />
              <span>{t("active")}</span>
            </label>
          )}
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <PhotoInput name="photo" label={t("photo")} takeLabel={t("takePhoto")} retakeLabel={t("retakePhoto")} />
            </div>
            <Photo path={d?.photoPath} />
          </div>
        </div>
      </section>
      <section className="card">
        <h2 className="h2">{t("driverLogin")}</h2>
        <p className="mb-3 text-sm text-slate-500">{t("driverLoginHint")}</p>
        <div className="grid-form">
          <Field label={t("username")}>
            <input name="username" className="input" autoCapitalize="none" defaultValue={username ?? ""} />
          </Field>
          <Field label={username ? t("newPassword") : t("password")}>
            <input name="password" type="password" className="input" autoComplete="new-password" />
          </Field>
        </div>
      </section>
      <div className="flex justify-end">
        <SubmitButton label={t("save")} pendingLabel={t("saving")} className="btn-primary px-8 py-3" />
      </div>
    </ActionForm>
  );
}
