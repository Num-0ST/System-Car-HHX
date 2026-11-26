"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { bool, FormError, handle, idParam, int, num, reqInt, str, type ActionState } from "@/lib/form";
import { arriveTrip, cancelTrip, editTrip, endTrip, startTrip } from "@/lib/services/trips";
import { getSettings } from "@/lib/settings";
import { hasFile, saveUpload } from "@/lib/upload";

const TRIP_ROLES = ["ADMIN", "MANAGER", "DRIVER"] as const;

async function odometerPhoto(fd: FormData, required: boolean) {
  const f = fd.get("photo");
  if (!hasFile(f)) {
    if (required) throw new FormError("photoRequired", { field: "@odometerPhoto" });
    return null;
  }
  return saveUpload(f, "odometer");
}

const done = (role: string, tripId: number) => (role === "DRIVER" ? "/driver" : `/trips/${tripId}`);

export async function startTripAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser([...TRIP_ROLES]);
  const s = await getSettings();
  let tripId = 0;
  const res = await handle(async () => {
    const vehicleId = idParam(fd, "vehicleId");
    if (!vehicleId) throw new FormError("required", { field: "@vehicle" });
    const kmStart = reqInt(fd, "km", "kmStart");
    const photoPath = await odometerPhoto(fd, user.role === "DRIVER");
    const trip = await db.transaction((tx) =>
      startTrip(tx, user, s, {
        vehicleId,
        kmStart,
        photoPath,
        routeId: idParam(fd, "routeId"),
        customerId: idParam(fd, "customerId"),
        origin: str(fd, "origin"),
        destination: str(fd, "destination"),
        cargo: str(fd, "cargo"),
        weightTon: num(fd, "weightTon", "weightTon"),
        outboundLoaded: bool(fd, "outboundLoaded"),
        returnLoaded: bool(fd, "returnLoaded"),
        note: str(fd, "note"),
      }),
    );
    tripId = trip.id;
  });
  if (res?.error) return res;
  revalidatePath("/", "layout");
  redirect(done(user.role, tripId));
}

export async function arriveTripAction(tripId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser([...TRIP_ROLES]);
  const s = await getSettings();
  const res = await handle(async () => {
    const km = reqInt(fd, "km", "kmArrive");
    const photoPath = await odometerPhoto(fd, user.role === "DRIVER");
    await db.transaction((tx) => arriveTrip(tx, user, s, tripId, km, photoPath));
  });
  if (res?.error) return res;
  revalidatePath("/", "layout");
  redirect(done(user.role, tripId));
}

export async function endTripAction(tripId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser([...TRIP_ROLES]);
  const s = await getSettings();
  const res = await handle(async () => {
    const km = reqInt(fd, "km", "kmEnd");
    const photoPath = await odometerPhoto(fd, user.role === "DRIVER");
    await db.transaction((tx) =>
      endTrip(tx, user, s, tripId, km, photoPath, {
        returnLoaded: bool(fd, "returnLoaded"),
        revenue: num(fd, "revenue", "revenue"),
        tollCost: num(fd, "tollCost", "tollCost"),
        allowance: num(fd, "allowance", "allowance"),
        otherCost: num(fd, "otherCost", "otherCost"),
        note: str(fd, "note"),
      }),
    );
  });
  if (res?.error) return res;
  revalidatePath("/", "layout");
  redirect(done(user.role, tripId));
}

export async function editTripAction(tripId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const s = await getSettings();
  const res = await handle(async () => {
    const reason = str(fd, "reason");
    if (!reason) throw new FormError("reasonRequired");
    await db.transaction((tx) =>
      editTrip(
        tx,
        user,
        s,
        tripId,
        {
          kmStart: reqInt(fd, "kmStart", "kmStart"),
          kmArrive: int(fd, "kmArrive", "kmArrive"),
          kmEnd: int(fd, "kmEnd", "kmEnd"),
          driverId: idParam(fd, "driverId"),
          routeId: idParam(fd, "routeId"),
          customerId: idParam(fd, "customerId"),
          origin: str(fd, "origin"),
          destination: str(fd, "destination"),
          cargo: str(fd, "cargo"),
          weightTon: num(fd, "weightTon", "weightTon"),
          outboundLoaded: bool(fd, "outboundLoaded"),
          returnLoaded: bool(fd, "returnLoaded"),
          revenue: num(fd, "revenue", "revenue"),
          tollCost: num(fd, "tollCost", "tollCost"),
          allowance: num(fd, "allowance", "allowance"),
          otherCost: num(fd, "otherCost", "otherCost"),
          note: str(fd, "note"),
        },
        reason,
      ),
    );
  });
  revalidatePath(`/trips/${tripId}`);
  return res;
}

export async function cancelTripAction(tripId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(MANAGERS);
  const res = await handle(async () => {
    const reason = str(fd, "reason");
    if (!reason) throw new FormError("reasonRequired");
    await db.transaction((tx) => cancelTrip(tx, user, tripId, reason));
  });
  revalidatePath(`/trips/${tripId}`);
  return res;
}
