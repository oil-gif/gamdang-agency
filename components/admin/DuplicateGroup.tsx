import Link from "next/link";
import { DangerConfirmButton } from "@/components/admin/DangerConfirmButton";
import { formatThaiDate } from "@/lib/datetime";

export type DuplicateMember = {
  id: string;
  code: string;
  nickname_en: string | null;
  nickname_th: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  line_user_id: string | null;
  created_at: string;
  rating: number;
  photos: number;
  hasCompcard: boolean;
  projects: number;
  applications: number;
  bookings: number;
};

// คะแนน "ควรเก็บ" — ผูก LINE + มีงาน + มีรูป = ใบที่สมบูรณ์กว่า
const score = (m: DuplicateMember) =>
  (m.line_user_id ? 400 : 0) +
  (m.projects > 0 ? 300 : 0) +
  (m.hasCompcard ? 200 : 0) +
  (m.photos > 0 ? 100 : 0) +
  Math.min(m.photos, 99);

const digits = (v: string | null) => (v ?? "").replace(/\D/g, "").slice(-9);
const plain = (v: string | null) => (v ?? "").toLowerCase().replace(/\s+/g, "");

export function DuplicateGroup({
  name,
  dob,
  members,
  action,
  needsCode,
  fallbackPhrase,
}: {
  name: string;
  dob: string;
  members: DuplicateMember[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (formData: FormData) => any;
  needsCode: boolean;
  fallbackPhrase: string;
}) {
  const best = [...members].sort(
    (a, b) => score(b) - score(a) || a.created_at.localeCompare(b.created_at),
  )[0];
  const same = (get: (m: DuplicateMember) => string) =>
    get(members[0]) !== "" && members.every((m) => get(m) === get(members[0]));
  const proof = [
    same((m) => digits(m.phone)) && "เบอร์โทร",
    same((m) => m.line_user_id ?? "") && "LINE",
    same((m) => plain(m.email)) && "อีเมล",
    same((m) => plain(m.full_name)) && "ชื่อจริง",
  ].filter(Boolean);
  const lines = new Set(members.map((m) => m.line_user_id).filter(Boolean)).size;
  const warn = [
    proof.length === 0 && "เบอร์ อีเมล LINE และชื่อจริงไม่ตรงกันเลย อาจเป็นคนละคน",
    lines > 1 && "ผูก LINE คนละบัญชี รวมแล้วจะเหลือเฉพาะ LINE ของใบที่เก็บ",
  ].filter(Boolean) as string[];

  return (
    <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-lg font-bold text-neutral-800">{name}</h3>
        <span className="text-sm text-neutral-500">เกิด {formatThaiDate(dob)}</span>
        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
          ซ้ำ {members.length} โปรไฟล์
        </span>
        {proof.length > 0 && (
          <span className="text-xs font-medium text-emerald-700">
            ✓ ตรงกันด้วย: {proof.join(" · ")}
          </span>
        )}
      </div>
      {warn.map((w) => (
        <p key={w} className="mt-1.5 text-sm font-medium text-amber-800">
          ⚠️ {w}
        </p>
      ))}

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {members.map((m) => {
          const keep = m.id === best.id;
          const others = members.filter((x) => x.id !== m.id);
          const label = m.nickname_en || m.nickname_th || m.code;
          return (
            <div
              key={m.id}
              className={`rounded-xl border p-3.5 ${
                keep ? "border-emerald-300 bg-emerald-50/40" : "border-neutral-200"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/talents/${m.id}?from=/admin/duplicates`}
                  className="font-semibold text-neutral-800 hover:text-[#1D4ED8] hover:underline"
                >
                  {label}
                </Link>
                <span className="font-mono text-[11px] text-neutral-400">{m.code}</span>
                {keep && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    ✓ แนะนำให้เก็บใบนี้
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                <span
                  className={`rounded px-1.5 py-0.5 font-medium ${
                    m.line_user_id
                      ? "bg-[#06C755]/10 text-[#04863b]"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {m.line_user_id ? "LINE ✓" : "ไม่ผูก LINE"}
                </span>
                {[
                  `🖼 ${m.photos} รูป`,
                  m.hasCompcard && "🪪 มีคอมการ์ด",
                  `🎬 ${m.projects} งาน`,
                  m.applications > 0 && `📝 ${m.applications} ใบสมัคร`,
                  m.bookings > 0 && `📷 ${m.bookings} คิวถ่าย`,
                ]
                  .filter(Boolean)
                  .map((t) => (
                    <span
                      key={String(t)}
                      className="rounded bg-neutral-100 px-1.5 py-0.5 text-neutral-600"
                    >
                      {t}
                    </span>
                  ))}
                {m.rating > 0 && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-700">
                    ★ {m.rating}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-neutral-400">
                {m.phone ?? "—"} · สมัคร {formatThaiDate(m.created_at)}
              </p>

              <div className="mt-3">
                <DangerConfirmButton
                  action={action}
                  hiddenFields={{ keep: m.id, old: others.map((x) => x.id).join(",") }}
                  label={keep ? "รวมเป็นใบเดียว" : "เก็บใบนี้แทน"}
                  buttonClassName={
                    keep
                      ? "rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                      : "rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:border-[#1D4ED8]"
                  }
                  title={`รวมเป็นใบเดียว เก็บ ${label} (${m.code})?`}
                  description={`${warn.length ? `⚠️ ${warn.join(" · ")} — ` : ""}รูป งาน ใบสมัคร คิวถ่าย และดาวจาก ${others.map((x) => x.code).join(", ")} จะย้ายมาที่ใบนี้ แล้วใบที่ซ้ำจะหายไป ย้อนกลับไม่ได้`}
                  confirmLabel="รวมเลย"
                  needsCode={needsCode}
                  fallbackPhrase={fallbackPhrase}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
