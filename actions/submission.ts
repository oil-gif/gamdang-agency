"use server";

import { revalidatePath } from "next/cache";
import {
  PLATFORMS,
  detectPlatform,
  type SubmissionPost,
} from "@/lib/social-posts";
import { fetchYoutubeStats } from "@/lib/youtube-stats";
import { isMissingTable, recordPostStats } from "@/lib/campaign-data";
import { redirect } from "next/navigation";
import { verifySubmitToken } from "@/lib/auth/talent-session";
import {
  classifyLineError,
  type LineFailReason,
  pushLineMessage,
} from "@/lib/line-messaging";
import { SITE_URL } from "@/lib/site";
import { supabase } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth-server";

const MAX_POSTS = 8; // โพสต์ได้สูงสุด 8 ช่องทาง/แคมเปญ
const MAX_LINKS = 5;
const BASE_URL = SITE_URL;

// talent กด "บันทึก" ใน /submit/[token] — auth ด้วย submit token
// (งาน influ = ลิงก์โพสต์ผลงาน · งาน model = casting: ลิงก์ผลงานเก่า + คลิปแนะนำตัว)
export async function saveSubmission(formData: FormData) {
  const token = String(formData.get("token"));
  const fromAdminQS = formData.get("from") === "admin" ? "&from=admin" : "";
  const verified = await verifySubmitToken(token);
  if (!verified) redirect("/submit/expired");

  const normalize = (value: string) =>
    /^https?:\/\//i.test(value) ? value : `https://${value}`;

  // เก็บเฉพาะลิงก์ที่ไม่ว่าง สูงสุด 5 ลิงก์
  const links: string[] = [];
  for (let i = 0; i < MAX_LINKS; i++) {
    const raw = formData.get(`link_${i}`);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) continue;
    links.push(normalize(value));
  }

  // ===== งาน Influencer: โพสต์แยกช่องทาง + ยอด engagement (migration 024) =====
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
      url: normalize(url),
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

  const introRaw = formData.get("intro_video");
  const introVideo =
    typeof introRaw === "string" && introRaw.trim() !== ""
      ? normalize(introRaw.trim())
      : null;

  const noteRaw = formData.get("note");
  const note = typeof noteRaw === "string" && noteRaw.trim() !== "" ? noteRaw.trim() : null;

  const { data: pt } = await supabase
    .from("project_talents")
    .select("id, project_id, talent_id, extra_photo_paths, project:projects(project_type)")
    .eq("id", verified.projectTalentId)
    .maybeSingle();
  if (!pt) redirect("/submit/expired");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isModel = (pt.project as any)?.project_type === "model";
  const hasPhotos = (pt.extra_photo_paths ?? []).length > 0;

  // influ ต้องมีลิงก์อย่างน้อย 1 · model ขอให้มีอย่างใดอย่างหนึ่ง
  // (รูป/ลิงก์/คลิป) ก็บันทึกได้
  if (!isModel && posts.length === 0) {
    redirect(
      `/submit/${token}?error=${encodeURIComponent("กรุณาใส่ลิงก์โพสต์อย่างน้อย 1 ช่องทางค่ะ")}${fromAdminQS}`,
    );
  }
  if (isModel && links.length === 0 && !introVideo && !hasPhotos && !note) {
    redirect(
      `/submit/${token}?error=${encodeURIComponent("กรุณาใส่รูป ลิงก์ผลงาน หรือคลิปแนะนำตัว อย่างน้อย 1 อย่าง")}${fromAdminQS}`,
    );
  }

  const { error } = await supabase
    .from("project_talents")
    .update({
      submission_posts: posts,
      // เก็บ URL ลงช่องเดิมด้วย เพื่อให้หน้าที่ยังอ่าน submission_links ทำงานได้
      submission_links: posts.length > 0 ? posts.map((p) => p.url) : links,
      submission_note: note,
      intro_video_url: introVideo,
      submitted_at: new Date().toISOString(),
    })
    .eq("id", pt.id);
  if (error) throw new Error(error.message);
  await recordPostStats(pt.id, posts); // ยอดของวันนี้ ไว้วาดกราฟรายวัน

  // งาน model: sync ผลงาน/คลิปเข้า record ของ talent ด้วย (เก็บถาวรในระบบ
  // เห็นในหน้า talent หลังบ้าน) — อัพเดตเฉพาะค่าที่ส่งมา ไม่ล้างของเดิม
  if (isModel && (links.length > 0 || introVideo)) {
    const talentUpdate: Record<string, unknown> = {};
    if (links.length > 0) talentUpdate.portfolio_links = links;
    if (introVideo) talentUpdate.intro_video_url = introVideo;
    await supabase.from("talents").update(talentUpdate).eq("id", pt.talent_id);
    revalidatePath(`/admin/talents/${pt.talent_id}`);
  }

  revalidatePath(`/admin/projects/${pt.project_id}`);
  revalidatePath(`/admin/projects/${pt.project_id}/campaign`);
  // คงโหมด "แอดมินกรอกแทน" ไว้หลัง save เพื่อให้ยังเห็นปุ่มกลับหลังบ้าน
  redirect(`/submit/${token}?saved=1${fromAdminQS}`);
}

