"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { supabase } from "@/lib/supabase/server";
import { computeTierAndFollowers } from "@/lib/tier";
import { CATEGORIES, ETHNICITIES, TALENTS_PAGE_SIZE } from "@/lib/constants";
import { yearsAgo } from "@/lib/age";
import { getTalentSession } from "@/lib/auth/talent-session";
import { verifyDangerCode } from "@/lib/danger";
import { setPublicWeb } from "@/lib/consent-record";
import { refreshPublicRoster } from "@/lib/public-roster-cache";
import { getShootWaits } from "@/lib/shoot-wait";
import { mergeTalents } from "@/lib/merge-talents";
import { isAdminAuthed, requireAdmin } from "@/lib/supabase/auth-server";
import { pickRound, QUEUE_BOOKINGS, type QueueBooking } from "@/lib/compcard-queue";
import { todayTH } from "@/lib/datetime";

// รูปตัวแทนของ talent สำหรับการ์ด/ลิสต์ — เลือก "รูปหลัก → หน้าตรง" ก่อนเสมอ
// (compcard_slots.single = รูปหลัก, headshot = หน้าตรง) แล้วค่อย fallback เป็น
// gallery รูปแรก / คอมการ์ด · กันเคสหยิบรูปเต็มตัว/รูปคอมการ์ดมาเป็นรูปตัวแทน
function pickPrimaryPhoto(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: { compcard_slots?: Record<string, any> | null },
  photos: { kind: string; storage_path: string }[],
): string | null {
  const slots = (t.compcard_slots ?? {}) as Record<string, string>;
  const gallery = photos.find((p) => p.kind === "gallery")?.storage_path ?? null;
  const compcard = photos.find((p) => p.kind === "compcard")?.storage_path ?? null;
  return slots.single ?? slots.headshot ?? gallery ?? compcard ?? null;
}

export type TalentFilters = {
  q?: string;
  rating?: "rated" | "unrated"; // ⭐ มีดาวแล้ว / ยังไม่ได้ให้ดาว
  newDays?: number; // สมัครเข้ามาใหม่ภายใน N วัน
  line?: "linked" | "unlinked"; // ผูก LINE แล้ว / ยังไม่ผูก
  // none = ยังไม่มีรูปเลย · shoot = เฉพาะที่จองถ่ายไว้ · missing = ไม่ได้จองถ่าย
  photo?: "none" | "shoot" | "missing";
  role?: "model" | "influencer" | "ai";
  gender?: string;
  status?: string;
  tier?: string;
  category?: string;
  ethnicity?: string;
  minHeight?: number;
  maxHeight?: number;
  minAge?: number;
  maxAge?: number;
};

export async function getTalents(filters: TalentFilters = {}) {
  await requireAdmin();
  let query = supabase
    .from("talents")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters.q) {
    const term = filters.q.replace(/[%,]/g, "");
    query = query.or(
      `nickname_th.ilike.%${term}%,nickname_en.ilike.%${term}%,code.ilike.%${term}%`,
    );
  }
  if (filters.role === "model") query = query.eq("is_model", true);
  if (filters.role === "influencer") query = query.eq("is_influencer", true);
  if (filters.role === "ai") query = query.eq("is_ai_model", true);
  if (filters.gender) query = query.eq("gender", filters.gender);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.tier) query = query.eq("tier", filters.tier);
  if (filters.category) query = query.contains("categories", [filters.category]);
  if (filters.ethnicity) query = query.contains("ethnicities", [filters.ethnicity]);
  if (filters.minHeight) query = query.gte("height_cm", filters.minHeight);
  if (filters.maxHeight) query = query.lte("height_cm", filters.maxHeight);
  // Older = smaller (earlier) dob, so "at least minAge" means dob <= cutoff.
  if (filters.minAge) query = query.lte("dob", yearsAgo(filters.minAge));
  if (filters.maxAge) query = query.gte("dob", yearsAgo(filters.maxAge + 1));

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

