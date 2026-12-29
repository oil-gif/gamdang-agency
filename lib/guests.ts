import "server-only";
import type { StatRow } from "@/lib/campaign";
import { todayTH } from "@/lib/datetime";
import { parseSubmissionPosts, type SubmissionPost } from "@/lib/social-posts";
import { supabase } from "@/lib/supabase/server";

// คนที่ไม่มีโปรไฟล์ในระบบ กรอกชื่อ+ลิงก์งานเองผ่าน /work/[token] (migration 034)

/** กันลิงก์หลุดแล้วโดนยิงข้อมูลขยะ */
export const MAX_GUESTS = 500;

export type GuestForm = {
  project_id: string;
  token: string;
  fee: number | null;
  client_price: number | null;
  is_open: boolean;
};
export type Guest = {
  id: string;
  name: string;
  posts: SubmissionPost[];
  history: { url: string; day: string; views: number }[];
  paid_at: string | null;
  submitted_at: string;
  updated_at: string;
};

const missing = (e: { code?: string } | null) => e?.code === "42P01" || e?.code === "PGRST205";

const toGuest = (r: Record<string, unknown>): Guest => ({
  id: r.id as string,
  name: r.name as string,
  posts: parseSubmissionPosts(r.posts),
  history: Array.isArray(r.history) ? (r.history as Guest["history"]) : [],
  paid_at: r.paid_at as string | null,
  submitted_at: r.submitted_at as string,
  updated_at: r.updated_at as string,
});

export async function getGuestData(projectId: string) {
  const [form, guests] = await Promise.all([
    supabase.from("campaign_forms").select("*").eq("project_id", projectId).maybeSingle(),
    supabase
      .from("campaign_guests")
      .select("*")
      .eq("project_id", projectId)
      .order("submitted_at", { ascending: false }),
  ]);
  const error = form.error ?? guests.error;
  // ยังไม่ได้รัน migration 034 → หน้าเดิมต้องใช้ได้ตามปกติ
  if (missing(error)) return { ready: false, form: null, guests: [] as Guest[] };
  if (error) throw new Error(error.message);
  return {
    ready: true,
    form: form.data as GuestForm | null,
    guests: (guests.data ?? []).map(toGuest),
  };
}

export async function getGuestFormByToken(token: string) {
  const { data } = await supabase
    .from("campaign_forms")
    .select("*, project:projects(name, project_type)")
    .eq("token", token)
    .maybeSingle();
  return data as (GuestForm & { project: { name: string; project_type: string } }) | null;
}

export async function getGuest(projectId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase
    .from("campaign_guests")
    .select("*")
    .eq("id", id)
    .eq("project_id", projectId)
    .maybeSingle();
  return data ? toGuest(data) : null;
}

/** ใส่ยอดของวันนี้ (วันเดียวกันบันทึกทับ) */
export function addToday(history: Guest["history"], posts: SubmissionPost[]) {
  const day = todayTH();
  const now = posts.flatMap((p) => (p.views == null ? [] : [{ url: p.url, day, views: p.views }]));
  return [
    ...history.filter((h) => !(h.day === day && now.some((n) => n.url === h.url))),
    ...now,
  ];
}

export const guestStats = (g: Guest): StatRow[] =>
  g.history.map((h) => ({ project_talent_id: g.id, ...h }));
