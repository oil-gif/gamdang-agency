"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { matchByFileName, type QueuePerson } from "@/lib/compcard-match";
import { shrinkImage } from "@/lib/shrink-image";

type Item = {
  key: number;
  file: File;
  preview: string;
  person: string; // "" = ยังไม่เลือก
  error?: string;
};

let nextKey = 1;

// เลือกคอมการ์ดหลายใบ → จับคู่กับคนในคิวจากชื่อไฟล์ → ตรวจแล้วบันทึกทีเดียว
export function CompcardBulkUpload({ people }: { people: QueuePerson[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [left, setLeft] = useState(0);
  const [saved, setSaved] = useState(0);
  const busy = left > 0;

  const used = items.map((i) => i.person).filter(Boolean);
  const isDup = (id: string) => id !== "" && used.filter((u) => u === id).length > 1;
  const ready = items.filter((i) => i.person && !isDup(i.person));

  function add(files: FileList | null) {
    if (!files) return;
    setSaved(0);
    const fresh = Array.from(files).map((file) => ({
      key: nextKey++,
      file,
      preview: URL.createObjectURL(file),
      person: matchByFileName(file.name, people) ?? "",
    }));
    setItems((old) => [...old, ...fresh]);
    if (fileRef.current) fileRef.current.value = "";
  }

  function drop(item: Item) {
    URL.revokeObjectURL(item.preview);
    setItems((old) => old.filter((i) => i.key !== item.key));
  }

  const patch = (key: number, p: Partial<Item>) =>
    setItems((old) => old.map((i) => (i.key === key ? { ...i, ...p } : i)));

  async function save() {
    const queue = ready;
    setLeft(queue.length);
    setSaved(0);
    // ทีละใบ กันแรมฝั่งเซิร์ฟเวอร์ล้น · ใบที่พลาดค้างไว้ให้กดใหม่
    for (const item of queue) {
      try {
        const res = await fetch("/api/compcard-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ talent_id: item.person, data: await shrinkImage(item.file) }),
        });
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
        drop(item);
        setSaved((n) => n + 1);
      } catch (e) {
        patch(item.key, {
          error: (e instanceof Error && e.message) || "อัพไม่สำเร็จ ลองกดบันทึกอีกครั้ง",
        });
      } finally {
        setLeft((n) => n - 1);
      }
    }
    router.refresh();
  }

  return (
    <section className="space-y-3 rounded-xl border border-[#1D4ED8]/25 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="font-semibold text-[#1D4ED8]">อัพคอมการ์ดหลายใบรวดเดียว</h2>
          <p className="text-xs text-neutral-500">
            ตั้งชื่อไฟล์เป็นชื่อเล่นหรือรหัส ระบบจับคู่คนให้เอง
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => add(e.target.files)}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="rounded-full bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          📤 เลือกรูปคอมการ์ด
        </button>
      </div>

      {saved > 0 && !busy && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          ✓ บันทึกแล้ว {saved} ใบ
        </p>
      )}

      {items.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => {
              const dup = isDup(i.person);
              return (
                <div
                  key={i.key}
                  className={`space-y-2 rounded-xl border p-2 ${
                    i.person && !dup ? "border-emerald-300" : "border-amber-300"
                  }`}
                >
                  <div className="aspect-[3/2] overflow-hidden rounded-lg bg-neutral-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i.preview} alt="" className="size-full object-contain" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">
                      {i.file.name}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => drop(i)}
                      className="text-xs text-neutral-500 hover:text-rose-600"
                    >
                      เอาออก
                    </button>
                  </div>
                  <select
                    value={i.person}
                    disabled={busy}
                    onChange={(e) => patch(i.key, { person: e.target.value, error: undefined })}
                    aria-label={`คอมการ์ดใบนี้ของใคร ${i.file.name}`}
                    className="h-9 w-full rounded-lg border border-neutral-300 bg-white px-2 text-sm"
                  >
                    <option value="">— เลือกว่าเป็นของใคร —</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.nameTh && p.nameTh !== p.name ? ` (${p.nameTh})` : ""} · {p.code}
                      </option>
                    ))}
                  </select>
                  {dup && <p className="text-xs text-amber-700">เลือกคนนี้ไว้ 2 ใบ</p>}
                  {i.error && <p className="text-xs text-rose-600">{i.error}</p>}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            disabled={busy || ready.length === 0}
            onClick={save}
            className="rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? `กำลังบันทึก... เหลือ ${left} ใบ` : `✓ บันทึก ${ready.length} ใบ`}
          </button>
          {ready.length < items.length && !busy && (
            <span className="ml-3 text-xs text-amber-700">
              อีก {items.length - ready.length} ใบยังไม่ได้เลือกคน
            </span>
          )}
        </>
      )}
    </section>
  );
}
