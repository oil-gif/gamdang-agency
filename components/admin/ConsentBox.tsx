import { setPublicConsentByAdmin } from "@/actions/consent";
import { formatThaiDate } from "@/lib/datetime";
import { supabase } from "@/lib/supabase/server";

const SOURCE: Record<string, string> = {
  apply: "ผู้สมัครติ๊กเองในหน้าสมัคร",
  booking: "ลูกค้าติ๊กเองในหน้าจองถ่าย",
  admin: "แอดมินบันทึกแทน",
};

// กล่องความยินยอมในหน้าโปรไฟล์หลังบ้าน: ขึ้นหน้าเว็บได้ไหม + ใครยินยอมเมื่อไหร่
// ปุ่มใช้ตอนเจ้าตัวแจ้งทางแชท/โทรศัพท์/เอกสาร (ข้อความยินยอมบอกว่าขอเอาออกได้ทุกเมื่อ)
export async function ConsentBox({
  talentId,
  publicConsent,
}: {
  talentId: string;
  publicConsent: boolean | null | undefined;
}) {
  const { data } = await supabase
    .from("consents")
    .select("source, data_use, public_web, guardian, text_version, created_at")
    .eq("talent_id", talentId)
    .order("created_at", { ascending: false })
    .limit(5);
  const history = data ?? [];
  const state =
    publicConsent === true
      ? { text: "ยินยอมให้แสดงบนหน้าเว็บ", tone: "border-emerald-200 bg-emerald-50 text-emerald-800" }
      : publicConsent === false
        ? { text: "ไม่แสดงบนหน้าเว็บ (ยังไม่ได้ยินยอมข้อนี้)", tone: "border-amber-200 bg-amber-50 text-amber-800" }
        : { text: "ยังไม่มีบันทึกเรื่องขึ้นหน้าเว็บ (แสดงตามเดิม)", tone: "border-neutral-200 bg-white text-neutral-700" };

  return (
    <section className={`rounded-xl border px-4 py-3 ${state.tone}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs opacity-70">ความยินยอม</p>
          <p className="text-sm font-semibold">{state.text}</p>
        </div>
        {publicConsent !== true && (
          <ConsentButton id={talentId} allowed label="ได้รับความยินยอมแล้ว" />
        )}
        {publicConsent !== false && (
          <ConsentButton id={talentId} allowed={false} label="นำออกจากหน้าเว็บ" />
        )}
      </div>
      {history.length > 0 && (
        <ul className="mt-2 space-y-0.5 border-t border-black/5 pt-2 text-xs opacity-80">
          {history.map((h) => (
            <li key={h.created_at}>
              {formatThaiDate(h.created_at)} ·{" "}
              {SOURCE[h.source as string] ?? h.source} ·
              ขึ้นหน้าเว็บ: {h.public_web == null ? "ไม่ได้ถาม" : h.public_web ? "ยินยอม" : "ไม่ยินยอม"}
              {h.data_use && " · เก็บและใช้ข้อมูล: ยินยอม"}
              {h.guardian && " · ผู้ปกครองให้ความยินยอมแทน"}
              {h.source !== "admin" && ` · ข้อความฉบับ ${h.text_version}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ConsentButton({ id, allowed, label }: { id: string; allowed: boolean; label: string }) {
  return (
    <form action={setPublicConsentByAdmin}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="allowed" value={allowed ? "1" : "0"} />
      <button
        type="submit"
        className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
      >
        {label}
      </button>
    </form>
  );
}
