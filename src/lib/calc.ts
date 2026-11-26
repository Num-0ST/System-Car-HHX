// สูตรคำนวณทั้งหมดของระบบ (Phase 1) — pure functions, ไม่แตะฐานข้อมูล
// ทุกสูตรมี unit test ใน tests/calc.test.ts พร้อมตัวอย่างที่คิดด้วยมือ

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

// ---------------------------------------------------------------------------
// 1) ระยะทางของเที่ยว จากเลขไมล์ 3 จุด
//    ขาไป  = km_arrive − km_start
//    ขากลับ = km_end − km_arrive
//    รวม   = km_end − km_start
// ---------------------------------------------------------------------------
export function tripDistances(kmStart: number, kmArrive?: number | null, kmEnd?: number | null) {
  const outboundKm = kmArrive != null ? kmArrive - kmStart : null;
  const returnKm = kmArrive != null && kmEnd != null ? kmEnd - kmArrive : null;
  const totalKm = kmEnd != null ? kmEnd - kmStart : null;
  return { outboundKm, returnKm, totalKm };
}

// ---------------------------------------------------------------------------
// 2) ตรวจเลขไมล์ใหม่
//    - ต้องไม่น้อยกว่าเลขก่อนหน้า (prevKm)
//    - ต้องไม่มากกว่าเลขที่บันทึกหลังจากนั้น (nextKm) — กรณีผู้จัดการบันทึกย้อนหลัง
//    - กระโดดเกิน maxJumpKm ถือว่าน่าจะพิมพ์ผิด
// ---------------------------------------------------------------------------
export type OdometerError = "LOWER_THAN_PREVIOUS" | "HIGHER_THAN_NEXT" | "TOO_LARGE_JUMP" | "INVALID";
export type OdometerCheck = { ok: true } | { ok: false; code: OdometerError; limit?: number };

