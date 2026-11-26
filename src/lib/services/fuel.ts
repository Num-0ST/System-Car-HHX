import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import type { CurrentUser } from "../auth";
import { writeAudit } from "../audit";
import { expectedKpl, fuelEfficiency, fuelTotal, isFuelAnomaly, loadedEmptyKmBetween, type TripLegInput } from "../calc";
import { FormError } from "../errors";
import type { AppSettings } from "../settings";
import { notify } from "./notify";
import { addReading, assertOdometer, refreshVehicleOdometer } from "./odometer";

const F = schema.fuelLogs;
const OPEN = 1e12; // an open trip leg extends "to now"

export async function assertDriverOwnsVehicle(tx: Tx, user: CurrentUser, vehicleId: number) {
  if (user.role !== "DRIVER") return;
  const v = await tx.query.vehicles.findFirst({ where: eq(schema.vehicles.id, vehicleId) });
  if (!v || v.currentDriverId == null || v.currentDriverId !== user.driverId) throw new FormError("notYourVehicle");
}

/**
 * Recalculate km/L (full tank → full tank), expected km/L and anomaly flags for every fuel log of a vehicle.
 * Raises a FUEL_ANOMALY alert when a log newly becomes abnormal.
 */
export async function recomputeFuel(tx: Tx, vehicleId: number, settings: AppSettings) {
  const v = await tx.query.vehicles.findFirst({ where: eq(schema.vehicles.id, vehicleId), with: { type: true } });
  if (!v) return;
  const kplL = v.kplLoaded ?? v.type.defaultKplLoaded ?? v.kplEmpty ?? v.type.defaultKplEmpty;
  const kplE = v.kplEmpty ?? v.type.defaultKplEmpty ?? kplL;

  const logs = await tx.select().from(F).where(and(eq(F.vehicleId, vehicleId), isNull(F.deletedAt))).orderBy(asc(F.odometerKm), asc(F.filledAt));
  const trips = await tx
    .select()
    .from(schema.trips)
    .where(and(eq(schema.trips.vehicleId, vehicleId), isNull(schema.trips.deletedAt), inArray(schema.trips.status, ["STARTED", "ARRIVED", "COMPLETED"])));
  const legs: TripLegInput[] = trips.map((t) => ({
    kmStart: t.kmStart,
    kmArrive: t.status === "STARTED" ? OPEN : t.kmArrive,
    kmEnd: t.status === "ARRIVED" ? OPEN : t.kmEnd,
    outboundLoaded: t.outboundLoaded,
    returnLoaded: t.returnLoaded,
  }));

  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    const eff = fuelEfficiency(log, logs.slice(0, i));
    let kmPerLiter: number | null = null;
    let expected: number | null = null;
    let anomaly = false;
    if (eff) {
      kmPerLiter = eff.kmPerLiter;
      if (kplL && kplE) {
        const split = loadedEmptyKmBetween(legs, eff.fromKm, log.odometerKm);
        expected = expectedKpl(split.loadedKm, split.emptyKm, kplL, kplE);
        anomaly = isFuelAnomaly(kmPerLiter, expected, settings.fuelAnomalyPct);
      }
    }
    if (log.kmPerLiter !== kmPerLiter || log.expectedKmPerLiter !== expected || log.anomaly !== anomaly) {
      await tx.update(F).set({ kmPerLiter, expectedKmPerLiter: expected, anomaly }).where(eq(F.id, log.id));
      if (anomaly && !log.anomaly) {
        await notify(tx, "FUEL_ANOMALY", { plate: v.plateNo, kpl: kmPerLiter!, exp: expected! }, `/fuel?vehicle=${vehicleId}`, vehicleId, log.filledAt);
      }
    }
  }
}

export type FuelInput = {
  vehicleId: number;
  at: Date;
  odometerKm: number;
  liters: number;
  pricePerLiter: number;
  totalAmount?: number | null;
  station: string | null;
  isFullTank: boolean;
  receiptPhotoPath: string | null;
  odometerPhotoPath: string | null;
  note: string | null;
};

export async function addFuelLog(tx: Tx, user: CurrentUser, settings: AppSettings, input: FuelInput) {
  await assertDriverOwnsVehicle(tx, user, input.vehicleId);
  if (input.liters <= 0) throw new FormError("invalidNumber", { field: "@liters" });
  await assertOdometer(tx, input.vehicleId, input.odometerKm, input.at, settings.maxJumpKm);
  const v = await tx.query.vehicles.findFirst({ where: eq(schema.vehicles.id, input.vehicleId) });
  const [log] = await tx
    .insert(F)
    .values({
      vehicleId: input.vehicleId,
      driverId: user.driverId ?? v?.currentDriverId ?? null,
      filledAt: input.at,
      odometerKm: input.odometerKm,
      liters: input.liters,
      pricePerLiter: input.pricePerLiter,
      totalAmount: input.totalAmount ?? fuelTotal(input.liters, input.pricePerLiter),
      station: input.station,
      isFullTank: input.isFullTank,
      receiptPhotoPath: input.receiptPhotoPath,
      odometerPhotoPath: input.odometerPhotoPath,
      note: input.note,
      createdById: user.id,
    })
    .returning();
  await addReading(tx, { vehicleId: input.vehicleId, km: input.odometerKm, kind: "FUEL", photoPath: input.odometerPhotoPath, at: input.at, fuelLogId: log.id, userId: user.id });
  await recomputeFuel(tx, input.vehicleId, settings);
  await writeAudit(tx, { userId: user.id, action: "CREATE", entity: "fuel_log", entityId: log.id, after: log });
  return log;
}

export async function deleteFuelLog(tx: Tx, user: CurrentUser, settings: AppSettings, id: number) {
  const log = await tx.query.fuelLogs.findFirst({ where: and(eq(F.id, id), isNull(F.deletedAt)) });
  if (!log) return;
  const now = new Date();
  await tx.update(F).set({ deletedAt: now }).where(eq(F.id, id));
  await tx.update(schema.odometerReadings).set({ deletedAt: now }).where(eq(schema.odometerReadings.fuelLogId, id));
  await refreshVehicleOdometer(tx, log.vehicleId);
  await recomputeFuel(tx, log.vehicleId, settings);
  await writeAudit(tx, { userId: user.id, action: "DELETE", entity: "fuel_log", entityId: id, before: log });
}
