import { refreshCampaignStats, setCampaignStep } from "@/actions/campaign";
import { CopyButton } from "@/components/admin/CopyButton";
import { PlatformTag } from "@/components/report/PlatformTag";
import { Button } from "@/components/ui/button";
import {
  moneyTotals,
  needsDraft,
  STAGES,
  stageOf,
  statusOf,
  type CampaignWork,
  type StageKey,
} from "@/lib/campaign";
import { formatThaiDate } from "@/lib/datetime";
import { formatCount, sumEngagement, type SubmissionPost } from "@/lib/social-posts";
import { getPhotoProxyUrl } from "@/lib/storage";

export type TrackerRow = {
  id: string;
  name: string;
  photo: string | null;
  posts: SubmissionPost[];
  work: CampaignWork;
  submitUrl: string;
};

const TONE = {
  late: "bg-rose-100 text-rose-800",
  todo: "bg-amber-100 text-amber-900",
  wait: "bg-blue-50 text-blue-800",
  done: "bg-emerald-100 text-emerald-800",
};
const RANK = { late: 0, todo: 1, wait: 2, done: 3 };

function Step({
  row,
  projectId,
  step,
  label,
  primary,
}: {
  row: TrackerRow;
  projectId: string;
  step: string;
  label: string;
  primary?: boolean;
}) {
  return (
    <form action={setCampaignStep}>
      <input type="hidden" name="pt_id" value={row.id} />
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="step" value={step} />
      <Button type="submit" size="sm" variant={primary ? "default" : "outline"}>
        {label}
      </Button>
    </form>
  );
}

function Actions({
  row,
  stage,
  projectId,
  projectName,
}: {
  row: TrackerRow;
  stage: StageKey;
  projectId: string;
  projectName: string;
}) {
  const w = row.work;
  const by = (d: string | null) => (d ? ` ภายใน ${formatThaiDate(d)}` : "");
  const askPost = `สวัสดีค่ะ คุณ${row.name} 😊\nงาน: ${projectName}\nโพสต์ได้เลยค่ะ${by(w.post_due)} โพสต์แล้วรบกวนส่งลิงก์ที่นี่นะคะ\n${row.submitUrl}`;
  if (stage === "accepted" && needsDraft(w))
    return (
      <CopyButton
        label={w.draft_note ? "คัดลอกขอแก้ดราฟต์" : "คัดลอกขอดราฟต์"}
        text={`สวัสดีค่ะ คุณ${row.name} 😊\nงาน: ${projectName}\n${
          w.draft_note
            ? `รบกวนแก้ดราฟต์ค่ะ: ${w.draft_note}\nแก้แล้วส่งที่นี่นะคะ`
            : `รบกวนส่งดราฟต์ให้ตรวจก่อนโพสต์${by(w.draft_due)} ที่นี่นะคะ`
        }\n${row.submitUrl}`}
      />
    );
  if (stage === "accepted") return <CopyButton label="คัดลอกขอลิงก์โพสต์" text={askPost} />;
  if (stage === "draft")
    return (
      <>
        <Button asChild size="sm" variant="outline">
          <a href={w.draft_url ?? "#"} target="_blank" rel="noopener noreferrer">
            เปิดดราฟต์
          </a>
        </Button>
        <CopyButton
          label="คัดลอกส่งลูกค้า"
          text={`ดราฟต์ของ ${row.name} สำหรับงาน ${projectName}\n${w.draft_url}\nรบกวนตรวจแล้วแจ้งกลับด้วยนะคะ`}
        />
        <Step row={row} projectId={projectId} step="approve" label="อนุมัติ" primary />
        <details className="w-full md:text-right">
          <summary className="cursor-pointer text-xs font-medium text-neutral-600 hover:text-[#B82233]">
            ขอแก้
          </summary>
          <form action={setCampaignStep} className="mt-1.5 flex gap-1.5">
            <input type="hidden" name="pt_id" value={row.id} />
            <input type="hidden" name="project_id" value={projectId} />
            <input type="hidden" name="step" value="revise" />
            <input
              name="note"
              required
              maxLength={1000}
              aria-label="ให้แก้ตรงไหน"
              placeholder="ให้แก้ตรงไหน"
              className="h-8 min-w-0 flex-1 rounded-md border border-neutral-300 px-2 text-sm"
            />
            <Button type="submit" size="sm" variant="outline">
              บันทึก
            </Button>
          </form>
        </details>
      </>
    );
  if (stage === "approved")
    return (
      <>
        <CopyButton label="คัดลอกขอลิงก์โพสต์" text={askPost} />
        <Step row={row} projectId={projectId} step="unapprove" label="ยกเลิกอนุมัติ" />
      </>
    );
  return (
    <>
      <Button asChild size="sm" variant="outline">
        <a href={`${row.submitUrl}?from=admin`} target="_blank" rel="noopener noreferrer">
          กรอกยอด
        </a>
      </Button>
      {stage === "posted" ? (
        <Step row={row} projectId={projectId} step="final" label="ปิดยอด" primary />
      ) : (
        <Step row={row} projectId={projectId} step="reopen" label="เปิดยอดใหม่" />
      )}
    </>
  );
}

