"use client";

import { useEffect, useState } from "react";

// เตือนตอนกรอกชื่อจริง/นามสกุลลงช่องชื่อเล่น (ช่องนี้ขึ้นหน้าเว็บสาธารณะ — เจอ
// ชื่อเต็มของเด็กขึ้นเว็บมาแล้ว 48 คน 2026-12-24) · เตือนอย่างเดียว ไม่บล็อก
// เพราะชื่อเล่นสองคำมีจริง เช่น "Ton Aor", "Lin Lin"
const TITLE =
  /^\s*(ด\.?\s?[ชญ]\.|ดช\.|ดญ\.|เด็กชาย|เด็กหญิง|นางสาว|น\.\s?ส\.|นาย(\s|\S{4,})|นาง\s|(mr|mrs|ms|miss|master)\b\.?\s)/i;

export function NicknameHint({ inputId }: { inputId: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(inputId) as HTMLInputElement | null;
    if (!el) return;
    const check = () => {
      const v = el.value.trim();
      setShow(TITLE.test(v) || v.split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length > 1);
    };
    check();
    el.addEventListener("input", check);
    return () => el.removeEventListener("input", check);
  }, [inputId]);
  if (!show) return null;
  return (
    <p role="status" className="text-xs leading-4 text-amber-700">
      ใส่แค่ชื่อเล่นนะคะ ไม่ต้องใส่คำนำหน้า ชื่อจริง หรือนามสกุล เพราะช่องนี้แสดงบนหน้าเว็บ
      <span className="block text-amber-600/80">
        Nickname only, please. No title, legal name or surname; this is shown publicly.
      </span>
    </p>
  );
}
