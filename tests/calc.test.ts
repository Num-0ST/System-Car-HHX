// ทดสอบทุกสูตร — ตัวเลขในคอมเมนต์คือการคิดด้วยมือ
import { describe, expect, it } from "vitest";
import {
  checkOdometer,
  daysUntil,
  expectedKpl,
  fuelEfficiency,
  fuelTotal,
  isDistanceAbnormal,
  isFuelAnomaly,
  isGapFlagged,
  loadedEmptyKmBetween,
  nextDocNo,
  odometerGap,
  tripDistances,
} from "../src/lib/calc";

describe("tripDistances — ระยะขาไป/ขากลับ/รวม", () => {
  it("เวียงจันทน์ → หลวงพระบาง → เวียงจันทน์", () => {
    // ออก 120,000 ถึง 120,385 กลับ 120,772
    // ขาไป 120,385−120,000 = 385 | ขากลับ 120,772−120,385 = 387 | รวม 772
    expect(tripDistances(120000, 120385, 120772)).toEqual({ outboundKm: 385, returnKm: 387, totalKm: 772 });
  });
  it("ยังไม่ถึงปลายทาง → ยังไม่มีระยะ", () => {
    expect(tripDistances(5000, null, null)).toEqual({ outboundKm: null, returnKm: null, totalKm: null });
  });
  it("ถึงปลายทางแล้วแต่ยังไม่กลับ", () => {
    expect(tripDistances(5000, 5150, null)).toEqual({ outboundKm: 150, returnKm: null, totalKm: null });
  });
});

describe("checkOdometer — ตรวจเลขไมล์", () => {
  it("ผ่านเมื่อ ≥ เลขก่อนหน้า", () => expect(checkOdometer(1000, 1000)).toEqual({ ok: true }));
  it("น้อยกว่าเลขก่อนหน้า → ผิด", () =>
    expect(checkOdometer(999, 1000)).toEqual({ ok: false, code: "LOWER_THAN_PREVIOUS", limit: 1000 }));
  it("บันทึกย้อนหลังแต่มากกว่าเลขถัดไป → ผิด", () =>
    expect(checkOdometer(1600, 1000, 1500)).toEqual({ ok: false, code: "HIGHER_THAN_NEXT", limit: 1500 }));
  it("กระโดดเกิน 3,000 กม. → น่าจะพิมพ์ผิด", () =>
    // 1,000 + 3,000 = 4,000 → 14,000 เกิน
    expect(checkOdometer(14000, 1000)).toEqual({ ok: false, code: "TOO_LARGE_JUMP", limit: 4000 }));
  it("ไม่ใช่จำนวนเต็ม/ติดลบ → ผิด", () => {
    expect(checkOdometer(12.5, null).ok).toBe(false);
    expect(checkOdometer(-1, null).ok).toBe(false);
  });
  it("รถใหม่ไม่มีเลขก่อนหน้า → ผ่าน", () => expect(checkOdometer(15, null)).toEqual({ ok: true }));
});

describe("odometerGap — ไมล์หาย", () => {
  it("จบเที่ยวก่อน 50,200 เริ่มเที่ยวนี้ 50,260 → หาย 60 กม.", () => {
    expect(odometerGap(50260, 50200)).toBe(60);
    expect(isGapFlagged(60, 10)).toBe(true);
  });
  it("หาย 8 กม. ไม่เกิน 10 → ไม่ติดธง", () => expect(isGapFlagged(odometerGap(50208, 50200), 10)).toBe(false));
  it("ไม่มีเที่ยวก่อน → 0", () => expect(odometerGap(100, null)).toBe(0));
});

describe("isDistanceAbnormal — ระยะเกินมาตรฐาน", () => {
  it("มาตรฐาน 385 + 20% = 462 → วิ่ง 470 ผิดปกติ, 460 ปกติ", () => {
    expect(isDistanceAbnormal(470, 385, 20)).toBe(true);
    expect(isDistanceAbnormal(460, 385, 20)).toBe(false);
  });
  it("ไม่มีเส้นทางมาตรฐาน → ไม่ติดธง", () => expect(isDistanceAbnormal(999, null, 20)).toBe(false));
});

