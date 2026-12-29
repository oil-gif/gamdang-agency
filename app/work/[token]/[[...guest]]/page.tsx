import type { Metadata } from "next";
import { CopyButton } from "@/components/admin/CopyButton";
import { GuestWorkForm } from "@/components/talent/GuestWorkForm";
import { SubmitShell } from "@/components/talent/SubmitShell";
import { getGuest, getGuestFormByToken } from "@/lib/guests";
import { SITE_URL } from "@/lib/site";
import { isAdminAuthed } from "@/lib/supabase/auth-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ส่งงาน — GAMDANG AGENCY",
  robots: { index: false, follow: false },
};

/** ชวนคนที่ทำงานแล้วสมัครเข้าระบบ · เปิดแท็บใหม่ ที่กรอกค้างไว้จะได้ไม่หาย */
function JoinUs() {
  return (
    <div className="mt-5 rounded-xl bg-[#1D4ED8]/5 px-4 py-4 text-center">
      <p className="text-sm font-semibold text-neutral-800">อยากรับงานรีวิวเพิ่มไหมคะ?</p>
      <a
        href="/apply"
        target="_blank"
        rel="noopener"
        className="mt-2 inline-block rounded-full border border-[#1D4ED8] bg-white px-5 py-2.5 text-sm font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white"
      >
        สมัครเป็น Influencer กับเรา
      </a>
    </div>
  );
}

// คนที่ไม่มีโปรไฟล์ในระบบส่งงานเอง: /work/[token] = ส่งใหม่ · /work/[token]/[id] = แก้ของตัวเอง
export default async function GuestWorkPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string; guest?: string[] }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { token, guest: path } = await params;
  const { saved } = await searchParams;
  const form = await getGuestFormByToken(token);
  const guest = form && path?.[0] ? await getGuest(form.project_id, path[0]) : null;

  if (!form || form.project.project_type !== "influencer" || (path && !guest))
    return (
      <SubmitShell subtitle="ส่งลิงก์ผลงาน (Work Submission)">
        <h1 className="text-lg font-bold text-neutral-800">ไม่พบลิงก์นี้</h1>
        <p className="mt-2 text-sm text-neutral-600">กรุณาติดต่อทีมงานเพื่อขอลิงก์ใหม่ค่ะ</p>
      </SubmitShell>
    );

  const open = form.is_open || (await isAdminAuthed());
  return (
    <SubmitShell subtitle="ส่งลิงก์ผลงาน (Work Submission)">
      <h1 className="text-lg leading-snug font-bold text-balance text-[#1D4ED8]">
        {form.project.name}
      </h1>
      {form.fee != null && form.fee > 0 && (
        <p className="mt-1 text-sm text-neutral-700">
          ค่ารีวิว <b>{form.fee.toLocaleString("en-US")} บาท</b>
        </p>
      )}
      {guest && saved && (
        <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <b>✓ ส่งงานแล้ว ขอบคุณค่ะ</b>
          <p className="mt-0.5 mb-2">เก็บลิงก์ของคุณไว้ กลับมาแก้หรือเพิ่มยอดได้ค่ะ</p>
          <CopyButton text={`${SITE_URL}/work/${token}/${guest.id}`} label="คัดลอกลิงก์ของฉัน" />
        </div>
      )}
      {/* ส่งงานเสร็จแล้วค่อยชวนให้เห็นชัดๆ ก่อนส่งวางไว้ล่างสุด ไม่ให้แย่งความสนใจ */}
      {saved && <JoinUs />}
      {open ? (
        <GuestWorkForm
          key={guest?.id ?? "new"}
          token={token}
          guest={guest && { id: guest.id, name: guest.name, posts: guest.posts }}
        />
      ) : (
        <p className="mt-4 rounded-xl bg-neutral-100 px-4 py-3 text-sm text-neutral-700">
          งานนี้ปิดรับแล้วค่ะ ติดต่อทีมงานได้เลยนะคะ
        </p>
      )}
      {!saved && <JoinUs />}
    </SubmitShell>
  );
}
