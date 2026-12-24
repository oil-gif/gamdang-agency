"use server";

import { revalidatePath } from "next/cache";
import { refreshPublicRoster } from "@/lib/public-roster-cache";
import { supabase } from "@/lib/supabase/server";
import { getTalentSession } from "@/lib/auth/talent-session";
import { isAdminAuthed } from "@/lib/supabase/auth-server";

export async function getTalentPhotos(talentId: string) {
  const { data, error } = await supabase
    .from("talent_photos")
    .select("*")
    .eq("talent_id", talentId)
    .order("kind")
    .order("display_order");

  if (error) throw new Error(error.message);
  return data;
}

export async function deletePhoto(formData: FormData) {
  const id = String(formData.get("id"));
  const talentId = String(formData.get("talent_id"));

  // Same reasoning as /api/upload: a logged-in talent (parent) may only
  // delete photos on a talent that belongs to their LINE account.
  // แอดมิน (Supabase Auth) ผ่านได้เสมอ — กันเคสเบราว์เซอร์แอดมินมี talent
  // session ค้างจากการทดสอบ แล้วกดลบรูปไม่ได้ (เด้ง server error)
  const talentSession = await getTalentSession();
  if (talentSession && !(await isAdminAuthed())) {
    const { data: owned } = await supabase
      .from("talents")
      .select("id")
      .eq("id", talentId)
      .eq("line_user_id", talentSession.lineUserId)
      .maybeSingle();
    if (!owned) throw new Error("forbidden");
  }

  const { data: photo } = await supabase
    .from("talent_photos")
    .select("storage_path, kind, talent_id")
    .eq("id", id)
    .single();

  if (photo && photo.talent_id === talentId) {
    await supabase.storage.from("talent-photos").remove([photo.storage_path]);
    await supabase.from("talent_photos").delete().eq("id", id);

    if (photo.kind === "compcard") {
      await supabase.from("talents").update({ compcard_photo_id: null }).eq("id", talentId);
    }

    // ถ้ารูปนี้ถูกใช้เป็นช่องใน Comp Card Studio → เอาออกจาก compcard_slots ด้วย
    // ไม่งั้นสตูดิโอจะยังโชว์ช่องที่ชี้ไปไฟล์ที่ถูกลบ (รูปแตก)
    const { data: t } = await supabase
      .from("talents")
      .select("compcard_slots")
      .eq("id", talentId)
      .maybeSingle();
    const slots = (t?.compcard_slots ?? {}) as Record<string, string>;
    const keys = Object.keys(slots).filter((k) => slots[k] === photo.storage_path);
    if (keys.length > 0) {
      for (const k of keys) delete slots[k];
      await supabase
        .from("talents")
        .update({ compcard_slots: slots })
        .eq("id", talentId);
    }
  }

  refreshPublicRoster();
  revalidatePath(`/admin/talents/${talentId}`);
  revalidatePath("/apply/edit");
}
