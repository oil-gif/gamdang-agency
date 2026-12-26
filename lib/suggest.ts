import "server-only";
import { ageLabel, calculateAge } from "@/lib/age";
import {
  ethnicityTh,
  genderTh,
  talentEthnicities,
  type Gender,
} from "@/lib/role-criteria";
import { getPhotoProxyUrl } from "@/lib/storage";
import { supabase } from "@/lib/supabase/server";

// แนะนำ Talent ให้ Role — หน้า /admin/projects/[id]/suggest
// คนที่ข้อมูลครบและตรงทุกข้อ = matches · คนที่เท่าที่รู้ก็ตรง แต่บางช่องว่าง = partial
// (แยกให้เห็น ไม่ซ่อนเงียบ — 7% ไม่ได้กรอกเพศ, 9% ไม่รู้เชื้อชาติ)
// คนที่ยังไม่มีรูปเลย = ไม่แนะนำ แม้สมัครงานนี้ไว้ (พี่เจ้าของขอ 2026-12-26)

export type SuggestFilter = {
  genders: Gender[];
  minAge: number | null;
  maxAge: number | null;
  ethnicities: string[];
  type: "model" | "influencer" | null;
  minHeight: number | null;
  maxHeight: number | null;
  minFollowers: number | null;
  appliedOnly: boolean;
};

export type Suggestion = {
  id: string;
  code: string;
  name: string;
  nameTh: string | null;
  photo: string | null; // URL รูปย่อพร้อมใช้
  facts: string[];
  rating: number;
  followers: number;
  chosen: number; // กี่งานที่ลูกค้าเคยกดเลือก
  applied: string | null; // สมัครงานนี้ไว้ (ชื่อ Role ที่สมัคร)
  busy: string | null; // รับงานอื่นวันถ่ายเดียวกัน (ชื่องาน)
  draft: boolean;
  missing: string[];
};

const SHOWN = 200; // ต่อกลุ่ม — เกินนี้ควรกรองให้แคบลงมากกว่าไล่ดู
const PAGE = 1000; // PostgREST คืนสูงสุด 1,000 แถวต่อครั้งโดยไม่แจ้ง

