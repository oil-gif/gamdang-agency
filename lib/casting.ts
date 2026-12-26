import "server-only";
import { todayTH } from "@/lib/datetime";
import { supabase } from "@/lib/supabase/server";

// ปิดรับสมัครจริงไหม: แอดมินติ๊กปิดเอง หรือเลยวันถ่ายไปแล้ว (ปิดให้อัตโนมัติ)
// วันถ่ายวันนี้ยังเปิดอยู่ · อยากเปิดต่อ = แก้วันถ่ายเป็นวันใหม่หรือเว้นว่าง
export function isCastingClosed(p: {
  casting_closed: boolean | null;
  shooting_date: string | null;
}) {
  return Boolean(p.casting_closed) || (!!p.shooting_date && p.shooting_date < todayTH());
}

// ประกาศงานที่เผยแพร่หน้าสาธารณะ /casting
export async function getPublicCastings() {
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, category, description, cover_path, casting_closed, shooting_date, updated_at")
    .eq("is_published", true)
    .order("updated_at", { ascending: false });
  if (error) return [];
  // งานที่ยังเปิดขึ้นก่อน (sort คงลำดับอัพเดทล่าสุดไว้ในแต่ละกลุ่ม)
  return (data ?? [])
    .map((p) => ({ ...p, casting_closed: isCastingClosed(p) }))
    .sort((a, b) => Number(a.casting_closed) - Number(b.casting_closed));
}

// รายละเอียดงานสาธารณะ 1 งาน + roles
export async function getPublicCasting(id: string) {
  const { data: project } = await supabase
    .from("projects")
    .select(
      "id, name, category, description, cover_path, casting_closed, is_published, shooting_date, updated_at",
    )
    .eq("id", id)
    .eq("is_published", true)
    .maybeSingle();
  if (!project) return null;

  const { data: roles } = await supabase
    .from("project_roles")
    .select("id, title, description")
    .eq("project_id", id)
    .order("display_order", { ascending: true });

  return { ...project, casting_closed: isCastingClosed(project), roles: roles ?? [] };
}
