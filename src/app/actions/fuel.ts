"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { parseLocalDateTime } from "@/lib/format";
import { bool, FormError, handle, idParam, num, reqInt, reqNum, str, type ActionState } from "@/lib/form";
import { addFuelLog, deleteFuelLog } from "@/lib/services/fuel";
import { getSettings } from "@/lib/settings";
import { hasFile, maybeUpload } from "@/lib/upload";

export async function addFuelAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser(["ADMIN", "MANAGER", "ACCOUNTANT", "DRIVER"]);
  const s = await getSettings();
  const res = await handle(async () => {
    const vehicleId = idParam(fd, "vehicleId");
    if (!vehicleId) throw new FormError("required", { field: "@vehicle" });
    const isDriver = user.role === "DRIVER";
    if (isDriver && !hasFile(fd.get("receipt"))) throw new FormError("photoRequired", { field: "@receiptPhoto" });
    if (isDriver && !hasFile(fd.get("odoPhoto"))) throw new FormError("photoRequired", { field: "@odometerPhoto" });
    const atStr = str(fd, "filledAt");
    // drivers always record "now"; office staff may enter a past fill from a receipt
    const at = !isDriver && atStr ? parseLocalDateTime(atStr) : new Date();
    const input = {
      vehicleId,
      at,
      odometerKm: reqInt(fd, "odometerKm", "odometerKm"),
      liters: reqNum(fd, "liters", "liters"),
      pricePerLiter: reqNum(fd, "pricePerLiter", "pricePerLiter"),
      totalAmount: num(fd, "totalAmount", "totalAmount"),
      station: str(fd, "station"),
      isFullTank: bool(fd, "isFullTank"),
      receiptPhotoPath: await maybeUpload(fd.get("receipt"), "fuel"),
      odometerPhotoPath: await maybeUpload(fd.get("odoPhoto"), "odometer"),
      note: str(fd, "note"),
    };
    await db.transaction((tx) => addFuelLog(tx, user, s, input));
  });
  if (res?.error) return res;
  revalidatePath("/", "layout");
  redirect(user.role === "DRIVER" ? "/driver" : `/fuel?vehicle=${fd.get("vehicleId")}`);
}

export async function deleteFuelAction(fd: FormData) {
  const user = await requireUser(MANAGERS);
  const s = await getSettings();
  const id = idParam(fd, "id");
  if (!id) return;
  await db.transaction((tx) => deleteFuelLog(tx, user, s, id));
  revalidatePath("/fuel");
}
