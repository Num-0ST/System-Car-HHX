import "server-only";
import { and, desc, eq, gt, inArray, isNull, like, lt, ne } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import type { CurrentUser } from "../auth";
import { diff, writeAudit } from "../audit";
import { isDistanceAbnormal, isGapFlagged, nextDocNo, odometerGap, tripDistances } from "../calc";
import { FormError } from "../errors";
import type { AppSettings } from "../settings";
import { assertDriverOwnsVehicle, recomputeFuel } from "./fuel";
import { notify } from "./notify";
import { addReading, assertOdometer, refreshVehicleOdometer } from "./odometer";

const T = schema.trips;
const R = schema.odometerReadings;
const OPEN_STATUSES = ["STARTED", "ARRIVED"] as const;

export async function openTripOf(tx: Tx, vehicleId: number) {
  const [t] = await tx
    .select()
    .from(T)
    .where(and(eq(T.vehicleId, vehicleId), isNull(T.deletedAt), inArray(T.status, [...OPEN_STATUSES])))
    .limit(1);
  return t ?? null;
}

/** km at the end of the previous completed trip (null if none and no starting odometer) */
async function previousEndKm(tx: Tx, vehicleId: number, before: Date, excludeTripId?: number) {
  const [p] = await tx
    .select({ kmEnd: T.kmEnd })
    .from(T)
    .where(
      and(
        eq(T.vehicleId, vehicleId),
        isNull(T.deletedAt),
        eq(T.status, "COMPLETED"),
        lt(T.startedAt, before),
        excludeTripId ? ne(T.id, excludeTripId) : undefined,
      ),
    )
    .orderBy(desc(T.startedAt))
    .limit(1);
  if (p?.kmEnd != null) return p.kmEnd;
  const v = await tx.query.vehicles.findFirst({ where: eq(schema.vehicles.id, vehicleId) });
  return v && v.initialOdometer > 0 ? v.initialOdometer : null;
}

async function newTripNo(tx: Tx, at: Date) {
  const year = at.getFullYear();
  const [last] = await tx.select({ no: T.tripNo }).from(T).where(like(T.tripNo, `TR-${year}-%`)).orderBy(desc(T.tripNo)).limit(1);
  return nextDocNo("TR", year, last?.no ?? null);
}

export type StartTripInput = {
  vehicleId: number;
  kmStart: number;
  photoPath: string | null;
  routeId: number | null;
  customerId: number | null;
  origin: string | null;
  destination: string | null;
  cargo: string | null;
  weightTon: number | null;
  outboundLoaded: boolean;
  returnLoaded: boolean;
  note: string | null;
  at?: Date;
};

export async function startTrip(tx: Tx, user: CurrentUser, s: AppSettings, input: StartTripInput) {
  await assertDriverOwnsVehicle(tx, user, input.vehicleId);
  const v = await tx.query.vehicles.findFirst({ where: and(eq(schema.vehicles.id, input.vehicleId), isNull(schema.vehicles.deletedAt)) });
  if (!v) throw new FormError("required", { field: "@vehicle" });
  const open = await openTripOf(tx, v.id);
  if (open) throw new FormError("activeTripExists", { no: open.tripNo });

  const at = input.at ?? new Date();
  await assertOdometer(tx, v.id, input.kmStart, at, s.maxJumpKm);

  const prevEnd = await previousEndKm(tx, v.id, at);
  const gapKm = odometerGap(input.kmStart, prevEnd);
  const flagGap = isGapFlagged(gapKm, s.gapToleranceKm);

  const route = input.routeId ? await tx.query.routes.findFirst({ where: eq(schema.routes.id, input.routeId) }) : null;
  const tripNo = await newTripNo(tx, at);
  const [trip] = await tx
    .insert(T)
    .values({
      tripNo,
      vehicleId: v.id,
      driverId: user.driverId ?? v.currentDriverId,
      routeId: route?.id ?? null,
      customerId: input.customerId,
      origin: input.origin ?? route?.origin ?? null,
      destination: input.destination ?? route?.destination ?? null,
      cargo: input.cargo,
      weightTon: input.weightTon,
      outboundLoaded: input.outboundLoaded,
      returnLoaded: input.returnLoaded,
      kmStart: input.kmStart,
      startedAt: at,
      gapKm,
      flagGap,
      note: input.note,
      createdById: user.id,
    })
    .returning();
  await addReading(tx, { vehicleId: v.id, km: input.kmStart, kind: "TRIP_START", photoPath: input.photoPath, at, tripId: trip.id, userId: user.id });
  if (flagGap) await notify(tx, "ODOMETER_GAP", { plate: v.plateNo, km: gapKm, trip: tripNo }, `/trips/${trip.id}`, v.id, at);
  await writeAudit(tx, { userId: user.id, action: "CREATE", entity: "trip", entityId: trip.id, after: trip });
  return trip;
}

