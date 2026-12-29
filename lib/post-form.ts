import "server-only";
import { PLATFORMS, detectPlatform, type SubmissionPost } from "@/lib/social-posts";
import { fetchYoutubeStats } from "@/lib/youtube-stats";

const MAX_POSTS = 8; // โพสต์ได้สูงสุด 8 ช่องทาง/แคมเปญ

export const normalizeUrl = (value: string) =>
  /^https?:\/\//i.test(value) ? value : `https://${value}`;

/** อ่านโพสต์จากฟอร์ม PostLinksForm (ช่องทาง + ลิงก์ + ยอด) */
export async function readPostsForm(formData: FormData): Promise<SubmissionPost[]> {
  const posts: SubmissionPost[] = [];
  for (let i = 0; i < MAX_POSTS; i++) {
    const raw = formData.get(`post_url_${i}`);
    const url = typeof raw === "string" ? raw.trim() : "";
    if (!url) continue;
    const n = (f: string) => {
      const v = formData.get(`post_${f}_${i}`);
      if (typeof v !== "string" || v.trim() === "") return null;
      const x = Number(v.replace(/,/g, ""));
      return Number.isFinite(x) && x >= 0 ? Math.round(x) : null;
    };
    const platRaw = String(formData.get(`post_platform_${i}`) ?? "");
    const post: SubmissionPost = {
      platform: (PLATFORMS.some((p) => p.key === platRaw)
        ? platRaw
        : detectPlatform(url)) as SubmissionPost["platform"],
      url: normalizeUrl(url),
      views: n("views"),
      likes: n("likes"),
      comments: n("comments"),
      shares: n("shares"),
      saves: n("saves"),
      source: "manual",
    };
    // YouTube ดึงยอดให้เอง (ช่องทางเดียวที่ทำได้โดยไม่ต้องให้เจ้าของคลิปกดอนุญาต)
    // ตัวเลขที่กรอกมือมาก่อนเสมอ — ระบบเติมให้เฉพาะช่องที่เว้นว่าง
    if (post.platform === "youtube") {
      const stats = await fetchYoutubeStats(post.url);
      if (stats) {
        if (post.views === null) post.views = stats.views;
        if (post.likes === null) post.likes = stats.likes;
        if (post.comments === null) post.comments = stats.comments;
        post.source = "youtube";
        post.fetched_at = new Date().toISOString();
      }
    }
    posts.push(post);
  }
  return posts;
}
