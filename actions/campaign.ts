"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readCampaignPosts } from "@/lib/campaign";
import { isMissingTable, recordPostStats } from "@/lib/campaign-data";
import { addToday, getGuestData } from "@/lib/guests";
import type { SubmissionPost } from "@/lib/social-posts";
import { fetchYoutubeStats } from "@/lib/youtube-stats";
import { requireAdmin } from "@/lib/supabase/auth-server";
import { supabase } from "@/lib/supabase/server";

const NOT_READY = "ยังไม่ได้เปิดใช้ฐานข้อมูลส่วนนี้ (migration 033)";

function back(projectId: string, q: Record<string, string>): never {
  revalidatePath(`/admin/projects/${projectId}/campaign`);
  redirect(`/admin/projects/${projectId}/campaign?${new URLSearchParams(q)}`);
}

async function projectRows(projectId: string) {
  const { data, error } = await supabase
    .from("project_talents")
    .select("id, submission_posts, submission_links")
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  return data;
}

// ราคาและกำหนดส่งของทุกคน บันทึกทีเดียว
export async function saveCampaignSetup(projectId: string, formData: FormData) {
  await requireAdmin();
  const money = (k: string) => {
    const raw = String(formData.get(k) ?? "").replace(/[,\s฿]/g, "");
    const n = Number(raw);
    return raw && Number.isFinite(n) && n >= 0 && n <= 100_000_000 ? Math.round(n) : null;
  };
  const date = (k: string) => {
    const v = String(formData.get(k) ?? "");
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  };
  const rows = (await projectRows(projectId))
    // เฉพาะคนที่อยู่ในฟอร์ม — คนที่ไม่ได้โชว์ต้องไม่ถูกล้างค่า
    .filter((r) => formData.has(`fee_${r.id}`))
    .map((r) => ({
      project_talent_id: r.id as string,
      fee: money(`fee_${r.id}`),
      client_price: money(`price_${r.id}`),
      draft_due: date(`draft_${r.id}`),
      post_due: date(`post_${r.id}`),
      updated_at: new Date().toISOString(),
    }));
  if (rows.length > 0) {
    const { error } = await supabase.from("campaign_work").upsert(rows);
    if (isMissingTable(error)) back(projectId, { error: NOT_READY });
    if (error) throw new Error(error.message);
  }
  back(projectId, { saved: "1" });
}

// เลื่อนขั้นงานของ 1 คน
export async function setCampaignStep(formData: FormData) {
  await requireAdmin();
  const ptId = String(formData.get("pt_id"));
  const projectId = String(formData.get("project_id"));
  const step = String(formData.get("step"));
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  const now = new Date().toISOString();

  const { data: pt } = await supabase
    .from("project_talents")
    .select("id")
    .eq("id", ptId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!pt) back(projectId, { error: "ไม่พบคนนี้ในงานแล้ว" });

  const changes: Record<string, Record<string, unknown>> = {
    approve: { draft_approved_at: now, draft_note: null },
    unapprove: { draft_approved_at: null },
    // ขอแก้ = ล้างดราฟต์เดิม น้องเห็นข้อความนี้ในหน้าส่งงาน
    revise: {
      draft_url: null,
      draft_sent_at: null,
      draft_approved_at: null,
      draft_note: note || "รบกวนแก้ดราฟต์ตามที่ทีมงานแจ้งค่ะ",
    },
    final: { stats_final_at: now },
    reopen: { stats_final_at: null },
  };
  const set = Object.hasOwn(changes, step) ? changes[step] : null;
  if (!set) back(projectId, { error: "ไม่รู้จักคำสั่งนี้" });

  const { error } = await supabase
    .from("campaign_work")
    .upsert({ project_talent_id: ptId, ...set, updated_at: now });
  if (isMissingTable(error)) back(projectId, { error: NOT_READY });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/projects/${projectId}/campaign`);
}

// ดึงยอดล่าสุด — ตอนนี้ทำได้เฉพาะ YouTube ช่องทางอื่นยังกรอกเอง
export async function refreshCampaignStats(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("project_id"));
  let updated = 0;
  let failed = 0;
  /** null = ไม่มีอะไรเปลี่ยน */
  const refresh = async (posts: SubmissionPost[]) => {
    let changed = false;
    const next = await Promise.all(
      posts.map(async (p) => {
        if (p.platform !== "youtube") return p;
        const s = await fetchYoutubeStats(p.url);
        if (!s) {
          failed++;
          return p;
        }
        changed = true;
        updated++;
        return {
          ...p,
          views: s.views ?? p.views,
          likes: s.likes ?? p.likes,
          comments: s.comments ?? p.comments,
          source: "youtube" as const,
          fetched_at: new Date().toISOString(),
        };
      }),
    );
    return changed ? next : null;
  };
  const [rows, { guests }] = await Promise.all([projectRows(projectId), getGuestData(projectId)]);
  await Promise.all([
    ...rows.map(async (row) => {
      const next = await refresh(readCampaignPosts(row));
      if (!next) return;
      const { error } = await supabase
        .from("project_talents")
        .update({ submission_posts: next })
        .eq("id", row.id);
      if (error) throw new Error(error.message);
      await recordPostStats(row.id, next);
    }),
    ...guests.map(async (g) => {
      const next = await refresh(g.posts);
      if (!next) return;
      const { error } = await supabase
        .from("campaign_guests")
        .update({
          posts: next,
          history: addToday(g.history, next),
          updated_at: new Date().toISOString(),
        })
        .eq("id", g.id);
      if (error) throw new Error(error.message);
    }),
  ]);
  back(projectId, {
    yt: String(updated),
    ytfail: String(failed),
    ...(formData.get("tab") === "guest" ? { tab: "guest" } : {}),
  });
}
