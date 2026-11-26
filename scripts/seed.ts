// ข้อมูลตัวอย่าง: รถหนัก 3 คัน + รถเบา 3 คัน ย้อนหลัง 6 เดือน (ผ่านสูตรจริงของระบบทั้งหมด)
// Run: npm run db:seed        (skips if users already exist)
//      npm run db:seed -- --admin-only   (only creates the first admin account)
import bcrypt from "bcryptjs";
import { count, lt } from "drizzle-orm";
import { db, schema } from "../src/db";
import type { CurrentUser } from "../src/lib/auth";
import { addFuelLog } from "../src/lib/services/fuel";
import { arriveTrip, endTrip, startTrip } from "../src/lib/services/trips";
import { DEFAULT_SETTINGS, saveSettings } from "../src/lib/settings";

const adminOnly = process.argv.includes("--admin-only");

// deterministic random numbers so every seed gives the same data
let seed = 20261126;
const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a: number, b: number) => a + (b - a) * rnd();
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
const H = 3_600_000;
const D = 24 * H;
const ymd = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  const [{ n }] = await db.select({ n: count() }).from(schema.users);
  if (n > 0) {
    console.log("[seed] users already exist — skipping");
    return;
  }

  const hash = (p: string) => bcrypt.hash(p, 10);
  const [admin] = await db
    .insert(schema.users)
    .values({ username: "admin", passwordHash: await hash("admin123"), fullName: "ຜູ້ດູແລລະບົບ", role: "ADMIN" })
    .returning();
  console.log("[seed] admin / admin123 created");
  // ---- vehicle types ----
  const types = await db
    .insert(schema.vehicleTypes)
    .values([
      { code: "TRUCK10", nameLo: "ລົດ 10 ລໍ້", nameTh: "รถ 10 ล้อ", nameEn: "10-wheel truck", category: "HEAVY", wheels: 10, defaultKplLoaded: 3.2, defaultKplEmpty: 4.5, defaultMaxLoadTon: 15 },
      { code: "TRACTOR", nameLo: "ລົດຫົວລາກ", nameTh: "รถหัวลาก", nameEn: "Tractor-trailer", category: "HEAVY", wheels: 18, defaultKplLoaded: 2.6, defaultKplEmpty: 3.8, defaultMaxLoadTon: 30 },
      { code: "TRUCK6", nameLo: "ລົດ 6 ລໍ້", nameTh: "รถ 6 ล้อ", nameEn: "6-wheel truck", category: "HEAVY", wheels: 6, defaultKplLoaded: 4.5, defaultKplEmpty: 6, defaultMaxLoadTon: 6 },
      { code: "TRUCK4", nameLo: "ລົດ 4 ລໍ້", nameTh: "รถ 4 ล้อ", nameEn: "4-wheel truck", category: "LIGHT", wheels: 4, defaultKplLoaded: 7, defaultKplEmpty: 9, defaultMaxLoadTon: 2.5 },
      { code: "PICKUP", nameLo: "ລົດກະບະ", nameTh: "รถกระบะ", nameEn: "Pickup", category: "LIGHT", wheels: 4, defaultKplLoaded: 9, defaultKplEmpty: 11, defaultMaxLoadTon: 1 },
    ])
    .returning();
  const typeId = (code: string) => types.find((t) => t.code === code)!.id;

  if (adminOnly) return;

  await saveSettings({ ...DEFAULT_SETTINGS, companyName: "ບໍລິສັດ ຂົນສົ່ງ ຕົວຢ່າງ ຈຳກັດ (DEMO)" });
  await db.insert(schema.users).values([
    { username: "manager", passwordHash: await hash("manager123"), fullName: "ທ້າວ ສົມພອນ (ຜູ້ຈັດການ)", role: "MANAGER" },
    { username: "mechanic", passwordHash: await hash("mechanic123"), fullName: "ທ້າວ ບຸນມີ (ຊ່າງ)", role: "MECHANIC" },
    { username: "account", passwordHash: await hash("account123"), fullName: "ນາງ ມະນີວັນ (ບັນຊີ)", role: "ACCOUNTANT" },
  ]);

  // ---- routes (from Vientiane) ----
  const routes = await db
    .insert(schema.routes)
    .values([
      { name: "ວຽງຈັນ – ຫຼວງພະບາງ", origin: "ວຽງຈັນ", destination: "ຫຼວງພະບາງ", outboundDistanceKm: 340, returnDistanceKm: 340 },
      { name: "ວຽງຈັນ – ສະຫວັນນະເຂດ", origin: "ວຽງຈັນ", destination: "ສະຫວັນນະເຂດ", outboundDistanceKm: 470, returnDistanceKm: 470 },
      { name: "ວຽງຈັນ – ປາກເຊ", origin: "ວຽງຈັນ", destination: "ປາກເຊ", outboundDistanceKm: 670, returnDistanceKm: 670 },
      { name: "ວຽງຈັນ – ວັງວຽງ", origin: "ວຽງຈັນ", destination: "ວັງວຽງ", outboundDistanceKm: 150, returnDistanceKm: 150 },
      { name: "ວຽງຈັນ – ປາກຊັນ", origin: "ວຽງຈັນ", destination: "ປາກຊັນ", outboundDistanceKm: 150, returnDistanceKm: 150 },
      { name: "ວຽງຈັນ – ດ່ານທ່ານາແລ້ງ", origin: "ວຽງຈັນ", destination: "ທ່ານາແລ້ງ", outboundDistanceKm: 22, returnDistanceKm: 22 },
      { name: "ໃນຕົວເມືອງວຽງຈັນ", origin: "ສາງບໍລິສັດ", destination: "ໃນເມືອງ", outboundDistanceKm: 30, returnDistanceKm: 30 },
    ])
    .returning();
  const R = (name: string) => routes.find((r) => r.destination === name)!;

  const customers = await db
    .insert(schema.customers)
    .values([
      { name: "ບໍລິສັດ ລາວຊີເມັນ", phone: "021 555 111" },
      { name: "ຮ້ານວັດສະດຸກໍ່ສ້າງ ສີສະຫວາດ", phone: "020 5555 2222" },
      { name: "ບໍລິສັດ ນ້ຳດື່ມ ໄຊຍະບູລີ", phone: "021 777 333" },
      { name: "ຕະຫຼາດເຊົ້າມໍລ", phone: "021 888 444" },
      { name: "ສວນກາເຟ ປາກຊ່ອງ", phone: "031 222 555" },
    ])
    .returning();

  // ---- drivers + driver logins ----
  const driverNames = ["ທ້າວ ຄຳຫຼ້າ ພົມມະຈັນ", "ທ້າວ ສົມສັກ ວົງໄຊ", "ທ້າວ ບົວພັນ ສີລາວົງ", "ທ້າວ ແກ້ວມະນີ ດວງດີ", "ທ້າວ ອານຸສອນ ແສງສະຫວ່າງ", "ທ້າວ ພູວົງ ຈັນທະລາ"];
  const today = new Date();
  const drivers = await db
    .insert(schema.drivers)
    .values(
      driverNames.map((fullName, i) => ({
        fullName,
        phone: `020 ${5500 + i * 111} ${1000 + i * 37}`,
        licenseNo: `VT-${100234 + i * 97}`,
        licenseType: i < 3 ? "C/E" : "B/C",
        // driver 2's license expires in 12 days, driver 5's has expired
        licenseExpiry: ymd(new Date(today.getTime() + (i === 1 ? 12 : i === 4 ? -5 : 200 + i * 60) * D)),
      })),
    )
    .returning();
  const driverUsers = await db
    .insert(schema.users)
    .values(drivers.map((d, i) => ({ username: `driver${i + 1}`, passwordHash: bcrypt.hashSync("driver123", 10), fullName: d.fullName, role: "DRIVER" as const, driverId: d.id, lang: "lo" })))
    .returning();

  // ---- vehicles ----
  type Plan = {
    plate: string;
    type: string;
    brand: string;
    model: string;
    year: number;
    km: number;
    price: number;
    market: number;
    tank: number;
    routes: string[];
    ratePerKm: number;
    leak?: boolean; // simulate fuel loss in one month (shows an alert)
    open?: "STARTED" | "ARRIVED";
  };
  const plans: Plan[] = [
    { plate: "ກທ 5021", type: "TRUCK10", brand: "HINO", model: "FM1J", year: 2018, km: 412_300, price: 1_350_000_000, market: 720_000_000, tank: 400, routes: ["ຫຼວງພະບາງ", "ສະຫວັນນະເຂດ", "ປາກເຊ"], ratePerKm: 28_000, open: "STARTED" },
    { plate: "ກທ 7788", type: "TRACTOR", brand: "ISUZU", model: "GXZ 360", year: 2016, km: 655_800, price: 1_900_000_000, market: 650_000_000, tank: 500, routes: ["ສະຫວັນນະເຂດ", "ປາກເຊ"], ratePerKm: 42_000, leak: true },
    { plate: "ກຂ 3456", type: "TRUCK6", brand: "ISUZU", model: "FRR 210", year: 2020, km: 188_450, price: 780_000_000, market: 560_000_000, tank: 200, routes: ["ວັງວຽງ", "ປາກຊັນ", "ຫຼວງພະບາງ"], ratePerKm: 17_000 },
    { plate: "ກກ 1122", type: "PICKUP", brand: "TOYOTA", model: "Hilux Revo", year: 2021, km: 96_200, price: 420_000_000, market: 330_000_000, tank: 80, routes: ["ໃນເມືອງ", "ທ່ານາແລ້ງ", "ວັງວຽງ"], ratePerKm: 9_000, open: "ARRIVED" },
    { plate: "ກກ 3344", type: "PICKUP", brand: "ISUZU", model: "D-Max", year: 2019, km: 151_900, price: 360_000_000, market: 230_000_000, tank: 76, routes: ["ໃນເມືອງ", "ທ່ານາແລ້ງ", "ປາກຊັນ"], ratePerKm: 9_000 },
    { plate: "ກທ 9001", type: "TRUCK4", brand: "HINO", model: "XZU 300", year: 2022, km: 64_700, price: 560_000_000, market: 480_000_000, tank: 100, routes: ["ໃນເມືອງ", "ທ່ານາແລ້ງ", "ວັງວຽງ", "ປາກຊັນ"], ratePerKm: 12_000 },
  ];

  const start = new Date(today.getTime() - 183 * D);
  start.setUTCHours(0, 0, 0, 0);

  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    const vt = types.find((t) => t.code === p.type)!;
    const [v] = await db
      .insert(schema.vehicles)
      .values({
        plateNo: p.plate,
        typeId: typeId(p.type),
        brand: p.brand,
        model: p.model,
        year: p.year,
        vin: `MJ${p.year}${String(100000 + i * 7919)}`,
        engineNo: `E${p.year}-${String(5000 + i * 313)}`,
        fuelType: "DIESEL",
        tankCapacityL: p.tank,
        maxLoadTon: vt.defaultMaxLoadTon,
        purchasePrice: p.price,
        purchaseDate: `${p.year}-03-15`,
        usefulLifeYears: vt.category === "HEAVY" ? 12 : 10,
        salvageValue: Math.round(p.price * 0.15),
        marketValue: p.market,
        marketValueUpdatedAt: new Date(today.getTime() - 20 * D),
        status: "ACTIVE",
        initialOdometer: p.km,
        currentOdometer: p.km,
        currentDriverId: drivers[i].id,
        createdById: admin.id,
      })
      .returning();
    await db.insert(schema.vehicleDriverHistory).values({ vehicleId: v.id, driverId: drivers[i].id, startDate: start, createdById: admin.id });

    // documents — a few close to expiry or expired so the dashboard shows them
    const exp = (days: number) => ymd(new Date(today.getTime() + days * D));
    await db.insert(schema.vehicleDocuments).values([
      { vehicleId: v.id, docType: "TAX", docNo: `TX-${2026}-${1000 + i}`, issueDate: exp(-340 + i * 9), expiryDate: exp(25 + i * 9) },
      { vehicleId: v.id, docType: "INSURANCE", docNo: `INS-${55000 + i * 17}`, issueDate: exp(-200), expiryDate: exp(i === 1 ? -3 : 165 + i * 11) },
      { vehicleId: v.id, docType: "INSPECTION", docNo: `INSP-${880 + i}`, issueDate: exp(-150), expiryDate: exp(i === 2 ? 6 : 30 + i * 40) },
    ]);

    const user: CurrentUser = { id: driverUsers[i].id, username: driverUsers[i].username, fullName: driverUsers[i].fullName, role: "DRIVER", lang: "lo", driverId: drivers[i].id };
    const kplL = vt.defaultKplLoaded!;
    const kplE = vt.defaultKplEmpty!;
    let km = p.km;
    let fuelInTank = p.tank * 0.9; // liters
    let t = start.getTime() + 7 * H;
    let price = 21_500;
    const s = { ...DEFAULT_SETTINGS };

    // first full tank so km/L can be computed from the second fill
    await db.transaction((tx) =>
      addFuelLog(tx, user, s, { vehicleId: v.id, at: new Date(t - 2 * H), odometerKm: km, liters: Math.round(p.tank * 0.1), pricePerLiter: price, station: "ປໍ້າ PTT ດົງໂດກ", isFullTank: true, receiptPhotoPath: null, odometerPhotoPath: null, note: null }),
    );
    fuelInTank = p.tank;

    const drive = async (dist: number, loaded: boolean, at: number, leaking: boolean) => {
      // burn fuel along the way, filling up when the tank is low
      const perKm = 1 / ((loaded ? kplL : kplE) * between(0.94, 1.06));
      let left = dist;
      while (left > 0) {
        const range = (fuelInTank - p.tank * 0.2) / perKm;
        if (range >= left) {
          fuelInTank -= left * perKm * (leaking ? 1.3 : 1);
          km += left;
          left = 0;
        } else {
          const step = Math.max(1, Math.floor(range));
          km += step;
          left -= step;
          fuelInTank -= step * perKm * (leaking ? 1.3 : 1);
          const liters = Math.round((p.tank - fuelInTank) * 100) / 100;
          await db.transaction((tx) =>
            addFuelLog(tx, user, s, { vehicleId: v.id, at: new Date(at + (dist - left) * 60_000), odometerKm: km, liters, pricePerLiter: price, station: pick(["ປໍ້າ PTT ດົງໂດກ", "ປໍ້າ ລາວສະຕາ ໂພນຕ້ອງ", "ປໍ້າ PTT ວັງວຽງ", "ປໍ້າ ເຊໂປນ ສະຫວັນ"]), isFullTank: true, receiptPhotoPath: null, odometerPhotoPath: null, note: null }),
          );
          fuelInTank = p.tank;
        }
      }
    };

    const heavy = vt.category === "HEAVY";
    let tripIndex = 0;
    let lastEnd = t;
    while (true) {
      // stop 2 days before today so nothing is recorded "in the future";
      // vehicles with an open trip get one last trip that started yesterday
      const isLast = t > today.getTime() - 2 * D;
      if (isLast && !p.open) break;
      if (isLast) t = Math.max(lastEnd + H, Math.min(t, today.getTime() - 18 * H));
      const date = new Date(t);
      const month = date.getUTCMonth();
      price = 21_500 + ((month * 377) % 1500) - 600; // small monthly change
      const destName = pick(p.routes);
      const route = R(destName);
      // unrecorded km between trips: usually 0–6, sometimes a detour
      const gap = rnd() < 0.03 ? Math.round(between(35, 80)) : Math.round(between(0, 6));
      if (gap) await drive(gap, false, t - gap * 90_000, false);

      const outbound = Math.round(route.outboundDistanceKm * (rnd() < 0.025 ? between(1.25, 1.35) : between(0.98, 1.05)));
      const ret = Math.round(route.returnDistanceKm * between(0.98, 1.05));
      const backhaul = rnd() < (heavy ? 0.35 : 0.2);
      const weight = Math.round(Number(vt.defaultMaxLoadTon) * between(0.6, 1) * 10) / 10;
      const leaking = !!p.leak && t > today.getTime() - 25 * D; // fuel loss in the last ~3 weeks

      const trip = await db.transaction((tx) =>
        startTrip(tx, user, s, {
          vehicleId: v.id,
          kmStart: km,
          photoPath: null,
          routeId: route.id,
          customerId: pick(customers).id,
          origin: null,
          destination: null,
          cargo: pick(heavy ? ["ຊີເມັນ", "ເຫຼັກເສັ້ນ", "ນ້ຳດື່ມ", "ກາເຟ", "ເຂົ້າສານ"] : ["ນ້ຳດື່ມ", "ຜັກ", "ເຄື່ອງໃຊ້ໃນເຮືອນ", "ອາໄຫຼ່"]),
          weightTon: weight,
          outboundLoaded: true,
          returnLoaded: backhaul,
          note: null,
          at: new Date(t),
        }),
      );
      const hoursOut = outbound / (heavy ? 45 : 55);
      await drive(outbound, true, t, leaking);
      const arriveAt = t + hoursOut * H;
      if (isLast && p.open === "STARTED") break;
      await db.transaction((tx) => arriveTrip(tx, user, s, trip.id, km, null, new Date(arriveAt)));
      const leaveAt = arriveAt + (outbound > 250 ? 14 : 2) * H;
      if (isLast) break; // ARRIVED: on the way back now
      await drive(ret, backhaul, leaveAt, leaking);
      const endAt = leaveAt + (ret / (heavy ? 50 : 60)) * H;
      const revenue = Math.round((outbound * p.ratePerKm + (backhaul ? ret * p.ratePerKm * 0.7 : 0)) / 10_000) * 10_000;
      await db.transaction((tx) =>
        endTrip(
          tx,
          user,
          s,
          trip.id,
          km,
          null,
          {
            returnLoaded: backhaul,
            revenue,
            tollCost: outbound > 100 ? Math.round(outbound * 120 / 1000) * 1000 : null,
            allowance: outbound > 250 ? 250_000 : outbound > 100 ? 100_000 : null,
            otherCost: null,
            note: null,
          },
          new Date(endAt),
        ),
      );
      tripIndex++;
      lastEnd = endAt;
      // next departure: long-haul trucks rest a day or two, local trucks go next morning
      const nextDay = new Date(endAt + (heavy ? between(1, 2.5) : between(0.6, 1.4)) * D);
      nextDay.setUTCHours(0, 0, 0, 0);
      t = nextDay.getTime() + between(0, 2) * H; // 07:00–09:00 Vientiane time ≈ 00:00–02:00 UTC
      while (t < endAt + 3 * H) t += D;
    }
    console.log(`[seed] ${p.plate}: ${tripIndex} trips, odometer ${km}`);
  }

  // alerts older than 3 weeks were already checked by the manager
  const old = new Date(today.getTime() - 21 * D);
  const mgr = await db.query.users.findFirst({ where: (u, { eq }) => eq(u.username, "manager") });
  await db
    .update(schema.notifications)
    .set({ resolvedAt: new Date(), resolvedById: mgr!.id })
    .where(lt(schema.notifications.createdAt, old));

  const [{ n: tripCount }] = await db.select({ n: count() }).from(schema.trips);
  const [{ n: fuelCount }] = await db.select({ n: count() }).from(schema.fuelLogs);
  const [{ n: alertCount }] = await db.select({ n: count() }).from(schema.notifications);
  console.log(`[seed] done: ${tripCount} trips, ${fuelCount} fuel logs, ${alertCount} alerts`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
