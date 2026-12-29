import "server-only";
import { buildReport, emptyWork, readCampaignPosts, type CampaignWork, type StatRow } from "@/lib/campaign";
import { todayTH } from "@/lib/datetime";
import { getGuestData, guestStats } from "@/lib/guests";
import { getProject, getProjectTalents } from "@/lib/project-data";
import type { SubmissionPost } from "@/lib/social-posts";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { supabase } from "@/lib/supabase/server";

// ⚠️ มีค่าตัวน้อง — เรียกได้เฉพาะฝั่ง server และห้ามส่ง works ทั้งก้อนเข้า
//    client component หรือหน้าลูกค้า (ส่งได้เฉพาะผลรวมจาก buildReport)

/** ยังไม่ได้รัน migration 033 */
export const isMissingTable = (e: { code?: string } | null) =>
  e?.code === "42P01" || e?.code === "PGRST205";

const chunk = <T,>(a: T[], n = 50) =>
  Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function getWorks(ptIds: string[]) {
  const map = new Map<string, CampaignWork>(ptIds.map((id) => [id, emptyWork(id)]));
  let ready = true;
  await Promise.all(
    chunk(ptIds).map(async (ids) => {
      const { data, error } = await supabase
        .from("campaign_work")
        .select("*")
        .in("project_talent_id", ids);
      if (isMissingTable(error)) ready = false;
      else if (error) throw new Error(error.message);
      for (const w of data ?? []) map.set(w.project_talent_id, w as CampaignWork);
    }),
  );
  return { works: map, ready };
}

/** บันทึกยอดของวันนี้ (วันละแถวต่อโพสต์) — พลาดไม่ทำให้การส่งงานล้ม */
export async function recordPostStats(ptId: string, posts: SubmissionPost[]) {
  const byUrl = new Map(posts.filter((p) => p.views != null).map((p) => [p.url, p]));
  if (byUrl.size === 0) return;
  const day = todayTH();
  const { error } = await supabase.from("post_stats").upsert(
    [...byUrl.values()].map((p) => ({
      project_talent_id: ptId,
      url: p.url,
      day,
      views: p.views,
      likes: p.likes ?? null,
      comments: p.comments ?? null,
      shares: p.shares ?? null,
      saves: p.saves ?? null,
      recorded_at: new Date().toISOString(),
    })),
    { onConflict: "project_talent_id,url,day" },
  );
  if (error && !isMissingTable(error)) console.error("recordPostStats", error.message);
}

/** รวมโปรไฟล์ซ้ำที่อยู่งานเดียวกันทั้งสองใบ: ย้ายงาน/ยอดไปแถวที่เก็บก่อนลบ */
export async function moveCampaignRows(fromPt: string, toPt: string) {
  const [from, to] = await Promise.all([
    supabase.from("campaign_work").select("*").eq("project_talent_id", fromPt).maybeSingle(),
    supabase.from("campaign_work").select("*").eq("project_talent_id", toPt).maybeSingle(),
  ]);
  const failed = from.error ?? to.error;
  if (isMissingTable(failed)) return;
  if (failed) throw new Error(`campaign_work: ${failed.message}`);
  if (from.data) {
    const merged: Record<string, unknown> = { ...from.data };
    for (const [k, v] of Object.entries(to.data ?? {})) if (v != null) merged[k] = v;
    const { error } = await supabase
      .from("campaign_work")
      .upsert({ ...merged, project_talent_id: toPt });
    if (error) throw new Error(`campaign_work: ${error.message}`);
  }
  const { data: stats, error } = await supabase
    .from("post_stats")
    .select("*")
    .eq("project_talent_id", fromPt);
  if (error) throw new Error(`post_stats: ${error.message}`);
  if (stats.length > 0) {
    const { error: e } = await supabase.from("post_stats").upsert(
      stats.map((s) => ({ ...s, project_talent_id: toPt })),
      { onConflict: "project_talent_id,url,day", ignoreDuplicates: true },
    );
    if (e) throw new Error(`post_stats: ${e.message}`);
  }
}

export async function getCampaignReport(projectId: string, roleIds?: string[] | null) {
  const [project, rows, { form, guests: allGuests }] = await Promise.all([
    getProject(projectId),
    getProjectTalents(projectId, roleIds),
    getGuestData(projectId),
  ]);
  // คนนอกระบบไม่มีบท → ลิงก์ที่เลือกโชว์เฉพาะบทต้องไม่มีคนกลุ่มนี้
  const guests = roleIds?.length && !roleIds.includes("none") ? [] : allGuests;
  const people = rows.map((pt) => ({
    id: pt.id as string,
    name: (pt.talent.nickname_en || pt.talent.nickname_th || pt.talent.code) as string,
    photo: (pt.gallery_paths[0] ?? pt.compcard_path ?? null) as string | null,
    posts: readCampaignPosts(pt),
  }));
  const ids = people.filter((p) => p.posts.length > 0).map((p) => p.id);
  const [{ works }, stats] = await Promise.all([
    getWorks(ids),
    Promise.all(
      chunk(ids).map((part) =>
        fetchAll<StatRow & { recorded_at: string }>((from, to) =>
          supabase
            .from("post_stats")
            .select("project_talent_id, url, day, views, recorded_at")
            .in("project_talent_id", part)
            .order("day")
            .order("project_talent_id")
            .order("url")
            .range(from, to),
        ).catch(() => []),
      ),
    ).then((x) => x.flat()),
  ]);
  for (const g of guests)
    works.set(g.id, { ...emptyWork(g.id), client_price: form?.client_price ?? null });
  const updatedAt = [
    ...guests.map((g) => g.updated_at),
    ...stats.map((s) => s.recorded_at),
    ...rows.filter((r) => ids.includes(r.id)).map((r) => r.submitted_at as string | null),
  ]
    .filter((v): v is string => Boolean(v))
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .pop();
  return {
    project,
    invited: rows.length + guests.length,
    updatedAt: updatedAt ?? null,
    report: buildReport(
      [...people, ...guests.map((g) => ({ id: g.id, name: g.name, photo: null, posts: g.posts }))],
      works,
      [...stats, ...guests.flatMap(guestStats)],
    ),
  };
}
