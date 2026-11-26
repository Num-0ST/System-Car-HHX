import { TripStartForm } from "@/components/TripForms";
import { PageHeader } from "@/components/ui";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { customerOptions, routeOptions, vehicleOptions } from "@/lib/options";

export default async function NewTrip() {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const vehicles = await vehicleOptions();
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={t("newTrip")} back="/trips" />
      <div className="card">
        <TripStartForm t={t} vehicles={vehicles} lastKm={0} routes={await routeOptions()} customers={await customerOptions()} photoRequired={false} />
      </div>
    </div>
  );
}
