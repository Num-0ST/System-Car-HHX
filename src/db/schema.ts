// ระบบดูแลรถบรรทุก — Phase 1 database schema (Drizzle ORM + PostgreSQL)
// Phase 2+ tables (repair, quotation, parts, PM, expenses) are planned in docs/ERD.md
// and will be added as new migrations.
import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

const money = (name: string) => numeric(name, { precision: 16, scale: 2, mode: "number" });
const dec = (name: string, p = 8) => numeric(name, { precision: p, scale: 2, mode: "number" });
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

const audit = {
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow().$onUpdate(() => new Date()),
  createdById: integer("created_by"),
};
const softDelete = { deletedAt: ts("deleted_at") };

export const roleEnum = pgEnum("role", ["ADMIN", "MANAGER", "MECHANIC", "ACCOUNTANT", "DRIVER"]);
export const vehicleCategoryEnum = pgEnum("vehicle_category", ["HEAVY", "LIGHT"]);
export const vehicleStatusEnum = pgEnum("vehicle_status", ["ACTIVE", "IN_REPAIR", "IDLE", "SOLD"]);
export const fuelTypeEnum = pgEnum("fuel_type", ["DIESEL", "GASOLINE"]);
export const docTypeEnum = pgEnum("doc_type", [
  "TAX",
  "INSURANCE",
  "COMPULSORY_INSURANCE",
  "INSPECTION",
  "TRANSPORT_PERMIT",
  "OTHER",
]);
export const tripStatusEnum = pgEnum("trip_status", ["STARTED", "ARRIVED", "COMPLETED", "CANCELLED"]);
export const readingKindEnum = pgEnum("reading_kind", [
  "TRIP_START",
  "TRIP_ARRIVE",
  "TRIP_END",
  "FUEL",
  "MANUAL",
]);

export type Role = (typeof roleEnum.enumValues)[number];
export type TripStatus = (typeof tripStatusEnum.enumValues)[number];
export type VehicleStatus = (typeof vehicleStatusEnum.enumValues)[number];
export type DocType = (typeof docTypeEnum.enumValues)[number];

export const drivers = pgTable("drivers", {
  id: serial("id").primaryKey(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  licenseNo: varchar("license_no", { length: 100 }),
  licenseType: varchar("license_type", { length: 50 }),
  licenseExpiry: date("license_expiry", { mode: "string" }),
  photoPath: text("photo_path"),
  active: boolean("active").notNull().default(true),
  ...audit,
  ...softDelete,
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  role: roleEnum("role").notNull(),
  lang: varchar("lang", { length: 5 }).notNull().default("lo"),
  active: boolean("active").notNull().default(true),
  driverId: integer("driver_id")
    .unique()
    .references(() => drivers.id),
  ...audit,
  ...softDelete,
});

export const vehicleTypes = pgTable("vehicle_types", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  nameLo: varchar("name_lo", { length: 100 }).notNull(),
  nameTh: varchar("name_th", { length: 100 }).notNull(),
  nameEn: varchar("name_en", { length: 100 }).notNull(),
  category: vehicleCategoryEnum("category").notNull(),
  wheels: integer("wheels"),
  defaultKplLoaded: dec("default_kpl_loaded", 6),
  defaultKplEmpty: dec("default_kpl_empty", 6),
  defaultMaxLoadTon: dec("default_max_load_ton"),
  ...audit,
  ...softDelete,
});

export const vehicles = pgTable(
  "vehicles",
  {
    id: serial("id").primaryKey(),
    plateNo: varchar("plate_no", { length: 50 }).notNull().unique(),
    typeId: integer("type_id")
      .notNull()
      .references(() => vehicleTypes.id),
    brand: varchar("brand", { length: 100 }),
    model: varchar("model", { length: 100 }),
    year: integer("year"),
    vin: varchar("vin", { length: 100 }),
    engineNo: varchar("engine_no", { length: 100 }),
    color: varchar("color", { length: 50 }),
    fuelType: fuelTypeEnum("fuel_type").notNull().default("DIESEL"),
    tankCapacityL: dec("tank_capacity_l"),
    kplLoaded: dec("kpl_loaded", 6), // กม./ลิตร ตอนบรรทุก
    kplEmpty: dec("kpl_empty", 6), // กม./ลิตร ตอนรถเปล่า
    maxLoadTon: dec("max_load_ton"),
    purchasePrice: money("purchase_price"),
    purchaseDate: date("purchase_date", { mode: "string" }),
    usefulLifeYears: integer("useful_life_years"),
    salvageValue: money("salvage_value"),
    marketValue: money("market_value"),
    marketValueUpdatedAt: ts("market_value_updated_at"),
    status: vehicleStatusEnum("status").notNull().default("ACTIVE"),
    photoPath: text("photo_path"),
    initialOdometer: integer("initial_odometer").notNull().default(0),
    currentOdometer: integer("current_odometer").notNull().default(0), // cache of highest reading
    currentDriverId: integer("current_driver_id").references(() => drivers.id),
    notes: text("notes"),
    ...audit,
    ...softDelete,
  },
  (t) => [index("vehicles_status_idx").on(t.status)],
);

