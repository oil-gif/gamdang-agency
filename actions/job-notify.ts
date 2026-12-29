"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  buildJobConfirmedFlex,
  buildJobOfferFlex,
  classifyLineError,
  type LineFailReason,
  pushLineMessage,
} from "@/lib/line-messaging";
import { supabase } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth-server";

// แอดมินกด "แจ้งงานทาง LINE" — push Flex ไปหา talent ที่ผูก LINE แล้ว
// (ปุ่มในการ์ดเป็น postback ตอบกลับผ่าน /api/line/webhook)
export async function notifyTalentViaLine(formData: FormData) {
  await requireAdmin();
  const ptId = String(formData.get("pt_id"));

  const { data: pt } = await supabase
    .from("project_talents")
    .select("id, project_id, talent_response, talent:talents(line_user_id, nickname_th), project:projects(name, client_name, shooting_date, budget)")
    .eq("id", ptId)
    .maybeSingle();
  if (!pt) throw new Error("ไม่พบแถวนี้");

  // supabase join returns object (not array) for FK relations
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const talent = pt.talent as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const project = pt.project as any;
  if (!talent?.line_user_id) {
    throw new Error("talent คนนี้ยังไม่ได้ผูก LINE — ใช้ปุ่มคัดลอกข้อความแทน");
  }

  const flex = buildJobOfferFlex({
    projectTalentId: pt.id,
    projectName: project.name,
    clientName: project.client_name,
    shootingDate: project.shooting_date,
    budget: project.budget,
  });
  // ส่งไม่ได้ต้องบอกแอดมินให้รู้ ไม่ใช่ปล่อยหน้าเว็บพัง (ดู classifyLineError)
  let fail: LineFailReason | null = null;
  try {
    await pushLineMessage(talent.line_user_id, [flex]);
  } catch (e) {
    console.error("notifyTalentViaLine failed", e);
    fail = classifyLineError(e);
  }

  // ส่งไม่ออก = ยังไม่ได้แจ้ง อย่าเพิ่งตั้งเป็น "รอตอบ" ให้เข้าใจผิด
  if (!fail && !pt.talent_response) {
    await supabase
      .from("project_talents")
      .update({ talent_response: "pending" })
      .eq("id", pt.id);
  }
  revalidatePath(`/admin/projects/${pt.project_id}`);
  if (fail) redirect(`/admin/projects/${pt.project_id}?linefail=${fail}`);
}

// แอดมินกด "🎉 ส่ง Job Confirmed" (หลังลูกค้าคอนเฟิร์ม) — push Flex ยืนยันงาน
export async function sendJobConfirmed(formData: FormData) {
  await requireAdmin();
  const ptId = String(formData.get("pt_id"));

  const { data: pt } = await supabase
    .from("project_talents")
    .select("id, project_id, talent:talents(line_user_id), project:projects(name, client_name, shooting_date, budget)")
    .eq("id", ptId)
    .maybeSingle();
  if (!pt) throw new Error("ไม่พบแถวนี้");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const talent = pt.talent as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const project = pt.project as any;
  if (!talent?.line_user_id) {
    throw new Error("talent คนนี้ยังไม่ได้ผูก LINE");
  }

  const flex = buildJobConfirmedFlex({
    projectName: project.name,
    clientName: project.client_name,
    shootingDate: project.shooting_date,
    budget: project.budget,
  });
  let fail: LineFailReason | null = null;
  try {
    await pushLineMessage(talent.line_user_id, [flex]);
  } catch (e) {
    console.error("sendJobConfirmed failed", e);
    fail = classifyLineError(e);
  }
  revalidatePath(`/admin/projects/${pt.project_id}`);
  if (fail) redirect(`/admin/projects/${pt.project_id}?linefail=${fail}`);
}

// แอดมินกดคัดลอกข้อความ (สำหรับคนไม่ผูก LINE) — mark ว่าแจ้งแล้ว
export async function markJobNotified(ptId: string) {
  await requireAdmin();
  const { data: pt } = await supabase
    .from("project_talents")
    .select("id, project_id, talent_response")
    .eq("id", ptId)
    .maybeSingle();
  if (!pt) return;
  if (!pt.talent_response) {
    await supabase
      .from("project_talents")
      .update({ talent_response: "pending" })
      .eq("id", pt.id);
  }
  revalidatePath(`/admin/projects/${pt.project_id}`);
}
