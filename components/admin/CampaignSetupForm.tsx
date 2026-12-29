"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export type SetupRow = {
  id: string;
  name: string;
  fee: number | null;
  price: number | null;
  draft: string | null;
  post: string | null;
};
type Field = "fee" | "price" | "draft" | "post";
type Values = Record<string, Record<Field, string>>;

const FIELDS: { key: Field; label: string; type: "text" | "date" }[] = [
  { key: "fee", label: "ค่าตัว", type: "text" },
  { key: "price", label: "ราคาลูกค้า", type: "text" },
  { key: "draft", label: "ส่งดราฟต์", type: "date" },
  { key: "post", label: "วันโพสต์", type: "date" },
];
const num = (v: string) => Number(v.replace(/[,\s฿]/g, "")) || 0;
const input =
  "h-9 w-full min-w-0 rounded-md border border-neutral-300 bg-white px-2 text-sm tabular-nums outline-none focus:border-[#1D4ED8]";

function Save() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "กำลังบันทึก..." : "บันทึก"}
    </Button>
  );
}

/** ราคาและกำหนดส่งของทุกคน — แถวบนสุดใส่วันครั้งเดียวให้ทุกคน */
export function CampaignSetupForm({
  rows,
  action,
}: {
  rows: SetupRow[];
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [v, setV] = useState<Values>(() =>
    Object.fromEntries(
      rows.map((r) => [
        r.id,
        {
          fee: r.fee?.toString() ?? "",
          price: r.price?.toString() ?? "",
          draft: r.draft ?? "",
          post: r.post ?? "",
        },
      ]),
    ),
  );
  const set = (id: string, key: Field, value: string) =>
    setV((s) => ({ ...s, [id]: { ...s[id], [key]: value } }));
  const setAll = (key: Field, value: string) =>
    setV((s) =>
      Object.fromEntries(Object.entries(s).map(([id, x]) => [id, { ...x, [key]: value }])),
    );
  const sum = (key: Field) => Object.values(v).reduce((s, x) => s + num(x[key]), 0);
  const grid =
    "grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.2fr)_repeat(4,minmax(0,1fr))] sm:items-center";

  return (
    <form action={action} className="space-y-3">
      <div className={`${grid} rounded-lg bg-neutral-50 p-2`}>
        <span className="col-span-2 text-sm font-medium text-neutral-700 sm:col-span-3">
          ตั้งวันเดียวกันทุกคน
        </span>
        {(["draft", "post"] as const).map((k) => (
          <label key={k} className="text-xs text-neutral-600">
            {k === "draft" ? "ส่งดราฟต์" : "วันโพสต์"}
            <input type="date" className={input} onChange={(e) => setAll(k, e.target.value)} />
          </label>
        ))}
      </div>

      <div className="divide-y divide-neutral-100">
        {rows.map((r) => (
          <div key={r.id} className={`${grid} py-2`}>
            <b className="col-span-2 truncate text-sm text-neutral-800 sm:col-span-1">{r.name}</b>
            {FIELDS.map((f) => (
              <label key={f.key} className="text-xs text-neutral-600">
                {f.label}
                <input
                  name={`${f.key}_${r.id}`}
                  type={f.type}
                  inputMode={f.type === "text" ? "numeric" : undefined}
                  value={v[r.id][f.key]}
                  onChange={(e) => set(r.id, f.key, e.target.value)}
                  className={input}
                />
              </label>
            ))}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3">
        <p className="text-sm tabular-nums text-neutral-600">
          ค่าตัวรวม <b className="text-neutral-900">฿{sum("fee").toLocaleString("en-US")}</b> ·
          ราคาลูกค้ารวม{" "}
          <b className="text-neutral-900">฿{sum("price").toLocaleString("en-US")}</b>
        </p>
        <Save />
      </div>
      <p className="text-xs text-neutral-500">
        ไม่ใส่วันส่งดราฟต์ = งานนี้โพสต์ได้เลย · ใส่ราคาลูกค้าครบทุกคนที่โพสต์แล้ว
        รายงานลูกค้าจะขึ้นงบรวมและต้นทุนต่อวิว (ไม่โชว์ราคารายคน)
      </p>
    </form>
  );
}
