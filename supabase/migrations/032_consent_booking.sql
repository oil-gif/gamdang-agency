-- ให้หน้าจองถ่ายโปรไฟล์บันทึกความยินยอมได้ด้วย (พี่เจ้าของขอ 2026-12-24)
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run (safe to re-run).
--
-- ตอนจองยังไม่มีโปรไฟล์ talent → เก็บไว้กับคิวจองก่อน (talent_id ว่างได้)
-- แล้วผูกกับโปรไฟล์ตอนแอดมินดึงเข้าระบบ (createTalentFromBooking)
alter table consents alter column talent_id drop not null;
-- หน้าจองถามแค่ข้อ 1 (พี่กำหนด: ให้สั้น) → public_web ว่าง = ไม่ได้ถาม
alter table consents alter column public_web drop not null;
alter table consents
  add column if not exists booking_id uuid references shoot_bookings(id) on delete set null;
create index if not exists consents_booking_idx on consents (booking_id);
alter table consents drop constraint if exists consents_source_check;
alter table consents add constraint consents_source_check
  check (source in ('apply', 'admin', 'booking'));