async function loadTrip(tx: Tx, user: CurrentUser, tripId: number) {
  const trip = await tx.query.trips.findFirst({ where: and(eq(T.id, tripId), isNull(T.deletedAt)), with: { vehicle: true, route: true } });
  if (!trip) throw new FormError("wrongStep");
  await assertDriverOwnsVehicle(tx, user, trip.vehicleId);
  return trip;
}

export async function arriveTrip(tx: Tx, user: CurrentUser, s: AppSettings, tripId: number, km: number, photoPath: string | null, at = new Date()) {
  const trip = await loadTrip(tx, user, tripId);
  if (trip.status !== "STARTED") throw new FormError("wrongStep");
  await assertOdometer(tx, trip.vehicleId, km, at, s.maxJumpKm, { minKm: trip.kmStart });
  const { outboundKm } = tripDistances(trip.kmStart, km);
  const flagOutboundDistance = isDistanceAbnormal(outboundKm, trip.route?.outboundDistanceKm ?? null, s.distanceTolerancePct);
  await tx.update(T).set({ kmArrive: km, arrivedAt: at, outboundKm, flagOutboundDistance, status: "ARRIVED" }).where(eq(T.id, trip.id));
  await addReading(tx, { vehicleId: trip.vehicleId, km, kind: "TRIP_ARRIVE", photoPath, at, tripId: trip.id, userId: user.id });
  if (flagOutboundDistance)
    await notify(tx, "OUTBOUND_DISTANCE", { plate: trip.vehicle.plateNo, trip: trip.tripNo, km: outboundKm!, std: trip.route!.outboundDistanceKm }, `/trips/${trip.id}`, trip.vehicleId, at);
}

export type EndTripExtras = {
  returnLoaded: boolean;
  revenue: number | null;
  tollCost: number | null;
  allowance: number | null;
  otherCost: number | null;
  note: string | null;
};

export async function endTrip(tx: Tx, user: CurrentUser, s: AppSettings, tripId: number, km: number, photoPath: string | null, extras: EndTripExtras, at = new Date()) {
  const trip = await loadTrip(tx, user, tripId);
  if (trip.status !== "ARRIVED" || trip.kmArrive == null) throw new FormError("wrongStep");
  await assertOdometer(tx, trip.vehicleId, km, at, s.maxJumpKm, { minKm: trip.kmArrive });
  const d = tripDistances(trip.kmStart, trip.kmArrive, km);
  const flagReturnDistance = isDistanceAbnormal(d.returnKm, trip.route?.returnDistanceKm ?? null, s.distanceTolerancePct);
  await tx
    .update(T)
    .set({
      kmEnd: km,
      endedAt: at,
      returnKm: d.returnKm,
      totalKm: d.totalKm,
      flagReturnDistance,
      status: "COMPLETED",
      returnLoaded: extras.returnLoaded,
      revenue: extras.revenue ?? trip.revenue,
      tollCost: extras.tollCost,
      allowance: extras.allowance,
      otherCost: extras.otherCost,
      note: extras.note ?? trip.note,
    })
    .where(eq(T.id, trip.id));
  await addReading(tx, { vehicleId: trip.vehicleId, km, kind: "TRIP_END", photoPath, at, tripId: trip.id, userId: user.id });
  if (flagReturnDistance)
    await notify(tx, "RETURN_DISTANCE", { plate: trip.vehicle.plateNo, trip: trip.tripNo, km: d.returnKm!, std: trip.route!.returnDistanceKm }, `/trips/${trip.id}`, trip.vehicleId, at);
  await recomputeFuel(tx, trip.vehicleId, s);
}

export type TripEdit = {
  kmStart: number;
  kmArrive: number | null;
  kmEnd: number | null;
  driverId: number | null;
  routeId: number | null;
  customerId: number | null;
  origin: string | null;
  destination: string | null;
  cargo: string | null;
  weightTon: number | null;
  outboundLoaded: boolean;
  returnLoaded: boolean;
  revenue: number | null;
  tollCost: number | null;
  allowance: number | null;
  otherCost: number | null;
  note: string | null;
};

