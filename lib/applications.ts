import "server-only";
import { addTalentsToRole } from "@/lib/suggest";
import { supabase } from "@/lib/supabase/server";

const STEP: Record<string, { from: string; to: string }> = {
  approve: { from: "pending", to: "approved" },
  reject: { from: "pending", to: "rejected" },
  undo: { from: "rejected", to: "pending" }, // กดปฏิเสธผิด — คืนเป็นรอตรวจ
};

// ตัดสินใบสมัครหลายใบ (คนเรียกต้องเช็คสิทธิ์แอดมินเอง) · ไม่ส่ง LINE หาใคร
// รับ = เพิ่มเข้างานใน Role ที่เขาสมัครมา · แตะเฉพาะใบของงานนี้ที่สถานะยังตรง
export async function applyDecision(projectId: string, decision: string, ids: string[]) {
  const step = STEP[decision];
  if (!step) return;
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50);
    if (decision === "approve") {
      const { data: apps, error } = await supabase
        .from("project_applications")
        .select("talent_id, role_id")
        .eq("project_id", projectId)
        .eq("status", step.from)
        .in("id", part);
      if (error) throw new Error(error.message);
      const byRole = new Map<string | null, string[]>();
      for (const a of apps ?? []) {
        byRole.set(a.role_id, [...(byRole.get(a.role_id) ?? []), a.talent_id]);
      }
      // ทีละ Role ตามลำดับ ไม่ให้เลขลำดับในงานชนกัน
      for (const [roleId, talentIds] of byRole) {
        await addTalentsToRole(projectId, roleId, talentIds);
      }
    }
    const { error } = await supabase
      .from("project_applications")
      .update({ status: step.to })
      .eq("project_id", projectId)
      .eq("status", step.from)
      .in("id", part);
    if (error) throw new Error(error.message);
  }
}
