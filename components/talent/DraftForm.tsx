import { saveDraft } from "@/actions/submission";
import type { CampaignWork } from "@/lib/campaign";
import { formatThaiDate } from "@/lib/datetime";

// ช่องส่งดราฟต์ของ Influencer (/submit/[token])
// ⚠️ work มีค่าตัว — คอมโพเนนต์นี้ต้องเป็น server component เท่านั้น
export function DraftForm({
  token,
  work,
  fromAdmin,
  justSent,
}: {
  token: string;
  work: CampaignWork;
  fromAdmin: boolean;
  justSent: boolean;
}) {
  return (
    <form action={saveDraft} className="mt-5 space-y-3">
      <input type="hidden" name="token" value={token} />
      {fromAdmin && <input type="hidden" name="from" value="admin" />}
      {work.draft_note && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <b>รบกวนแก้ดราฟต์ค่ะ</b>
          <p className="mt-0.5 whitespace-pre-wrap">{work.draft_note}</p>
        </div>
      )}
      {work.draft_url && (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {justSent ? "✓ ส่งดราฟต์แล้ว ขอบคุณค่ะ " : "✓ ได้รับดราฟต์แล้ว "}
          กำลังรอตรวจ ส่งลิงก์ใหม่แทนอันเดิมได้ค่ะ
        </p>
      )}
      <div className="space-y-1">
        <label htmlFor="draft_url" className="text-sm font-medium text-neutral-700">
          ลิงก์ดราฟต์
          {work.draft_due && (
            <span className="font-normal text-neutral-500">
              {" "}
              (ส่งภายใน {formatThaiDate(work.draft_due)})
            </span>
          )}
        </label>
        <input
          id="draft_url"
          name="draft_url"
          type="text"
          inputMode="url"
          required
          defaultValue={work.draft_url ?? ""}
          placeholder="ลิงก์ Google Drive หรือคลิปที่ตั้งส่วนตัว"
          className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
        />
        <p className="text-xs text-neutral-500">เปิดสิทธิ์ให้คนที่มีลิงก์ดูได้ด้วยนะคะ</p>
      </div>
      <button
        type="submit"
        className="h-12 w-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] font-semibold text-white"
      >
        {work.draft_url ? "ส่งดราฟต์ใหม่" : "ส่งดราฟต์"}
      </button>
    </form>
  );
}
