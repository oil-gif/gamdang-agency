import type { Metadata } from "next";
import { PostLinksForm } from "@/components/talent/PostLinksForm";
import {
  parseSubmissionPosts,
  postsFromLegacyLinks,
} from "@/lib/social-posts";
import { DraftForm } from "@/components/talent/DraftForm";
import { saveSubmission } from "@/actions/submission";
import { needsDraft } from "@/lib/campaign";
import { getWorks } from "@/lib/campaign-data";
import { CastingPhotoUploader } from "@/components/talent/CastingPhotoUploader";
import { verifySubmitToken } from "@/lib/auth/talent-session";
import { supabase } from "@/lib/supabase/server";
import { formatThaiDate, formatThaiDateTime } from "@/lib/datetime";

export const metadata: Metadata = {
  title: "ส่งข้อมูล/ผลงาน — GAMDANG AGENCY",
  robots: { index: false, follow: false },
};

const MAX_LINKS = 5;

function Shell({
  subtitle,
  children,
}: {
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-[#1D4ED8] to-[#B82233] px-6 py-5 text-white">
          <p className="text-sm font-extrabold tracking-widest">GAMDANG AGENCY</p>
          <p className="mt-0.5 text-xs text-white/75">{subtitle}</p>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default async function SubmitWorkPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string; saved?: string; from?: string; draft?: string }>;
}) {
  const { token } = await params;
  const { error, saved, from, draft } = await searchParams;
  const fromAdmin = from === "admin";
  const verified = await verifySubmitToken(token);

  if (!verified) {
    return (
      <Shell subtitle="ส่งข้อมูล/ผลงาน">
        <h1 className="text-lg font-bold text-neutral-800">
          ลิงก์หมดอายุหรือไม่ถูกต้อง
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          กรุณาติดต่อทีมงาน GAMDANG AGENCY เพื่อขอลิงก์ใหม่ค่ะ
        </p>
      </Shell>
    );
  }

  const { data: pt } = await supabase
    .from("project_talents")
    .select(
      // ใช้ * แทนการไล่ชื่อ column — ถ้า deploy ก่อนรัน migration แล้วชื่อ column
      // ใหม่ยังไม่มี query จะ error ทั้งก้อนจนหน้าขึ้น "ไม่พบงานนี้แล้ว"
      "*, talent:talents(nickname_th, nickname_en, portfolio_links, intro_video_url), project:projects(name, client_name, project_type)",
    )
    .eq("id", verified.projectTalentId)
    .maybeSingle();

  if (!pt) {
    return (
      <Shell subtitle="ส่งข้อมูล/ผลงาน">
        <h1 className="text-lg font-bold text-neutral-800">ไม่พบงานนี้แล้ว</h1>
        <p className="mt-2 text-sm text-neutral-500">
          กรุณาติดต่อทีมงาน GAMDANG AGENCY ค่ะ
        </p>
      </Shell>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const talent = pt.talent as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const project = pt.project as any;
  const isModel = project.project_type === "model";
  const name = talent?.nickname_en || talent?.nickname_th || "";
  // ⚠️ งาน Influencer ห้ามเอา portfolio_links (ผลงานเก่าในโปรไฟล์) มาเติม —
  // คนละเรื่องกับ "โพสต์ที่ทำให้แคมเปญนี้" ของเดิมเติมให้แล้วปนกันจนแยกไม่ออก
  // ว่าอันไหนคืองานจริง (พี่เจ้าของแจ้ง 2026-08-24) · งาน Model ยังเติมเหมือนเดิม
  // เพราะรายงานโชว์ "ผลงานที่ผ่านมา" อยู่แล้ว
  const existing: string[] = isModel
    ? (pt.submission_links ?? []).length > 0
      ? pt.submission_links
      : (talent?.portfolio_links ?? [])
    : (pt.submission_links ?? []);

  // โพสต์แยกช่องทางของงาน influencer (migration 024) — ของเก่าที่เก็บเป็น
  // URL ลอยๆ แปลงให้อัตโนมัติ จะได้แก้ต่อได้ไม่ต้องพิมพ์ใหม่
  const existingPosts =
    parseSubmissionPosts(pt.submission_posts).length > 0
      ? parseSubmissionPosts(pt.submission_posts)
      : postsFromLegacyLinks(pt.submission_links);
  // งานที่ต้องส่งดราฟต์ก่อน (แอดมินตั้งวันส่งดราฟต์ไว้) — ยังไม่ผ่าน = โชว์แค่ช่องดราฟต์
  const work = isModel ? null : ((await getWorks([pt.id])).works.get(pt.id) ?? null);
  const inDraft =
    !!work && needsDraft(work) && !work.draft_approved_at && existingPosts.length === 0;
  const existingIntro: string =
    pt.intro_video_url || talent?.intro_video_url || "";
  const extraPhotos: string[] = pt.extra_photo_paths ?? [];

  const postForm = (
    <form action={saveSubmission} className="mt-5 space-y-3">
      <input type="hidden" name="token" value={token} />
      {fromAdmin && <input type="hidden" name="from" value="admin" />}

      {isModel && (
        <div className="space-y-1">
          <label
            htmlFor="intro_video"
            className="text-xs font-medium text-neutral-500"
          >
            ลิงก์คลิปแนะนำตัว (TikTok / YouTube / Google Drive)
          </label>
          <input
            id="intro_video"
            name="intro_video"
            type="url"
            inputMode="url"
            placeholder="https://..."
            defaultValue={existingIntro}
            className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
          />
        </div>
      )}

      {!isModel && <PostLinksForm initial={existingPosts} />}

      {isModel &&
        Array.from({ length: MAX_LINKS }).map((_, i) => (
        <div key={i} className="space-y-1">
          <label
            htmlFor={`link_${i}`}
            className="text-xs font-medium text-neutral-500"
          >
            {isModel ? "ลิงก์ผลงานที่เคยทำ" : "ลิงก์ผลงานที่"} {i + 1}
            {isModel ? " (ถ้ามี)" : i === 0 ? " *" : " (ถ้ามี)"}
          </label>
          <input
            id={`link_${i}`}
            name={`link_${i}`}
            type="url"
            inputMode="url"
            placeholder="https://..."
            defaultValue={existing[i] ?? ""}
            required={!isModel && i === 0 && existing.length === 0}
            className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
          />
        </div>
        ))}
      <div className="space-y-1">
        <label htmlFor="note" className="text-xs font-medium text-neutral-500">
          โน้ตถึงทีมงาน (ถ้ามี)
        </label>
        <textarea
          id="note"
          name="note"
          rows={2}
          defaultValue={pt.submission_note ?? ""}
          className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
        />
      </div>
      <button
        type="submit"
        className="h-12 w-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] font-semibold text-white shadow-sm transition hover:opacity-95"
      >
        {isModel ? "บันทึกข้อมูล Casting 📤" : "บันทึกผลงาน 📤"}
      </button>
    </form>
  );

  return (
    <Shell
      subtitle={
        isModel ? "ส่งข้อมูล Casting (Model Profile)" : "ส่งลิงก์ผลงาน (Work Submission)"
      }
    >
      {/* แอดมินเปิดจากปุ่ม "กรอกแทน" — มีทางกลับหลังบ้าน */}
      {fromAdmin && (
        <a
          href={`/admin/projects/${pt.project_id}`}
          className="mb-3 block rounded-lg bg-[#1D4ED8]/5 px-3 py-2 text-sm font-medium text-[#1D4ED8] hover:bg-[#1D4ED8]/10"
        >
          ← กลับหน้าโปรเจกต์ (โหมดแอดมินกรอกแทน)
        </a>
      )}
      <p className="text-sm text-neutral-500">สวัสดีค่ะ คุณ{name} 👋</p>
      <h1 className="mt-1 text-xl font-bold text-[#1D4ED8]">{project.name}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {isModel
          ? "รบกวนส่งข้อมูลเพิ่มเติมเพื่อเสนอลูกค้าค่ะ: รูปเพิ่ม 3 รูป, ลิงก์ผลงานที่เคยทำ และคลิปแนะนำตัว"
          : inDraft
            ? "ส่งดราฟต์ให้ทีมงานตรวจก่อนนะคะ ผ่านแล้วค่อยโพสต์จริงค่ะ"
            : "แนบลิงก์โพสต์ที่ลงให้งานนี้ แยกตามช่องทางค่ะ — ใส่ยอดด้วยก็ดี แต่ไม่ใส่ก็ได้ ทีมงานจะเติมให้เองค่ะ 🙏"}
      </p>

      {saved && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-700">
          ✓ บันทึกเรียบร้อยแล้ว ขอบคุณค่ะ 🙌
          (แก้ไขและกดบันทึกซ้ำได้จนกว่าลิงก์จะหมดอายุ)
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm text-rose-700">
          {error}
        </div>
      )}

      {isModel && (
        <div className="mt-5">
          <p className="mb-1.5 text-xs font-medium text-neutral-500">
            รูปเพิ่มเติม 3 รูป * (อัพโหลดแล้วบันทึกอัตโนมัติ)
          </p>
          <CastingPhotoUploader token={token} photos={extraPhotos} />
        </div>
      )}

      {work && inDraft && (
        <DraftForm token={token} work={work} fromAdmin={fromAdmin} justSent={draft === "1"} />
      )}
      {work?.draft_approved_at && existingPosts.length === 0 && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          ✓ ดราฟต์ผ่านแล้ว โพสต์ได้เลยค่ะ
          {work.post_due && ` ภายใน ${formatThaiDate(work.post_due)}`}
        </p>
      )}

      {inDraft ? (
        <details className="mt-5 border-t border-neutral-200 pt-4">
          <summary className="cursor-pointer text-sm font-medium text-neutral-600">
            โพสต์ไปแล้ว? ส่งลิงก์โพสต์ที่นี่
          </summary>
          {postForm}
        </details>
      ) : (
        postForm
      )}

      {pt.submitted_at && (
        <p className="mt-3 text-center text-xs text-neutral-400">
          ส่งล่าสุดเมื่อ{" "}
          {formatThaiDateTime(pt.submitted_at)}
        </p>
      )}
    </Shell>
  );
}
