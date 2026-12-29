import "server-only";
import { supabase } from "@/lib/supabase/server";

// อ่านข้อมูลโปรเจกต์ — ใช้ทั้งหลังบ้านและหน้าที่ลูกค้าเปิดด้วยลิงก์ (/p, /r)
// ⚠️ ห้ามย้ายกลับไปไฟล์ "use server": จะกลายเป็นคำสั่งที่เรียกจากข้างนอกได้
//    โดยไม่ผ่านการเช็คลิงก์ลูกค้าหรือล็อกอินแอดมิน

export async function getProject(id: string) {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// A project's talents joined with the talent row + their comp card path, so
// the manage screen (and later the client link) can render cards without
// N extra queries.
export async function getProjectTalents(
  projectId: string,
  /**
   * กรองเฉพาะบทที่ระบุ — ใช้กับลิงก์ลูกค้าที่เลือกบทไว้ และ PDF ที่ติ๊กบทก่อนพิมพ์
   * ใส่ "none" เพื่อรวมคนที่ยังไม่ระบุบท · undefined / [] = เอาทุกบท (ค่าเดิม)
   */
  onlyRoleIds?: string[] | null,
) {
  const { data: allRows, error } = await supabase
    .from("project_talents")
    .select("*, talent:talents(*)")
    .eq("project_id", projectId)
    .order("display_order", { ascending: true });
  if (error) throw new Error(error.message);
  if (!allRows || allRows.length === 0) return [];

  // กรองตั้งแต่ตรงนี้ — รูปและชื่อ Role จะถูกดึงเฉพาะเท่าที่ใช้จริงด้วย
  const wantRoles =
    onlyRoleIds && onlyRoleIds.length > 0 ? new Set(onlyRoleIds) : null;
  const rows = wantRoles
    ? allRows.filter((r) =>
        wantRoles.has(
          (r as { role_id?: string | null }).role_id ?? "none",
        ),
      )
    : allRows;
  if (rows.length === 0) return [];

  const talentIds = rows.map((r) => r.talent_id);
  const { data: photos } = await supabase
    .from("talent_photos")
    .select("talent_id, kind, storage_path, display_order")
    .in("talent_id", talentIds)
    .order("display_order", { ascending: true });

  // แม็พ role_id → ชื่อ Role (ถ้ามี — migration 017)
  const roleIds = [
    ...new Set(
      rows
        .map((r) => (r as { role_id?: string | null }).role_id)
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  // เก็บลำดับของ Role ด้วย — กลุ่มไหนขึ้นก่อนให้ยึด project_roles.display_order
  // (เดิมเรียงตามชื่อ Role ตามตัวอักษร ทำให้แอดมินจัดลำดับกลุ่มเองไม่ได้)
  const roleMap = new Map<string, { title: string; order: number }>();
  if (roleIds.length > 0) {
    const { data: rr } = await supabase
      .from("project_roles")
      .select("id, title, display_order")
      .in("id", roleIds);
    for (const r of rr ?? [])
      roleMap.set(r.id, { title: r.title, order: r.display_order ?? 0 });
  }

  const result = rows.map((r) => {
    const mine = (photos ?? []).filter((p) => p.talent_id === r.talent_id);
    const roleId = (r as { role_id?: string | null }).role_id ?? null;
    return {
      ...r,
      role_title: roleId ? (roleMap.get(roleId)?.title ?? null) : null,
      // คนไม่มี Role ไปท้ายสุดเสมอ
      _roleOrder: roleId ? (roleMap.get(roleId)?.order ?? 0) : Number.MAX_SAFE_INTEGER,
      compcard_path: mine.find((p) => p.kind === "compcard")?.storage_path ?? null,
      gallery_paths: mine
        .filter((p) => p.kind === "gallery")
        .map((p) => p.storage_path),
    };
  });

  // จัดกลุ่มตามลำดับ Role ที่แอดมินตั้งไว้ (คนไม่มี role ไปท้ายสุด)
  // แล้วเรียงตาม display_order ของคนในกลุ่ม
  result.sort((a, b) => {
    if (a._roleOrder !== b._roleOrder) return a._roleOrder - b._roleOrder;
    // Role คนละอันแต่ display_order เท่ากัน (ข้อมูลเก่า) → ยึดชื่อกันสลับมั่ว
    const ra = a.role_title ?? "￿";
    const rb = b.role_title ?? "￿";
    if (ra !== rb) return ra.localeCompare(rb, "th");
    return (a.display_order ?? 0) - (b.display_order ?? 0);
  });
  return result;
}
