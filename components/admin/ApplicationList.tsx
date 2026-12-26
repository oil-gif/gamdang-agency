"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { TalentThumb } from "@/components/admin/TalentThumb";

export type ApplicationItem = {
  id: string;
  status: string;
  name: string;
  profileHref: string;
  meta: string;
  photoPath: string | null;
  fits: boolean; // ตรง Role อย่างน้อย 1 ข้อ และไม่มีข้อไหนขัด
  wrong: string[];
};

// รายชื่อผู้สมัคร: ติ๊กหลายคนแล้วรับ/ปฏิเสธทีเดียว · คนที่ตรง Role ขึ้นก่อน
export function ApplicationList({
  items,
  action,
}: {
  items: ApplicationItem[];
  action: (formData: FormData) => Promise<void>;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const pending = items.filter((i) => i.status === "pending");
  const done = items.filter((i) => i.status !== "pending");
  const fits = pending.filter((i) => i.fits);
  // คนที่จัดการไปแล้วหลุดออกจากการเลือกเอง
  const chosen = pending.filter((i) => picked.has(i.id));

  const row = (i: ApplicationItem) => (
    <div
      key={i.id}
      className={`flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3 shadow-sm ${
        picked.has(i.id) && i.status === "pending" ? "border-[#1D4ED8]" : ""
      }`}
    >
      {i.status === "pending" && (
        <input
          type="checkbox"
          aria-label={`เลือก ${i.name}`}
          checked={picked.has(i.id)}
          onChange={() =>
            setPicked((old) => {
              const next = new Set(old);
              if (!next.delete(i.id)) next.add(i.id);
              return next;
            })
          }
          className="size-5 shrink-0 accent-[#1D4ED8]"
        />
      )}
      <TalentThumb path={i.photoPath} name={i.name} />
      <div className="min-w-0 flex-1 basis-32">
        <Link
          href={i.profileHref}
          className="font-medium text-neutral-800 hover:text-[#1D4ED8] hover:underline"
        >
          {i.name}
        </Link>
        <p className="text-xs text-neutral-500">{i.meta}</p>
        {i.status === "pending" && i.wrong.length > 0 && (
          <p className="mt-0.5 text-xs font-medium text-amber-700">
            ไม่ตรง Role: {i.wrong.join(" · ")}
          </p>
        )}
      </div>
      {i.status === "pending" ? (
        <div className="ml-auto flex gap-1.5">
          <Submit name="one" value={`approve:${i.id}`} className="bg-emerald-600 text-white hover:bg-emerald-700">
            ✓ รับ
          </Submit>
          <Submit name="one" value={`reject:${i.id}`} className="text-neutral-600 hover:bg-neutral-100">
            ปฏิเสธ
          </Submit>
        </div>
      ) : (
        <div className="ml-auto flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              i.status === "approved"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-rose-100 text-rose-700"
            }`}
          >
            {i.status === "approved" ? "รับแล้ว ✓" : "ปฏิเสธ"}
          </span>
          {i.status === "rejected" && (
            <Submit name="one" value={`undo:${i.id}`} className="border border-neutral-300 text-neutral-600 hover:bg-neutral-100">
              ↩︎ กดคืน
            </Submit>
          )}
        </div>
      )}
    </div>
  );

  return (
    <form action={action} className="space-y-3">
      {chosen.map((i) => (
        <input key={i.id} type="hidden" name="app_id" value={i.id} />
      ))}

      {pending.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {fits.length > 0 && fits.length < pending.length && (
            <Pick onClick={() => setPicked(new Set(fits.map((i) => i.id)))}>
              เลือกคนที่ตรง Role ({fits.length})
            </Pick>
          )}
          <Pick onClick={() => setPicked(new Set(pending.map((i) => i.id)))}>
            เลือกทั้งหมด ({pending.length})
          </Pick>
          {chosen.length > 0 && <Pick onClick={() => setPicked(new Set())}>ไม่เลือก</Pick>}
        </div>
      )}

      <div className="space-y-2">{pending.map(row)}</div>

      {done.length > 0 && (
        <details open={pending.length === 0}>
          <summary className="cursor-pointer py-1 text-sm font-semibold text-neutral-600">
            ตรวจแล้ว {done.length} คน
          </summary>
          <div className="space-y-2 pt-2">{done.map(row)}</div>
        </details>
      )}

      {chosen.length > 0 && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-[#1D4ED8]/30 bg-white p-3 shadow-lg">
          <b className="mr-auto text-sm text-neutral-800">เลือก {chosen.length} คน</b>
          <Submit name="decision" value="reject" className="border border-neutral-300 text-neutral-700 hover:bg-neutral-100">
            ปฏิเสธที่เลือก
          </Submit>
          <Submit name="decision" value="approve" className="bg-emerald-600 text-white hover:bg-emerald-700">
            ✓ รับที่เลือกเข้างาน
          </Submit>
        </div>
      )}
    </form>
  );
}

function Pick({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
    >
      {children}
    </button>
  );
}

function Submit({
  name,
  value,
  className,
  children,
}: {
  name: string;
  value: string;
  className: string;
  children: React.ReactNode;
}) {
  const { pending, data } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${className}`}
    >
      {pending && data?.get(name) === value ? "กำลังบันทึก..." : children}
    </button>
  );
}
