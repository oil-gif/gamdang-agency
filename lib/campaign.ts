// ติดตามงาน Influencer + ตัวเลขใน Report — คำนวณล้วน ไม่แตะฐานข้อมูล
import {
  parseSubmissionPosts,
  postsFromLegacyLinks,
  sumEngagement,
  type SubmissionPost,
} from "@/lib/social-posts";

export type CampaignWork = {
  project_talent_id: string;
  fee: number | null;
  client_price: number | null;
  draft_due: string | null;
  post_due: string | null;
  draft_url: string | null;
  draft_sent_at: string | null;
  draft_note: string | null;
  draft_approved_at: string | null;
  stats_final_at: string | null;
};

export const emptyWork = (id: string): CampaignWork => ({
  project_talent_id: id,
  fee: null,
  client_price: null,
  draft_due: null,
  post_due: null,
  draft_url: null,
  draft_sent_at: null,
  draft_note: null,
  draft_approved_at: null,
  stats_final_at: null,
});

/** โพสต์ของแถวนี้ — งานเก่าที่เก็บเป็น URL ลอยๆ ก็อ่านได้ */
export function readCampaignPosts(pt: {
  submission_posts?: unknown;
  submission_links?: unknown;
}): SubmissionPost[] {
  const posts = parseSubmissionPosts(pt.submission_posts);
  return posts.length > 0 ? posts : postsFromLegacyLinks(pt.submission_links);
}

// ===== ขั้นตอนงาน =====
export const STAGES = [
  { key: "accepted", label: "รับงานแล้ว" },
  { key: "draft", label: "ส่งดราฟต์" },
  { key: "approved", label: "ลูกค้าอนุมัติ" },
  { key: "posted", label: "โพสต์แล้ว" },
  { key: "final", label: "ปิดยอด" },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];

/** งานนี้ต้องส่งดราฟต์ไหม — ไม่ได้ตั้งวันส่งดราฟต์ = ข้ามขั้นนี้ */
export const needsDraft = (w: CampaignWork) =>
  Boolean(w.draft_due || w.draft_url || w.draft_note || w.draft_approved_at);

export function stageOf(w: CampaignWork, posts: SubmissionPost[]): StageKey {
  if (posts.length > 0) return w.stats_final_at ? "final" : "posted";
  if (w.draft_approved_at) return "approved";
  if (w.draft_url) return "draft";
  return "accepted";
}

const DAY = 86_400_000;
/** b - a เป็นจำนวนวัน (YYYY-MM-DD) */
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / DAY);

export type Status = { text: string; tone: "late" | "todo" | "wait" | "done" };

export function statusOf(
  w: CampaignWork,
  posts: SubmissionPost[],
  today: string,
): Status {
  const due = (what: string, date: string | null): Status => {
    if (!date) return { text: `รอ${what}`, tone: "wait" };
    const d = daysBetween(today, date);
    if (d < 0) return { text: `${what}เลยกำหนด ${-d} วัน`, tone: "late" };
    if (d === 0) return { text: `ครบกำหนด${what}วันนี้`, tone: "todo" };
    return { text: `${what}ใน ${d} วัน`, tone: "wait" };
  };
  switch (stageOf(w, posts)) {
    case "final":
      return { text: "ยอดครบแล้ว", tone: "done" };
    case "posted":
      return posts.some((p) => p.views == null)
        ? { text: "ยังไม่มียอดวิว", tone: "todo" }
        : { text: "กำลังเก็บยอด", tone: "wait" };
    case "approved":
      return due("โพสต์", w.post_due);
    case "draft":
      return { text: "รอตรวจดราฟต์", tone: "todo" };
    case "accepted":
      if (!needsDraft(w)) return due("โพสต์", w.post_due);
      return w.draft_note
        ? { text: "รอแก้ดราฟต์", tone: "wait" }
        : due("ส่งดราฟต์", w.draft_due);
  }
}

export type MoneyTotals = { fee: number; price: number; missing: number };
export function moneyTotals(works: CampaignWork[]): MoneyTotals {
  return {
    fee: works.reduce((s, w) => s + (w.fee ?? 0), 0),
    price: works.reduce((s, w) => s + (w.client_price ?? 0), 0),
    missing: works.filter((w) => w.fee == null || w.client_price == null).length,
  };
}

// ===== ตัวเลขใน Report =====
export type StatRow = {
  project_talent_id: string;
  url: string;
  day: string;
  views: number | null;
};

/**
 * ยอดวิวรวมสะสมแต่ละวัน · วันไหนโพสต์ใดไม่มีบันทึก ใช้ยอดล่าสุดก่อนหน้านั้น
 * keep = โพสต์ที่ยังอยู่ในรายงาน ("ptId|url") — ลิงก์ที่ถูกแก้ทิ้งไปแล้วไม่นับ
 */
export function dailyViews(rows: StatRow[], keep: Set<string>) {
  const mine = rows
    .filter((r) => r.views != null && keep.has(`${r.project_talent_id}|${r.url}`))
    .sort((a, b) => a.day.localeCompare(b.day));
  const latest = new Map<string, number>();
  const out: { day: string; views: number }[] = [];
  for (const r of mine) {
    latest.set(`${r.project_talent_id}|${r.url}`, r.views as number);
    const views = [...latest.values()].reduce((s, v) => s + v, 0);
    const last = out[out.length - 1];
    if (last?.day === r.day) last.views = views;
    else out.push({ day: r.day, views });
  }
  return out;
}

/** ขอบบนของแกนให้เป็นเลขกลม เช่น 447,300 → 500,000 */
export function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v) ?? v;
}

export type ReportPerson = {
  id: string;
  name: string;
  photo: string | null;
  posts: SubmissionPost[];
};

export function buildReport(
  people: ReportPerson[],
  works: Map<string, CampaignWork>,
  stats: StatRow[],
) {
  const posted = people
    .filter((p) => p.posts.length > 0)
    .map((p) => ({ ...p, sum: sumEngagement(p.posts) }))
    .sort((a, b) => b.sum.views - a.sum.views);
  const all = posted.flatMap((p) =>
    p.posts.map((post) => ({ person: p, post, sum: sumEngagement([post]) })),
  );
  const total = sumEngagement(all.map((x) => x.post));

  const byPlatform = [...new Set(all.map((x) => x.post.platform))]
    .map((key) => ({
      key,
      sum: sumEngagement(all.filter((x) => x.post.platform === key).map((x) => x.post)),
    }))
    .sort((a, b) => b.sum.views - a.sum.views);

  // ลูกค้าเห็นแค่ยอดรวม · ขาดราคาแม้คนเดียว = ไม่โชว์ ดีกว่าโชว์ต้นทุนที่ต่ำเกินจริง
  const prices = posted.map((p) => works.get(p.id)?.client_price ?? null);
  const budget =
    posted.length > 0 && prices.every((p) => p != null && p > 0)
      ? prices.reduce<number>((s, p) => s + (p ?? 0), 0)
      : null;

  return {
    posted,
    all,
    total,
    byPlatform,
    best: [...all]
      .filter((x) => (x.post.views ?? 0) > 0)
      .sort((a, b) => (b.post.views ?? 0) - (a.post.views ?? 0))
      .slice(0, 3),
    daily: dailyViews(
      stats,
      new Set(posted.flatMap((p) => p.posts.map((x) => `${p.id}|${x.url}`))),
    ),
    budget,
    perView: budget && total.views > 0 ? budget / total.views : null,
    perEngagement: budget && total.engagement > 0 ? budget / total.engagement : null,
  };
}
export type CampaignReport = ReturnType<typeof buildReport>;
