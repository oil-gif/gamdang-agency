"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { formatFollowers } from "@/lib/social";
import type { Suggestion } from "@/lib/suggest";

// ตารางเลือกหลายคนแล้วเพิ่มทีเดียว (หน้าแนะนำ Talent) — แตะการ์ด = เลือก
export function SuggestPicker({
  matches,
  matchTotal,
  partial,
  partialTotal,
  roleTitle,
  profileFrom,
  action,
}: {
  matches: Suggestion[];
  matchTotal: number;
  partial: Suggestion[];
  partialTotal: number;
  roleTitle: string | null;
  profileFrom: string;
  action: (formData: FormData) => Promise<void>;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allPicked = matches.length > 0 && matches.every((m) => picked.has(m.id));

  const grid = (items: Suggestion[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((t) => (
        <Card
          key={t.id}
          t={t}
          on={picked.has(t.id)}
          onToggle={() => toggle(t.id)}
          profileHref={`/admin/talents/${t.id}?from=${profileFrom}`}
        />
      ))}
    </div>
  );

  return (
    <form action={action} className="space-y-6 pb-24">
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="talent_id" value={id} />
      ))}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold text-[#1D4ED8]">ตรงเงื่อนไข {matchTotal} คน</h2>
          {matches.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setPicked((old) => {
                  const next = new Set(old);
                  for (const m of matches) {
                    if (allPicked) next.delete(m.id);
                    else next.add(m.id);
                  }
                  return next;
                })
              }
              className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
            >
              {allPicked ? "ไม่เลือกทั้งหมด" : `เลือกทั้งหมด (${matches.length})`}
            </button>
          )}
          {matchTotal > matches.length && (
            <span className="text-xs text-neutral-500">
              แสดง {matches.length} คนแรก กรองให้แคบลงเพื่อดูคนอื่น
            </span>
          )}
        </div>
        {matches.length > 0 ? (
          grid(matches)
        ) : (
          <p className="rounded-lg border border-dashed bg-white p-6 text-center text-sm text-neutral-500">
            ยังไม่มีคนที่ตรงทุกข้อ ลองขยายช่วงอายุหรือเอาเชื้อชาติบางข้อออก
          </p>
        )}
      </section>

      {partial.length > 0 && (
        <details className="space-y-3">
          <summary className="cursor-pointer text-sm font-semibold text-neutral-600">
            อาจจะตรง {partialTotal} คน (กรอกข้อมูลไม่ครบ ต้องดูรูปเอง)
          </summary>
          <div className="pt-3">{grid(partial)}</div>
        </details>
      )}

      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <b className="shrink-0 text-sm text-neutral-800">เลือก {picked.size} คน</b>
            <button
              type="button"
              onClick={() => setPicked(new Set())}
              className="shrink-0 text-xs text-neutral-500 underline"
            >
              ล้าง
            </button>
            <span className="flex-1" />
            <AddButton roleTitle={roleTitle} />
          </div>
        </div>
      )}
    </form>
  );
}

function AddButton({ roleTitle }: { roleTitle: string | null }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-w-0 truncate rounded-full bg-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1a44c2] disabled:opacity-50"
    >
      {pending ? "กำลังเพิ่ม..." : `+ เพิ่มเข้า ${roleTitle ?? "โปรเจกต์"}`}
    </button>
  );
}

function Card({
  t,
  on,
  onToggle,
  profileHref,
}: {
  t: Suggestion;
  on: boolean;
  onToggle: () => void;
  profileHref: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border-2 bg-white ${
        on ? "border-[#1D4ED8]" : "border-neutral-200"
      }`}
    >
      <label className="block cursor-pointer">
        <input
          type="checkbox"
          checked={on}
          onChange={onToggle}
          aria-label={`เลือก ${t.name}`}
          className="absolute left-2 top-2 z-10 size-5 accent-[#1D4ED8]"
        />
        <div className="aspect-[3/4] bg-neutral-100">
          {t.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={t.photo}
              alt=""
              loading="lazy"
              className="size-full object-cover object-top"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-xs text-neutral-400">
              ไม่มีรูป
            </span>
          )}
        </div>
        <div className="space-y-1 p-2.5 pb-8">
          <p className="text-sm font-semibold break-words text-neutral-800">
            {t.name}
            {t.nameTh && (
              <span className="font-normal text-neutral-500"> ({t.nameTh})</span>
            )}
          </p>
          <p className="text-xs text-neutral-600">{t.facts.join(" · ")}</p>
          {t.rating > 0 && (
            <p className="text-xs text-amber-500" aria-label={`${t.rating} ดาว`}>
              {"★".repeat(t.rating)}
            </p>
          )}
          {t.followers > 0 && (
            <p className="text-xs text-neutral-600">
              ผู้ติดตาม {formatFollowers(t.followers)}
            </p>
          )}
          {t.applied && <Tag tone="bg-amber-100 text-amber-800">สมัครงานนี้: {t.applied}</Tag>}
          {t.chosen > 0 && (
            <Tag tone="bg-emerald-100 text-emerald-800">ลูกค้าเคยเลือก {t.chosen} งาน</Tag>
          )}
          {t.busy && (
            <Tag tone="bg-rose-100 text-rose-700">รับงานอื่นวันเดียวกัน: {t.busy}</Tag>
          )}
          {t.draft && <Tag tone="bg-sky-100 text-sky-700">ใบร่าง มีแต่คอมการ์ด</Tag>}
          {t.missing.length > 0 && (
            <Tag tone="bg-neutral-100 text-neutral-600">ไม่ได้กรอก{t.missing.join(" ")}</Tag>
          )}
        </div>
      </label>
      <a
        href={profileHref}
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-2 left-2.5 text-xs text-[#1D4ED8] hover:underline"
      >
        ดูโปรไฟล์ <span className="font-mono text-[10px] text-neutral-400">{t.code}</span>
      </a>
    </div>
  );
}

function Tag({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={`mr-1 inline-block max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      {children}
    </span>
  );
}
