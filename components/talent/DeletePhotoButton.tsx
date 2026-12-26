"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

// ลบรูปถาวร — ต้องกดยืนยันอีกที
// ของเดิมเป็นกากบาทกดแล้วลบทันที หน้าตาเหมือนปุ่ม "ปิดรูป" · พบ 2026-12-26 ว่ามี
// คนที่อนุมัติแล้ว 27 คนรูปถูกลบไปหลังอนุมัติ (กู้ไฟล์เต็มไม่ได้)
export function DeletePhotoButton({
  id,
  talentId,
  action,
}: {
  id: string;
  talentId: string;
  action: (formData: FormData) => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        aria-label="ลบรูป"
        title="ลบรูป"
        onClick={() => setAsking(true)}
        className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-rose-600"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path
            d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    );
  }
  return (
    <form
      action={action}
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 p-2 text-center text-white"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="talent_id" value={talentId} />
      <p className="text-xs font-semibold">ลบรูปนี้ถาวร?</p>
      <div className="flex gap-1.5">
        <Confirm />
        <button
          type="button"
          onClick={() => setAsking(false)}
          className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-neutral-800"
        >
          ไม่ลบ
        </button>
      </div>
    </form>
  );
}

function Confirm() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-60"
    >
      {pending ? "กำลังลบ" : "ลบ"}
    </button>
  );
}
