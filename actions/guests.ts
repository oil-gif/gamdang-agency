"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addToday, getGuest, getGuestFormByToken, MAX_GUESTS } from "@/lib/guests";
import { readPostsForm } from "@/lib/post-form";
import { parseSubmissionPosts } from "@/lib/social-posts";
import { isAdminAuthed, requireAdmin } from "@/lib/supabase/auth-server";
import { supabase } from "@/lib/supabase/server";

const adminPath = (projectId: string) => `/admin/projects/${projectId}/campaign`;

// ===== คนนอกระบบกรอกเอง — สิทธิ์มาจาก token ในลิงก์ =====
export async function submitGuestWork(
  _: { error: string } | null,
  formData: FormData,
): Promise<{ error: string }> {
  const form = await getGuestFormByToken(String(formData.get("token")));
  if (!form) return { error: "ลิงก์ไม่ถูกต้อง กรุณาติดต่อทีมงานค่ะ" };
  if (!form.is_open && !(await isAdminAuthed())) return { error: "งานนี้ปิดรับแล้วค่ะ" };

  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) return { error: "กรุณาใส่ชื่อค่ะ (ไม่เกิน 80 ตัวอักษร)" };
  const posts = await readPostsForm(formData);
  if (posts.length === 0) return { error: "กรุณาใส่ลิงก์โพสต์อย่างน้อย 1 ลิงก์ค่ะ" };
  for (const p of posts) {
    let host = "";
    try {
      host = new URL(p.url).hostname;
    } catch {
      // ลิงก์พิมพ์ผิด → แจ้งด้านล่าง
    }
    if (!host.includes(".") || /\s/.test(p.url) || p.url.length > 1000)
      return { error: "ลิงก์โพสต์ไม่ถูกต้อง ลองคัดลอกมาวางใหม่อีกครั้งค่ะ" };
  }

  const guestId = String(formData.get("guest") ?? "");
  const mine = guestId ? await getGuest(form.project_id, guestId) : null;
  if (guestId && !mine) return { error: "ไม่พบรายการนี้แล้ว กรุณาติดต่อทีมงานค่ะ" };

  const { data: others, error: readError } = await supabase
    .from("campaign_guests")
    .select("id, posts")
    .eq("project_id", form.project_id);
  if (readError) return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้งค่ะ" };
  const urls = new Set(posts.map((p) => p.url));
  if (
    others.some(
      (o) => o.id !== mine?.id && parseSubmissionPosts(o.posts).some((p) => urls.has(p.url)),
    )
  )
    return { error: "ลิงก์นี้ส่งเข้ามาแล้วค่ะ ถ้าต้องการแก้ไข แจ้งทีมงานได้เลยนะคะ" };
  if (!mine && others.length >= MAX_GUESTS)
    return { error: "งานนี้รับครบแล้ว กรุณาติดต่อทีมงานค่ะ" };

  const now = new Date().toISOString();
  const row = { name, posts, history: addToday(mine?.history ?? [], posts), updated_at: now };
  const { data, error } = mine
    ? await supabase
        .from("campaign_guests")
        .update(row)
        .eq("id", mine.id)
        .select("id")
        .single()
    : await supabase
        .from("campaign_guests")
        .insert({ ...row, project_id: form.project_id })
        .select("id")
        .single();
  if (error) {
    console.error("submitGuestWork", error.message);
    return { error: "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้งค่ะ" };
  }
  revalidatePath(adminPath(form.project_id));
  redirect(`/work/${form.token}/${data.id}?saved=1`);
}

// ===== หลังบ้าน =====
function back(projectId: string): never {
  revalidatePath(adminPath(projectId));
  redirect(`${adminPath(projectId)}?tab=guest`);
}

// สร้างลิงก์ครั้งแรก หรือแก้ราคาของลิงก์เดิม (ลิงก์ไม่เปลี่ยน)
export async function saveGuestForm(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("project_id"));
  const money = (k: string) => {
    const raw = String(formData.get(k) ?? "").replace(/[,\s฿]/g, "");
    const n = Number(raw);
    return raw && Number.isFinite(n) && n >= 0 && n <= 100_000_000 ? Math.round(n) : null;
  };
  const prices = { fee: money("fee"), client_price: money("client_price") };
  const { data: old, error: readError } = await supabase
    .from("campaign_forms")
    .select("project_id")
    .eq("project_id", projectId)
    .maybeSingle();
  if (readError) throw new Error(readError.message);
  const { error } = old
    ? await supabase.from("campaign_forms").update(prices).eq("project_id", projectId)
    : await supabase.from("campaign_forms").insert({
        ...prices,
        project_id: projectId,
        token: randomBytes(12).toString("base64url"),
      });
  if (error) throw new Error(error.message);
  back(projectId);
}

export async function setGuestFormOpen(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("project_id"));
  const { error } = await supabase
    .from("campaign_forms")
    .update({ is_open: formData.get("open") === "1" })
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  back(projectId);
}

export async function setGuestPaid(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("project_id"));
  const { error } = await supabase
    .from("campaign_guests")
    .update({ paid_at: formData.get("paid") === "1" ? new Date().toISOString() : null })
    .eq("id", String(formData.get("id")))
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  back(projectId);
}

export async function deleteGuest(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("project_id"));
  const { error } = await supabase
    .from("campaign_guests")
    .delete()
    .eq("id", String(formData.get("id")))
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  back(projectId);
}
