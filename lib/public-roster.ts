import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import { unstable_cache } from "next/cache";
import { ageYM } from "@/lib/age";
import { TALENTS_PAGE_SIZE } from "@/lib/constants";
import { nationalityCodes } from "@/lib/nationality";
import { PUBLIC_ROSTER_TAG } from "@/lib/public-roster-cache";
import { talentSocials, topSocial, type SocialTalent } from "@/lib/social";
import { supabase } from "@/lib/supabase/server";

// ===== รายชื่อสำหรับหน้า /talents สาธารณะ =====
//
// เดิมทุกครั้งที่มีคนเปิดหน้า ระบบดึงทาเลนต์ทุกคนทุกคอลัมน์ + รูปทุกคน แบบต่อคิว
// ทีละก้อน (~9 รอบ) แล้วค่อยตัดเหลือ 60 คน · เซิร์ฟเวอร์อยู่ US ฐานข้อมูลอยู่
// Singapore ทุกรอบข้ามโลก เลยใช้ ~7.6 วินาที (วัด 2026-12-24)
// ตอนนี้: ดึงขนานกันครั้งเดียว ย่อเหลือเฉพาะที่โชว์ เรียงไว้เลย แล้วเก็บแคช
// การกรอง/ค้นหา/แบ่งหน้าทำจากแคช ไม่ต้องไปฐานข้อมูล
//
// ⚠️ แคชเก็บได้เฉพาะสิ่งที่หน้านี้เปิดเผยอยู่แล้ว (พี่เจ้าของกำหนด) — ห้ามใส่
// เบอร์ อีเมล LINE โน้ต ชื่อจริง วันเกิด ดาว · อายุเก็บเป็นอายุ ไม่ใช่วันเกิด
// · ดาว/คะแนนใช้แค่ตอนเรียงลำดับ แล้วทิ้ง
export type RosterTalent = {
  id: string;
  nameEn: string | null;
  nameTh: string | null;
  code: string | null;
  gender: string | null;
  age: { years: number; label: string } | null;
  heightCm: number | null;
  weightKg: number | null;
  nationality: string[]; // รหัสกลาง ดู lib/nationality
  model: boolean;
  influ: boolean;
  ai: boolean;
  socials: string[]; // key ของ SOCIAL_PLATFORMS
  top: { key: string; followers: number } | null;
  character: string | null;
  photo: string;
  categories: string[];
  ethnicities: string[];
  tier: string | null;
  influRank: number; // ลำดับในแท็บ Influencer (ลำดับแท็บอื่น = ลำดับใน array)
};

export type RosterFilters = {
  q?: string;
  role?: "model" | "influencer" | "ai";
  gender?: string;
  tier?: string;
  category?: string;
  ethnicity?: string;
  minHeight?: number;
  maxHeight?: number;
  minAge?: number;
  maxAge?: number;
};

// 4 ช่องบังคับของคอมการ์ด (ตรงกับ REQUIRED_SLOTS ใน lib/compcard.ts)
const REQUIRED_SLOT_KEYS = ["headshot", "half", "lifestyle", "full"] as const;

const TALENT_COLUMNS =
  "id, code, nickname_th, nickname_en, gender, dob, height_cm, weight_kg, nationality, is_model, is_influencer, is_ai_model, character, categories, ethnicities, tier, rating, max_followers, created_at, compcard_slots, ig_handle, ig_followers, tiktok_handle, tiktok_followers, youtube_handle, youtube_followers, facebook_handle, facebook_followers, lemon8_handle, lemon8_followers";

type TalentRow = SocialTalent & {
  id: string;
  code: string | null;
  nickname_th: string | null;
  nickname_en: string | null;
  gender: string | null;
  dob: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  nationality: string | null;
  is_model: boolean | null;
  is_influencer: boolean | null;
  is_ai_model: boolean | null;
  character: string | null;
  categories: string[] | null;
  ethnicities: string[] | null;
  tier: string | null;
  rating: number | null;
  max_followers: number | null;
  created_at: string;
  compcard_slots: Record<string, string> | null;
};
type PhotoRow = {
  talent_id: string;
  kind: string;
  storage_path: string;
  display_order: number | null;
  created_at: string;
};