type Row = Record<string, unknown>;
async function fetchAll<T extends Row>(
  build: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

const chunk = <T,>(a: T[], n: number) =>
  Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

type TalentRow = {
  id: string;
  code: string;
  nickname_en: string | null;
  nickname_th: string | null;
  gender: string | null;
  dob: string | null;
  height_cm: number | null;
  nationality: string | null;
  ethnicities: string[] | null;
  rating: number | null;
  max_followers: number | null;
  is_model: boolean;
  is_influencer: boolean;
  status: string;
  created_at: string;
  compcard_slots: Record<string, string> | null;
};
type HistoryRow = {
  talent_id: string;
  project_id: string;
  client_interested: boolean | null;
  talent_response: string | null;
};

export async function getSuggestions(
  project: { id: string; shooting_date: string | null },
  roleId: string | null,
  f: SuggestFilter,
) {
  const [talents, history, apps, sameDay] = await Promise.all([
    fetchAll<TalentRow>((a, b) =>
      supabase
        .from("talents")
        .select(
          "id, code, nickname_en, nickname_th, gender, dob, height_cm, nationality, ethnicities, rating, max_followers, is_model, is_influencer, status, created_at, compcard_slots, any_photo:talent_photos!talent_photos_talent_id_fkey(id)",
        )
        .not("any_photo", "is", null)
        .limit(1, { referencedTable: "any_photo" })
        .in("status", ["active", "draft"])
        .eq("is_ai_model", false)
        .is("deletion_requested_at", null)
        .order("id")
        .range(a, b),
    ),
    fetchAll<HistoryRow>((a, b) =>
      supabase
        .from("project_talents")
        .select("id, talent_id, project_id, client_interested, talent_response")
        .order("id")
        .range(a, b),
    ),
    fetchAll<{ talent_id: string; role_id: string | null; role: { title: string } | null }>((a, b) =>
      supabase
        .from("project_applications")
        .select("id, talent_id, role_id, role:project_roles(title)")
        .eq("project_id", project.id)
        .eq("status", "pending")
        .order("id")
        .range(a, b),
    ),
    project.shooting_date
      ? supabase
          .from("projects")
          .select("id, name")
          .eq("shooting_date", project.shooting_date)
          .neq("id", project.id)
          .then((r) => r.data ?? [])
      : Promise.resolve([] as { id: string; name: string }[]),
  ]);

  const inProject = new Set<string>();
  const chosen = new Map<string, number>();
  const busy = new Map<string, string>();
  const sameDayName = new Map(sameDay.map((p) => [p.id, p.name]));
  for (const h of history) {
    if (h.project_id === project.id) inProject.add(h.talent_id);
    else {
      if (h.client_interested) chosen.set(h.talent_id, (chosen.get(h.talent_id) ?? 0) + 1);
      const other = sameDayName.get(h.project_id);
      if (other && h.talent_response === "accepted") busy.set(h.talent_id, other);
    }
  }
  const applied = new Map(apps.map((a) => [a.talent_id, a]));

  const rows = talents.flatMap((t) => {
    if (inProject.has(t.id)) return [];
    const app = applied.get(t.id);
    if (f.appliedOnly && !app) return [];
    if (f.type === "model" && !t.is_model && t.status !== "draft") return [];
    if (f.type === "influencer" && !t.is_influencer) return [];
    if (f.minFollowers && (t.max_followers ?? 0) < f.minFollowers) return [];

    const missing: string[] = [];
    if (f.genders.length > 0) {
      if (!t.gender) missing.push("เพศ");
      else if (!f.genders.includes(t.gender as Gender)) return [];
    }
    if (f.minAge !== null || f.maxAge !== null) {
      const age = t.dob ? calculateAge(t.dob) : null;
      // วันเกิดในอนาคต/เกิน 100 ปี = กรอกผิด ถือว่าไม่รู้อายุ
      if (age === null || age < 0 || age > 100) missing.push("อายุ");
      else if (age < (f.minAge ?? 0) || age > (f.maxAge ?? 200)) return [];
    }
    const eth = talentEthnicities(t.ethnicities, t.nationality);
    if (f.ethnicities.length > 0) {
      if (eth.length === 0) missing.push("เชื้อชาติ");
      else if (!eth.some((e) => f.ethnicities.includes(e))) return [];
    }
    if (f.minHeight !== null || f.maxHeight !== null) {
      if (!t.height_cm) missing.push("ส่วนสูง");
      else if (t.height_cm < (f.minHeight ?? 0) || t.height_cm > (f.maxHeight ?? 999)) return [];
    }
    const score =
      (app ? (roleId && app.role_id === roleId ? 2000 : 1000) : 0) +
      (t.rating ?? 0) * 20 +
      Math.min(chosen.get(t.id) ?? 0, 3) * 15 -
      (busy.has(t.id) ? 500 : 0);
    return [{ t, app, eth, missing, score }];
  });
  rows.sort((a, b) => b.score - a.score || b.t.created_at.localeCompare(a.t.created_at));

  const all = rows.filter((r) => r.missing.length === 0);
  // ข้อมูลว่างทุกช่องที่กรอง = ไม่มีอะไรบอกว่าตรงเลย ไม่ต้องเสนอ (ยกเว้นคนที่สมัครงานนี้)
  const asked =
    (f.genders.length > 0 ? 1 : 0) +
    (f.minAge !== null || f.maxAge !== null ? 1 : 0) +
    (f.ethnicities.length > 0 ? 1 : 0) +
    (f.minHeight !== null || f.maxHeight !== null ? 1 : 0);
  const some = rows.filter((r) => r.missing.length > 0 && (r.app || r.missing.length < asked));
  const shown = [...all.slice(0, SHOWN), ...some.slice(0, SHOWN)];

  // รูปหน้าเดี่ยวก่อน → แกลเลอรี → คอมการ์ด (เกณฑ์เดียวกับหน้า /talents)
  const noSlot = shown.filter((r) => !(r.t.compcard_slots?.single ?? r.t.compcard_slots?.headshot));
  const photoRows = (
    await Promise.all(
      chunk(noSlot.map((r) => r.t.id), 50).map((ids) =>
        supabase
          .from("talent_photos")
          .select("talent_id, kind, storage_path, display_order")
          .in("talent_id", ids)
          .in("kind", ["gallery", "compcard"])
          .order("display_order", { ascending: true })
          .then((r) => r.data ?? []),
      ),
    )
  ).flat();
  const photo = new Map<string, string>();
  for (const kind of ["gallery", "compcard"])
    for (const p of photoRows)
      if (p.kind === kind && !photo.has(p.talent_id)) photo.set(p.talent_id, p.storage_path);

  const card = ({ t, app, eth, missing }: (typeof rows)[number]): Suggestion => {
    const path =
      t.compcard_slots?.single ?? t.compcard_slots?.headshot ?? photo.get(t.id) ?? null;
    return {
      id: t.id,
      code: t.code,
      name: t.nickname_en || t.nickname_th || "(ไม่มีชื่อ)",
      nameTh: t.nickname_en ? t.nickname_th : null,
      photo: path && getPhotoProxyUrl(path, 320),
      facts: [
        genderTh(t.gender),
        t.dob ? ageLabel(t.dob) : null,
        t.height_cm ? `${t.height_cm} ซม.` : null,
        eth.map(ethnicityTh).join("/"),
      ].filter((x): x is string => !!x),
      rating: t.rating ?? 0,
      followers: t.is_influencer ? (t.max_followers ?? 0) : 0,
      chosen: chosen.get(t.id) ?? 0,
      applied: app ? (app.role?.title ?? "ไม่ระบุ Role") : null,
      busy: busy.get(t.id) ?? null,
      draft: t.status === "draft",
      missing,
    };
  };

  return {
    matches: all.slice(0, SHOWN).map(card),
    matchTotal: all.length,
    partial: some.slice(0, SHOWN).map(card),
    partialTotal: some.length,
    appliedMatches: all.filter((r) => r.app).length,
    appliedTotal: apps.filter((a) => !inProject.has(a.talent_id)).length,
  };
}

/** เพิ่มหลายคนเข้า Role ทีเดียว · คนที่ส่งใบสมัครค้างไว้ → ปิดใบสมัครเป็น "รับแล้ว" ให้ด้วย */
export async function addTalentsToRole(
  projectId: string,
  roleId: string | null,
  talentIds: string[],
): Promise<number> {
  const ids = [...new Set(talentIds)].slice(0, SHOWN * 2);
  if (ids.length === 0) return 0;

  const [{ data: project }, { data: role }, { data: last }] = await Promise.all([
    supabase.from("projects").select("project_type").eq("id", projectId).single(),
    roleId
      ? supabase.from("project_roles").select("id").eq("id", roleId).eq("project_id", projectId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("project_talents")
      .select("display_order")
      .eq("project_id", projectId)
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!project) throw new Error("ไม่พบโปรเจกต์นี้");
  if (roleId && !role) throw new Error("Role นี้ถูกลบไปแล้ว");

  const start = (last?.display_order ?? -1) + 1;
  const { data: added, error } = await supabase
    .from("project_talents")
    .upsert(
      ids.map((talent_id, i) => ({
        project_id: projectId,
        talent_id,
        role_id: roleId,
        card_type: project.project_type === "influencer" ? "influcard" : "compcard",
        display_order: start + i,
      })),
      { onConflict: "project_id,talent_id", ignoreDuplicates: true },
    )
    .select("talent_id");
  if (error) throw new Error(error.message);

  for (const part of chunk((added ?? []).map((r) => r.talent_id as string), 50)) {
    const { error: appError } = await supabase
      .from("project_applications")
      .update({ status: "approved" })
      .eq("project_id", projectId)
      .eq("status", "pending")
      .in("talent_id", part);
    if (appError) throw new Error(appError.message);
  }
  return added?.length ?? 0;
}
