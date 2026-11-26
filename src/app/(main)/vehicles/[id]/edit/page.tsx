import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { VehicleForm } from "@/components/VehicleForm";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export default async function EditVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const id = Number((await params).id);
  const v = await db.query.vehicles.findFirst({ where: and(eq(schema.vehicles.id, id), isNull(schema.vehicles.deletedAt)) });
  if (!v) notFound();
  return (
    <>
      <PageHeader title={`${t("editVehicle")}: ${v.plateNo}`} back={`/vehicles/${id}`} />
      <VehicleForm vehicle={v} />
    </>
  );
}