describe("expectedKpl — กม./ลิตร ที่ควรได้", () => {
  it("บรรทุก 400 กม. @3.5 + รถเปล่า 400 กม. @5", () => {
    // ลิตร = 400/3.5 + 400/5 = 114.2857 + 80 = 194.2857
    // kpl = 800 / 194.2857 = 4.1176 → 4.12
    expect(expectedKpl(400, 400, 3.5, 5)).toBe(4.12);
  });
  it("บรรทุกทั้งหมด = ค่าบรรทุก", () => expect(expectedKpl(500, 0, 3.5, 5)).toBe(3.5));
  it("ไม่มีระยะ → ใช้ค่าบรรทุก", () => expect(expectedKpl(0, 0, 3.5, 5)).toBe(3.5));
});

describe("loadedEmptyKmBetween — แยก กม.บรรทุก/รถเปล่า", () => {
  const trips = [
    // เที่ยว 1: 1,000→1,300 บรรทุก, 1,300→1,600 รถเปล่า
    { kmStart: 1000, kmArrive: 1300, kmEnd: 1600, outboundLoaded: true, returnLoaded: false },
    // เที่ยว 2: 1,650→1,800 บรรทุก, 1,800→1,950 บรรทุก (มีงานขากลับ)
    { kmStart: 1650, kmArrive: 1800, kmEnd: 1950, outboundLoaded: true, returnLoaded: true },
  ];
  it("ช่วง 1,000–1,950", () => {
    // บรรทุก = 300 + 150 + 150 = 600 | รวม 950 | รถเปล่า = 950−600 = 350 (300 ขากลับ + 50 ไมล์หาย)
    expect(loadedEmptyKmBetween(trips, 1000, 1950)).toEqual({ loadedKm: 600, emptyKm: 350 });
  });
  it("ช่วงตัดกลางเที่ยว 1,200–1,700", () => {
    // บรรทุก = (1,200→1,300) 100 + (1,650→1,700) 50 = 150 | รวม 500 | เปล่า 350
    expect(loadedEmptyKmBetween(trips, 1200, 1700)).toEqual({ loadedKm: 150, emptyKm: 350 });
  });
});

describe("fuelEfficiency — เต็มถังถึงเต็มถัง", () => {
  it("เต็มถัง 10,000 → เติมบางส่วน 60 ลิตร @10,250 → เต็มถัง 120 ลิตร @10,700", () => {
    // กม. = 10,700 − 10,000 = 700 | ลิตร = 60 + 120 = 180 | kpl = 700/180 = 3.888 → 3.89
    const prev = [
      { odometerKm: 10000, liters: 200, isFullTank: true },
      { odometerKm: 10250, liters: 60, isFullTank: false },
    ];
    expect(fuelEfficiency({ odometerKm: 10700, liters: 120, isFullTank: true }, prev)).toEqual({
      fromKm: 10000,
      km: 700,
      liters: 180,
      kmPerLiter: 3.89,
    });
  });
  it("ครั้งนี้ไม่เต็มถัง → null", () =>
    expect(fuelEfficiency({ odometerKm: 10700, liters: 50, isFullTank: false }, [])).toBeNull());
  it("ไม่มีเต็มถังครั้งก่อน → null", () =>
    expect(fuelEfficiency({ odometerKm: 10700, liters: 50, isFullTank: true }, [])).toBeNull());
});

describe("isFuelAnomaly — น้ำมันผิดปกติ", () => {
  it("ควรได้ 4.12, threshold 15% → ต่ำกว่า 3.502 ผิดปกติ", () => {
    // 4.12 × 0.85 = 3.502
    expect(isFuelAnomaly(3.4, 4.12, 15)).toBe(true);
    expect(isFuelAnomaly(3.6, 4.12, 15)).toBe(false);
  });
});

describe("อื่นๆ", () => {
  it("ยอดเงินน้ำมัน 180.5 ลิตร × 13,450 กีบ = 2,427,725", () => expect(fuelTotal(180.5, 13450)).toBe(2427725));
  it("เลขที่เที่ยวรันต่อ", () => {
    expect(nextDocNo("TR", 2026, null)).toBe("TR-2026-0001");
    expect(nextDocNo("TR", 2026, "TR-2026-0041")).toBe("TR-2026-0042");
    expect(nextDocNo("TR", 2027, "TR-2026-0041")).toBe("TR-2027-0001");
  });
  it("วันคงเหลือก่อนหมดอายุ", () => {
    const today = new Date(2026, 10, 26); // 26 พ.ย. 2026
    expect(daysUntil("2026-12-26", today)).toBe(30);
    expect(daysUntil("2026-11-20", today)).toBe(-6);
  });
});
