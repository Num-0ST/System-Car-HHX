import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { DriverForm } from "@/components/DriverForm";
import { PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export default async function EditDriver({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(MANAGERS);
  const { t } = await getT();
  const id = Number((await params).id);
  const d = await db.query.drivers.findFirst({ where: eq(schema.drivers.id, id), with: { user: true } });
  if (!d) notFound();
  return (
    <>
      <PageHeader title={`${t("editDriver")}: ${d.fullName}`} back="/drivers" />
      <DriverForm driver={d} username={d.user?.username} />
    </>
  );
}
