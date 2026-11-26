import { FuelForm } from "@/components/FuelForm";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { vehicleOptions } from "@/lib/options";
import { getSettings } from "@/lib/settings";

export default async function NewFuel({ searchParams }: { searchParams: Promise<{ vehicle?: string }> }) {
  await requireUser(["ADMIN", "MANAGER", "ACCOUNTANT"]);
  const { t } = await getT();
  const s = await getSettings();
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={t("addFuel")} back="/fuel" />
      <div className="card">
        <FuelForm t={t} vehicles={await vehicleOptions()} selected={Number(sp.vehicle) || undefined} isDriver={false} currency={s.currency} />
      </div>
    </div>
  );
}