// PostgREST คืนได้สูงสุด 1000 แถวต่อคำสั่ง "โดยไม่แจ้ง error" — เดิมหน้านี้เลย
// ขาดคนไปหลายร้อยโดยไม่มีใครรู้ · รอบแรกขอจำนวนทั้งหมดมาด้วย ที่เหลือยิงขนาน
const ROWS = 1000;
async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: unknown;
    count: number | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const read = async (from: number) => {
    const res = await page(from, from + ROWS - 1);
    // throw = ไม่เก็บลงแคช ดีกว่าจำรายชื่อที่ขาดไว้
    if (res.error) throw new Error(res.error.message);
    return { rows: (res.data ?? []) as T[], count: res.count ?? 0 };
  };
  const first = await read(0);
  const starts: number[] = [];
  for (let at = ROWS; at < first.count; at += ROWS) starts.push(at);
  const rest = await Promise.all(starts.map(read));
  return [first.rows, ...rest.map((r) => r.rows)].flat();
}

async function buildRoster(): Promise<RosterTalent[]> {
  const [talents, photos, shots] = await Promise.all([
    // active + ไม่ได้ขอลบประวัติ (ซ่อนจากหน้าสาธารณะทันทีที่กดขอ)
    fetchAll<TalentRow>((from, to) =>
      supabase
        .from("talents")
        .select(TALENT_COLUMNS, { count: "exact" })
        .eq("status", "active")
        .is("deletion_requested_at", null)
        // ไม่ยินยอมให้ขึ้นเว็บ = ซ่อน · null (คนเดิมก่อนมีระบบบันทึก) ยังแสดง
        .not("public_consent", "is", false)
        .order("id")
        .range(from, to),
    ),
    fetchAll<PhotoRow>((from, to) =>
      supabase
        .from("talent_photos")
        .select("talent_id, kind, storage_path, display_order, created_at", {
          count: "exact",
        })
        .in("kind", ["gallery", "compcard"])
        .order("id")
        .range(from, to),
    ),
    // เคยมาถ่ายกับแก้มแดงจริง (เช็คอินหน้างานแล้ว) — คะแนนความน่าเชื่อถือ
    fetchAll<{ talent_id: string }>((from, to) =>
      supabase
        .from("shoot_bookings")
        .select("talent_id", { count: "exact" })
        .not("talent_id", "is", null)
        .not("arrived_at", "is", null)
        .order("id")
        .range(from, to),
    ),
  ]);

  // รูปแรกของแต่ละคน แยก gallery / compcard
  photos.sort(
    (a, b) =>
      (a.display_order ?? Infinity) - (b.display_order ?? Infinity) ||
      a.created_at.localeCompare(b.created_at) ||
      0,
  );
  const gallery = new Map<string, string>();
  const compcard = new Map<string, string>();
  for (const p of photos) {
    const map = p.kind === "gallery" ? gallery : compcard;
    if (!map.has(p.talent_id)) map.set(p.talent_id, p.storage_path);
  }
  const shotIds = new Set(shots.map((s) => s.talent_id));

  const rows = talents.flatMap((t) => {
    const slots = t.compcard_slots ?? {};
    // "รูปพอร์ตเทรต" = รูปเดี่ยวจริงๆ (ไม่ใช่รูปคอมการ์ดย่อ ซึ่งขึ้นการ์ดแล้วไม่สวย)
    const portrait = slots.single ?? slots.headshot ?? gallery.get(t.id) ?? null;
    const photo = portrait ?? compcard.get(t.id) ?? null;
    if (!photo) return []; // ไม่มีรูปเลย = ไม่มีอะไรให้ดู ซ่อนไว้
    // คะแนน "ความครบ/พร้อมเสนอ" 0-3: มีคอมการ์ด + อัพรูปครบ 4 ช่อง + เคยมาถ่ายจริง
    const quality =
      (compcard.has(t.id) ? 1 : 0) +
      (REQUIRED_SLOT_KEYS.every((k) => slots[k]) ? 1 : 0) +
      (shotIds.has(t.id) ? 1 : 0);
    return [
      {
        t,
        photo,
        portrait: portrait ? 1 : 0,
        rating: t.rating ?? 0,
        followers: t.max_followers ?? 0,
        quality,
        created: new Date(t.created_at).getTime(),
      },
    ];
  });
  type Row = (typeof rows)[number];

  // แท็บ Influencer: รูปเดี่ยวก่อน → ผู้ติดตามมากสุด → ดาว → ความครบ → ใหม่สุด
  const byInflu = (a: Row, b: Row) =>
    b.portrait - a.portrait ||
    b.followers - a.followers ||
    b.rating - a.rating ||
    b.quality - a.quality ||
    b.created - a.created;
  // แท็บอื่น (All/Model/AI): รูปเดี่ยวก่อน → ดาว → ความครบ → follower → ใหม่สุด
  const byDefault = (a: Row, b: Row) =>
    b.portrait - a.portrait ||
    b.rating - a.rating ||
    b.quality - a.quality ||
    b.followers - a.followers ||
    b.created - a.created;

  const influRank = new Map(
    [...rows].sort(byInflu).map((r, i) => [r.t.id, i] as const),
  );

  return rows.sort(byDefault).map(({ t, photo }) => {
    const influ = t.is_influencer === true;
    const top = influ ? topSocial(t) : null;
    return {
      id: t.id,
      nameEn: t.nickname_en,
      nameTh: t.nickname_th,
      code: t.code,
      gender: t.gender,
      age: t.dob ? ageYM(t.dob) : null,
      heightCm: t.height_cm,
      weightKg: t.weight_kg,
      nationality: nationalityCodes(t.nationality),
      model: t.is_model === true,
      influ,
      ai: t.is_ai_model === true,
      socials: influ ? talentSocials(t).map((s) => s.key) : [],
      top: top ? { key: top.key, followers: top.followers } : null,
      character: t.is_ai_model ? t.character : null,
      photo,
      categories: t.categories ?? [],
      ethnicities: t.ethnicities ?? [],
      tier: t.tier,
      influRank: influRank.get(t.id) ?? 0,
    };
  });
}

