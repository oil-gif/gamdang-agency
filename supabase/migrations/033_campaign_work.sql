-- ติดตามงาน Influencer + ยอดรายวันสำหรับ Report (พี่เจ้าของขอ 2026-12-29)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run (safe to re-run).
--
-- เพิ่มตารางใหม่ 2 ตารางเท่านั้น ไม่แก้ ไม่ลบข้อมูลเดิม

-- 1 แถว = 1 คนใน 1 งาน
-- ⚠️ แยกจาก project_talents โดยตั้งใจ: หน้าลิงก์ลูกค้าอ่าน project_talents ทั้งแถว
--    ถ้าเก็บค่าตัวไว้ที่นั่นจะเสี่ยงหลุดไปถึงลูกค้า
create table if not exists campaign_work (
  project_talent_id uuid primary key references project_talents(id) on delete cascade,
  fee int check (fee >= 0),                    -- ค่าตัวน้อง (ทีมงานเห็นเท่านั้น)
  client_price int check (client_price >= 0),  -- ราคาที่คิดลูกค้า (ลูกค้าเห็นแค่ยอดรวม)
  draft_due date,                              -- มีวันนี้ = งานนี้ต้องส่งดราฟต์ก่อนโพสต์
  post_due date,
  draft_url text,
  draft_sent_at timestamptz,
  draft_note text,                             -- ที่ขอให้แก้ (น้องเห็นในหน้าส่งงาน)
  draft_approved_at timestamptz,
  stats_final_at timestamptz,                  -- ปิดยอดแล้ว
  updated_at timestamptz not null default now()
);
alter table campaign_work enable row level security;

-- ยอดของแต่ละโพสต์ วันละ 1 แถว (วันเดียวกันบันทึกทับ) — ใช้วาดกราฟรายวัน
create table if not exists post_stats (
  project_talent_id uuid not null references project_talents(id) on delete cascade,
  url text not null,
  day date not null,
  views bigint,
  likes bigint,
  comments bigint,
  shares bigint,
  saves bigint,
  recorded_at timestamptz not null default now(),
  primary key (project_talent_id, url, day)
);
alter table post_stats enable row level security;
