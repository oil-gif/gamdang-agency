"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { todayTH } from "@/lib/datetime";
import { ageMonths, ageText, digits, MONTHS, parseDob, splitDob, toCE, type DobParts } from "@/lib/dob";

/**
 * ช่องวันเกิด: พิมพ์วันกับปีได้เลย เลือกเดือนจากชื่อ
 *
 * แทน <input type="date"> เพราะปฏิทินของ Android เปิดมาที่เดือนปัจจุบัน คนไม่รู้ว่า
 * กดที่เลขปีได้ เลยเลื่อนย้อนทีละเดือนหลายสิบปี (พี่เจ้าของแจ้ง 2026-12-30)
 * ค่าที่ส่งในฟอร์มเหมือนเดิม: name="dob" เป็น YYYY-MM-DD (ค.ศ.)
 *
 * เปลี่ยนค่าจากข้างนอก (เช่น เลือกโปรไฟล์เดิม) ให้เปลี่ยน key ของคอมโพเนนต์
 */
export function DobInput({
  id = "dob",
  name = "dob",
  defaultValue,
  required = false,
}: {
  id?: string;
  name?: string;
  defaultValue?: string | null;
  required?: boolean;
}) {
  const [v, setV] = useState<DobParts>(() => splitDob(defaultValue));
  /** ปี พ.ศ. ที่เพิ่งแปลงให้ — ไว้บอกว่าเลขในช่องเปลี่ยนเพราะอะไร */
  const [fromBE, setFromBE] = useState("");
  // ฟอร์มถูกล้าง (React ล้างให้หลังบันทึกสำเร็จ) → กลับไปเป็นค่าตั้งต้นเหมือนช่องอื่น
  // ไม่งั้นแอดมินเพิ่มคิวคนถัดไปแล้ววันเกิดคนก่อนติดไปด้วย
  const rootRef = useRef<HTMLDivElement>(null);
  const latest = useRef(defaultValue);
  useLayoutEffect(() => {
    latest.current = defaultValue;
  });
  useEffect(() => {
    const form = rootRef.current?.closest("form");
    // รอให้ค่าตั้งต้นใหม่จากฐานข้อมูลเข้ามาก่อน (ล้างกับอัปเดตเกิดในรอบเดียวกัน)
    const onReset = () =>
      queueMicrotask(() => {
        setV(splitDob(latest.current));
        setFromBE("");
      });
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, []);
  const today = todayTH();
  const { iso, error, at } = parseDob(v, today);
  // ช่องไม่บังคับ: เริ่มกรอกแล้วต้องกรอกให้ครบ ไม่งั้นข้อมูลหายเงียบๆ
  const need = required || Boolean(v.day || v.month || v.year);

  const box =
    "h-12 w-full min-w-0 rounded-xl border bg-white text-center text-base tabular-nums outline-none transition placeholder:text-neutral-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20";
  const line = (bad: boolean) => (bad ? "border-rose-400" : "border-neutral-300");
  const yearHint = v.year.length > 0 && v.year.length < 4 ? "ใส่ปี ค.ศ. 4 หลัก เช่น 1990 (4-digit year)" : "";

  // setCustomValidity = เบราว์เซอร์ไม่ให้ส่ง และเลื่อนไปเตือนที่ช่องที่ผิด
  return (
    <div ref={rootRef} role="group" aria-label="วันเกิด (Date of birth)">
      <input type="hidden" name={name} value={iso} />
      <div className="grid grid-cols-[1fr_1.6fr_1.3fr] gap-2">
        <input
          id={id}
          ref={(el) => el?.setCustomValidity(at === "day" ? error : "")}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="next"
          aria-label="วันที่เกิด (Day)"
          placeholder="วัน Day"
          required={need}
          value={v.day}
          onChange={(e) => setV({ ...v, day: digits(e.target.value, 2) })}
          className={`${box} px-1 ${line(at === "day")}`}
        />
        <div className="relative">
          <select
            aria-label="เดือนเกิด (Month)"
            required={need}
            value={v.month}
            onChange={(e) => setV({ ...v, month: e.target.value })}
            className={`${box} appearance-none pr-6 pl-1 ${line(false)} ${v.month ? "" : "text-neutral-400"}`}
          >
            <option value="">เดือน Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1} className="text-neutral-900">
                {m}
              </option>
            ))}
          </select>
          <svg
            aria-hidden
            viewBox="0 0 12 8"
            className="pointer-events-none absolute top-1/2 right-2.5 w-3 -translate-y-1/2 fill-none stroke-neutral-500 stroke-2"
          >
            <path d="M1 1.5 6 6.5 11 1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <input
          ref={(el) => el?.setCustomValidity(at === "year" ? error : yearHint)}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="ปีเกิด ค.ศ. (Year, A.D.)"
          placeholder="ปี ค.ศ. Year"
          required={need}
          value={v.year}
          onChange={(e) => {
            setV({ ...v, year: digits(e.target.value, 4) });
            setFromBE("");
          }}
          // แปลงตอนพิมพ์เสร็จ ไม่เปลี่ยนเลขใต้นิ้วระหว่างพิมพ์
          onBlur={() => {
            const ce = toCE(v.year);
            if (ce === v.year) return;
            setFromBE(v.year);
            setV({ ...v, year: ce });
          }}
          className={`${box} px-1 ${line(at === "year")}`}
        />
      </div>
      <p aria-live="polite" className="mt-1.5 text-sm">
        {error ? (
          <span className="text-rose-700">{error}</span>
        ) : iso ? (
          <span className="font-semibold text-[#1D4ED8]">
            อายุ {ageText(iso, today)}
            <span className="font-normal text-neutral-600">
              {fromBE || toCE(v.year) !== v.year
                ? ` · พ.ศ. ${fromBE || v.year} = ค.ศ. ${iso.slice(0, 4)}`
                : ` (Age ${Math.floor(ageMonths(iso, today) / 12)})`}
            </span>
          </span>
        ) : (
          <span className="text-xs text-neutral-600">
            ใส่ปีเป็น ค.ศ. เช่น 1990 (Year in A.D., e.g. 1990)
          </span>
        )}
      </p>
    </div>
  );
}
