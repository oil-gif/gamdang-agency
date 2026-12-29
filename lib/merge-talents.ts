import "server-only";
import { moveCampaignRows } from "@/lib/campaign-data";
import { supabase } from "@/lib/supabase/server";

// รวมโปรไฟล์ซ้ำเป็นใบเดียว (หน้า /admin/duplicates) — ย้ายรูป ใบสมัคร งาน คิวจอง
// ความยินยอม และดาวมาที่ใบที่เก็บ แล้วค่อยลบอีกใบ
// ลบเฉยๆ ไม่ได้: งาน/ใบสมัคร/รูปผูกกับโปรไฟล์แบบ cascade จะหายตามไปด้วย
//
// ย้ายก่อนลบเสมอ และเช็คว่าไม่มีอะไรค้างก่อนลบ · พลาดกลางทาง = กดซ้ำได้ ไม่มีอะไรหาย

type Row = Record<string, unknown> & { id: string };

const MOVED_PHOTO_ORDER = 900; // รูปที่ย้ายมาต่อท้าย ไม่แย่งเป็นรูปหลัก
const APP_RANK: Record<string, number> = { rejected: 0, pending: 1, approved: 2 };
// คอลัมน์ที่มีกติกาของตัวเอง — ไม่ใช้กติกา "ช่องว่างให้เติมจากอีกใบ"
const OWN_RULE = new Set([
  "id", "code", "created_at", "updated_at", "status", "source", "rating", "tier",
  "max_followers", "compcard_photo_id", "public_consent", "deletion_requested_at",
]);

const isEmpty = (v: unknown) =>
  v == null || v === "" || v === false ||
  (typeof v === "object" && Object.keys(v as object).length === 0);

/** ช่องที่ใบเก็บว่างแต่ใบซ้ำมี */
export function fillEmpty(keep: Row, old: Row, skip: ReadonlySet<string>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(old))
    if (k in keep && !skip.has(k) && isEmpty(keep[k]) && !isEmpty(v)) out[k] = v;
  return out;
}

export function mergedFields(keep: Row, old: Row) {
  const set = fillEmpty(keep, old, OWN_RULE);
  const num = (v: unknown) => (typeof v === "number" ? v : 0);
  if (num(old.rating) > num(keep.rating)) set.rating = old.rating;
  if (num(old.max_followers) > num(keep.max_followers)) {
    set.max_followers = old.max_followers;
    set.tier = old.tier;
  }
  if (keep.status !== "active" && old.status === "active") set.status = "active";
  // ใบไหนเคยบอกว่าไม่ให้ขึ้นเว็บ = ไม่ให้ขึ้น
  if (old.public_consent === false) set.public_consent = false;
  else if (keep.public_consent == null && old.public_consent != null)
    set.public_consent = old.public_consent;
  if (!keep.deletion_requested_at && old.deletion_requested_at)
    set.deletion_requested_at = old.deletion_requested_at;
  return set;
}

async function rows(table: string, talentId: string): Promise<Row[]> {
  const { data, error } = await supabase.from(table).select("*").eq("talent_id", talentId);
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as Row[];
}
async function update(table: string, id: string, set: Record<string, unknown>) {
  if (Object.keys(set).length === 0) return;
  const { error } = await supabase.from(table).update(set).eq("id", id);
  if (error) throw new Error(`${table}: ${error.message}`);
}

const LINK = new Set(["id", "talent_id", "project_id", "status", "display_order"]);

export async function mergeTalents(keepId: string, oldId: string) {
  if (keepId === oldId) throw new Error("เลือกใบเดียวกัน");
  const { data, error } = await supabase.from("talents").select("*").in("id", [keepId, oldId]);
  if (error) throw new Error(error.message);
  const keep = data.find((t) => t.id === keepId) as Row | undefined;
  const old = data.find((t) => t.id === oldId) as Row | undefined;
  if (!keep) throw new Error("ไม่พบโปรไฟล์ที่จะเก็บ");
  if (!old) return; // รวมไปแล้ว (กดซ้ำ)

  const [photos, keepPhotos, apps, keepApps, jobs, keepJobs, bookings, consents] =
    await Promise.all([
      rows("talent_photos", oldId),
      rows("talent_photos", keepId),
      rows("project_applications", oldId),
      rows("project_applications", keepId),
      rows("project_talents", oldId),
      rows("project_talents", keepId),
      rows("shoot_bookings", oldId),
      rows("consents", oldId),
    ]);
  const set = mergedFields(keep, old);

  // คอมการ์ดมีได้คนละใบ — ใบเก็บมีแล้ว ใบที่ย้ายมาไปอยู่ในแกลเลอรี
  const hasCard = keepPhotos.some((p) => p.kind === "compcard");
  for (const p of photos) {
    const kind = p.kind === "compcard" && hasCard ? "gallery" : p.kind;
    await update("talent_photos", p.id, {
      talent_id: keepId,
      kind,
      display_order: MOVED_PHOTO_ORDER,
    });
    if (kind === "compcard") set.compcard_photo_id = p.id;
  }

  // งานเดียวกันทั้งสองใบ → รวมเข้าแถวของใบเก็บ (แถวซ้ำหายไปพร้อมโปรไฟล์ซ้ำ)
  const left = new Set<string>();
  for (const [table, mine, kept] of [
    ["project_applications", apps, keepApps],
    ["project_talents", jobs, keepJobs],
  ] as const) {
    for (const r of mine) {
      const same = kept.find((k) => k.project_id === r.project_id);
      if (!same) {
        await update(table, r.id, { talent_id: keepId });
        continue;
      }
      left.add(r.id);
      const extra = fillEmpty(same, r, LINK);
      if (
        table === "project_applications" &&
        (APP_RANK[String(r.status)] ?? 0) > (APP_RANK[String(same.status)] ?? 0)
      )
        extra.status = r.status;
      await update(table, same.id, extra);
      // ค่าตัว/ดราฟต์/ยอดรายวันผูกกับแถวงาน จะหายตามแถวที่ลบ
      if (table === "project_talents") await moveCampaignRows(r.id, same.id);
    }
  }
  for (const b of bookings) await update("shoot_bookings", b.id, { talent_id: keepId });
  for (const c of consents) await update("consents", c.id, { talent_id: keepId });
  await update("talents", keepId, set);

  const rest = (
    await Promise.all(
      ["talent_photos", "project_applications", "project_talents", "shoot_bookings", "consents"].map(
        (t) => rows(t, oldId),
      ),
    )
  ).flat();
  if (rest.some((r) => !left.has(r.id))) throw new Error("ยังย้ายข้อมูลไม่ครบ");

  const { error: delError } = await supabase.from("talents").delete().eq("id", oldId);
  if (delError) throw new Error(delError.message);
}
