import Link from "next/link";
import { redirect } from "next/navigation";
import { saveCampaignSetup } from "@/actions/campaign";
import { CampaignSetupForm } from "@/components/admin/CampaignSetupForm";
import { CampaignTracker, type TrackerRow } from "@/components/admin/CampaignTracker";
import { CollapsibleSection } from "@/components/admin/CollapsibleSection";
import { GuestTab } from "@/components/admin/GuestTab";
import { Button } from "@/components/ui/button";
import { createSubmitToken } from "@/lib/auth/talent-session";
import { emptyWork, readCampaignPosts } from "@/lib/campaign";
import { getWorks } from "@/lib/campaign-data";
import { todayTH } from "@/lib/datetime";
import { getGuestData } from "@/lib/guests";
import { getProject, getProjectTalents } from "@/lib/project-data";
import { SITE_URL } from "@/lib/site";
import { requireAdmin } from "@/lib/supabase/auth-server";

// ติดตามงาน Influencer ทีละคน: ดราฟต์ → อนุมัติ → โพสต์ → เก็บยอด
export default async function CampaignPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const [project, all, guest] = await Promise.all([
    getProject(id),
    getProjectTalents(id),
    getGuestData(id),
  ]);
  if (project.project_type !== "influencer") redirect(`/admin/projects/${id}`);

  // คนที่ทำงานนี้จริง = รับงานแล้ว หรือส่งโพสต์มาแล้ว · ที่เหลือยังอยู่ขั้นเสนอชื่อ
  const team = all.filter(
    (pt) => pt.talent_response === "accepted" || readCampaignPosts(pt).length > 0,
  );
  const [{ works, ready }, tokens] = await Promise.all([
    getWorks(team.map((pt) => pt.id)),
    Promise.all(team.map((pt) => createSubmitToken(pt.id))),
  ]);
  const rows: TrackerRow[] = team.map((pt, i) => ({
    id: pt.id,
    name: pt.talent.nickname_en || pt.talent.nickname_th || pt.talent.code,
    photo: pt.gallery_paths[0] ?? pt.compcard_path ?? null,
    posts: readCampaignPosts(pt),
    work: works.get(pt.id) ?? emptyWork(pt.id),
    submitUrl: `${SITE_URL}/submit/${tokens[i]}`,
  }));
  // งานที่ไม่ได้ดึงคนจากระบบเลย เปิดมาที่แท็บคนนอกระบบให้ทันที
  const tab = sp.tab ?? (team.length === 0 && (all.length === 0 || guest.form) ? "guest" : "team");
  const setupDone = rows.some((r) => r.work.fee != null || r.work.post_due != null);

  return (
    <div className="space-y-5">
      <Link
        href={`/admin/projects/${id}`}
        className="inline-block text-sm font-medium text-[#1D4ED8] hover:underline"
      >
        ← กลับหน้าโปรเจกต์
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-neutral-500">ติดตามงาน Influencer</p>
          <h1 className="text-2xl font-bold text-neutral-800">{project.name}</h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/projects/${id}/report`}>ดู Report</Link>
        </Button>
      </div>

      <nav className="flex gap-1 border-b border-neutral-200">
        {[
          { key: "team", label: "คนในระบบ", count: team.length },
          { key: "guest", label: "คนนอกระบบ", count: guest.guests.length },
        ].map((t) => (
          <Link
            key={t.key}
            href={`/admin/projects/${id}/campaign?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
              tab === t.key
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {t.label} ({t.count})
          </Link>
        ))}
      </nav>

      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">
          บันทึกแล้ว
        </p>
      )}
      {sp.yt && (
        <p className="rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">
          อัปเดตยอด YouTube แล้ว {sp.yt} โพสต์
          {Number(sp.ytfail) > 0 && ` · ดึงไม่ได้ ${sp.ytfail} โพสต์ (คลิปถูกลบหรือตั้งส่วนตัว)`}
        </p>
      )}
      {(sp.error || !ready) && (
        <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900">
          {sp.error ?? "ยังไม่ได้เปิดใช้ฐานข้อมูลส่วนนี้ (migration 033) บันทึกราคาและดราฟต์ยังไม่ได้"}
        </p>
      )}

      {tab === "guest" ? (
        guest.ready ? (
          <GuestTab
            projectId={id}
            projectName={project.name}
            siteUrl={SITE_URL}
            form={guest.form}
            guests={guest.guests}
          />
        ) : (
          <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900">
            ยังไม่ได้เปิดใช้ฐานข้อมูลส่วนนี้ (migration 034)
          </p>
        )
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-10 text-center text-neutral-600">
          <p>ยังไม่มีคนรับงานนี้</p>
          <p className="mt-1 text-sm text-neutral-500">
            เมื่อน้องกดรับงาน หรือแอดมินกด &quot;บันทึกว่ารับงาน&quot; ชื่อจะขึ้นที่นี่
          </p>
        </div>
      ) : (
        <>
          <CampaignTracker
            projectId={id}
            projectName={project.name}
            rows={rows}
            today={todayTH()}
          />
          <CollapsibleSection icon="💰" title="ราคาและกำหนดส่ง" defaultOpen={!setupDone}>
            <CampaignSetupForm
              // บันทึกแล้วโหลดค่าใหม่จากฐานข้อมูล ไม่ค้างค่าที่พิมพ์ไว้
              key={rows.map((r) => JSON.stringify([r.id, r.work.fee, r.work.client_price, r.work.draft_due, r.work.post_due])).join()}
              action={saveCampaignSetup.bind(null, id)}
              rows={rows.map((r) => ({
                id: r.id,
                name: r.name,
                fee: r.work.fee,
                price: r.work.client_price,
                draft: r.work.draft_due,
                post: r.work.post_due,
              }))}
            />
          </CollapsibleSection>
        </>
      )}
      {tab === "team" && all.length > team.length && (
        <p className="text-sm text-neutral-500">
          ยังไม่ได้รับงาน {all.length - team.length} คน{" "}
          <Link href={`/admin/projects/${id}#talents`} className="text-[#1D4ED8] underline">
            ดูในหน้าโปรเจกต์
          </Link>
        </p>
      )}
    </div>
  );
}