export function checkOdometer(
  km: number,
  prevKm: number | null,
  nextKm: number | null = null,
  maxJumpKm = 3000,
): OdometerCheck {
  if (!Number.isInteger(km) || km < 0) return { ok: false, code: "INVALID" };
  if (prevKm != null && km < prevKm) return { ok: false, code: "LOWER_THAN_PREVIOUS", limit: prevKm };
  if (nextKm != null && km > nextKm) return { ok: false, code: "HIGHER_THAN_NEXT", limit: nextKm };
  if (prevKm != null && km - prevKm > maxJumpKm) return { ok: false, code: "TOO_LARGE_JUMP", limit: prevKm + maxJumpKm };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// 3) ไมล์หาย (ช่องว่างระหว่างเที่ยว) = เลขต้นเที่ยวนี้ − เลขจบเที่ยวก่อน
//    ติดธงเมื่อมากกว่าค่าที่ยอมรับได้ (เช่น ขับไปเติมน้ำมัน 10 กม.)
// ---------------------------------------------------------------------------
export function odometerGap(kmStart: number, prevEndKm: number | null) {
  if (prevEndKm == null) return 0;
  return Math.max(0, kmStart - prevEndKm);
}

export function isGapFlagged(gapKm: number, toleranceKm: number) {
  return gapKm > toleranceKm;
}

// ---------------------------------------------------------------------------
// 4) ระยะผิดปกติ: วิ่งจริง > ระยะมาตรฐานของเส้นทาง × (1 + tolerance%)
// ---------------------------------------------------------------------------
export function isDistanceAbnormal(actualKm: number | null, standardKm: number | null, tolerancePct: number) {
  if (actualKm == null || standardKm == null || standardKm <= 0) return false;
  return actualKm > standardKm * (1 + tolerancePct / 100);
}

// ---------------------------------------------------------------------------
// 5) อัตราสิ้นเปลืองที่ "ควรได้" เมื่อวิ่งบรรทุกบางส่วน รถเปล่าบางส่วน
//    ลิตรที่ควรใช้ = กม.บรรทุก ÷ kplบรรทุก + กม.รถเปล่า ÷ kplรถเปล่า
//    kplที่ควรได้   = กม.รวม ÷ ลิตรที่ควรใช้        (ค่าเฉลี่ยแบบ harmonic)
// ---------------------------------------------------------------------------
export function expectedKpl(loadedKm: number, emptyKm: number, kplLoaded: number, kplEmpty: number) {
  const total = loadedKm + emptyKm;
  if (total <= 0) return round2(kplLoaded);
  const liters = loadedKm / kplLoaded + emptyKm / kplEmpty;
  return round2(total / liters);
}

// ---------------------------------------------------------------------------
// 6) แยก กม.บรรทุก / กม.รถเปล่า ในช่วงเลขไมล์ [fromKm, toKm]
//    จากขาของเที่ยว; ส่วนที่ไม่มีบันทึกเที่ยว (ไมล์หาย) นับเป็นรถเปล่า
// ---------------------------------------------------------------------------
export type TripLegInput = {
  kmStart: number;
  kmArrive: number | null;
  kmEnd: number | null;
  outboundLoaded: boolean;
  returnLoaded: boolean;
};

export function loadedEmptyKmBetween(trips: TripLegInput[], fromKm: number, toKm: number) {
  const overlap = (a: number, b: number) => Math.max(0, Math.min(b, toKm) - Math.max(a, fromKm));
  let loaded = 0;
  for (const t of trips) {
    if (t.kmArrive == null) continue;
    if (t.outboundLoaded) loaded += overlap(t.kmStart, t.kmArrive);
    if (t.kmEnd != null && t.returnLoaded) loaded += overlap(t.kmArrive, t.kmEnd);
  }
  const total = Math.max(0, toKm - fromKm);
  loaded = Math.min(loaded, total);
  return { loadedKm: loaded, emptyKm: total - loaded };
}

// ---------------------------------------------------------------------------
// 7) กม./ลิตร จริง แบบ "เติมเต็มถัง ถึง เติมเต็มถัง"
//    กม. = เลขไมล์เติมเต็มครั้งนี้ − เลขไมล์เติมเต็มครั้งก่อน
//    ลิตร = ทุกครั้งที่เติมหลังเต็มถังครั้งก่อน จนถึงครั้งนี้ (รวมครั้งนี้)
//    ครั้งนี้ไม่เต็มถัง หรือไม่มีเต็มถังครั้งก่อน → ยังคำนวณไม่ได้ (null)
// ---------------------------------------------------------------------------
export type FuelFill = { odometerKm: number; liters: number; isFullTank: boolean };

export function fuelEfficiency(current: FuelFill, previous: FuelFill[]) {
  if (!current.isFullTank) return null;
  const before = previous
    .filter((f) => f.odometerKm < current.odometerKm)
    .sort((a, b) => a.odometerKm - b.odometerKm);
  const prevFull = [...before].reverse().find((f) => f.isFullTank);
  if (!prevFull) return null;
  const liters =
    before.filter((f) => f.odometerKm > prevFull.odometerKm).reduce((s, f) => s + f.liters, 0) + current.liters;
  const km = current.odometerKm - prevFull.odometerKm;
  if (km <= 0 || liters <= 0) return null;
  return { fromKm: prevFull.odometerKm, km, liters: round2(liters), kmPerLiter: round2(km / liters) };
}

// ---------------------------------------------------------------------------
// 8) น้ำมันผิดปกติ: กม./ลิตร จริง แย่กว่าที่ควรได้ เกิน threshold%
// ---------------------------------------------------------------------------
export function isFuelAnomaly(actualKpl: number, expected: number, thresholdPct: number) {
  return actualKpl < expected * (1 - thresholdPct / 100);
}

// ---------------------------------------------------------------------------
// 9) ยอดเงินน้ำมัน = ลิตร × ราคา/ลิตร
// ---------------------------------------------------------------------------
export const fuelTotal = (liters: number, pricePerLiter: number) => round2(liters * pricePerLiter);

// ---------------------------------------------------------------------------
// 10) เลขที่เอกสารรันอัตโนมัติ เช่น TR-2026-0001
// ---------------------------------------------------------------------------
export function nextDocNo(prefix: string, year: number, lastNo: string | null) {
  const head = `${prefix}-${year}-`;
  const n = lastNo && lastNo.startsWith(head) ? parseInt(lastNo.slice(head.length), 10) + 1 : 1;
  return head + String(n).padStart(4, "0");
}

// ---------------------------------------------------------------------------
// 11) เอกสาร/ใบขับขี่ ใกล้หมดอายุ — เหลือกี่วัน (ติดลบ = หมดแล้ว)
// ---------------------------------------------------------------------------
export function daysUntil(dateStr: string, today = new Date()) {
  const d = new Date(dateStr + "T00:00:00Z").getTime();
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t) / 86_400_000);
}