/** Manager correction of a trip. Every change is kept in the audit log with the reason. */
export async function editTrip(tx: Tx, user: CurrentUser, s: AppSettings, tripId: number, e: TripEdit, reason: string) {
  const trip = await tx.query.trips.findFirst({ where: and(eq(T.id, tripId), isNull(T.deletedAt)) });
  if (!trip) throw new FormError("wrongStep");
  // a step can only be filled if the trip reached it
  const kmArrive = trip.status === "STARTED" ? null : e.kmArrive;
  const kmEnd = trip.status === "COMPLETED" || trip.status === "CANCELLED" ? e.kmEnd : null;
  if (kmArrive != null && kmArrive < e.kmStart) throw new FormError("odo_LOWER_THAN_PREVIOUS", { limit: e.kmStart.toLocaleString("en-US") });
  if (kmEnd != null && kmArrive != null && kmEnd < kmArrive) throw new FormError("odo_LOWER_THAN_PREVIOUS", { limit: kmArrive.toLocaleString("en-US") });

  const own = await tx.select().from(R).where(and(eq(R.tripId, trip.id), isNull(R.deletedAt)));
  const ownIds = own.map((r) => r.id);
  const byKind = (k: string) => own.find((r) => r.kind === k);
  const checks: [string, number | null, Date | null][] = [
    ["TRIP_START", e.kmStart, trip.startedAt],
    ["TRIP_ARRIVE", kmArrive, trip.arrivedAt],
    ["TRIP_END", kmEnd, trip.endedAt],
  ];
  for (const [, km, at] of checks) if (km != null && at) await assertOdometer(tx, trip.vehicleId, km, at, s.maxJumpKm, { exclude: ownIds });

  const route = e.routeId ? await tx.query.routes.findFirst({ where: eq(schema.routes.id, e.routeId) }) : null;
  const d = tripDistances(e.kmStart, kmArrive, kmEnd);
  const gapKm = odometerGap(e.kmStart, await previousEndKm(tx, trip.vehicleId, trip.startedAt, trip.id));
  const next = {
    ...e,
    kmArrive,
    kmEnd,
    ...d,
    gapKm,
    flagGap: isGapFlagged(gapKm, s.gapToleranceKm),
    flagOutboundDistance: isDistanceAbnormal(d.outboundKm, route?.outboundDistanceKm ?? null, s.distanceTolerancePct),
    flagReturnDistance: isDistanceAbnormal(d.returnKm, route?.returnDistanceKm ?? null, s.distanceTolerancePct),
  };
  const ch = diff(trip as unknown as Record<string, unknown>, next);
  if (!ch.changed) return;
  await tx.update(T).set(next).where(eq(T.id, trip.id));
  for (const [kind, km] of checks) {
    const r = byKind(kind);
    if (r && km != null && r.km !== km) await tx.update(R).set({ km }).where(eq(R.id, r.id));
  }
  // the following trip's "unrecorded km" depends on this trip's end
  const [following] = await tx
    .select()
    .from(T)
    .where(and(eq(T.vehicleId, trip.vehicleId), isNull(T.deletedAt), gt(T.startedAt, trip.startedAt), ne(T.status, "CANCELLED")))
    .orderBy(T.startedAt)
    .limit(1);
  if (following && kmEnd != null) {
    const g = odometerGap(following.kmStart, kmEnd);
    await tx.update(T).set({ gapKm: g, flagGap: isGapFlagged(g, s.gapToleranceKm) }).where(eq(T.id, following.id));
  }
  await refreshVehicleOdometer(tx, trip.vehicleId);
  await recomputeFuel(tx, trip.vehicleId, s);
  await writeAudit(tx, { userId: user.id, action: "UPDATE", entity: "trip", entityId: trip.id, before: ch.before, after: ch.after, reason });
}

export async function cancelTrip(tx: Tx, user: CurrentUser, tripId: number, reason: string) {
  const trip = await tx.query.trips.findFirst({ where: and(eq(T.id, tripId), isNull(T.deletedAt)) });
  if (!trip || trip.status === "CANCELLED") return;
  await tx.update(T).set({ status: "CANCELLED" }).where(eq(T.id, tripId));
  await writeAudit(tx, { userId: user.id, action: "UPDATE", entity: "trip", entityId: tripId, before: { status: trip.status }, after: { status: "CANCELLED" }, reason });
}
