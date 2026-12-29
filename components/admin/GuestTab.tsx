import { refreshCampaignStats } from "@/actions/campaign";
import { deleteGuest, saveGuestForm, setGuestFormOpen, setGuestPaid } from "@/actions/guests";
import { CopyButton } from "@/components/admin/CopyButton";
import { PlatformTag } from "@/components/report/PlatformTag";
import { Button } from "@/components/ui/button";
import { formatThaiDate } from "@/lib/datetime";
import type { Guest, GuestForm } from "@/lib/guests";
import { formatCount, platformLabel, sumEngagement } from "@/lib/social-posts";

const baht = (n: number) => `฿${n.toLocaleString("en-US")}`;
const input =
  "mt-0.5 h-9 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm tabular-nums outline-none focus:border-[#1D4ED8]";

function PriceForm({ projectId, form }: { projectId: string; form: GuestForm | null }) {
  return (
    <form action={saveGuestForm} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="project_id" value={projectId} />
      <label className="w-36 text-xs text-neutral-600">
        ค่ารีวิวต่อคน (บาท)
        <input name="fee" inputMode="numeric" defaultValue={form?.fee ?? ""} className={input} />
      </label>
      <label className="w-44 text-xs text-neutral-600">
        ราคาลูกค้าต่อคน (ถ้ามี)
        <input
          name="client_price"
          inputMode="numeric"
          defaultValue={form?.client_price ?? ""}
          className={input}
        />
      </label>
      <Button type="submit" variant={form ? "outline" : "default"}>
        {form ? "บันทึก" : "สร้างลิงก์ส่งงาน"}
      </Button>
    </form>
  );
}

/** คนนอกระบบ: ลิงก์เดียวส่งให้ทุกคน กรอกชื่อ+ลิงก์งานเอง */
export function GuestTab({
  projectId,
  projectName,
  siteUrl,
  form,
  guests,
}: {
  projectId: string;
  projectName: string;
  siteUrl: string;
  form: GuestForm | null;
  guests: Guest[];
}) {
  if (!form)
    return (
      <section className="space-y-3 rounded-xl border bg-white p-4">
        <p className="text-sm text-neutral-700">
          สร้างลิงก์เดียว ส่งให้ทุกคนกรอกชื่อและลิงก์งานเอง ไม่ต้องมีโปรไฟล์ในระบบ
        </p>
        <PriceForm projectId={projectId} form={null} />
      </section>
    );

  const url = `${siteUrl}/work/${form.token}`;
  const fee = form.fee ?? 0;
  const paid = guests.filter((g) => g.paid_at).length;
  const hasYoutube = guests.some((g) => g.posts.some((p) => p.platform === "youtube"));

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-xl border bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
              form.is_open ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"
            }`}
          >
            {form.is_open ? "เปิดรับ" : "ปิดรับแล้ว"}
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 truncate text-sm text-[#1D4ED8] underline"
          >
            {url.replace(/^https?:\/\//, "")}
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton label="คัดลอกลิงก์" text={url} />
          <CopyButton
            label="คัดลอกข้อความส่งน้อง"
            text={`สวัสดีค่ะ 😊\nงาน: ${projectName}\nโพสต์แล้วรบกวนกรอกชื่อและลิงก์งานที่นี่นะคะ\n${url}\n\nอยากรับงานรีวิวเพิ่ม สมัครเป็น Influencer กับเราได้ที่นี่ค่ะ\n${siteUrl}/apply`}
          />
          <form action={setGuestFormOpen}>
            <input type="hidden" name="project_id" value={projectId} />
            <input type="hidden" name="open" value={form.is_open ? "0" : "1"} />
            <Button type="submit" size="sm" variant="outline">
              {form.is_open ? "ปิดรับ" : "เปิดรับอีกครั้ง"}
            </Button>
          </form>
        </div>
        <PriceForm
          key={`${form.fee}-${form.client_price}`}
          projectId={projectId}
          form={form}
        />
      </section>

      <section className="overflow-hidden rounded-xl border bg-white">
        {guests.length === 0 ? (
          <p className="p-8 text-center text-sm text-neutral-600">ยังไม่มีคนส่งงาน</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {guests.map((g) => {
              const sum = sumEngagement(g.posts);
              return (
                <li
                  key={g.id}
                  className="grid gap-2 px-4 py-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,1.6fr)] md:items-center"
                >
                  <div className="min-w-0">
                    <b className="block truncate text-neutral-900">{g.name}</b>
                    <span className="text-xs text-neutral-500">
                      ส่ง {formatThaiDate(g.submitted_at)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {g.posts.map((p) => (
                      <a
                        key={p.url}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`เปิดโพสต์ ${platformLabel(p.platform)} ของ ${g.name}`}
                        className="underline underline-offset-2"
                      >
                        <PlatformTag platform={p.platform} size={18} />
                      </a>
                    ))}
                  </div>
                  <div className="text-sm text-neutral-600 tabular-nums">
                    <b className="text-neutral-900">
                      {sum.views > 0 ? formatCount(sum.views) : "–"}
                    </b>{" "}
                    วิว
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                    <form action={setGuestPaid}>
                      <input type="hidden" name="project_id" value={projectId} />
                      <input type="hidden" name="id" value={g.id} />
                      <input type="hidden" name="paid" value={g.paid_at ? "0" : "1"} />
                      {g.paid_at ? (
                        <button
                          type="submit"
                          title="กดเพื่อยกเลิก"
                          className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                        >
                          ✓ จ่ายแล้ว
                        </button>
                      ) : (
                        <Button type="submit" size="sm">
                          กดเมื่อจ่ายเงิน
                        </Button>
                      )}
                    </form>
                    <Button asChild size="sm" variant="outline">
                      <a href={`${url}/${g.id}`} target="_blank" rel="noopener noreferrer">
                        แก้ / กรอกยอด
                      </a>
                    </Button>
                    <details className="relative">
                      <summary className="cursor-pointer list-none px-2 text-xs text-neutral-500 hover:text-[#B82233]">
                        ลบ
                      </summary>
                      <form action={deleteGuest} className="mt-1">
                        <input type="hidden" name="project_id" value={projectId} />
                        <input type="hidden" name="id" value={g.id} />
                        <Button type="submit" size="sm" variant="destructive">
                          ลบถาวร
                        </Button>
                      </form>
                    </details>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {guests.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-neutral-50 px-4 py-3 text-sm text-neutral-600 tabular-nums">
            <span>
              ส่งงานแล้ว <b className="text-neutral-900">{guests.length} คน</b> · จ่ายแล้ว{" "}
              <b className="text-neutral-900">{paid} คน</b>
              {fee > 0 && (
                <>
                  {" "}
                  · ค้างจ่าย{" "}
                  <b className={paid < guests.length ? "text-rose-700" : "text-emerald-700"}>
                    {baht(fee * (guests.length - paid))}
                  </b>
                </>
              )}
            </span>
            {hasYoutube && (
              <form action={refreshCampaignStats}>
                <input type="hidden" name="project_id" value={projectId} />
                <input type="hidden" name="tab" value="guest" />
                <Button type="submit" size="sm" variant="outline">
                  ดึงยอด YouTube ล่าสุด
                </Button>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
