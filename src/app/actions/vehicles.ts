"use server";
import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { DocType, VehicleStatus } from "@/db/schema";
import { diff, writeAudit } from "@/lib/audit";
import { MANAGERS, requireUser } from "@/lib/auth";
import { FormError, handle, idParam, int, num, reqStr, str, type ActionState } from "@/lib/form";
import { refreshVehicleOdometer } from "@/lib/services/odometer";
import { maybeUpload } from "@/lib/upload";

const V = schema.vehicles;

export async function saveVehicleAction(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  let savedId = id;
  const res = await handle(async () => {
    const typeId = idParam(fd, "typeId");
    if (!typeId) throw new FormError("required", { field: "@vehicleType" });
    const photoPath = await maybeUpload(fd.get("photo"), "vehicles");
    const data = {
      plateNo: reqStr(fd, "plateNo", "plateNo").toUpperCase(),
      typeId,
      brand: str(fd, "brand"),
      model: str(fd, "model"),
      year: int(fd, "year", "year"),
      vin: str(fd, "vin"),
      engineNo: str(fd, "engineNo"),
      color: str(fd, "color"),
      fuelType: (str(fd, "fuelType") ?? "DIESEL") as "DIESEL" | "GASOLINE",
      tankCapacityL: num(fd, "tankCapacityL", "tankCapacity"),
      kplLoaded: num(fd, "kplLoaded", "kplLoaded"),
      kplEmpty: num(fd, "kplEmpty", "kplEmpty"),
      maxLoadTon: num(fd, "maxLoadTon", "maxLoad"),
      purchasePrice: num(fd, "purchasePrice", "purchasePrice"),
      purchaseDate: str(fd, "purchaseDate"),
      usefulLifeYears: int(fd, "usefulLifeYears", "usefulLife"),
      salvageValue: num(fd, "salvageValue", "salvageValue"),
      marketValue: num(fd, "marketValue", "marketValue"),
      status: (str(fd, "status") ?? "ACTIVE") as VehicleStatus,
      initialOdometer: int(fd, "initialOdometer", "initialOdometer") ?? 0,
      currentDriverId: idParam(fd, "currentDriverId"),
      notes: str(fd, "notes"),
      ...(photoPath ? { photoPath } : {}),
    };

    await db.transaction(async (tx) => {
      const before = id ? await tx.query.vehicles.findFirst({ where: eq(V.id, id) }) : null;
      const marketChanged = !before || before.marketValue !== data.marketValue;
      const values = { ...data, ...(marketChanged && data.marketValue != null ? { marketValueUpdatedAt: new Date() } : {}) };
      let vid: number;
      if (before) {
        await tx.update(V).set(values).where(eq(V.id, before.id));
        vid = before.id;
        const ch = diff(before as unknown as Record<string, unknown>, data);
        if (ch.changed) await writeAudit(tx, { userId: user.id, action: "UPDATE", entity: "vehicle", entityId: vid, before: ch.before, after: ch.after });
      } else {
        const [row] = await tx.insert(V).values({ ...values, currentOdometer: data.initialOdometer, createdById: user.id }).returning();
        vid = row.id;
        await writeAudit(tx, { userId: user.id, action: "CREATE", entity: "vehicle", entityId: vid, after: row });
      }
      savedId = vid;
      await refreshVehicleOdometer(tx, vid);

      // driver assignment history; one driver drives one truck at a time
      if ((before?.currentDriverId ?? null) !== data.currentDriverId) {
        const now = new Date();
        await tx
          .update(schema.vehicleDriverHistory)
          .set({ endDate: now })
          .where(and(eq(schema.vehicleDriverHistory.vehicleId, vid), isNull(schema.vehicleDriverHistory.endDate)));
        if (data.currentDriverId) {
          const others = await tx.select().from(V).where(and(eq(V.currentDriverId, data.currentDriverId), ne(V.id, vid)));
          for (const o of others) {
            await tx.update(V).set({ currentDriverId: null }).where(eq(V.id, o.id));
            await tx
              .update(schema.vehicleDriverHistory)
              .set({ endDate: now })
              .where(and(eq(schema.vehicleDriverHistory.vehicleId, o.id), isNull(schema.vehicleDriverHistory.endDate)));
          }
          await tx.insert(schema.vehicleDriverHistory).values({ vehicleId: vid, driverId: data.currentDriverId, startDate: now, createdById: user.id });
        }
      }
    });
  }, "@plateNo");
  if (res?.error) return res;
  revalidatePath("/vehicles");
  redirect(`/vehicles/${savedId}`);
}

export async function addDocumentAction(vehicleId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const res = await handle(async () => {
    const expiryDate = reqStr(fd, "expiryDate", "expiryDate");
    const filePath = await maybeUpload(fd.get("file"), "documents", true);
    const [row] = await db
      .insert(schema.vehicleDocuments)
      .values({
        vehicleId,
        docType: (str(fd, "docType") ?? "OTHER") as DocType,
        docNo: str(fd, "docNo"),
        issueDate: str(fd, "issueDate"),
        expiryDate,
        filePath,
        note: str(fd, "note"),
        createdById: user.id,
      })
      .returning();
    await writeAudit(db, { userId: user.id, action: "CREATE", entity: "vehicle_document", entityId: row.id, after: row });
  });
  revalidatePath(`/vehicles/${vehicleId}`);
  return res;
}

export async function deleteDocumentAction(fd: FormData) {
  const user = await requireUser(MANAGERS);
  const id = idParam(fd, "id");
  if (!id) return;
  const [row] = await db.update(schema.vehicleDocuments).set({ deletedAt: new Date() }).where(eq(schema.vehicleDocuments.id, id)).returning();
  if (row) {
    await writeAudit(db, { userId: user.id, action: "DELETE", entity: "vehicle_document", entityId: id, before: row });
    revalidatePath(`/vehicles/${row.vehicleId}`);
  }
}
