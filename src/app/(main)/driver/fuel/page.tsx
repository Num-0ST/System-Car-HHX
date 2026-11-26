import { FuelForm } from "@/components/FuelForm";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { vehicleOptions } from "@/lib/options";
import { getSettings } from "@/lib/settings";

export default async function DriverFuel({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const user = await requireUser(["DRIVER"]);
  const { t } = await getT();
  const s = await getSettings();
  const vehicles = await vehicleOptions(user.driverId ?? -1);
  if (vehicles.length === 0) return <div className="card mx-auto mt-8 max-w-md text-center text-lg">🚫 {t("noVehicleAssigned")}</div>;
  const sp = await searchParams;
  const v = vehicles.find((x) => String(x.id) === sp.v) ?? vehicles[0];
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="h1 mb-4">{t("addFuel")}</h1>
      <div className="card">
        <FuelForm t={t} vehicles={[v]} isDriver currency={s.currency} />
      </div>
    </div>
  );
}
