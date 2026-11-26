import "server-only";
import { db, schema } from "@/db";

export const DEFAULT_SETTINGS = {
  companyName: "",
  currency: "LAK" as "LAK" | "THB" | "USD",
  gapToleranceKm: 10, // ไมล์หายที่ยอมรับได้ระหว่างเที่ยว
  distanceTolerancePct: 20, // ระยะเกินมาตรฐานเส้นทาง
  fuelAnomalyPct: 15, // กม./ลิตร ต่ำกว่าที่ควรได้
  maxJumpKm: 3000, // กันพิมพ์เลขไมล์ผิด
};
export type AppSettings = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.select().from(schema.settings);
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) s[r.key] = r.value;
  return s as AppSettings;
}

export async function saveSettings(values: Partial<AppSettings>) {
  for (const [key, value] of Object.entries(values)) {
    await db
      .insert(schema.settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
  }
}