// ล้างทันทีเมื่อแก้ข้อมูลผ่านระบบ (refreshPublicRoster) · 10 นาทีนี้คือกันเหนียว
// สำหรับการแก้ตรงในฐานข้อมูล และให้อายุขยับตามวัน
const ROSTER_TTL = 600;

// บีบก่อนเก็บ: Next ไม่เก็บแคชก้อนที่ใหญ่กว่า 2 MB (และไม่แจ้งบน production)
// แบบไม่บีบ 1,650 คน = 0.9 MB แล้ว พอคนเกิน ~3,900 หน้าจะกลับไปช้าเงียบๆ
// ⚠️ เปลี่ยนรูปร่างของ RosterTalent เมื่อไหร่ ต้องขยับเลข v ด้วย
const getPackedRoster = unstable_cache(
  async () => gzipSync(JSON.stringify(await buildRoster())).toString("base64"),
  ["public-roster-v1"],
  { tags: [PUBLIC_ROSTER_TAG], revalidate: ROSTER_TTL },
);

async function getRoster(): Promise<RosterTalent[]> {
  const packed = Buffer.from(await getPackedRoster(), "base64");
  return JSON.parse(gunzipSync(packed).toString("utf8"));
}

export async function getPublicTalents(filters: RosterFilters = {}, page = 1) {
  const roster = await getRoster();
  const q = filters.q?.trim().toLowerCase();
  const { minHeight, maxHeight, minAge, maxAge } = filters;

  const matched = roster.filter(
    (t) =>
      (!q ||
        [t.nameTh, t.nameEn, t.code].some((s) => s?.toLowerCase().includes(q))) &&
      (filters.role !== "model" || t.model) &&
      (filters.role !== "influencer" || t.influ) &&
      (filters.role !== "ai" || t.ai) &&
      (!filters.gender || t.gender === filters.gender) &&
      (!filters.tier || t.tier === filters.tier) &&
      (!filters.category || t.categories.includes(filters.category)) &&
      (!filters.ethnicity || t.ethnicities.includes(filters.ethnicity)) &&
      // ไม่ได้กรอกส่วนสูง/วันเกิด = ไม่เข้าเงื่อนไขที่กรองด้วยค่านั้น
      (!minHeight || (t.heightCm !== null && t.heightCm >= minHeight)) &&
      (!maxHeight || (t.heightCm !== null && t.heightCm <= maxHeight)) &&
      (!minAge || (t.age !== null && t.age.years >= minAge)) &&
      (!maxAge || (t.age !== null && t.age.years <= maxAge)),
  );
  if (filters.role === "influencer") {
    matched.sort((a, b) => a.influRank - b.influRank);
  }

  const from = (page - 1) * TALENTS_PAGE_SIZE;
  return {
    talents: matched.slice(from, from + TALENTS_PAGE_SIZE),
    total: matched.length,
  };
}

// ตัวเลขบนแถบสถิติ (SHOW_TALENT_STATS) — นับจากรายชื่อชุดเดียวกับที่โชว์
// เลขจึงตรงกับจำนวนการ์ดที่กดดูได้เสมอ
export async function getPublicTalentCounts() {
  const roster = await getRoster();
  return {
    total: roster.length,
    model: roster.filter((t) => t.model).length,
    influencer: roster.filter((t) => t.influ).length,
    ai: roster.filter((t) => t.ai).length,
  };
}
