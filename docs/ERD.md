# โครงสร้างฐานข้อมูล (ERD)

ไฟล์ต้นฉบับ: `src/db/schema.ts` · migration: `drizzle/`
ทุกตารางมี `created_at`, `updated_at`, `created_by` และลบแบบ soft delete (`deleted_at`) — ข้อมูลไม่หายจริง
ทุกการแก้ไขสำคัญถูกเก็บใน `audit_logs` (ใคร แก้อะไร ก่อน/หลัง เหตุผล)

## Phase 1 (สร้างแล้ว)

```mermaid
erDiagram
  vehicle_types ||--o{ vehicles : "ประเภท"
  drivers ||--o{ vehicles : "คนขับประจำ"
  drivers ||--o| users : "บัญชีเข้าระบบ"
  vehicles ||--o{ vehicle_documents : "เอกสาร/วันหมดอายุ"
  vehicles ||--o{ vehicle_driver_history : "ประวัติคนขับ"
  drivers ||--o{ vehicle_driver_history : ""
  vehicles ||--o{ trips : "เที่ยววิ่ง"
  drivers ||--o{ trips : ""
  routes ||--o{ trips : "ระยะมาตรฐาน"
  customers ||--o{ trips : ""
  vehicles ||--o{ odometer_readings : "เลขไมล์ทุกครั้ง + รูป"
  trips ||--o{ odometer_readings : "ออก/ถึง/กลับ"
  fuel_logs ||--o| odometer_readings : "ไมล์ตอนเติม"
  vehicles ||--o{ fuel_logs : "เติมน้ำมัน"
  users ||--o{ audit_logs : ""
  vehicles ||--o{ notifications : "แจ้งเตือนผิดปกติ"

  vehicles {
    int id PK
    string plate_no UK
    int type_id FK
    numeric kpl_loaded "กม./ลิตร บรรทุก"
    numeric kpl_empty "กม./ลิตร รถเปล่า"
    numeric purchase_price
    numeric market_value
    int initial_odometer
    int current_odometer "สูงสุดของ odometer_readings"
    enum status
  }
  trips {
    int id PK
    string trip_no UK "TR-2026-0001"
    int km_start
    int km_arrive
    int km_end
    int outbound_km "km_arrive - km_start"
    int return_km "km_end - km_arrive"
    int total_km
    int gap_km "ไมล์หายก่อนเที่ยวนี้"
    bool outbound_loaded
    bool return_loaded
    numeric revenue
    enum status "STARTED ARRIVED COMPLETED CANCELLED"
  }
  odometer_readings {
    int id PK
    int vehicle_id FK
    enum kind "TRIP_START TRIP_ARRIVE TRIP_END FUEL MANUAL"
    int km
    string photo_path
    timestamp recorded_at
  }
  fuel_logs {
    int id PK
    int odometer_km
    numeric liters
    numeric price_per_liter
    bool is_full_tank
    numeric km_per_liter "เต็มถังถึงเต็มถัง"
    numeric expected_km_per_liter
    bool anomaly
  }
```

ตารางอื่น: `users` (role: ADMIN/MANAGER/MECHANIC/ACCOUNTANT/DRIVER), `routes`, `customers`, `notifications`, `audit_logs`, `settings`

## Phase 2–4 (แผน — จะเพิ่มเป็น migration ใหม่)

| Phase | ตาราง |
|---|---|
| 2 ซ่อมบำรุง | `repair_requests`, `repair_status_history`, `quotations`, `quotation_items`, `work_orders`, `parts`, `part_price_history`, `part_replacements`, `tires`, `tire_events`, `suppliers`, `pm_plans`, `pm_schedules`, `daily_checklists`, `checklist_items` |
| 3 การเงิน | `expenses`, `expense_categories` (ค่าน้ำมัน/ค่าทางด่วน/เบี้ยเลี้ยงจาก Phase 1 จะถูกดึงเข้ามาอัตโนมัติ) |
| 4 วิเคราะห์ | `cost_calculations` + การตั้งค่า Telegram |
