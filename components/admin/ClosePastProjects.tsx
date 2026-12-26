"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";

// งานที่เลยวันถ่ายแล้วแต่ยังไม่ปิด — ติ๊กแล้วปิดทีเดียว (เปลี่ยนสถานะอย่างเดียว)
export function ClosePastProjects({
  items,
  action,
}: {
  items: { id: string; name: string; date: string; influencer: boolean }[];
  action: (formData: FormData) => Promise<void>;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const all = picked.size === items.length;
  return (
    <details className="rounded-xl border border-neutral-200">
      <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold text-neutral-800">
        เลยวันถ่ายแล้ว ยังไม่ปิดงาน {items.length} งาน
      </summary>
      <form action={action} className="space-y-2 border-t border-neutral-100 p-3">
        {items.map((p) => (
          <label key={p.id} className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              name="project_id"
              value={p.id}
              checked={picked.has(p.id)}
              onChange={() =>
                setPicked((old) => {
                  const next = new Set(old);
                  if (!next.delete(p.id)) next.add(p.id);
                  return next;
                })
              }
              className="mt-0.5 size-4 shrink-0 accent-[#1D4ED8]"
            />
            <span className="min-w-0 flex-1">
              <Link href={`/admin/projects/${p.id}`} className="text-neutral-800 hover:text-[#1D4ED8] hover:underline">
                {p.name}
              </Link>
              <span className="block text-xs text-neutral-500">
                ถ่าย {p.date}
                {p.influencer ? " · งาน Influencer" : ""}
              </span>
            </span>
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <CloseButton n={picked.size} />
          <button
            type="button"
            onClick={() => setPicked(all ? new Set() : new Set(items.map((p) => p.id)))}
            className="text-xs text-neutral-600 underline"
          >
            {all ? "ไม่เลือกทั้งหมด" : "เลือกทั้งหมด"}
          </button>
        </div>
      </form>
    </details>
  );
}

function CloseButton({ n }: { n: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || n === 0}
      className="rounded-full bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
    >
      {pending ? "กำลังปิดงาน..." : `ปิดงานที่เลือก (${n})`}
    </button>
  );
}
