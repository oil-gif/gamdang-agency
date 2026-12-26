import Link from "next/link";
import { deleteTalent, setTalentRating } from "@/actions/talents";
import { DangerConfirmButton } from "@/components/admin/DangerConfirmButton";
import { SocialIcon } from "@/components/SocialIcon";
import { TalentThumb } from "@/components/admin/TalentThumb";
import { FALLBACK_PHRASE, hasDangerCode } from "@/lib/danger";

// การ์ด talent แบบ "บาร์ยาว" สำหรับ list หลังบ้าน — เห็นข้อมูลครบโดยไม่ต้อง
// hover (ชื่อ อายุ เพศ สัดส่วน follower สูงสุด ไอคอน social และ Expertise)
// คลิกทั้งการ์ดเข้าหน้าแก้ไข /admin/talents/[id]

export type RowCardSocial = {
  key: string;
  short: string;
  color: string;
  followers: number;
};

export type TalentRowCardProps = {
  href: string;
  talentId: string;
  photoPath: string | null;
  name: string;
  nameSub?: string | null;
  code?: string | null;
  gender?: string | null;
  ageText?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  nationality?: string | null;
  roles: { model: boolean; influ: boolean; ai: boolean };
  tierLabel?: string | null;
  statusChip: { label: string; className: string };
  shootWait?: string | null; // จองถ่ายไว้ ยังไม่มีรูป
  socials?: RowCardSocial[];
  topFollower?: { short: string; label: string; count: string } | null;
  categories?: string[]; // Expertise ของ influencer
  characters?: string[]; // AI model
  rating?: number | null; // ⭐ ดาวจัดอันดับ (แอดมินให้เอง)
};

const GENDER_TEXT: Record<string, string> = {
  male: "♂ ชาย",
  female: "♀ หญิง",
  other: "⚧ อื่นๆ",
};

export function TalentRowCard(props: TalentRowCardProps) {
  const meta = [
    props.ageText ?? null,
    props.gender ? GENDER_TEXT[props.gender] : null,
    props.heightCm ? `${props.heightCm}cm` : null,
    props.weightKg ? `${props.weightKg}kg` : null,
    props.nationality ?? null,
  ].filter(Boolean);

  return (
    <div className="group relative flex flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1D4ED8]/40 hover:shadow-md">
      {/* คลิกที่ไหนบนการ์ดก็เข้าหน้าแก้ไข (overlay ลิงก์ ปุ่มลบอยู่ทับด้านบน) */}
      <Link
        href={props.href}
        aria-label={props.name}
        className="absolute inset-0 rounded-2xl"
      />

      <TalentThumb
        path={props.photoPath}
        name={props.name}
        zoom={false}
        className="pointer-events-none relative w-[108px]"
      />

      {/* ข้อมูลหลัก */}
      <div className="pointer-events-none min-w-0 flex-1 basis-36">
        <div className="flex items-baseline gap-2">
          <p className="truncate text-base font-bold text-neutral-800">
            {props.name}
            {props.nameSub && (
              <span className="ml-1.5 text-sm font-normal text-neutral-400">
                {props.nameSub}
              </span>
            )}
          </p>
          {props.code && (
            <span className="shrink-0 font-mono text-[11px] text-neutral-400">
              {props.code}
            </span>
          )}
        </div>

        {meta.length > 0 && (
          <p className="mt-0.5 truncate text-[13px] text-neutral-500">
            {meta.join(" · ")}
          </p>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {props.roles.model && <RoleBadge className="bg-[#1D4ED8]/10 text-[#1D4ED8]">MODEL</RoleBadge>}
          {props.roles.influ && <RoleBadge className="bg-[#B82233]/10 text-[#B82233]">INFLU</RoleBadge>}
          {props.roles.ai && <RoleBadge className="bg-violet-100 text-violet-700">AI</RoleBadge>}
          {props.tierLabel && (
            <RoleBadge className="bg-amber-100 text-amber-700">{props.tierLabel}</RoleBadge>
          )}
          {props.shootWait && (
            <RoleBadge className="bg-orange-100 text-orange-800">📷 {props.shootWait}</RoleBadge>
          )}
          {/* Expertise */}
          {props.categories && props.categories.length > 0 && (
            <span className="truncate text-xs font-medium text-[#B82233]">
              {props.categories.join(" · ")}
            </span>
          )}
          {props.characters && props.characters.length > 0 && (
            <span className="truncate text-xs text-violet-600">
              {props.characters.join(" · ")}
            </span>
          )}
        </div>
      </div>

      {/* ฝั่งขวา: สถานะ + ลบ / follower + social / ดาว · จอมือถือตกเป็นแถวล่าง
          ปุ่มที่กดได้อยู่เหนือ overlay ลิงก์ */}
      <div className="pointer-events-none flex w-full shrink-0 flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:flex-col sm:flex-nowrap sm:items-end">
        <div className="flex items-center gap-1.5 sm:order-first">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${props.statusChip.className}`}
          >
            {props.statusChip.label}
          </span>
          <div className="pointer-events-auto relative z-10">
            <DangerConfirmButton
              action={deleteTalent}
              hiddenFields={{ id: props.talentId }}
              label="ลบ Talent"
              icon
              title={`ลบ "${props.name}"${props.code ? ` (${props.code})` : ""} ถาวร?`}
              description="ข้อมูลโปรไฟล์ รูปภาพ และประวัติงานทั้งหมดจะถูกลบ — กู้คืนไม่ได้"
              confirmLabel="ลบประวัติถาวร"
              needsCode={hasDangerCode()}
              fallbackPhrase={FALLBACK_PHRASE}
            />
          </div>
        </div>

        {(props.topFollower || (props.socials?.length ?? 0) > 0) && (
          <div className="flex items-center gap-1.5">
            {props.topFollower && (
              <p className="text-sm font-bold text-neutral-800">
                {props.topFollower.count}
                <span className="ml-1 text-[11px] font-medium text-neutral-400">
                  on {props.topFollower.label}
                </span>
              </p>
            )}
            {props.socials?.map((s) => (
              <SocialIcon
                key={s.key}
                platform={s.key}
                size={18}
                title={`${s.short}${s.followers ? ` · ${s.followers.toLocaleString()}` : ""}`}
              />
            ))}
          </div>
        )}

        {/* ⭐ ให้ดาวจากรายการได้เลย (ไม่ต้องเข้าโปรไฟล์) */}
        <div className="pointer-events-auto relative z-10 flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <form key={n} action={setTalentRating}>
              <input type="hidden" name="id" value={props.talentId} />
              {/* กดดาวเดิมซ้ำ = ล้างดาว (สลับเปิด/ปิด) */}
              <input type="hidden" name="rating" value={n === props.rating ? 0 : n} />
              <button
                type="submit"
                title={n === props.rating ? "กดซ้ำเพื่อล้างดาว" : `ให้ ${n} ดาว`}
                className={`px-px text-lg leading-none transition hover:scale-110 ${
                  n <= (props.rating ?? 0) ? "text-amber-500" : "text-neutral-300"
                }`}
              >
                ★
              </button>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}

function RoleBadge({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span className={`rounded px-1.5 py-px text-[10px] font-bold ${className}`}>
      {children}
    </span>
  );
}