/** ใครอยู่ขั้นไหน ต้องทำอะไรต่อ — หลังบ้านเท่านั้น (มีค่าตัว) */
export function CampaignTracker({
  projectId,
  projectName,
  rows,
  today,
}: {
  projectId: string;
  projectName: string;
  rows: TrackerRow[];
  today: string;
}) {
  const items = rows
    .map((row) => ({
      row,
      stage: stageOf(row.work, row.posts),
      status: statusOf(row.work, row.posts, today),
    }))
    .sort((a, b) => RANK[a.status.tone] - RANK[b.status.tone]);
  const anyDraft = rows.some((r) => needsDraft(r.work));
  const money = moneyTotals(rows.map((r) => r.work));
  const hasYoutube = rows.some((r) => r.posts.some((p) => p.platform === "youtube"));
  const stages = STAGES.filter((s) => anyDraft || (s.key !== "draft" && s.key !== "approved"));
  const baht = (n: number) => `฿${n.toLocaleString("en-US")}`;

  return (
    <div className="space-y-4">
      <dl
        className={`grid grid-cols-2 gap-2 ${stages.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-3"}`}
      >
        {stages.map((s) => (
          <div key={s.key} className="rounded-xl border bg-white px-4 py-3">
            <dt className="text-xs text-neutral-600">{s.label}</dt>
            <dd className="text-xl font-bold text-neutral-900 tabular-nums">
              {items.filter((x) => x.stage === s.key).length} คน
            </dd>
          </div>
        ))}
      </dl>

      <section className="overflow-hidden rounded-xl border bg-white">
        <ul className="divide-y divide-neutral-100">
          {items.map(({ row, stage, status }) => {
            const steps = STAGES.filter(
              (s) => needsDraft(row.work) || (s.key !== "draft" && s.key !== "approved"),
            );
            const at = steps.findIndex((s) => s.key === stage);
            const sum = sumEngagement(row.posts);
            return (
              <li
                key={row.id}
                className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,2fr)] md:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="size-11 shrink-0 overflow-hidden rounded-full bg-neutral-200">
                    {row.photo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getPhotoProxyUrl(row.photo, 320)}
                        alt=""
                        className="size-full object-cover object-top"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate text-neutral-900">{row.name}</b>
                    <span className="flex flex-wrap gap-1.5">
                      {[...new Set(row.posts.map((p) => p.platform))].map((p) => (
                        <PlatformTag key={p} platform={p} size={16} showLabel={false} />
                      ))}
                    </span>
                  </span>
                </div>
                <div>
                  <span className="flex gap-1" aria-hidden>
                    {steps.map((s, i) => (
                      <i
                        key={s.key}
                        className={`h-1.5 w-6 rounded-full ${i <= at ? "bg-[#1D4ED8]" : "bg-neutral-200"}`}
                      />
                    ))}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-neutral-600">{steps[at].label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[status.tone]}`}
                    >
                      {status.text}
                    </span>
                  </span>
                </div>
                <div className="text-sm text-neutral-600 tabular-nums">
                  {row.posts.length > 0 ? (
                    <>
                      <b className="text-neutral-900">
                        {sum.views > 0 ? formatCount(sum.views) : "–"}
                      </b>{" "}
                      วิว
                    </>
                  ) : null}
                  {(row.work.fee != null || row.work.client_price != null) && (
                    <span className="block text-xs">
                      ค่าตัว {row.work.fee == null ? "–" : baht(row.work.fee)} · ลูกค้า{" "}
                      {row.work.client_price == null ? "–" : baht(row.work.client_price)}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                  <Actions
                    row={row}
                    stage={stage}
                    projectId={projectId}
                    projectName={projectName}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-neutral-50 px-4 py-3 text-sm">
          <span className="text-neutral-600 tabular-nums">
            ค่าตัวรวม <b className="text-neutral-900">{baht(money.fee)}</b> · ราคาลูกค้ารวม{" "}
            <b className="text-neutral-900">{baht(money.price)}</b> ·{" "}
            {money.missing > 0 ? (
              `ยังใส่ราคาไม่ครบ ${money.missing} คน`
            ) : (
              <>
                ส่วนต่าง{" "}
                <b className={money.price >= money.fee ? "text-emerald-700" : "text-rose-700"}>
                  {baht(money.price - money.fee)}
                </b>
              </>
            )}
          </span>
          {hasYoutube && (
            <form action={refreshCampaignStats}>
              <input type="hidden" name="project_id" value={projectId} />
              <Button type="submit" size="sm" variant="outline">
                ดึงยอด YouTube ล่าสุด
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
