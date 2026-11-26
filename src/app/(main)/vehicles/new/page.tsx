import { PageHeader } from "@/components/ui";
import { VehicleForm } from "@/components/VehicleForm";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export default async function NewVehiclePage() {
  await requireUser(MANAGERS);
  const { t } = await getT();
  return (
    <>
      <PageHeader title={t("addVehicle")} back="/vehicles" />
      <VehicleForm />
    </>
  );
}
