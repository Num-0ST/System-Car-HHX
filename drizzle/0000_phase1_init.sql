CREATE TYPE "public"."doc_type" AS ENUM('TAX', 'INSURANCE', 'COMPULSORY_INSURANCE', 'INSPECTION', 'TRANSPORT_PERMIT', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."fuel_type" AS ENUM('DIESEL', 'GASOLINE');--> statement-breakpoint
CREATE TYPE "public"."reading_kind" AS ENUM('TRIP_START', 'TRIP_ARRIVE', 'TRIP_END', 'FUEL', 'MANUAL');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('ADMIN', 'MANAGER', 'MECHANIC', 'ACCOUNTANT', 'DRIVER');--> statement-breakpoint
CREATE TYPE "public"."trip_status" AS ENUM('STARTED', 'ARRIVED', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."vehicle_category" AS ENUM('HEAVY', 'LIGHT');--> statement-breakpoint
CREATE TYPE "public"."vehicle_status" AS ENUM('ACTIVE', 'IN_REPAIR', 'IDLE', 'SOLD');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"action" varchar(20) NOT NULL,
	"entity" varchar(50) NOT NULL,
	"entity_id" varchar(50),
	"before" jsonb,
	"after" jsonb,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(200) NOT NULL,
	"phone" varchar(50),
	"address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "drivers" (
	"id" serial PRIMARY KEY NOT NULL,
	"full_name" varchar(200) NOT NULL,
	"phone" varchar(50),
	"license_no" varchar(100),
	"license_type" varchar(50),
	"license_expiry" date,
	"photo_path" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "fuel_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"vehicle_id" integer NOT NULL,
	"driver_id" integer,
	"filled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"odometer_km" integer NOT NULL,
	"liters" numeric(10, 2) NOT NULL,
	"price_per_liter" numeric(14, 2) NOT NULL,
	"total_amount" numeric(16, 2) NOT NULL,
	"station" varchar(200),
	"is_full_tank" boolean DEFAULT true NOT NULL,
	"receipt_photo_path" text,
	"odometer_photo_path" text,
	"km_per_liter" numeric(6, 2),
	"expected_km_per_liter" numeric(6, 2),
	"anomaly" boolean DEFAULT false NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" varchar(50) NOT NULL,
	"params" jsonb NOT NULL,
	"link" text,
	"vehicle_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" integer
);
--> statement-breakpoint
CREATE TABLE "odometer_readings" (
	"id" serial PRIMARY KEY NOT NULL,
	"vehicle_id" integer NOT NULL,
	"trip_id" integer,
	"fuel_log_id" integer,
	"kind" "reading_kind" NOT NULL,
	"km" integer NOT NULL,
	"photo_path" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recorded_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "odometer_readings_fuel_log_id_unique" UNIQUE("fuel_log_id")
);
--> statement-breakpoint
CREATE TABLE "routes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(200) NOT NULL,
	"origin" varchar(200) NOT NULL,
	"destination" varchar(200) NOT NULL,
	"outbound_distance_km" integer NOT NULL,
	"return_distance_km" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" serial PRIMARY KEY NOT NULL,
	"trip_no" varchar(30) NOT NULL,
	"vehicle_id" integer NOT NULL,
	"driver_id" integer,
	"route_id" integer,
	"customer_id" integer,
	"origin" varchar(200),
	"destination" varchar(200),
	"cargo" varchar(200),
	"weight_ton" numeric(8, 2),
	"outbound_loaded" boolean DEFAULT true NOT NULL,
	"return_loaded" boolean DEFAULT false NOT NULL,
	"status" "trip_status" DEFAULT 'STARTED' NOT NULL,
	"km_start" integer NOT NULL,
	"km_arrive" integer,
	"km_end" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"arrived_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"outbound_km" integer,
	"return_km" integer,
	"total_km" integer,
	"gap_km" integer DEFAULT 0 NOT NULL,
	"flag_gap" boolean DEFAULT false NOT NULL,
	"flag_outbound_distance" boolean DEFAULT false NOT NULL,
	"flag_return_distance" boolean DEFAULT false NOT NULL,
	"revenue" numeric(16, 2),
	"toll_cost" numeric(16, 2),
	"allowance" numeric(16, 2),
	"other_cost" numeric(16, 2),
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "trips_trip_no_unique" UNIQUE("trip_no")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" varchar(100) NOT NULL,
	"password_hash" text NOT NULL,
	"full_name" varchar(200) NOT NULL,
	"role" "role" NOT NULL,
	"lang" varchar(5) DEFAULT 'lo' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"driver_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_driver_id_unique" UNIQUE("driver_id")
);
--> statement-breakpoint
CREATE TABLE "vehicle_documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"vehicle_id" integer NOT NULL,
	"doc_type" "doc_type" NOT NULL,
	"doc_no" varchar(100),
	"issue_date" date,
	"expiry_date" date NOT NULL,
	"file_path" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "vehicle_driver_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"vehicle_id" integer NOT NULL,
	"driver_id" integer NOT NULL,
	"start_date" timestamp with time zone DEFAULT now() NOT NULL,
	"end_date" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer
);
--> statement-breakpoint
CREATE TABLE "vehicle_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name_lo" varchar(100) NOT NULL,
	"name_th" varchar(100) NOT NULL,
	"name_en" varchar(100) NOT NULL,
	"category" "vehicle_category" NOT NULL,
	"wheels" integer,
	"default_kpl_loaded" numeric(6, 2),
	"default_kpl_empty" numeric(6, 2),
	"default_max_load_ton" numeric(8, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "vehicle_types_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" serial PRIMARY KEY NOT NULL,
	"plate_no" varchar(50) NOT NULL,
	"type_id" integer NOT NULL,
	"brand" varchar(100),
	"model" varchar(100),
	"year" integer,
	"vin" varchar(100),
	"engine_no" varchar(100),
	"color" varchar(50),
	"fuel_type" "fuel_type" DEFAULT 'DIESEL' NOT NULL,
	"tank_capacity_l" numeric(8, 2),
	"kpl_loaded" numeric(6, 2),
	"kpl_empty" numeric(6, 2),
	"max_load_ton" numeric(8, 2),
	"purchase_price" numeric(16, 2),
	"purchase_date" date,
	"useful_life_years" integer,
	"salvage_value" numeric(16, 2),
	"market_value" numeric(16, 2),
	"market_value_updated_at" timestamp with time zone,
	"status" "vehicle_status" DEFAULT 'ACTIVE' NOT NULL,
	"photo_path" text,
	"initial_odometer" integer DEFAULT 0 NOT NULL,
	"current_odometer" integer DEFAULT 0 NOT NULL,
	"current_driver_id" integer,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "vehicles_plate_no_unique" UNIQUE("plate_no")
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fuel_logs" ADD CONSTRAINT "fuel_logs_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_fuel_log_id_fuel_logs_id_fk" FOREIGN KEY ("fuel_log_id") REFERENCES "public"."fuel_logs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odometer_readings" ADD CONSTRAINT "odometer_readings_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_route_id_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."routes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_documents" ADD CONSTRAINT "vehicle_documents_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_driver_history" ADD CONSTRAINT "vehicle_driver_history_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_driver_history" ADD CONSTRAINT "vehicle_driver_history_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_type_id_vehicle_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."vehicle_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_current_driver_id_drivers_id_fk" FOREIGN KEY ("current_driver_id") REFERENCES "public"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_logs" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "audit_created_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "fuel_logs_vehicle_filled_idx" ON "fuel_logs" USING btree ("vehicle_id","filled_at");--> statement-breakpoint
CREATE INDEX "notifications_resolved_idx" ON "notifications" USING btree ("resolved_at");--> statement-breakpoint
CREATE INDEX "readings_vehicle_recorded_idx" ON "odometer_readings" USING btree ("vehicle_id","recorded_at");--> statement-breakpoint
CREATE INDEX "trips_vehicle_started_idx" ON "trips" USING btree ("vehicle_id","started_at");--> statement-breakpoint
CREATE INDEX "trips_status_idx" ON "trips" USING btree ("status");--> statement-breakpoint
CREATE INDEX "vehicle_documents_expiry_idx" ON "vehicle_documents" USING btree ("expiry_date");--> statement-breakpoint
CREATE INDEX "vdh_vehicle_idx" ON "vehicle_driver_history" USING btree ("vehicle_id","start_date");--> statement-breakpoint
CREATE INDEX "vehicles_status_idx" ON "vehicles" USING btree ("status");