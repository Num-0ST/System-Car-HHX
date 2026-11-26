import { DriverForm } from "@/components/DriverForm";
import { PageHeader } from "@/components/ui";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export default async function NewDriver() {
  await requireUser(MANAGERS);
  const { t } = await getT();
  return (
    <>
      <PageHeader title={t("addDriver")} back="/drivers" />
      <DriverForm />
    </>
  );
}
