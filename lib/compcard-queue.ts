import "server-only";
import { supabase } from "@/lib/supabase/server";

// คนที่มาถ่ายแล้วแต่ยังไม่มีคอมการ์ด → เข้าคิว "รอคอมการ์ด" ให้เอง
// (เดิมเข้าคิวเฉพาะคนที่เลือกเองตอนสมัคร — รอบ 22 พ.ย. 2026 หลุดไป 71 คน)
// เรียกตอนเช็คชื่อ และตอนดึงคนจองเข้าระบบ · พลาดก็ไม่ให้งานหลักล้ม
export async function queueForCompcard(talentId: string) {
  const { count, error } = await supabase
    .from("talent_photos")
    .select("id", { count: "exact", head: true })
    .eq("talent_id", talentId)
    .eq("kind", "compcard");
  if (error || count) return;
  const { error: updError } = await supabase
    .from("talents")
    .update({ compcard_awaiting_at: new Date().toISOString() })
    .eq("id", talentId)
    .is("compcard_awaiting_at", null);
  if (updError) console.error("queueForCompcard failed:", updError.message);
}

// เช็คชื่อผิดคนแล้วกดยกเลิก — เอาออกเฉพาะคนที่เข้าคิวเพราะการเช็คชื่อครั้งนั้น
export async function unqueueForCompcard(talentId: string, arrivedAt: string) {
  const { error } = await supabase
    .from("talents")
    .update({ compcard_awaiting_at: null })
    .eq("id", talentId)
    .gte("compcard_awaiting_at", arrivedAt);
  if (error) console.error("unqueueForCompcard failed:", error.message);
}

// ===== รอบถ่ายของคนในคิว (แท็บในหน้า "รอคอมการ์ด") =====
// คนเข้าคิวได้ 2 ทาง: เช็คชื่อว่ามาถ่ายแล้ว หรือเลือก "รอคอมการ์ด" เองตอนสมัคร
// ทางหลังอาจยังไม่ถึงวันถ่าย → ต้องแยกออกจากงานที่ทำได้เลย

export type QueueBooking = {
  status: string;
  arrived_at: string | null;
  hour: string | null;
  shoot_day: { shoot_date: string } | null;
};

export const QUEUE_BOOKINGS =
  "bookings:shoot_bookings(status, arrived_at, hour, shoot_day:shoot_days(shoot_date))";

export type QueueRound = {
  date: string | null; // null = ไม่มีรอบ (ไม่ได้จอง หรือเลื่อนแล้วยังไม่ลงใหม่)
  hour: string | null;
  state: "shot" | "upcoming" | "absent" | "postponed" | "none";
};

export function pickRound(bookings: QueueBooking[] | null, today: string): QueueRound {
  const latest = (rows: QueueBooking[]) =>
    rows.sort((a, b) =>
      (b.shoot_day?.shoot_date ?? "").localeCompare(a.shoot_day?.shoot_date ?? ""),
    )[0];
  const all = bookings ?? [];
  const shot = latest(all.filter((b) => b.arrived_at && b.shoot_day));
  const booked =
    shot ?? latest(all.filter((b) => ["approved", "pending"].includes(b.status) && b.shoot_day));
  if (!booked) {
    const postponed = all.some((b) => b.status === "postponed");
    return { date: null, hour: null, state: postponed ? "postponed" : "none" };
  }
  const date = booked.shoot_day!.shoot_date;
  return {
    date,
    hour: booked.hour,
    state: shot ? "shot" : date >= today ? "upcoming" : "absent",
  };
}