// สำหรับหน้า list แบบการ์ด: talent + รูปตัวแทน (gallery แรก, fallback compcard)
// แบ่งหน้า (60/หน้า) — รองรับข้อมูลหลักหมื่นโดยไม่โหลดทั้งหมด
// (ไฟล์ "use server" export ได้แค่ async fn — ตัวเลขหน้าอยู่ใน lib/constants)
export async function getTalentsWithPhotos(
  filters: TalentFilters = {},
  page = 1,
) {
  await requireAdmin();
  let query = supabase
    .from("talents")
    .select(
      // ต้องพ่วงตารางรูปเฉพาะตอนกรอง "ยังไม่มีรูป" (ระบุ FK เพราะมี 2 เส้นทาง)
      (filters.photo
        ? "*, any_photo:talent_photos!talent_photos_talent_id_fkey(id)"
        : "*") as "*",
      { count: "exact" },
    )
    .order("created_at", { ascending: false });
  if (filters.photo) query = query.is("any_photo", null);
  if (filters.photo === "shoot" || filters.photo === "missing") {
    const ids = [...(await getShootWaits()).keys()];
    if (filters.photo === "shoot") query = query.in("id", ids);
    else if (ids.length > 0) query = query.not("id", "in", `(${ids.join(",")})`);
  }

  if (filters.q) {
    const term = filters.q.replace(/[%,]/g, "");
    query = query.or(
      `nickname_th.ilike.%${term}%,nickname_en.ilike.%${term}%,code.ilike.%${term}%`,
    );
  }
  if (filters.role === "model") query = query.eq("is_model", true);
  if (filters.role === "influencer") query = query.eq("is_influencer", true);
  if (filters.role === "ai") query = query.eq("is_ai_model", true);
  if (filters.gender) query = query.eq("gender", filters.gender);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.tier) query = query.eq("tier", filters.tier);
  if (filters.category) query = query.contains("categories", [filters.category]);
  if (filters.ethnicity) query = query.contains("ethnicities", [filters.ethnicity]);
  if (filters.minHeight) query = query.gte("height_cm", filters.minHeight);
  if (filters.maxHeight) query = query.lte("height_cm", filters.maxHeight);
  if (filters.minAge) query = query.lte("dob", yearsAgo(filters.minAge));
  if (filters.maxAge) query = query.gte("dob", yearsAgo(filters.maxAge + 1));
  if (filters.rating === "rated") query = query.gt("rating", 0);
  if (filters.rating === "unrated") query = query.eq("rating", 0);
  if (filters.newDays) {
    const since = new Date(Date.now() - filters.newDays * 86400000);
    query = query.gte("created_at", since.toISOString());
  }
  if (filters.line === "linked") query = query.not("line_user_id", "is", null);
  if (filters.line === "unlinked") query = query.is("line_user_id", null);

  const from = (page - 1) * TALENTS_PAGE_SIZE;
  const { data: talents, count, error } = await query.range(
    from,
    from + TALENTS_PAGE_SIZE - 1,
  );
  if (error) throw new Error(error.message);
  if (!talents || talents.length === 0)
    return { talents: [], total: count ?? 0 };

  const { data: photos } = await supabase
    .from("talent_photos")
    .select("talent_id, kind, storage_path, display_order")
    .in(
      "talent_id",
      talents.map((t) => t.id),
    )
    .order("display_order", { ascending: true });

  const rows = talents.map((t) => {
    const mine = (photos ?? []).filter((p) => p.talent_id === t.id);
    return { ...t, photo_path: pickPrimaryPhoto(t, mine) };
  });
  const waits = rows.some((t) => !t.photo_path) ? await getShootWaits() : null;
  return {
    total: count ?? 0,
    talents: rows.map((t) => ({
      ...t,
      shoot_wait: (!t.photo_path && waits?.get(t.id)?.label) || null,
    })),
  };
}

export async function getTalent(id: string) {
  await requireAdmin();
  const { data, error } = await supabase
    .from("talents")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw new Error(error.message);
  return data;
}

// รายชื่อหน้า /talents สาธารณะ → ดู lib/public-roster.ts
// ⚠️ action ไหนแก้สิ่งที่โชว์บนหน้านั้น ต้องเรียก refreshPublicRoster() ด้วย

// The approval queue: everyone waiting for admin review (mostly LINE
// self-applicants). Includes each talent's comp card path so the queue can
// show a thumbnail without a second round-trip per row.
export async function getPendingTalents() {
  await requireAdmin();
  const { data: talents, error } = await supabase
    .from("talents")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  if (!talents || talents.length === 0) return [];

  const { data: photos } = await supabase
    .from("talent_photos")
    .select("talent_id, kind, storage_path, display_order")
    .in(
      "talent_id",
      talents.map((t) => t.id),
    )
    .order("display_order", { ascending: true });

  return (
    talents
      .map((t) => {
        const mine = (photos ?? []).filter((p) => p.talent_id === t.id);
        return { ...t, compcard_path: pickPrimaryPhoto(t, mine) };
      })
      // ซ่อน "สมัครค้าง" ที่ยังไม่อัพรูปเลย ออกจากคิวอนุมัติ — ยังอยู่ในระบบ
      // (สถานะ pending) ถ้ากลับมาอัพรูปเสร็จจะโผล่ในคิวให้อนุมัติเอง
      .filter((t) => t.compcard_path)
  );
}

// สถิติ dashboard แบบ count-only (ไม่ดึงข้อมูลทั้งตาราง — เร็วแม้หมื่น record)
export async function getTalentCounts() {
  await requireAdmin();
  const count = async (status?: string) => {
    let q = supabase.from("talents").select("id", { count: "exact", head: true });
    if (status) q = q.eq("status", status);
    const { count: n } = await q;
    return n ?? 0;
  };
  const [total, active] = await Promise.all([count(), count("active")]);
  return { total, active };
}

export async function getPendingCount() {
  await requireAdmin();
  // นับเฉพาะ "รออนุมัติที่อัพรูปแล้ว" ให้ตรงกับคิวอนุมัติ (ซ่อนสมัครค้าง)
  const { data: pending, error } = await supabase
    .from("talents")
    .select("id")
    .eq("status", "pending");
  if (error) throw new Error(error.message);
  if (!pending || pending.length === 0) return 0;
  const { data: photos } = await supabase
    .from("talent_photos")
    .select("talent_id")
    .in(
      "talent_id",
      pending.map((t) => t.id),
    );
  const withPhoto = new Set((photos ?? []).map((p) => p.talent_id));
  return pending.filter((t) => withPhoto.has(t.id)).length;
}

