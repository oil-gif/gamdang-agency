import Link from "next/link";
import { closeProjects } from "@/actions/projects";
import { ClosePastProjects } from "@/components/admin/ClosePastProjects";
import { formatThaiDate } from "@/lib/datetime";
import type { getTodo } from "@/lib/todo";

// กล่อง "งานที่ต้องทำ" บนสุดของ Dashboard — โชว์เฉพาะข้อที่มีของค้าง
export function TodoPanel({
  todo,
  counts,
}: {
  todo: Awaited<ReturnType<typeof getTodo>>;
  counts: { bookings: number; approvals: number; compcards: number };
}) {
  const lines = [
    { n: counts.bookings, label: "สลิปจองถ่ายรอตรวจ", href: "/admin/shoots" },
    {
      n: todo.unsentConfirms,
      label: "จองถ่ายแล้ว ยังไม่ได้แจ้งยืนยัน",
      href: `/admin/shoots/${todo.unsentDayId}?bs=unsent#queue`,
    },
    { n: counts.approvals, label: "คนสมัครใหม่รออนุมัติ", href: "/admin/approvals" },
    { n: counts.compcards, label: "มาถ่ายแล้ว รอคอมการ์ด", href: "/admin/compcards" },
    {
      n: todo.noPhoto,
      label: "อนุมัติแล้ว ไม่มีรูป และไม่ได้จองถ่าย",
      href: "/admin/talents?status=active&photo=missing",
    },
    {
      n: todo.shootWaits,
      label: "จองถ่ายไว้ รอรูปถ่ายโปรไฟล์",
      href: "/admin/talents?status=active&photo=shoot",
    },
  ].filter((l) => l.n > 0);
  if (lines.length + todo.projects.length + todo.past.length === 0) return null;

  return (
    <section className="space-y-4 rounded-2xl border border-[#1D4ED8]/25 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-[#1D4ED8]">งานที่ต้องทำ</h2>

      {lines.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {lines.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="flex items-center gap-3 rounded-xl border border-neutral-200 px-3 py-2.5 hover:border-[#1D4ED8]"
            >
              <b className="min-w-8 text-xl text-[#B82233]">{l.n}</b>
              <span className="text-sm text-neutral-700">{l.label}</span>
            </Link>
          ))}
        </div>
      )}

      {todo.projects.length > 0 && (
        <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          {todo.projects.map((p) => (
            <div key={p.id} className="space-y-1.5 px-3 py-2.5">
              <p className="text-sm">
                <Link
                  href={`/admin/projects/${p.id}`}
                  className="font-medium text-neutral-800 hover:text-[#1D4ED8] hover:underline"
                >
                  {p.name}
                </Link>
                <span className="ml-2 text-xs text-neutral-500">
                  {p.shootingDate ? `ถ่าย ${formatThaiDate(p.shootingDate)}` : "ยังไม่มีวันถ่าย"}
                </span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {p.chips.map((c) => (
                  <Link
                    key={c.label}
                    href={c.href}
                    className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:border-amber-500"
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {todo.past.length > 0 && (
        <ClosePastProjects
          action={closeProjects}
          items={todo.past.map((p) => ({
            id: p.id,
            name: p.name,
            influencer: p.influencer,
            date: formatThaiDate(p.shootingDate),
          }))}
        />
      )}
    </section>
  );
}
