"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { diff, writeAudit } from "@/lib/audit";
import { MANAGERS, requireUser } from "@/lib/auth";
import { bool, FormError, handle, reqStr, str, type ActionState } from "@/lib/form";
import { maybeUpload } from "@/lib/upload";

const D = schema.drivers;

export async function saveDriverAction(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const res = await handle(async () => {
    const photoPath = await maybeUpload(fd.get("photo"), "drivers");
    const data = {
      fullName: reqStr(fd, "fullName", "fullName"),
      phone: str(fd, "phone"),
      licenseNo: str(fd, "licenseNo"),
      licenseType: str(fd, "licenseType"),
      licenseExpiry: str(fd, "licenseExpiry"),
      active: id ? bool(fd, "active") : true,
      ...(photoPath ? { photoPath } : {}),
    };
    const username = str(fd, "username")?.toLowerCase() ?? null;
    const password = str(fd, "password");
    if (password && password.length < 6) throw new FormError("passwordTooShort");

    await db.transaction(async (tx) => {
      let driverId = id;
      if (id) {
        const before = await tx.query.drivers.findFirst({ where: eq(D.id, id) });
        await tx.update(D).set(data).where(eq(D.id, id));
        const ch = before && diff(before as unknown as Record<string, unknown>, data);
        if (ch?.changed) await writeAudit(tx, { userId: user.id, action: "UPDATE", entity: "driver", entityId: id, before: ch.before, after: ch.after });
      } else {
        const [row] = await tx.insert(D).values({ ...data, createdById: user.id }).returning();
        driverId = row.id;
        await writeAudit(tx, { userId: user.id, action: "CREATE", entity: "driver", entityId: row.id, after: row });
      }
      // login account for the driver's phone
      const existing = await tx.query.users.findFirst({ where: eq(schema.users.driverId, driverId!) });
      if (existing) {
        const upd: Partial<typeof schema.users.$inferInsert> = { fullName: data.fullName, active: data.active };
        if (username && username !== existing.username) upd.username = username;
        if (password) upd.passwordHash = await bcrypt.hash(password, 10);
        await tx.update(schema.users).set(upd).where(eq(schema.users.id, existing.id));
      } else if (username) {
        if (!password) throw new FormError("passwordTooShort");
        await tx.insert(schema.users).values({
          username,
          passwordHash: await bcrypt.hash(password, 10),
          fullName: data.fullName,
          role: "DRIVER",
          driverId,
          createdById: user.id,
        });
        await writeAudit(tx, { userId: user.id, action: "CREATE", entity: "user", entityId: username, after: { username, role: "DRIVER", driverId } });
      }
    });
  }, "@username");
  if (res?.error) return res;
  revalidatePath("/drivers");
  redirect("/drivers");
}
