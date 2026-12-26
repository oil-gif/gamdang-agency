import "server-only";
import { formatThaiDate, todayTH } from "@/lib/datetime";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { supabase } from "@/lib/supabase/server";

// คนที่ยังไม่มีรูปเพราะ "จองถ่ายโปรไฟล์ไว้" — แยกจากคนที่ไม่มีรูปเฉยๆ
// คนที่มีรูปแล้วไม่อยู่ในนี้ · เลยวันถ่ายแล้วไม่ได้มา = ไม่นับว่ารอ

type Booking = {
  talent_id: string;
  status: string;
  arrived_at: string | null;
  shoot_day: { shoot_date: string } | null;
};

function waitLabel(b: Booking, today: string): string | null {
  if (b.arrived_at) return "ถ่ายแล้ว รอคอมการ์ด";
  if (b.status === "postponed") return "เลื่อนรอบถ่าย รอนัดใหม่";
  const date = b.shoot_day?.shoot_date;
  if (!date || date < today) return null;
  return `รอถ่ายโปรไฟล์ ${formatThaiDate(date, { year: undefined })}`;
}

/** talent id → ป้าย · ส่ง onlyId เมื่อดูคนเดียว (คนนั้นต้องไม่มีรูปอยู่แล้ว) */
export async function getShootWaits(onlyId?: string) {
  const [bookings, noPhoto] = await Promise.all([
    fetchAll<Booking>((a, b) => {
      let q = supabase
        .from("shoot_bookings")
        .select("talent_id, status, arrived_at, shoot_day:shoot_days(shoot_date)")
        .not("talent_id", "is", null)
        .in("status", ["approved", "postponed"]);
      if (onlyId) q = q.eq("talent_id", onlyId);
      return q.order("id").range(a, b);
    }),
    onlyId
      ? [{ id: onlyId, status: "" }]
      : fetchAll<{ id: string; status: string }>((a, b) =>
          supabase
            .from("talents")
            .select("id, status, any_photo:talent_photos!talent_photos_talent_id_fkey(id)")
            .is("any_photo", null)
            .order("id")
            .range(a, b),
        ),
  ]);

  const today = todayTH();
  const status = new Map(noPhoto.map((t) => [t.id, t.status]));
  const waits = new Map<string, { label: string; status: string }>();
  // จองหลายรอบ → ใช้รอบล่าสุด
  bookings.sort((a, b) =>
    (a.shoot_day?.shoot_date ?? "").localeCompare(b.shoot_day?.shoot_date ?? ""),
  );
  for (const b of bookings) {
    const s = status.get(b.talent_id);
    const label = waitLabel(b, today);
    if (s !== undefined && label) waits.set(b.talent_id, { label, status: s });
  }
  return waits;
}
