import Link from "next/link";
import { clearAwaitingCompcard } from "@/actions/talents";
import { CompcardBulkUpload } from "@/components/admin/CompcardBulkUpload";
import { Button } from "@/components/ui/button";
import { calculateAge } from "@/lib/age";
import type { QueueRound } from "@/lib/compcard-queue";
import { formatThaiDate } from "@/lib/datetime";
import { getPhotoProxyUrl } from "@/lib/storage";

export type QueueTalent = {
  id: string;
  code: string | null;
  nickname_en: string | null;
  nickname_th: string | null;
  dob: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  phone: string | null;
  compcard_awaiting_at: string | null;
  photo_path: string | null;
  has_compcard: boolean;
  round: QueueRound;
};

const NO_ROUND = "none";
const nameOf = (t: QueueTalent) => t.nickname_en || t.nickname_th || "(ไม่มีชื่อ)";
const keyOf = (t: QueueTalent) => t.round.date ?? NO_ROUND;

// คิว "รอคอมการ์ด" แยกแท็บตามรอบถ่าย · ในแท็บเรียงตามเวลาถ่าย = ลำดับเดียวกับไฟล์ภาพ
export function CompcardQueue({
  talents,
  selected,
  now,
}: {
  talents: QueueTalent[];
  selected?: string;
  now: number;
}) {
  const people = [...talents].sort(
    (a, b) =>
      (a.round.date ?? "9999").localeCompare(b.round.date ?? "9999") ||
      (a.round.hour ?? "").localeCompare(b.round.hour ?? "") ||
      nameOf(a).localeCompare(nameOf(b)),
  );
  const tabs = [...new Set(people.map(keyOf))].map((key) => {
    const mine = people.filter((t) => keyOf(t) === key);
    return {
      key,
      label: key === NO_ROUND ? "ยังไม่มีรอบถ่าย" : `รอบ ${formatThaiDate(key)}`,
      count: mine.length,
      shot: mine.some((t) => t.round.state === "shot"),
      waiting: mine.every((t) => t.round.state === "upcoming"),
    };
  });
  const fallback = (tabs.find((t) => t.shot) ?? tabs[0])?.key;
  const active =
    selected === "all" || tabs.some((t) => t.key === selected) ? selected! : (fallback ?? "all");
  const shown = active === "all" ? people : people.filter((t) => keyOf(t) === active);

  const ready = shown.filter((t) => t.has_compcard).length;
  // ยังไม่ถึงวันถ่าย = ยังไม่มีคอมการ์ดให้อัพ
  const uploadable = shown.filter((t) => !t.has_compcard && t.round.state !== "upcoming");
  const from = encodeURIComponent(`/admin/compcards?round=${active}`);
  const waitedDays = (iso: string | null) =>
    iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86400000)) : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-neutral-800">
          ⏳ รอคอมการ์ดจากแก้มแดง ({talents.length})
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          อัพคอมการ์ดเสร็จแล้ว ระบบเอาออกจากคิวให้เอง
        </p>
      </div>

      {tabs.length > 0 && (
        <nav aria-label="เลือกรอบถ่าย" className="flex flex-wrap gap-2">
          {[
            ...tabs,
            ...(tabs.length > 1
              ? [{ key: "all", label: "ทั้งหมด", count: people.length, waiting: false }]
              : []),
          ].map((t) => (
            <Link
              key={t.key}
              href={`/admin/compcards?round=${t.key}`}
              aria-current={t.key === active ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                t.key === active
                  ? "bg-[#1D4ED8] text-white"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:border-[#1D4ED8]"
              }`}
            >
              {t.label} ({t.count}){t.waiting && " · ยังไม่ถ่าย"}
            </Link>
          ))}
        </nav>
      )}

      {uploadable.length > 0 && (
        <CompcardBulkUpload
          key={active}
          people={uploadable
            .map((t) => ({
              id: t.id,
              code: t.code ?? "",
              name: nameOf(t),
              nameTh: t.nickname_th,
            }))
            .sort((a, b) => a.name.localeCompare(b.name))}
        />
      )}

      {ready > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          ✓ มี {ready} คนที่อัพคอมการ์ดแล้ว — กด &quot;เสร็จแล้ว&quot; เพื่อเอาออกจากคิวได้เลย
        </div>
      )}

      {talents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-400">
          ไม่มีใครรอคอมการ์ด 🎉
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {shown.map((t) => (
            <div
              key={t.id}
              className={`flex gap-4 rounded-xl border bg-white p-4 shadow-sm ${
                t.has_compcard ? "border-emerald-300" : "border-neutral-200"
              }`}
            >
              <div className="size-20 shrink-0 overflow-hidden rounded-lg border bg-neutral-100">
                {t.photo_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={getPhotoProxyUrl(t.photo_path, 320)}
                    alt=""
                    className="size-full object-cover object-top"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-[10px] text-neutral-400">
                    ไม่มีรูป
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <Link
                    href={`/admin/talents/${t.id}?from=${from}`}
                    className="font-semibold text-neutral-800 hover:text-[#1D4ED8]"
                  >
                    {nameOf(t)}
                  </Link>
                  <span className="font-mono text-[11px] text-neutral-400">{t.code}</span>
                  <StatePill talent={t} days={waitedDays(t.compcard_awaiting_at)} />
                </div>
                <p className="mt-1 text-sm font-medium text-[#1D4ED8]">
                  📷{" "}
                  {t.round.date
                    ? `รอบ ${formatThaiDate(t.round.date)}${t.round.hour ? ` · ${t.round.hour} น.` : ""}`
                    : t.round.state === "postponed"
                      ? "เลื่อนรอบถ่าย รอนัดใหม่"
                      : "ยังไม่ได้จองรอบถ่าย"}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {[
                    t.dob && `${calculateAge(t.dob)} ปี`,
                    t.height_cm && `${t.height_cm} ซม.`,
                    t.weight_kg && `${t.weight_kg} กก.`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {t.phone && <p className="text-xs text-neutral-400">📞 {t.phone}</p>}

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Button asChild size="sm">
                    <Link href={`/admin/talents/${t.id}?from=${from}#compcard`}>
                      {t.has_compcard ? "ดู/เปลี่ยนคอมการ์ด" : "+ อัพคอมการ์ด"}
                    </Link>
                  </Button>
                  <form action={clearAwaitingCompcard}>
                    <input type="hidden" name="id" value={t.id} />
                    <Button type="submit" size="sm" variant="outline">
                      เสร็จแล้ว (เอาออกจากคิว)
                    </Button>
                  </form>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatePill({ talent: t, days }: { talent: QueueTalent; days: number }) {
  const [text, color] = t.has_compcard
    ? ["✓ มีคอมการ์ดแล้ว", "bg-emerald-100 text-emerald-700"]
    : t.round.state === "upcoming"
      ? ["ยังไม่ถึงวันถ่าย", "bg-sky-100 text-sky-800"]
      : t.round.state === "absent"
        ? ["ยังไม่ได้เช็คชื่อว่ามาถ่าย", "bg-rose-100 text-rose-700"]
        : [`รอ ${days} วัน`, "bg-amber-100 text-amber-700"];
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${color}`}>{text}</span>
  );
}
