import "server-only";
import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";

export async function routeOptions() {
  const rows = await db.select().from(schema.routes).where(isNull(schema.routes.deletedAt)).orderBy(asc(schema.routes.name));
  return rows.map((r) => ({ id: r.id, label: r.name, out: r.outboundDistanceKm }));
}

export async function customerOptions() {
  const rows = await db.select().from(schema.customers).where(isNull(schema.customers.deletedAt)).orderBy(asc(schema.customers.name));
  return rows.map((c) => ({ id: c.id, label: c.name }));
}

export async function vehicleOptions(driverId?: number | null) {
  const V = schema.vehicles;
  const rows = await db
    .select()
    .from(V)
    .where(and(isNull(V.deletedAt), ne(V.status, "SOLD"), driverId != null ? eq(V.currentDriverId, driverId) : undefined))
    .orderBy(asc(V.plateNo));
  return rows.map((v) => ({ id: v.id, label: v.plateNo, km: v.currentOdometer }));
}

export async function driverOptions() {
  const rows = await db.select().from(schema.drivers).where(isNull(schema.drivers.deletedAt)).orderBy(asc(schema.drivers.fullName));
  return rows.map((d) => ({ id: d.id, label: d.fullName }));
}
