"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { bool, FormError, handle, idParam, reqStr, str, type ActionState } from "@/lib/form";

const ROLES = schema.roleEnum.enumValues as readonly string[];

export async function saveUserAction(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireUser(["ADMIN"]);
  const res = await handle(async () => {
    const role = str(fd, "role");
    if (!role || !ROLES.includes(role)) throw new FormError("required", { field: "@role" });
    const driverId = idParam(fd, "driverId");
    if (role === "DRIVER" && !driverId) throw new FormError("driverRoleNeedsDriver");
    const password = str(fd, "password");
    if ((!id && !password) || (password && password.length < 6)) throw new FormError("passwordTooShort");
    const active = id ? bool(fd, "active") : true;
    if (id === admin.id && !active) throw new FormError("cannotDisableSelf");
    const data = {
      username: reqStr(fd, "username", "username").toLowerCase(),
      fullName: reqStr(fd, "fullName", "fullName"),
      role: role as Role,
      driverId: role === "DRIVER" ? driverId : null,
      active,
      ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    };
    if (id) await db.update(schema.users).set(data).where(eq(schema.users.id, id));
    else await db.insert(schema.users).values({ ...data, passwordHash: data.passwordHash!, createdById: admin.id });
    const { passwordHash: _ph, ...safe } = data as typeof data & { passwordHash?: string };
    await writeAudit(db, { userId: admin.id, action: id ? "UPDATE" : "CREATE", entity: "user", entityId: id ?? data.username, after: { ...safe, passwordChanged: !!password } });
  }, "@username");
  if (res?.error) return res;
  revalidatePath("/users");
  redirect("/users");
}
