"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { idParam } from "@/lib/form";

export async function resolveAlertAction(fd: FormData) {
  const user = await requireUser(MANAGERS);
  const id = idParam(fd, "id");
  if (!id) return;
  await db.update(schema.notifications).set({ resolvedAt: new Date(), resolvedById: user.id }).where(eq(schema.notifications.id, id));
  revalidatePath("/", "layout");
}
