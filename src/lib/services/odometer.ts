import "server-only";
import { and, asc, desc, eq, gt, isNull, lte, max, notInArray, sql } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import { checkOdometer } from "../calc";
import { FormError } from "../errors";

const R = schema.odometerReadings;

/** Readings just before and just after `at` for a vehicle (ignoring the given reading ids). */
export async function neighbours(tx: Tx, vehicleId: number, at: Date, exclude: number[] = []) {
  const base = and(eq(R.vehicleId, vehicleId), isNull(R.deletedAt), exclude.length ? notInArray(R.id, exclude) : undefined);
  const [prev] = await tx.select().from(R).where(and(base, lte(R.recordedAt, at))).orderBy(desc(R.recordedAt), desc(R.km)).limit(1);
  const [next] = await tx.select().from(R).where(and(base, gt(R.recordedAt, at))).orderBy(asc(R.recordedAt), asc(R.km)).limit(1);
  return { prev: prev ?? null, next: next ?? null };
}

/** Validates a new/changed odometer value against the vehicle timeline; throws FormError. */
export async function assertOdometer(
  tx: Tx,
  vehicleId: number,
  km: number,
  at: Date,
  maxJumpKm: number,
  opts: { exclude?: number[]; minKm?: number | null } = {},
) {
  const v = await tx.query.vehicles.findFirst({ where: eq(schema.vehicles.id, vehicleId) });
  const { prev, next } = await neighbours(tx, vehicleId, at, opts.exclude);
  const prevKm = Math.max(prev?.km ?? v?.initialOdometer ?? 0, opts.minKm ?? 0);
  const res = checkOdometer(km, prevKm, next?.km ?? null, maxJumpKm);
  if (!res.ok) throw new FormError(`odo_${res.code}`, res.limit != null ? { limit: res.limit.toLocaleString("en-US") } : undefined);
}

export async function addReading(
  tx: Tx,
  r: { vehicleId: number; km: number; kind: (typeof schema.readingKindEnum.enumValues)[number]; photoPath?: string | null; at?: Date; tripId?: number; fuelLogId?: number; userId: number },
) {
  await tx.insert(R).values({
    vehicleId: r.vehicleId,
    km: r.km,
    kind: r.kind,
    photoPath: r.photoPath ?? null,
    recordedAt: r.at ?? new Date(),
    tripId: r.tripId ?? null,
    fuelLogId: r.fuelLogId ?? null,
    recordedById: r.userId,
  });
  await refreshVehicleOdometer(tx, r.vehicleId);
}

/** vehicles.current_odometer = highest live reading (or the starting odometer) */
export async function refreshVehicleOdometer(tx: Tx, vehicleId: number) {
  const [row] = await tx
    .select({ m: max(R.km) })
    .from(R)
    .where(and(eq(R.vehicleId, vehicleId), isNull(R.deletedAt)));
  await tx
    .update(schema.vehicles)
    .set({ currentOdometer: sql`greatest(${schema.vehicles.initialOdometer}, ${row?.m ?? 0})` })
    .where(eq(schema.vehicles.id, vehicleId));
}
