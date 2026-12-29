-- คนนอกระบบส่งงาน Influencer ด้วยลิงก์เดียว (พี่เจ้าของขอ 2026-12-29)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run (safe to re-run).
--
-- เพิ่มตารางใหม่ 2 ตารางเท่านั้น ไม่แก้ ไม่ลบข้อมูลเดิม

-- 1 แถว = ลิงก์ส่งงานของ 1 โปรเจกต์
create table if not exists campaign_forms (
  project_id uuid primary key references projects(id) on delete cascade,
  token text not null unique,
  fee int check (fee >= 0),                    -- ค่ารีวิวต่อคน (คนกรอกเห็น ลูกค้าไม่เห็น)
  client_price int check (client_price >= 0),  -- ราคาลูกค้าต่อคน (ลูกค้าเห็นแค่ยอดรวม)
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);
alter table campaign_forms enable row level security;

-- 1 แถว = 1 คนที่กรอกเข้ามา (ไม่มีโปรไฟล์ในระบบ)
create table if not exists campaign_guests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  posts jsonb not null default '[]',           -- รูปแบบเดียวกับ project_talents.submission_posts
  history jsonb not null default '[]',         -- ยอดรายวัน [{url, day, views}]
  paid_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists campaign_guests_project on campaign_guests (project_id);
alter table campaign_guests enable row level security;
