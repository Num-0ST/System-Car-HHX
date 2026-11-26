"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { MANAGERS, requireUser } from "@/lib/auth";
import { FormError, handle, idParam, int, num, reqInt, reqStr, str, type ActionState } from "@/lib/form";
import { getSettings, saveSettings } from "@/lib/settings";

export async function saveGeneralSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  return handle(async () => {
    const before = await getSettings();
    const cur = str(fd, "currency");
    const values = {
      companyName: str(fd, "companyName") ?? "",
      currency: (cur === "THB" || cur === "USD" ? cur : "LAK") as "LAK" | "THB" | "USD",
      gapToleranceKm: reqInt(fd, "gapToleranceKm", "gapToleranceKm"),
      distanceTolerancePct: reqInt(fd, "distanceTolerancePct", "distanceTolerancePct"),
      fuelAnomalyPct: reqInt(fd, "fuelAnomalyPct", "fuelAnomalyPct"),
      maxJumpKm: reqInt(fd, "maxJumpKm", "maxJumpKm"),
    };
    await saveSettings(values);
    await writeAudit(db, { userId: user.id, action: "UPDATE", entity: "settings", before, after: values });
    revalidatePath("/", "layout");
  });
}

export async function saveVehicleTypeAction(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const res = await handle(async () => {
    const cat = str(fd, "category");
    if (cat !== "HEAVY" && cat !== "LIGHT") throw new FormError("required", { field: "@category" });
    const data = {
      code: reqStr(fd, "code", "code").toUpperCase(),
      nameLo: reqStr(fd, "nameLo", "nameLo"),
      nameTh: str(fd, "nameTh") ?? reqStr(fd, "nameLo", "nameLo"),
      nameEn: str(fd, "nameEn") ?? reqStr(fd, "nameLo", "nameLo"),
      category: cat as "HEAVY" | "LIGHT",
      wheels: int(fd, "wheels", "wheels"),
      defaultKplLoaded: num(fd, "defaultKplLoaded", "kplLoaded"),
      defaultKplEmpty: num(fd, "defaultKplEmpty", "kplEmpty"),
      defaultMaxLoadTon: num(fd, "defaultMaxLoadTon", "maxLoad"),
    };
    if (id) await db.update(schema.vehicleTypes).set(data).where(eq(schema.vehicleTypes.id, id));
    else await db.insert(schema.vehicleTypes).values({ ...data, createdById: user.id });
    await writeAudit(db, { userId: user.id, action: id ? "UPDATE" : "CREATE", entity: "vehicle_type", entityId: id, after: data });
  }, "@code");
  if (res?.error) return res;
  redirect("/settings/vehicle-types");
}

export async function saveRouteAction(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const res = await handle(async () => {
    const origin = reqStr(fd, "origin", "origin");
    const destination = reqStr(fd, "destination", "destination");
    const out = reqInt(fd, "outboundDistanceKm", "outboundDistance");
    const data = {
      name: str(fd, "name") ?? `${origin} – ${destination}`,
      origin,
      destination,
      outboundDistanceKm: out,
      returnDistanceKm: int(fd, "returnDistanceKm", "returnDistance") ?? out,
    };
    if (id) await db.update(schema.routes).set(data).where(eq(schema.routes.id, id));
    else await db.insert(schema.routes).values({ ...data, createdById: user.id });
    await writeAudit(db, { userId: user.id, action: id ? "UPDATE" : "CREATE", entity: "route", entityId: id, after: data });
  });
  if (res?.error) return res;
  redirect("/settings/routes");
}

export async function saveCustomerAction(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const res = await handle(async () => {
    const data = { name: reqStr(fd, "name", "name"), phone: str(fd, "phone"), address: str(fd, "address") };
    if (id) await db.update(schema.customers).set(data).where(eq(schema.customers.id, id));
    else await db.insert(schema.customers).values({ ...data, createdById: user.id });
    await writeAudit(db, { userId: user.id, action: id ? "UPDATE" : "CREATE", entity: "customer", entityId: id, after: data });
  });
  if (res?.error) return res;
  redirect("/settings/customers");
}

export async function deleteMasterAction(fd: FormData) {
  const user = await requireUser(MANAGERS);
  const id = idParam(fd, "id");
  const kind = str(fd, "kind");
  if (!id) return;
  const table = kind === "route" ? schema.routes : kind === "customer" ? schema.customers : null;
  if (!table) return;
  await db.update(table).set({ deletedAt: new Date() }).where(eq(table.id, id));
  await writeAudit(db, { userId: user.id, action: "DELETE", entity: kind!, entityId: id });
  revalidatePath(`/settings/${kind}s`);
}