export const vehicleDocuments = pgTable(
  "vehicle_documents",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id),
    docType: docTypeEnum("doc_type").notNull(),
    docNo: varchar("doc_no", { length: 100 }),
    issueDate: date("issue_date", { mode: "string" }),
    expiryDate: date("expiry_date", { mode: "string" }).notNull(),
    filePath: text("file_path"),
    note: text("note"),
    ...audit,
    ...softDelete,
  },
  (t) => [index("vehicle_documents_expiry_idx").on(t.expiryDate)],
);

export const vehicleDriverHistory = pgTable(
  "vehicle_driver_history",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id),
    driverId: integer("driver_id")
      .notNull()
      .references(() => drivers.id),
    startDate: ts("start_date").notNull().defaultNow(),
    endDate: ts("end_date"),
    ...audit,
  },
  (t) => [index("vdh_vehicle_idx").on(t.vehicleId, t.startDate)],
);

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  address: text("address"),
  ...audit,
  ...softDelete,
});

export const routes = pgTable("routes", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  origin: varchar("origin", { length: 200 }).notNull(),
  destination: varchar("destination", { length: 200 }).notNull(),
  outboundDistanceKm: integer("outbound_distance_km").notNull(), // ระยะมาตรฐานขาไป
  returnDistanceKm: integer("return_distance_km").notNull(), // ระยะมาตรฐานขากลับ
  ...audit,
  ...softDelete,
});

export const trips = pgTable(
  "trips",
  {
    id: serial("id").primaryKey(),
    tripNo: varchar("trip_no", { length: 30 }).notNull().unique(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id),
    driverId: integer("driver_id").references(() => drivers.id),
    routeId: integer("route_id").references(() => routes.id),
    customerId: integer("customer_id").references(() => customers.id),
    origin: varchar("origin", { length: 200 }),
    destination: varchar("destination", { length: 200 }),
    cargo: varchar("cargo", { length: 200 }),
    weightTon: dec("weight_ton"),
    outboundLoaded: boolean("outbound_loaded").notNull().default(true),
    returnLoaded: boolean("return_loaded").notNull().default(false),
    status: tripStatusEnum("status").notNull().default("STARTED"),

    kmStart: integer("km_start").notNull(),
    kmArrive: integer("km_arrive"),
    kmEnd: integer("km_end"),
    startedAt: ts("started_at").notNull().defaultNow(),
    arrivedAt: ts("arrived_at"),
    endedAt: ts("ended_at"),

    // computed by src/lib/calc.ts and stored for reports
    outboundKm: integer("outbound_km"),
    returnKm: integer("return_km"),
    totalKm: integer("total_km"),
    gapKm: integer("gap_km").notNull().default(0), // km driven since previous trip ended

    flagGap: boolean("flag_gap").notNull().default(false),
    flagOutboundDistance: boolean("flag_outbound_distance").notNull().default(false),
    flagReturnDistance: boolean("flag_return_distance").notNull().default(false),

    revenue: money("revenue"), // ค่าขนส่งที่เก็บจากลูกค้า
    tollCost: money("toll_cost"),
    allowance: money("allowance"),
    otherCost: money("other_cost"),
    note: text("note"),
    ...audit,
    ...softDelete,
  },
  (t) => [
    index("trips_vehicle_started_idx").on(t.vehicleId, t.startedAt),
    index("trips_status_idx").on(t.status),
  ],
);

export const fuelLogs = pgTable(
  "fuel_logs",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id),
    driverId: integer("driver_id").references(() => drivers.id),
    filledAt: ts("filled_at").notNull().defaultNow(),
    odometerKm: integer("odometer_km").notNull(),
    liters: dec("liters", 10).notNull(),
    pricePerLiter: numeric("price_per_liter", { precision: 14, scale: 2, mode: "number" }).notNull(),
    totalAmount: money("total_amount").notNull(),
    station: varchar("station", { length: 200 }),
    isFullTank: boolean("is_full_tank").notNull().default(true),
    receiptPhotoPath: text("receipt_photo_path"),
    odometerPhotoPath: text("odometer_photo_path"),
    // computed full-tank to full-tank
    kmPerLiter: dec("km_per_liter", 6),
    expectedKmPerLiter: dec("expected_km_per_liter", 6),
    anomaly: boolean("anomaly").notNull().default(false),
    note: text("note"),
    ...audit,
    ...softDelete,
  },
  (t) => [index("fuel_logs_vehicle_filled_idx").on(t.vehicleId, t.filledAt)],
);

