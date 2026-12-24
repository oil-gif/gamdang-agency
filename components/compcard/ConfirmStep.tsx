"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { saveApplyConsent } from "@/actions/consent";
import { ConsentCheckbox } from "@/components/ConsentCheckbox";
import {
  CompcardGenerator,
  type CompcardTalent,
} from "@/components/compcard/CompcardGenerator";
import { calculateAge } from "@/lib/age";
import { applyConsentText, needsGuardian } from "@/lib/consent";

// Step 3 ของการสมัคร: สรุปข้อมูล → ติ๊กยินยอม (ฉบับแก้มแดง) → ยืนยันส่ง →
// สร้าง/บันทึก Comp Card ได้เลย
export function ConfirmStep({
  talent,
  slots,
  backHref,
  doneHref,
  isInfluencer,
  topSocialText,
  expertise,
  variant = "compcard",
  compcardPath,
  singlePhotoPath,
  askConsent,
  webDeclined = false,
}: {
  talent: CompcardTalent & { phone?: string | null };
  slots: Record<string, string>;
  backHref: string;
  doneHref: string;
  isInfluencer: boolean;
  topSocialText: string | null;
  expertise: string[];
  // compcard = สร้างใหม่ด้วยระบบ · legacy = อัพคอมการ์ดแก้มแดงเดิม ·
  // influencer = รูปเดียว (Influencer ล้วน) · awaiting = รอคอมการ์ดจากแก้มแดง
  variant?: "compcard" | "legacy" | "influencer" | "awaiting";
  compcardPath?: string | null;
  singlePhotoPath?: string | null;
  // false = คนเก่า: ไม่ถามและไม่แตะสถานะเดิม (ดู asksConsent)
  askConsent: boolean;
  // แอดมินนำออกจากหน้าเว็บไว้ตามที่เจ้าตัวขอ → ข้อความไม่พูดถึงเว็บ และคงซ่อนไว้
  webDeclined?: boolean;
}) {
  const [agree, setAgree] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const guardianNeeded = needsGuardian(talent.dob);

  function submit() {
    if (!askConsent) return setConfirmed(true);
    setSaveError(null);
    startSaving(async () => {
      try {
        const res = await saveApplyConsent(talent.id, {
          dataUse: agree,
          publicWeb: agree && !webDeclined,
          guardian: agree && guardianNeeded,
        });
        if (res.ok) setConfirmed(true);
        else setSaveError(res.error);
      } catch {
        setSaveError("ส่งข้อมูลไม่สำเร็จ กรุณาเช็คอินเทอร์เน็ตแล้วลองใหม่ค่ะ (Could not send. Please check your connection and try again.)");
      }
    });
  }

  const age = talent.dob ? calculateAge(talent.dob) : null;
  const rows: [string, string][] = [
    ["ชื่อเล่น (EN)", talent.nickname_en ?? "-"],
    ["ชื่อเล่น (ไทย)", talent.nickname_th ?? "-"],
    [
      "เพศ / อายุ",
      `${talent.gender === "male" ? "ชาย (Male)" : talent.gender === "female" ? "หญิง (Female)" : "อื่นๆ (Other)"}${age != null ? ` · ${age} ปี` : ""}`,
    ],
  ];
  // สูง/หนัก/สัญชาติ — โชว์เมื่อมีข้อมูล (Influencer ล้วนอาจไม่ได้กรอก)
  if (talent.height_cm || talent.weight_kg) {
    rows.push([
      "ส่วนสูง / น้ำหนัก",
      `${talent.height_cm ?? "-"} cm / ${talent.weight_kg ?? "-"} kg`,
    ]);
  }
  if (talent.nationality) rows.push(["สัญชาติ", talent.nationality]);
  rows.push(["เบอร์โทร", talent.phone ?? "-"]);
  if (isInfluencer) {
    if (expertise.length > 0) rows.push(["ความเชี่ยวชาญ", expertise.join(", ")]);
    if (topSocialText) rows.push(["ช่องทางเด่น", topSocialText]);
  }

  if (confirmed) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <p className="text-2xl">🎉</p>
          <p className="mt-1 font-bold text-emerald-800">
            ส่งข้อมูลเรียบร้อยแล้ว! (Submitted)
          </p>
          <p className="mt-1 text-sm text-emerald-700">
            ทีมงานแก้มแดงจะตรวจสอบและอนุมัติโปรไฟล์โดยเร็ว —
            ระหว่างนี้บันทึก Comp Card เก็บไว้ได้เลยค่ะ
            <span className="mt-1 block text-xs">
              Our team will review your profile soon. You can save your comp card now.
            </span>
          </p>
        </div>

        {variant === "compcard" ? (
          <div>
            <h3 className="mb-2 text-base font-bold text-neutral-800">🪪 My Compcard</h3>
            <CompcardGenerator talent={talent} slots={slots} />
          </div>
        ) : variant === "influencer" || variant === "awaiting" ? (
          <div>
            <h3 className="mb-2 text-base font-bold text-neutral-800">
              🖼️ รูปโปรไฟล์ของฉัน
            </h3>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/photo/${singlePhotoPath}`}
              alt="รูปโปรไฟล์"
              className="max-h-[520px] w-full rounded-xl border border-neutral-200 bg-neutral-50 object-contain"
            />
            {variant === "awaiting" && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] leading-5 text-amber-900">
                ⏳ <b>อยู่ในคิวรอคอมการ์ดจากแก้มแดง</b> — เมื่อถ่าย/ตัดต่อเสร็จ
                ทีมงานจะอัพคอมการ์ดเข้าโปรไฟล์นี้ให้อัตโนมัติค่ะ
              </p>
            )}
          </div>
        ) : (
          // legacy — รูปหลัก = การ์ดหน้าบ้าน · คอมการ์ดแก้มแดง = แนบให้ลูกค้า
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 text-base font-bold text-neutral-800">
                🖼️ รูปการ์ด (หน้าบ้าน)
              </h3>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/photo/${singlePhotoPath}`}
                alt="รูปการ์ด"
                className="max-h-[520px] w-full rounded-xl border border-neutral-200 bg-neutral-50 object-contain"
              />
            </div>
            {compcardPath && (
              <div>
                <h3 className="mb-2 text-base font-bold text-neutral-800">
                  🪪 คอมการ์ดแก้มแดง{" "}
                  <span className="text-xs font-normal text-neutral-400">
                    (แนบให้ลูกค้า)
                  </span>
                </h3>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/photo/${compcardPath}`}
                  alt="คอมการ์ดแก้มแดงเดิม"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 object-contain"
                />
              </div>
            )}
          </div>
        )}

        <Link
          href={doneHref}
          className="block rounded-full border border-neutral-300 bg-white py-3 text-center text-sm font-semibold text-neutral-700"
        >
          กลับหน้าโปรไฟล์ทั้งหมด
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* สรุปข้อมูล */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5">
        <p className="font-bold text-neutral-800">สรุปข้อมูลของหนู (Summary)</p>
        <dl className="mt-3 space-y-1.5 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-32 shrink-0 text-neutral-400">{k}</dt>
              <dd className="font-medium text-neutral-800">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex gap-2">
          {(["headshot", "half", "lifestyle", "full"] as const).map(
            (k) =>
              slots[k] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={k}
                  src={`/photo/${slots[k]}?w=320`}
                  alt={k}
                  className="h-20 w-14 rounded-md border border-neutral-200 object-cover"
                />
              ),
          )}
        </div>
      </div>

      {/* ข้อยินยอม (ฉบับแก้มแดง) */}
      {askConsent && (
        <div className="space-y-2.5">
          <p className="text-sm font-bold text-neutral-700">
            ข้อยินยอม (Consent)
          </p>
          <ConsentCheckbox
            text={applyConsentText({ guardian: guardianNeeded, web: !webDeclined })}
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          {webDeclined && (
            <p className="px-1 text-xs leading-5 text-neutral-500">
              โปรไฟล์นี้เลือกไม่แสดงบนหน้าเว็บไว้ ถ้าต้องการให้แสดง แจ้งทีมงานได้เลยค่ะ
              <span className="block text-neutral-400">
                This profile is set to stay off the website. Contact us to change it.
              </span>
            </p>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <Link
          href={backHref}
          className="rounded-full border border-neutral-300 bg-white px-6 py-3 text-sm font-semibold text-neutral-600"
        >
          ← ย้อนกลับ
        </Link>
        <button
          type="button"
          disabled={(askConsent && !agree) || saving}
          onClick={submit}
          className="flex-1 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-40"
        >
          {saving ? "กำลังบันทึก... (Saving)" : "ยืนยันและส่งข้อมูล (Submit) ✦"}
        </button>
      </div>
      {askConsent && !agree && (
        <p className="text-center text-xs text-neutral-400">
          ติ๊กข้อยินยอมเพื่อส่งข้อมูลค่ะ (Tick the box to submit)
        </p>
      )}
      {saveError && (
        <p role="alert" className="text-center text-sm font-medium text-rose-600">
          {saveError}
        </p>
      )}
    </div>
  );
}
