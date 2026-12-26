"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// LINE ส่งไม่ออก (โควตาเต็ม/ไม่ผูก LINE) → คัดลอกข้อความไปส่งเอง
// คัดลอกแล้วยังไม่ถือว่าแจ้ง — ต้องกด "ส่งให้ลูกค้าแล้ว" อีกที กันคัดลอกแล้วลืมส่ง
export function BookingCopyButton({
  text,
  notified,
  action,
  hiddenFields,
  strong = false,
}: {
  text: string;
  /** แจ้งไปแล้ว → เหลือแค่ปุ่มคัดลอก */
  notified: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (formData: FormData) => any;
  hiddenFields: Record<string, string>;
  strong?: boolean;
}) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={strong ? "default" : "outline"}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("copied");
          } catch {
            setState("manual"); // เบราว์เซอร์ไม่ให้คัดลอก → โชว์ข้อความให้ลากเอง
          }
        }}
      >
        {state === "copied" ? "คัดลอกแล้ว ✓" : "📋 คัดลอกข้อความยืนยัน"}
      </Button>
      {state !== "idle" && !notified && (
        <form action={action}>
          {Object.entries(hiddenFields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <Button
            type="submit"
            size="sm"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            ส่งให้ลูกค้าแล้ว
          </Button>
        </form>
      )}
      {state === "manual" && (
        <textarea
          readOnly
          value={text}
          rows={8}
          aria-label="ข้อความยืนยัน"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-lg border border-neutral-300 bg-white p-2 text-xs"
        />
      )}
    </>
  );
}
