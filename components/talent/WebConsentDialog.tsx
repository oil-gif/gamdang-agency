"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveWebConsent } from "@/actions/consent";
import { ConsentCheckbox } from "@/components/ConsentCheckbox";
import { CONSENT_TEXT } from "@/lib/consent";

// ข้อความเด้งตอนคนเก่า (ยังไม่เคยถูกถาม) เข้ามาแก้โปรไฟล์ — ถามครั้งเดียว
// ต้องตอบก่อนแก้ต่อ: ติ๊ก = ขึ้นหน้าเว็บ · ไม่ติ๊ก = ไม่โชว์ (พี่เจ้าของกำหนด)
// กดกลับ/ปิดไปโดยไม่ตอบ = ยังไม่ได้แก้อะไร คงสถานะเดิม
export function WebConsentDialog({
  talentId,
  name,
  guardianNeeded,
}: {
  talentId: string;
  name: string;
  guardianNeeded: boolean;
}) {
  const router = useRouter();
  const [publicWeb, setPublicWeb] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [done, setDone] = useState(false);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const askGuardian = publicWeb && guardianNeeded;

  if (done) return null;

  function submit() {
    setError(null);
    startSaving(async () => {
      try {
        const res = await saveWebConsent(talentId, { publicWeb, guardian });
        if (!res.ok) return setError(res.error);
        setDone(true);
        router.refresh();
      } catch {
        setError("บันทึกไม่สำเร็จ กรุณาลองใหม่ค่ะ (Could not save. Please try again.)");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50">
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="web-consent-title"
          className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl"
        >
          <div>
            <h2 id="web-consent-title" className="font-bold text-neutral-800">
              ให้โปรไฟล์ {name} แสดงบนหน้าเว็บไหมคะ
            </h2>
            <p className="text-xs text-neutral-500">
              Show this profile on our public website?
            </p>
          </div>
          <ConsentCheckbox
            optional
            text={CONSENT_TEXT.publicWeb}
            checked={publicWeb}
            onChange={(e) => setPublicWeb(e.target.checked)}
          />
          {askGuardian && (
            <ConsentCheckbox
              text={CONSENT_TEXT.guardian}
              checked={guardian}
              onChange={(e) => setGuardian(e.target.checked)}
            />
          )}
          <button
            type="button"
            disabled={saving || (askGuardian && !guardian)}
            onClick={submit}
            className="w-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-40"
          >
            {saving
              ? "กำลังบันทึก... (Saving)"
              : publicWeb
                ? "ยินยอม และไปต่อ (Agree and continue)"
                : "ไม่แสดงบนเว็บ และไปต่อ (Keep off the website)"}
          </button>
          {error && (
            <p role="alert" className="text-center text-sm font-medium text-rose-600">
              {error}
            </p>
          )}
          <Link
            href="/apply/profiles"
            className="block text-center text-xs text-neutral-500 underline"
          >
            กลับหน้าโปรไฟล์ทั้งหมด (Back)
          </Link>
        </div>
      </div>
    </div>
  );
}
