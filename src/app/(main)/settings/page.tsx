import { saveGeneralSettingsAction } from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { SettingsTabs } from "@/components/SettingsTabs";
import { Field, PageHeader } from "@/components/ui";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";

export default async function SettingsPage() {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const s = await getSettings();
  return (
    <>
      <PageHeader title={t("navSettings")} />
      <SettingsTabs t={t} active="/settings" />
      <ActionForm action={saveGeneralSettingsAction} className="card max-w-2xl space-y-4">
        <Field label={t("companyName")}>
          <input name="companyName" className="input" defaultValue={s.companyName} />
        </Field>
        <Field label={t("currency")}>
          <select name="currency" className="input" defaultValue={s.currency}>
            <option value="LAK">LAK — ກີບ (₭)</option>
            <option value="THB">THB — บาท (฿)</option>
            <option value="USD">USD ($)</option>
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("gapToleranceKm")}>
            <input name="gapToleranceKm" type="number" className="input" defaultValue={s.gapToleranceKm} required />
          </Field>
          <Field label={t("distanceTolerancePct")}>
            <input name="distanceTolerancePct" type="number" className="input" defaultValue={s.distanceTolerancePct} required />
          </Field>
          <Field label={t("fuelAnomalyPct")}>
            <input name="fuelAnomalyPct" type="number" className="input" defaultValue={s.fuelAnomalyPct} required />
          </Field>
          <Field label={t("maxJumpKm")}>
            <input name="maxJumpKm" type="number" className="input" defaultValue={s.maxJumpKm} required />
          </Field>
        </div>
        <SubmitButton label={t("save")} pendingLabel={t("saving")} />
      </ActionForm>
    </>
  );
}
