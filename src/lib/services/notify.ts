import "server-only";
import { schema, type Tx } from "@/db";

export type AlertType = "ODOMETER_GAP" | "OUTBOUND_DISTANCE" | "RETURN_DISTANCE" | "FUEL_ANOMALY";

/** Creates an alert for managers (shown on the dashboard and the Alerts page). */
export async function notify(tx: Tx, type: AlertType, params: Record<string, string | number>, link: string, vehicleId?: number, at?: Date) {
  await tx.insert(schema.notifications).values({ type, params, link, vehicleId: vehicleId ?? null, createdAt: at ?? new Date() });
}