// Influencer ส่งดราฟต์ให้ตรวจก่อนโพสต์จริง — auth ด้วย submit token ใบเดียวกัน
export async function saveDraft(formData: FormData) {
  const token = String(formData.get("token"));
  const verified = await verifySubmitToken(token);
  if (!verified) redirect("/submit/expired");
  const from = formData.get("from") === "admin" ? "&from=admin" : "";
  const fail = (msg: string): never =>
    redirect(`/submit/${token}?error=${encodeURIComponent(msg)}${from}`);

  const raw = String(formData.get("draft_url") ?? "").trim();
  let url = "";
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).href;
  } catch {
    // ปล่อยว่าง → แจ้งด้านล่าง
  }
  if (!raw || !url.includes(".") || url.length > 2000)
    fail("กรุณาใส่ลิงก์ดราฟต์ให้ถูกต้องค่ะ");

  const { data: pt } = await supabase
    .from("project_talents")
    .select("id, project_id")
    .eq("id", verified.projectTalentId)
    .maybeSingle();
  if (!pt) redirect("/submit/expired");

  const { data: work } = await supabase
    .from("campaign_work")
    .select("draft_approved_at")
    .eq("project_talent_id", pt.id)
    .maybeSingle();
  if (work?.draft_approved_at) fail("ดราฟต์ผ่านแล้ว โพสต์ได้เลยค่ะ");

  const now = new Date().toISOString();
  const { error } = await supabase.from("campaign_work").upsert({
    project_talent_id: pt.id,
    draft_url: url,
    draft_sent_at: now,
    draft_note: null,
    updated_at: now,
  });
  if (error) {
    if (!isMissingTable(error)) console.error("saveDraft", error.message);
    fail("บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้งค่ะ");
  }
  revalidatePath(`/admin/projects/${pt.project_id}/campaign`);
  redirect(`/submit/${token}?draft=1${from}`);
}

// แอดมินกด "ขอส่งงานทาง LINE" — push Flex พร้อมปุ่มเปิดฟอร์มส่งงาน
export async function requestSubmissionViaLine(formData: FormData) {
  await requireAdmin();
  const ptId = String(formData.get("pt_id"));
  const submitUrl = String(formData.get("submit_url"));

  const { data: pt } = await supabase
    .from("project_talents")
    .select("id, project_id, talent:talents(line_user_id), project:projects(name, project_type)")
    .eq("id", ptId)
    .maybeSingle();
  if (!pt) throw new Error("ไม่พบแถวนี้");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const talent = pt.talent as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const project = pt.project as any;
  if (!talent?.line_user_id) {
    throw new Error("talent คนนี้ยังไม่ได้ผูก LINE — ใช้ปุ่มคัดลอกลิงก์แทน");
  }
  // กัน URL แปลกปลอม: ต้องเป็นลิงก์ /submit/ ของโดเมนเราเท่านั้น
  if (!submitUrl.startsWith(`${BASE_URL}/submit/`)) {
    throw new Error("ลิงก์ส่งงานไม่ถูกต้อง");
  }

  const isModel = project.project_type === "model";
  const subtitle = isModel
    ? "ขอข้อมูลเพิ่มเพื่อเสนอลูกค้า 📸"
    : "ถึงเวลาส่งผลงานแล้ว 📤";
  const description = isModel
    ? "รบกวนส่ง รูปเพิ่ม 3 รูป, ลิงก์ผลงานที่เคยทำ และคลิปแนะนำตัว เพื่อทีมงานเสนอลูกค้าค่ะ"
    : "แนบลิงก์โพสต์ผลงานของคุณ (สูงสุด 5 ลิงก์) เพื่อทีมงานจะรวบรวมส่งรายงานให้ลูกค้าค่ะ";
  const buttonLabel = isModel ? "ส่งข้อมูล Casting 📸" : "ส่งลิงก์ผลงาน 📤";

  const flex = {
    type: "flex",
    altText: `📤 ${subtitle} — ${project.name}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#0d1b2a",
        paddingAll: "16px",
        contents: [
          { type: "text", text: "GAMDANG AGENCY", color: "#ffffff", weight: "bold", size: "sm" },
          { type: "text", text: subtitle, color: "#9fb3c8", size: "xs", margin: "sm" },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        contents: [
          { type: "text", text: project.name, weight: "bold", size: "lg", wrap: true, color: "#1D4ED8" },
          {
            type: "text",
            text: description,
            size: "sm",
            color: "#555555",
            wrap: true,
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        contents: [
          {
            type: "box",
            layout: "vertical",
            cornerRadius: "28px",
            paddingAll: "12px",
            background: {
              type: "linearGradient",
              angle: "90deg",
              startColor: "#1D4ED8",
              endColor: "#B82233",
            },
            action: { type: "uri", label: buttonLabel.slice(0, 20), uri: submitUrl },
            contents: [
              {
                type: "text",
                text: buttonLabel,
                color: "#ffffff",
                align: "center",
                weight: "bold",
                size: "md",
              },
            ],
          },
        ],
      },
    },
  };
  let fail: LineFailReason | null = null;
  try {
    await pushLineMessage(talent.line_user_id, [flex]);
  } catch (e) {
    console.error("requestSubmissionViaLine failed", e);
    fail = classifyLineError(e);
  }
  revalidatePath(`/admin/projects/${pt.project_id}`);
  if (fail) redirect(`/admin/projects/${pt.project_id}?linefail=${fail}`);
}
