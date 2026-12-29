"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { refreshPublicRoster } from "@/lib/public-roster-cache";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { supabase } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth-server";

export async function getInboxPhotos() {
  await requireAdmin();
  const { data, error } = await supabase
    .from("photo_inbox")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}

// รายชื่อ talent ทั้งหมดสำหรับ dropdown มอบหมายรูป
export async function getAssignableTalents() {
  await requireAdmin();
  return fetchAll<{
    id: string;
    code: string;
    nickname_th: string | null;
    nickname_en: string | null;
  }>((from, to) =>
    supabase
      .from("talents")
      .select("id, code, nickname_th, nickname_en")
      .order("code", { ascending: true })
      .order("id")
      .range(from, to),
  );
}

// มอบหมายรูปจาก inbox ให้ talent: ย้ายไฟล์จาก _unassigned/ ไปโฟลเดอร์จริง
// แล้วสร้าง row ใน talent_photos (compcard = แทนที่ใบเดิมเหมือน /api/upload)
export async function assignInboxPhoto(formData: FormData) {
  await requireAdmin();
  const inboxId = String(formData.get("inbox_id"));
  const talentId = String(formData.get("talent_id"));
  const kind = String(formData.get("kind"));
  if (!talentId) return;
  if (kind !== "gallery" && kind !== "compcard") return;

  const { data: inbox } = await supabase
    .from("photo_inbox")
    .select("id, storage_path")
    .eq("id", inboxId)
    .maybeSingle();
  if (!inbox) return;

  const newPath = `${talentId}/${kind}/${randomUUID()}.webp`;
  const { error: moveError } = await supabase.storage
    .from("talent-photos")
    .move(inbox.storage_path, newPath);
  if (moveError) {
    // ไฟล์ต้นทางหาย (inbox row ค้างไม่ตรงกับ storage) — ล้าง row ทิ้งเงียบๆ
    // ไม่ให้หน้าพังเป็น server error, การ์ดผีจะหายไปเอง
    if (/not.?found|does not exist|no such/i.test(moveError.message)) {
      await supabase.from("photo_inbox").delete().eq("id", inboxId);
      revalidatePath("/admin/photos");
      return;
    }
    throw new Error(moveError.message);
  }

  // compcard มีได้ใบเดียว — ลบใบเดิมทิ้งก่อน
  if (kind === "compcard") {
    const { data: existing } = await supabase
      .from("talent_photos")
      .select("id, storage_path")
      .eq("talent_id", talentId)
      .eq("kind", "compcard")
      .maybeSingle();
    if (existing) {
      await supabase.storage.from("talent-photos").remove([existing.storage_path]);
      await supabase.from("talent_photos").delete().eq("id", existing.id);
    }
  }

  const { data: photoRow, error: insertError } = await supabase
    .from("talent_photos")
    .insert({ talent_id: talentId, kind, storage_path: newPath })
    .select()
    .single();
  if (insertError) throw new Error(insertError.message);

  if (kind === "compcard") {
    await supabase
      .from("talents")
      .update({ compcard_photo_id: photoRow.id })
      .eq("id", talentId);
  }

  await supabase.from("photo_inbox").delete().eq("id", inboxId);
  refreshPublicRoster();
  revalidatePath("/admin/photos");
  revalidatePath(`/admin/talents/${talentId}`);
}

export async function deleteInboxPhoto(formData: FormData) {
  await requireAdmin();
  const inboxId = String(formData.get("inbox_id"));
  const { data: inbox } = await supabase
    .from("photo_inbox")
    .select("id, storage_path")
    .eq("id", inboxId)
    .maybeSingle();
  if (!inbox) return;
  await supabase.storage.from("talent-photos").remove([inbox.storage_path]);
  await supabase.from("photo_inbox").delete().eq("id", inboxId);
  revalidatePath("/admin/photos");
}
