-- บันทึกความยินยอม (PDPA) — พี่เจ้าของขอ 2026-12-24
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run (safe to re-run).
--
-- เดิมช่องติ๊กยินยอมในหน้าสมัครเป็นแค่ขั้นตอนบนหน้าจอ ไม่เคยเก็บว่าใครยินยอม
-- ถามเฉพาะหน้าสมัคร Apply — ฟอร์ม casting / จองถ่าย ไม่ถาม (พี่เจ้าของกำหนด:
-- ยังไม่ได้เข้าระบบ)
--
-- consents = ประวัติทุกครั้งที่ติ๊ก (เพิ่มอย่างเดียว ไม่แก้ของเก่า)
create table if not exists consents (
  id uuid primary key default gen_random_uuid(),
  talent_id uuid not null references talents(id) on delete cascade,
  source text not null check (source in ('apply', 'admin')),
  data_use boolean,                  -- ข้อ 1: เก็บ/ใช้ข้อมูล + เสนอลูกค้า (null = แอดมินไม่ได้ถาม)
  public_web boolean not null,       -- ข้อ 2: แสดงบนเว็บสาธารณะ (เลือกได้)
  guardian boolean,                  -- ข้อ 3: ผู้ปกครองให้แทน (null = ไม่ได้ถาม)
  text_version text not null,        -- ข้อความฉบับไหน (ดู lib/consent.ts)
  created_at timestamptz not null default now()
);
create index if not exists consents_talent_idx on consents (talent_id, created_at desc);
alter table consents enable row level security;

-- ค่าปัจจุบันที่หน้าเว็บใช้: true = แสดงได้ · false = ห้ามแสดง ·
-- null = ยังไม่มีบันทึก (คนเดิมก่อนมีระบบ / มาจาก casting / จองถ่าย / แอดมินเพิ่ม) ยังแสดง
alter table talents add column if not exists public_consent boolean;
