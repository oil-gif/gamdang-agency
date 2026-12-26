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
