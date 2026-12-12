"use client";

import { useEffect, useState } from "react";

// ===== ลิงก์หน้าจองเดียวใช้ได้ทุกช่องทาง (ขอ 2026-12-12) =====
//
// ปัญหา: กดลิงก์ app.gamdangagency.com/booking ในแชท LINE จะเปิดใน "เบราว์เซอร์
// ของแอป LINE" (UA `Line/x.y.z`) ซึ่ง LIFF ไม่นับว่าอยู่ในแอป (ต้องเป็น
// `Line/x.y.z LIFF`) → BookingWizard ผูก LINE ไม่ได้ คิวไม่มี line_user_id
// แอดมินกดอนุมัติแล้ว LINE ยืนยันไม่ถึงใคร (เจอจริง 4 คิว 11–12 ธ.ค.)
//
// แก้: เจอว่าอยู่ในแอป LINE แต่ยังไม่ใช่ LIFF → พาไปเปิดผ่าน liff.line.me ของ
// LIFF หน้าจอง (endpoint = /booking) — ทางเดียวกับหน้า casting (CastingApply)
// เปิดจาก Facebook/Safari/Chrome = ไม่ยุ่ง (liff.line.me เปิดนอกแอปไม่ได้)
//
// ⚠️ กันลูป สี่ชั้น — เด้งวนเมื่อไหร่ หน้าจองใช้ไม่ได้เลย
//   1. UA เป็น LIFF อยู่แล้ว → ไม่เด้ง (ขากลับจาก LIFF อยู่ในกลุ่มนี้)
//   2. URL มี ?liff=1 (ขากลับ) หรือ liff.state (LIFF กำลังคืน query) → ไม่เด้ง
//   3. เด้งได้ครั้งเดียวต่อ session (sessionStorage)
//   4. LIFF อาจเปิด webview ใหม่ที่ storage ว่าง → ยังมีชั้น 1–2 กันอยู่
export function OpenInLineApp({ liffId }: { liffId?: string }) {
  const [going, setGoing] = useState(false);

  useEffect(() => {
    if (!liffId) return;
    const ua = navigator.userAgent || "";
    const inLine = /Line\/\d+\.\d+\.\d+/.test(ua);
    const inLiff = /Line\/\d+\.\d+\.\d+ LIFF/.test(ua);
    if (!inLine || inLiff) return;

    const q = new URLSearchParams(window.location.search);
    if (q.get("liff") === "1" || q.has("liff.state")) return;

    const KEY = "gd_booking_liff_once";
    try {
      if (sessionStorage.getItem(KEY) === "1") return;
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* เขียน storage ไม่ได้ — ยังมีชั้น 1–2 กันลูปอยู่ */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGoing(true);
    window.location.replace(`https://liff.line.me/${liffId}?liff=1`);
  }, [liffId]);

  if (!going) return null;
  // ข้อความคั่นระหว่างเด้ง — ไม่ให้เห็นฟอร์มกะพริบแล้วหายไป
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/95 px-6 text-center">
      <p className="text-sm font-medium text-neutral-600">
        กำลังเปิดหน้าจองในแอป LINE…
        <br />
        <span className="text-neutral-400">Opening in the LINE app…</span>
      </p>
    </div>
  );
}
