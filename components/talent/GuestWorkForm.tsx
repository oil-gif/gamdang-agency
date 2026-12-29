"use client";

import { startTransition, useActionState } from "react";
import { submitGuestWork } from "@/actions/guests";
import { PostLinksForm } from "@/components/talent/PostLinksForm";
import type { SubmissionPost } from "@/lib/social-posts";

export function GuestWorkForm({
  token,
  guest,
}: {
  token: string;
  guest: { id: string; name: string; posts: SubmissionPost[] } | null;
}) {
  const [state, action, pending] = useActionState(submitGuestWork, null);
  return (
    <form
      action={action}
      // ส่งเองแทนให้ React ส่ง เพราะ React ล้างช่องหลังส่ง — ถ้าลิงก์ผิดน้องต้องพิมพ์ใหม่หมด
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="mt-5 space-y-4"
    >
      <input type="hidden" name="token" value={token} />
      {guest && <input type="hidden" name="guest" value={guest.id} />}
      <div className="space-y-1">
        <label htmlFor="name" className="text-sm font-medium text-neutral-700">
          ชื่อ / ชื่อช่อง
        </label>
        <input
          id="name"
          name="name"
          required
          maxLength={80}
          defaultValue={guest?.name ?? ""}
          className="h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
        />
      </div>
      <PostLinksForm initial={guest?.posts ?? []} />
      {state?.error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] font-semibold text-white disabled:opacity-60"
      >
        {pending ? "กำลังส่ง..." : guest ? "บันทึกที่แก้" : "ส่งงาน"}
      </button>
      <p className="text-center text-xs text-neutral-500">
        ชื่อและลิงก์ใช้สำหรับงานนี้และรายงานให้ลูกค้าเท่านั้น
      </p>
    </form>
  );
}