// ค้นหา talent สำหรับ combobox (photo inbox ฯลฯ) — จำกัด 20 ผลลัพธ์
// รองรับข้อมูลหลักหมื่นคนโดยไม่ต้องโหลดรายชื่อทั้งหมด
export async function searchTalents(q: string) {
  await requireAdmin();
  const term = q.trim().replace(/[%,]/g, "");
  let query = supabase
    .from("talents")
    .select("id, code, nickname_th, nickname_en")
    .order("code", { ascending: true })
    .limit(20);
  if (term) {
    query = query.or(
      `nickname_th.ilike.%${term}%,nickname_en.ilike.%${term}%,code.ilike.%${term}%`,
    );
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

// Cleanup: talent ที่ไม่มีการอัพเดทเลย (ทั้งฝั่งเราและฝั่ง talent) เกิน 3 ปี
// — updated_at เด้งอัตโนมัติทุกครั้งที่มีการแก้ไข (trigger ใน schema)
export async function getStaleTalents() {
  await requireAdmin();
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 3);
  const { data, error } = await supabase
    .from("talents")
    .select("id, code, nickname_th, nickname_en, status, updated_at")
    .lt("updated_at", cutoff.toISOString())
    .order("updated_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}

// "เก็บไว้" — bump updated_at ให้เริ่มนับ 3 ปีใหม่
export async function keepTalent(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("talents")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

// ลบจากหน้า cleanup (ไม่ redirect เหมือน deleteTalent)
export async function deleteStaleTalent(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  // ⚠️ ลบประวัติถาวร — ต้องมีรหัสยืนยัน
  if (!verifyDangerCode(String(formData.get("danger_code") ?? ""))) {
    redirect(`/admin?error=${encodeURIComponent("รหัสยืนยันไม่ถูกต้อง — ยังไม่ได้ลบ")}`);
  }
  const { error } = await supabase.from("talents").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refreshPublicRoster();
  revalidatePath("/admin");
  revalidatePath("/admin/talents");
}

export async function approveTalent(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("talents")
    .update({ status: "active" })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refreshPublicRoster();
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/talents");
}

// ใบร่าง (มีแต่คอมการ์ด) → เข้าคิวรออนุมัติตามปกติ
//
// พี่เจ้าของเลือกไว้ 2026-09-08 ว่าให้ไป "รออนุมัติ" ไม่ใช่ active เลย จะได้มี
// คนตรวจอีกรอบก่อนขึ้นหน้าเว็บ Public (ใบร่างมักยังไม่มีวันเกิด/ส่วนสูง)
export async function promoteDraftTalent(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  // .eq("status","draft") — กันกดพลาดไปเปลี่ยนสถานะ talent ตัวจริง
  const { error } = await supabase
    .from("talents")
    .update({ status: "pending" })
    .eq("id", id)
    .eq("status", "draft");
  if (error) throw new Error(error.message);
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/talents");
  revalidatePath(`/admin/talents/${id}`);
}

export async function rejectTalent(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("talents")
    .update({ status: "rejected" })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refreshPublicRoster();
  revalidatePath("/admin/approvals");
  revalidatePath("/admin/talents");
}

function num(formData: FormData, key: string) {
  const raw = formData.get(key);
  const n = Number(raw);
  return Number.isFinite(n) && raw !== "" ? n : 0;
}

function str(formData: FormData, key: string) {
  const raw = formData.get(key);
  const value = typeof raw === "string" ? raw.trim() : "";
  return value === "" ? null : value;
}

// เติม https:// ให้ลิงก์ที่ไม่มี scheme (คนกรอกมักลืม)
function normUrl(v: string | null) {
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}
// textarea หลายบรรทัด → array ลิงก์ (สูงสุด 5, เติม https ให้)
function parseLinks(v: string | null): string[] {
  if (!v) return [];
  return v
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((l) => normUrl(l)!)
    .filter(Boolean);
}

export async function saveTalent(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const backTo = id ? `/admin/talents/${id}` : "/admin/talents/new";

  const gender = str(formData, "gender");
  const dob = str(formData, "dob");
  const nicknameEn = str(formData, "nickname_en");
  if (!nicknameEn || !gender || !dob) {
    redirect(
      `${backTo}?error=${encodeURIComponent("กรุณากรอกชื่อเล่น (English) เพศ และวันเกิด (บังคับ)")}`,
    );
  }

  const followers = {
    ig: num(formData, "ig_followers"),
    tiktok: num(formData, "tiktok_followers"),
    youtube: num(formData, "youtube_followers"),
    facebook: num(formData, "facebook_followers"),
    lemon8: num(formData, "lemon8_followers"),
  };
  const { max_followers, tier } = computeTierAndFollowers(followers);

  const categories = formData
    .getAll("categories")
    .map(String)
    .filter((c) => (CATEGORIES as readonly string[]).includes(c));

  const ethnicityValues = ETHNICITIES.map((e) => e.value) as readonly string[];
  const ethnicities = formData
    .getAll("ethnicities")
    .map(String)
    .filter((e) => ethnicityValues.includes(e));

  const payload = {
    nickname_th: str(formData, "nickname_th"),
    nickname_en: str(formData, "nickname_en"),
    full_name: str(formData, "full_name"),
    gender,
    dob,
    ethnicities,
    height_cm: formData.get("height_cm") ? num(formData, "height_cm") : null,
    weight_kg: formData.get("weight_kg") ? num(formData, "weight_kg") : null,
    measurements: str(formData, "measurements"),
    phone: str(formData, "phone"),
    email: str(formData, "email"),
    contact_line_or_whatsapp: str(formData, "contact_line_or_whatsapp"),
    note: str(formData, "note"),
    is_model: formData.get("is_model") === "on",
    is_influencer: formData.get("is_influencer") === "on",
    // AI Model เป็นของ admin เท่านั้น — saveTalentSelf ไม่มี field นี้โดยตั้งใจ
    is_ai_model: formData.get("is_ai_model") === "on",
    character: str(formData, "character"),
    // ผลงาน/คลิปแนะนำตัว (admin กรอกเอง — casting form ของ talent ก็ sync มาช่องนี้)
    portfolio_links: (str(formData, "portfolio_links") ?? "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`))
      .slice(0, 5),
    intro_video_url: str(formData, "intro_video_url"),
    nationality: str(formData, "nationality"),
    status: str(formData, "status") ?? "pending",
    ig_handle: str(formData, "ig_handle"),
    ig_followers: followers.ig,
    tiktok_handle: str(formData, "tiktok_handle"),
    tiktok_followers: followers.tiktok,
    youtube_handle: str(formData, "youtube_handle"),
    youtube_followers: followers.youtube,
    facebook_handle: str(formData, "facebook_handle"),
    facebook_followers: followers.facebook,
    lemon8_handle: str(formData, "lemon8_handle"),
    lemon8_followers: followers.lemon8,
    max_followers,
    tier,
    categories,
  };

  if (id) {
    // แอดมินแก้รหัสเองได้ (ไว้โอนรหัสจากระบบเก่า) — เช็คซ้ำก่อน
    const code = str(formData, "code");
    if (code) {
      const { data: dup } = await supabase
        .from("talents")
        .select("id")
        .eq("code", code)
        .neq("id", id)
        .maybeSingle();
      if (dup) {
        redirect(`${backTo}?error=${encodeURIComponent(`รหัส ${code} ถูกใช้แล้ว กรุณาใช้รหัสอื่น`)}`);
      }
    }
    const { error } = await supabase
      .from("talents")
      .update(code ? { ...payload, code } : payload)
      .eq("id", id);
    // อย่าโยน error ดิบ (จะกลายเป็นหน้าขาว "server error") — เด้งกลับฟอร์ม
    // พร้อมข้อความแทน
    if (error) {
      redirect(`${backTo}?error=${encodeURIComponent(`บันทึกไม่สำเร็จ: ${error.message}`)}`);
    }
    refreshPublicRoster();
    revalidatePath("/admin/talents");
    revalidatePath(`/admin/talents/${id}`);
    // อยู่หน้าโปรไฟล์เดิม — เดิมเด้งกลับไปหน้ารายการ ทำให้แอดมินต้องไล่หาคนนั้นใหม่
    // ทุกครั้งที่แก้ (พี่เจ้าของแจ้ง 2026-08-21) · คง ?from= ไว้ให้ปุ่มย้อนกลับทำงานเหมือนเดิม
    const fromParam = str(formData, "from");
    const back = `/admin/talents/${id}?saved=1${
      fromParam ? `&from=${encodeURIComponent(fromParam)}` : ""
    }`;
    redirect(back);
  }

  const { data: created, error } = await supabase
    .from("talents")
    .insert({ ...payload, source: "admin" })
    .select("id")
    .single();
  if (error || !created) {
    redirect(
      `${backTo}?error=${encodeURIComponent(`บันทึกไม่สำเร็จ: ${error?.message ?? "unknown"}`)}`,
    );
  }

  refreshPublicRoster();
  revalidatePath("/admin/talents");
  // Go straight to the edit page so photos can be added right away.
  redirect(`/admin/talents/${created.id}`);
}

// ===== LIFF self-service: 1 LINE account (แม่) จัดการหลายโปรไฟล์ (ลูก) =====

// โปรไฟล์ทั้งหมดของบัญชี LINE นี้ + รูปตัวแทน — สำหรับหน้า /apply/profiles
export async function getMyTalents() {
  const session = await getTalentSession();
  if (!session) return [];
  const { data: talents } = await supabase
    .from("talents")
    .select("*")
    .eq("line_user_id", session.lineUserId)
    .order("created_at", { ascending: true });
  if (!talents || talents.length === 0) return [];

  const { data: photos } = await supabase
    .from("talent_photos")
    .select("talent_id, kind, storage_path, display_order")
    .in(
      "talent_id",
      talents.map((t) => t.id),
    )
    .order("display_order", { ascending: true });

  return talents.map((t) => {
    const mine = (photos ?? []).filter((p) => p.talent_id === t.id);
    return { ...t, photo_path: pickPrimaryPhoto(t, mine) };
  });
}

// โหลด talent พร้อมเช็คว่าเป็นของบัญชี LINE นี้จริง (กันแก้ข้ามบัญชี)
// คืน null ถ้าไม่ใช่เจ้าของ
export async function getOwnedTalent(talentId: string) {
  const session = await getTalentSession();
  if (!session) return null;
  const { data } = await supabase
    .from("talents")
    .select("*")
    .eq("id", talentId)
    .eq("line_user_id", session.lineUserId)
    .maybeSingle();
  return data ?? null;
}

// Same shape as saveTalent(), but for the LIFF self-service flow: the
// talent id comes from formData but is re-checked against the session's
// LINE account (one parent can't edit another parent's kid), and
// status/source are never in the payload so a talent can't self-approve.
export async function saveTalentSelf(formData: FormData) {
  const session = await getTalentSession();
  if (!session) redirect("/apply");

  const talentId = str(formData, "talent_id");
  const owned = talentId ? await getOwnedTalent(talentId) : null;
  // ส่ง talent_id มาแต่ไม่ใช่ของบัญชีนี้ → กันแก้ข้ามบัญชี
  if (talentId && !owned) redirect("/apply/profiles");

  // ไม่มี owned = โปรไฟล์ใหม่ (ยังไม่เคยสร้าง row) — สร้างตอนกดบันทึกเท่านั้น
  const isNew = !owned;
  const backTo = owned ? `/apply/edit?id=${owned.id}` : "/apply/edit";
  const sep = backTo.includes("?") ? "&" : "?";

  const nicknameEn = str(formData, "nickname_en");
  const gender = str(formData, "gender");
  const dob = str(formData, "dob");
  const phone = str(formData, "phone");
  const isModel = formData.get("is_model") === "on";
  const isInfluencer = formData.get("is_influencer") === "on";
  // ต้องเลือกอย่างน้อย 1 บทบาท
  if (!isModel && !isInfluencer) {
    redirect(
      `${backTo}${sep}error=${encodeURIComponent("เลือกอย่างน้อย 1 บทบาท: Model หรือ Influencer")}`,
    );
  }
  // ข้อมูลพื้นฐานบังคับทุกคน
  if (!nicknameEn || !gender || !dob || !phone) {
    redirect(
      `${backTo}${sep}error=${encodeURIComponent("กรุณากรอกให้ครบ: ชื่อเล่น (English) เพศ วันเกิด และเบอร์โทร")}`,
    );
  }
  // สูง/หนัก/สัญชาติ บังคับเฉพาะ Model (ขึ้นบน Comp Card + การ์ด Model) —
  // Influencer ล้วนไม่ต้องกรอก เพื่อให้สมัครง่ายขึ้น
  const heightCm = str(formData, "height_cm");
  const weightKg = str(formData, "weight_kg");
  const nationality = str(formData, "nationality");
  if (isModel && (!heightCm || !weightKg || !nationality)) {
    redirect(
      `${backTo}${sep}error=${encodeURIComponent("Model ต้องกรอก ส่วนสูง น้ำหนัก และสัญชาติ ด้วยค่ะ")}`,
    );
  }

  const followers = {
    ig: num(formData, "ig_followers"),
    tiktok: num(formData, "tiktok_followers"),
    youtube: num(formData, "youtube_followers"),
    facebook: num(formData, "facebook_followers"),
    lemon8: num(formData, "lemon8_followers"),
  };
  const { max_followers, tier } = computeTierAndFollowers(followers);

  const categories = formData
    .getAll("categories")
    .map(String)
    .filter((c) => (CATEGORIES as readonly string[]).includes(c));

  const ethnicityValues = ETHNICITIES.map((e) => e.value) as readonly string[];
  const ethnicities = formData
    .getAll("ethnicities")
    .map(String)
    .filter((e) => ethnicityValues.includes(e));

  const payload = {
    nickname_th: str(formData, "nickname_th"),
    nickname_en: str(formData, "nickname_en"),
    full_name: str(formData, "full_name"),
    gender,
    dob,
    ethnicities,
    height_cm: formData.get("height_cm") ? num(formData, "height_cm") : null,
    weight_kg: formData.get("weight_kg") ? num(formData, "weight_kg") : null,
    measurements: str(formData, "measurements"),
    phone: str(formData, "phone"),
    email: str(formData, "email"),
    contact_line_or_whatsapp: str(formData, "contact_line_or_whatsapp"),
    note: str(formData, "note"),
    nationality: str(formData, "nationality"),
    is_model: formData.get("is_model") === "on",
    is_influencer: formData.get("is_influencer") === "on",
    ig_handle: str(formData, "ig_handle"),
    ig_followers: followers.ig,
    tiktok_handle: str(formData, "tiktok_handle"),
    tiktok_followers: followers.tiktok,
    youtube_handle: str(formData, "youtube_handle"),
    youtube_followers: followers.youtube,
    facebook_handle: str(formData, "facebook_handle"),
    facebook_followers: followers.facebook,
    lemon8_handle: str(formData, "lemon8_handle"),
    lemon8_followers: followers.lemon8,
    max_followers,
    tier,
    categories,
    // ผลงาน/คลิปแนะนำตัว — เก็บที่ตัว talent เพื่อส่งลูกค้าได้เลยตอนเสนองาน
    portfolio_links: parseLinks(str(formData, "portfolio_links")),
    intro_video_url: normUrl(str(formData, "intro_video_url")),
  };

  if (isNew) {
    // กันสร้างโปรไฟล์ซ้ำ: บัญชี LINE นี้มีโปรไฟล์ชื่อ (EN) เดียวกันอยู่แล้วหรือยัง
    // (เคสกดย้อนกลับมากรอกใหม่ แล้วเผลอสร้างโปรไฟล์ใหม่แทนที่จะแก้ของเดิม)
    const { data: dupName } = await supabase
      .from("talents")
      .select("id")
      .eq("line_user_id", session.lineUserId)
      .ilike("nickname_en", nicknameEn)
      .limit(1);
    if (dupName && dupName.length > 0) {
      redirect(
        `/apply/profiles?error=${encodeURIComponent(`คุณมีโปรไฟล์ชื่อ "${nicknameEn}" อยู่แล้วค่ะ — ถ้าจะแก้ไข กดที่การ์ดโปรไฟล์เดิมด้านล่าง · ถ้าเป็นคนละคน (เช่นลูกอีกคน) กรุณาใช้ชื่อที่ไม่ซ้ำกันนะคะ`)}`,
      );
    }

    // สร้าง row ใหม่ผูกกับบัญชี LINE นี้ (พร้อมข้อมูลที่กรอก) — pending รออนุมัติ
    const { data: created, error } = await supabase
      .from("talents")
      .insert({
        ...payload,
        line_user_id: session.lineUserId,
        line_display_name: session.lineName,
        line_picture_url: session.linePicture,
        source: "self",
        status: "pending",
      })
      .select("id")
      .single();
    if (error || !created) {
      redirect(
        `/apply/edit?error=${encodeURIComponent("บันทึกไม่สำเร็จ กรุณาลองใหม่")}`,
      );
    }
    // ยังไม่ถึงขั้นตอนยินยอม (step 3) → ห้ามขึ้นหน้าเว็บ ต่อให้แอดมินอนุมัติก่อน
    await setPublicWeb(created.id, false);
    revalidatePath("/apply/profiles");
    // ไปขั้นตอน 2 (อัพโหลดรูปทำ Comp Card) ต่อทันที
    redirect(`/apply/edit?id=${created.id}&step=2&saved=1`);
  }

  const { error } = await supabase
    .from("talents")
    .update(payload)
    .eq("id", owned!.id);
  if (error) throw new Error(error.message);

  refreshPublicRoster();
  revalidatePath(backTo);
  redirect(`${backTo}&step=2&saved=1`);
}

// ผู้สมัคร Model ที่เลือก "มีคอมการ์ดแก้มแดงเดิม" — เก็บรหัสแก้มแดงเก่าที่กรอก
// (เช็คสิทธิ์ตามบัญชี LINE) · เขียนแบบ defensive เผื่อยังไม่ได้รัน migration 015
export async function saveLegacyCompcardCode(talentId: string, code: string) {
  const owned = await getOwnedTalent(talentId);
  if (!owned) return { ok: false as const, error: "forbidden" };
  const { error } = await supabase
    .from("talents")
    .update({ legacy_code: code.trim() || null })
    .eq("id", talentId);
  if (error) {
    // คอลัมน์ legacy_code ยังไม่มี (ยังไม่รัน migration 015) — ไม่ให้ flow พัง
    return { ok: false as const, error: error.message };
  }
  return { ok: true as const };
}

export async function deleteTalent(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  // ⚠️ ลบประวัติถาวร — ต้องมีรหัสยืนยัน
  if (!verifyDangerCode(String(formData.get("danger_code") ?? ""))) {
    redirect(
      `/admin/talents/${id}?error=${encodeURIComponent("รหัสยืนยันไม่ถูกต้อง — ยังไม่ได้ลบโปรไฟล์")}`,
    );
  }
  const { error } = await supabase.from("talents").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refreshPublicRoster();
  revalidatePath("/admin/talents");
  redirect("/admin/talents");
}

// ===== ตรวจข้อมูลซ้ำ / ยังไม่เชื่อม LINE =====

// โปรไฟล์ที่น่าจะซ้ำกัน: ชื่อเล่น (ตัดช่องว่าง/พิมพ์เล็กใหญ่) + วันเกิด ตรงกัน
// — ไม่ใช้ "เบอร์โทรซ้ำ" เป็นเกณฑ์ เพราะแม่ 1 คนสมัครให้ลูกหลายคนใช้เบอร์เดียวกัน
type DupRow = {
  id: string;
  code: string;
  nickname_en: string | null;
  nickname_th: string | null;
  full_name: string | null;
  dob: string | null;
  phone: string | null;
  email: string | null;
  line_user_id: string | null;
  created_at: string;
  rating: number;
};

const dupKey = (t: Pick<DupRow, "nickname_en" | "nickname_th" | "dob">) => {
  const n = (t.nickname_en || t.nickname_th || "").trim().toLowerCase();
  return n && t.dob ? `${n}|${t.dob}` : null;
};

export async function getDuplicateTalents() {
  await requireAdmin();
  // อ่านทีละหน้า — เดิมดึงครั้งเดียวได้แค่ 1,000 คนแรก คนใหม่กว่านั้นไม่เคยถูกตรวจ
  const talents = await fetchAll<DupRow>((from, to) =>
    supabase
      .from("talents")
      .select(
        "id, code, nickname_en, nickname_th, full_name, dob, phone, email, line_user_id, created_at, rating",
      )
      .order("created_at", { ascending: true })
      .order("id")
      .range(from, to),
  );

  const groups = new Map<string, typeof talents>();
  for (const t of talents) {
    const k = dupKey(t);
    if (!k) continue;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const dupGroups = [...groups.values()].filter((g) => g.length > 1);
  if (dupGroups.length === 0) return [];

  // ข้อมูลประกอบการตัดสินใจว่าจะเก็บใบไหน: จำนวนรูป + จำนวนงานที่เคยอยู่
  const ids = dupGroups.flat().map((t) => t.id);
  const [{ data: photos }, { data: pts }, { data: apps }, { data: books }] = await Promise.all([
    supabase.from("talent_photos").select("talent_id, kind").in("talent_id", ids),
    supabase.from("project_talents").select("talent_id").in("talent_id", ids),
    supabase.from("project_applications").select("talent_id").in("talent_id", ids),
    supabase.from("shoot_bookings").select("talent_id").in("talent_id", ids),
  ]);
  const countOf = (rows: { talent_id: string }[] | null, id: string) =>
    (rows ?? []).filter((r) => r.talent_id === id).length;
  const photoCount = new Map<string, number>();
  const hasCompcard = new Set<string>();
  for (const p of photos ?? []) {
    photoCount.set(p.talent_id, (photoCount.get(p.talent_id) ?? 0) + 1);
    if (p.kind === "compcard") hasCompcard.add(p.talent_id);
  }
  const projectCount = new Map<string, number>();
  for (const r of pts ?? []) {
    if (r.talent_id)
      projectCount.set(r.talent_id, (projectCount.get(r.talent_id) ?? 0) + 1);
  }

  return dupGroups.map((g) => ({
    name: g[0].nickname_en || g[0].nickname_th || "",
    dob: g[0].dob as string,
    members: g.map((t) => ({
      ...t,
      photos: photoCount.get(t.id) ?? 0,
      hasCompcard: hasCompcard.has(t.id),
      projects: projectCount.get(t.id) ?? 0,
      applications: countOf(apps, t.id),
      bookings: countOf(books, t.id),
    })),
  }));
}

// นับอย่างเดียว (เมนูหลังบ้านเรียกทุกหน้า) — ไม่ต้องดึงรูป/งานมาด้วย
export async function getDuplicateCount() {
  await requireAdmin();
  const rows = await fetchAll<DupRow>((from, to) =>
    supabase
      .from("talents")
      .select("nickname_en, nickname_th, dob")
      .not("dob", "is", null)
      .order("id")
      .range(from, to),
  );
  const seen = new Map<string, number>();
  for (const t of rows) {
    const k = dupKey(t);
    if (k) seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return [...seen.values()].filter((n) => n > 1).length;
}

// จำนวนคนที่ยังไม่ผูก LINE (แอดมินต้องส่งลิงก์เชื่อมให้)
export async function getUnlinkedCount() {
  await requireAdmin();
  const { count, error } = await supabase
    .from("talents")
    .select("id", { count: "exact", head: true })
    .is("line_user_id", null)
    .neq("status", "rejected");
  if (error) return 0;
  return count ?? 0;
}

// รวมโปรไฟล์ซ้ำเป็นใบเดียว: ย้ายทุกอย่างมาที่ใบที่เก็บ แล้วลบใบที่ซ้ำ (lib/merge-talents.ts)
export async function mergeDuplicateTalents(formData: FormData) {
  if (!(await isAdminAuthed())) redirect("/admin/login");
  const back = (q: Record<string, string>) => `/admin/duplicates?${new URLSearchParams(q)}`;
  if (!verifyDangerCode(String(formData.get("danger_code") ?? ""))) {
    redirect(back({ error: "รหัสยืนยันไม่ถูกต้อง — ยังไม่ได้รวม" }));
  }
  const keepId = String(formData.get("keep") ?? "");
  const oldIds = String(formData.get("old") ?? "").split(",").filter(Boolean);

  // รวมได้เฉพาะคนที่ยังขึ้นว่าซ้ำกันอยู่ตอนนี้ — หน้าเก่าค้าง/ข้อมูลถูกแก้ไปแล้ว ไม่ทำ
  const { data } = await supabase
    .from("talents")
    .select("id, code, nickname_en, nickname_th, dob")
    .in("id", [keepId, ...oldIds]);
  const keep = data?.find((t) => t.id === keepId);
  const key = keep && dupKey(keep);
  if (!keep || !key || oldIds.length === 0 || data!.some((t) => dupKey(t) !== key)) {
    redirect(back({ error: "ข้อมูลเปลี่ยนไปแล้ว ลองดูรายการใหม่อีกครั้ง" }));
  }

  let failed = false;
  try {
    for (const old of oldIds) await mergeTalents(keepId, old);
  } catch (e) {
    console.error("mergeTalents failed:", e);
    failed = true;
  }
  refreshPublicRoster();
  revalidatePath("/admin", "layout");
  redirect(
    back(
      failed
        ? { error: "รวมไม่สำเร็จ ข้อมูลยังอยู่ครบ ลองกดอีกครั้ง" }
        : { merged: `${keep.nickname_en || keep.nickname_th} (${keep.code})` },
    ),
  );
}

// แอดมินให้ดาว 0-5 (ใช้จัดอันดับหน้า /talents) — 0 = เอาดาวออก
export async function setTalentRating(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const n = Math.max(0, Math.min(5, Number(formData.get("rating")) || 0));
  const { error } = await supabase
    .from("talents")
    .update({ rating: n })
    .eq("id", id);
  // คอลัมน์ยังไม่มี (ยังไม่รัน migration 019) — ไม่ให้หน้าพัง
  if (error) {
    redirect(
      `/admin/talents/${id}?error=${encodeURIComponent("ให้ดาวไม่สำเร็จ (ยังไม่ได้รัน migration 019)")}`,
    );
  }
  refreshPublicRoster();
  revalidatePath(`/admin/talents/${id}`);
  revalidatePath("/admin/talents");
  revalidatePath("/talents");
}

// สรุปโปรไฟล์สำหรับแถบหัวหน้าจัดการ talent (หลังบ้าน):
// ความครบของข้อมูล · จำนวนรูป/คอมการ์ด · งานที่เคยอยู่ · รูปตัวแทน
export async function getTalentAdminSummary(talentId: string) {
  await requireAdmin();
  const [{ data: photos }, { data: pts }] = await Promise.all([
    supabase
      .from("talent_photos")
      .select("kind, storage_path, display_order")
      .eq("talent_id", talentId)
      .order("display_order", { ascending: true }),
    supabase
      .from("project_talents")
      .select("project_id, project:projects(id, name, shooting_date, project_type)")
      .eq("talent_id", talentId),
  ]);

  const all = photos ?? [];
  const projects = (pts ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((r) => r.project as any)
    .filter(Boolean)
    .sort((a, b) =>
      String(b.shooting_date ?? "").localeCompare(String(a.shooting_date ?? "")),
    );

  return {
    shootWait:
      all.length === 0
        ? ((await getShootWaits(talentId)).get(talentId)?.label ?? null)
        : null,
    photoCount: all.filter((p) => p.kind === "gallery").length,
    hasCompcard: all.some((p) => p.kind === "compcard"),
    photoPath:
      all.find((p) => p.kind === "gallery")?.storage_path ??
      all.find((p) => p.kind === "compcard")?.storage_path ??
      null,
    projects,
  };
}

// ===== รอคอมการ์ดจากแก้มแดง (คนเพิ่งจองถ่ายโปรไฟล์ ยังไม่มีคอมการ์ด) =====

// talent เลือก "รอคอมการ์ดจากแก้มแดง" ในขั้นรูป → เข้าคิวให้แอดมินอัพให้ทีหลัง
export async function setAwaitingCompcard(talentId: string, on: boolean) {
  const owned = await getOwnedTalent(talentId);
  if (!owned) return { ok: false as const, error: "forbidden" };
  const { error } = await supabase
    .from("talents")
    .update({ compcard_awaiting_at: on ? new Date().toISOString() : null })
    .eq("id", talentId);
  // คอลัมน์ยังไม่มี (ยังไม่รัน migration 018) — ไม่ให้ flow สมัครพัง
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/admin/compcards");
  return { ok: true as const };
}

// คิวหลังบ้าน: คนที่รอคอมการ์ด (รอนานสุดขึ้นก่อน) + รอบถ่าย + รูปตัวแทน + มีคอมการ์ดยัง
export async function getAwaitingCompcardTalents() {
  await requireAdmin();
  const { data: talents, error } = await supabase
    .from("talents")
    .select(`*, ${QUEUE_BOOKINGS}` as "*")
    .not("compcard_awaiting_at", "is", null)
    .order("compcard_awaiting_at", { ascending: true });
  if (error) return []; // ยังไม่รัน migration 018
  if (!talents || talents.length === 0) return [];

  const { data: photos } = await supabase
    .from("talent_photos")
    .select("talent_id, kind, storage_path, display_order")
    .in(
      "talent_id",
      talents.map((t) => t.id),
    )
    .order("display_order", { ascending: true });

  const today = todayTH();
  return talents.map((t) => {
    const mine = (photos ?? []).filter((p) => p.talent_id === t.id);
    return {
      ...t,
      round: pickRound((t as unknown as { bookings: QueueBooking[] }).bookings, today),
      photo_path: pickPrimaryPhoto(t, mine),
      has_compcard: mine.some((p) => p.kind === "compcard"),
    };
  });
}

// นับเฉพาะคนที่มาถ่ายแล้ว = อัพได้เลย (คนที่ยังไม่ถึงวันถ่ายอยู่ในคิว แต่ไม่ใช่งานค้าง)
export async function getAwaitingCompcardCount() {
  await requireAdmin();
  const { data, error } = await supabase
    .from("talents")
    .select(`id, ${QUEUE_BOOKINGS}`)
    .not("compcard_awaiting_at", "is", null);
  if (error) return 0; // ยังไม่รัน migration 018
  const today = todayTH();
  return (data as unknown as { bookings: QueueBooking[] }[]).filter(
    (t) => pickRound(t.bookings, today).state === "shot",
  ).length;
}

// แอดมินกด "เสร็จแล้ว / เอาออกจากคิว" — เคลียร์สถานะรอ
export async function clearAwaitingCompcard(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("talents")
    .update({ compcard_awaiting_at: null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/compcards");
  revalidatePath("/admin");
}

// ===== คำขอลบประวัติ (self-service PDPA) =====
// talent (แม่) กดขอลบโปรไฟล์ลูกเอง → ตั้ง deletion_requested_at → ซ่อนจาก
// หน้าสาธารณะทันที (lib/public-roster กรองออก) แต่ข้อมูลยังอยู่จนแอดมิน approve

export async function requestProfileDeletion(talentId: string) {
  const owned = await getOwnedTalent(talentId);
  if (!owned) return { ok: false as const, error: "forbidden" };
  const { error } = await supabase
    .from("talents")
    .update({ deletion_requested_at: new Date().toISOString() })
    .eq("id", talentId);
  if (error) {
    // คอลัมน์ยังไม่มี (ยังไม่รัน migration 016) — ไม่ให้ flow พัง
    return { ok: false as const, error: error.message };
  }
  refreshPublicRoster();
  revalidatePath("/apply/profiles");
  return { ok: true as const };
}

export async function cancelProfileDeletion(talentId: string) {
  const owned = await getOwnedTalent(talentId);
  if (!owned) return { ok: false as const, error: "forbidden" };
  const { error } = await supabase
    .from("talents")
    .update({ deletion_requested_at: null })
    .eq("id", talentId);
  if (error) return { ok: false as const, error: error.message };
  refreshPublicRoster();
  revalidatePath("/apply/profiles");
  return { ok: true as const };
}

// แอดมิน: คิวคำขอลบประวัติ (หน้า Dashboard)
export async function getDeletionRequests() {
  await requireAdmin();
  const { data, error } = await supabase
    .from("talents")
    .select("id, code, nickname_th, nickname_en, status, deletion_requested_at")
    .not("deletion_requested_at", "is", null)
    .order("deletion_requested_at", { ascending: true });
  if (error) return []; // คอลัมน์ยังไม่มี (ยังไม่รัน migration 016)
  return data ?? [];
}

// แอดมิน approve ลบถาวร — ลบไฟล์รูปใน storage ก่อน (PDPA) แล้วค่อยลบ row
// (rows ที่อ้าง talent_id จะ cascade ตาม schema)
export async function approveDeletion(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  // ⚠️ ลบประวัติถาวร (ลบรูปใน storage ด้วย) — ต้องมีรหัสยืนยัน
  if (!verifyDangerCode(String(formData.get("danger_code") ?? ""))) {
    redirect(`/admin?error=${encodeURIComponent("รหัสยืนยันไม่ถูกต้อง — ยังไม่ได้ลบประวัติ")}`);
  }
  const { data: photos } = await supabase
    .from("talent_photos")
    .select("storage_path")
    .eq("talent_id", id);
  const paths = (photos ?? [])
    .map((p) => p.storage_path)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await supabase.storage.from("talent-photos").remove(paths);
  }
  const { error } = await supabase.from("talents").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refreshPublicRoster();
  revalidatePath("/admin");
  revalidatePath("/admin/talents");
}

// แอดมินปฏิเสธคำขอ (คืนสภาพ) — เคลียร์ flag
export async function rejectDeletionRequest(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("talents")
    .update({ deletion_requested_at: null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refreshPublicRoster();
  revalidatePath("/admin");
}