export const odometerReadings = pgTable(
  "odometer_readings",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id),
    tripId: integer("trip_id").references(() => trips.id),
    fuelLogId: integer("fuel_log_id")
      .unique()
      .references(() => fuelLogs.id),
    kind: readingKindEnum("kind").notNull(),
    km: integer("km").notNull(),
    photoPath: text("photo_path"),
    recordedAt: ts("recorded_at").notNull().defaultNow(),
    recordedById: integer("recorded_by").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    ...softDelete,
  },
  (t) => [index("readings_vehicle_recorded_idx").on(t.vehicleId, t.recordedAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    type: varchar("type", { length: 50 }).notNull(), // ODOMETER_GAP | OUTBOUND_DISTANCE | RETURN_DISTANCE | FUEL_ANOMALY
    params: jsonb("params").$type<Record<string, string | number>>().notNull(),
    link: text("link"),
    vehicleId: integer("vehicle_id").references(() => vehicles.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    resolvedAt: ts("resolved_at"),
    resolvedById: integer("resolved_by").references(() => users.id),
  },
  (t) => [index("notifications_resolved_idx").on(t.resolvedAt)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id),
    action: varchar("action", { length: 20 }).notNull(), // CREATE | UPDATE | DELETE | LOGIN
    entity: varchar("entity", { length: 50 }).notNull(),
    entityId: varchar("entity_id", { length: 50 }),
    before: jsonb("before"),
    after: jsonb("after"),
    reason: text("reason"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("audit_entity_idx").on(t.entity, t.entityId),
    index("audit_created_idx").on(t.createdAt),
  ],
);

export const settings = pgTable("settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// ---------- relations (for db.query.* with: {...}) ----------
export const driversRelations = relations(drivers, ({ many, one }) => ({
  user: one(users, { fields: [drivers.id], references: [users.driverId] }),
  vehicles: many(vehicles),
  trips: many(trips),
  fuelLogs: many(fuelLogs),
}));
export const usersRelations = relations(users, ({ one }) => ({
  driver: one(drivers, { fields: [users.driverId], references: [drivers.id] }),
}));
export const vehicleTypesRelations = relations(vehicleTypes, ({ many }) => ({ vehicles: many(vehicles) }));
export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  type: one(vehicleTypes, { fields: [vehicles.typeId], references: [vehicleTypes.id] }),
  currentDriver: one(drivers, { fields: [vehicles.currentDriverId], references: [drivers.id] }),
  documents: many(vehicleDocuments),
  trips: many(trips),
  fuelLogs: many(fuelLogs),
  readings: many(odometerReadings),
  driverHistory: many(vehicleDriverHistory),
}));
export const vehicleDocumentsRelations = relations(vehicleDocuments, ({ one }) => ({
  vehicle: one(vehicles, { fields: [vehicleDocuments.vehicleId], references: [vehicles.id] }),
}));
export const vdhRelations = relations(vehicleDriverHistory, ({ one }) => ({
  vehicle: one(vehicles, { fields: [vehicleDriverHistory.vehicleId], references: [vehicles.id] }),
  driver: one(drivers, { fields: [vehicleDriverHistory.driverId], references: [drivers.id] }),
}));
export const tripsRelations = relations(trips, ({ one, many }) => ({
  vehicle: one(vehicles, { fields: [trips.vehicleId], references: [vehicles.id] }),
  driver: one(drivers, { fields: [trips.driverId], references: [drivers.id] }),
  route: one(routes, { fields: [trips.routeId], references: [routes.id] }),
  customer: one(customers, { fields: [trips.customerId], references: [customers.id] }),
  readings: many(odometerReadings),
}));
export const fuelLogsRelations = relations(fuelLogs, ({ one }) => ({
  vehicle: one(vehicles, { fields: [fuelLogs.vehicleId], references: [vehicles.id] }),
  driver: one(drivers, { fields: [fuelLogs.driverId], references: [drivers.id] }),
}));
export const readingsRelations = relations(odometerReadings, ({ one }) => ({
  vehicle: one(vehicles, { fields: [odometerReadings.vehicleId], references: [vehicles.id] }),
  trip: one(trips, { fields: [odometerReadings.tripId], references: [trips.id] }),
  fuelLog: one(fuelLogs, { fields: [odometerReadings.fuelLogId], references: [fuelLogs.id] }),
  recordedBy: one(users, { fields: [odometerReadings.recordedById], references: [users.id] }),
}));
export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
}));
export const routesRelations = relations(routes, ({ many }) => ({ trips: many(trips) }));
export const customersRelations = relations(customers, ({ many }) => ({ trips: many(trips) }));
