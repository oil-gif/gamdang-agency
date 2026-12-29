import Link from "next/link";
import {
  getDuplicateTalents,
  getUnlinkedCount,
  mergeDuplicateTalents,
} from "@/actions/talents";
import { DuplicateGroup } from "@/components/admin/DuplicateGroup";
import { FALLBACK_PHRASE, hasDangerCode } from "@/lib/danger";
import { requireAdmin } from "@/lib/supabase/auth-server";

// ตรวจข้อมูลซ้ำซ้อน — คนเดิมสมัครหลายรอบ (มักเพราะไม่ได้เชื่อม LINE
// เลยไม่รู้ว่ามีโปรไฟล์อยู่แล้ว) · เกณฑ์: ชื่อเล่น + วันเกิด ตรงกัน
export default async function DuplicatesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; merged?: string }>;
}) {
  await requireAdmin();
  const { error, merged } = await searchParams;
  const [groups, unlinked] = await Promise.all([
    getDuplicateTalents(),
    getUnlinkedCount(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-800">
          🧭 ตรวจข้อมูลซ้ำซ้อน ({groups.length} กลุ่ม)
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          คนที่<b> ชื่อเล่นและวันเกิดตรงกัน</b> — มักเกิดจากคนเดิมสมัครซ้ำเพราะไม่ได้เชื่อม
          LINE เลยไม่รู้ว่ามีโปรไฟล์อยู่แล้ว · กดรวมแล้ว รูป งาน และใบสมัครของทุกใบจะมาอยู่ใบเดียว
        </p>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {merged && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ รวม {merged} เป็นใบเดียวแล้ว
        </p>
      )}

      {/* แจ้งเตือนคนที่ยังไม่เชื่อม LINE — ต้นเหตุของการสมัครซ้ำ */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
        <h2 className="text-lg font-semibold text-amber-800">
          🔗 ยังไม่ได้เชื่อม LINE ({unlinked} คน)
        </h2>
        <p className="mt-1 text-sm text-amber-900/80">
          คนกลุ่มนี้จัดการโปรไฟล์เองไม่ได้และไม่ได้รับแจ้งงานทาง LINE —
          ถ้าสมัครใหม่จะกลายเป็นโปรไฟล์ซ้ำ · เปิดโปรไฟล์แล้วกด{" "}
          <b>&quot;สร้างลิงก์เชื่อม LINE&quot;</b> ส่งให้เขาเปิดในแอป LINE
          (ผูกเข้าโปรไฟล์เดิม ไม่สร้างใหม่)
        </p>
        <Link
          href="/admin/talents?line=unlinked"
          className="mt-3 inline-block rounded-full bg-amber-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700"
        >
          ดูรายชื่อที่ยังไม่เชื่อม LINE →
        </Link>
      </section>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-400">
          ไม่พบโปรไฟล์ซ้ำ 🎉
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <DuplicateGroup
              key={`${g.name}-${g.dob}`}
              name={g.name}
              dob={g.dob}
              members={g.members}
              action={mergeDuplicateTalents}
              needsCode={hasDangerCode()}
              fallbackPhrase={FALLBACK_PHRASE}
            />
          ))}
        </div>
      )}
    </div>
  );
}
