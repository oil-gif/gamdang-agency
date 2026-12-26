"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// กรอบรูปแนวนอน 3:2 หลังบ้าน — 451 คนมีแต่คอมการ์ด (แนวนอน ~1.45:1) วงกลมเดิม
// ตัดจนดูไม่ออก · object-contain = เห็นทั้งใบ รูปตั้งก็ไม่โดนตัดหน้า
// แตะเพื่อดูใหญ่ (ปิดได้ด้วย zoom={false} เวลาการ์ดทั้งใบเป็นลิงก์อยู่แล้ว)
export function TalentThumb({
  path,
  name,
  className = "w-[108px] sm:w-[132px]",
  zoom = true,
}: {
  path: string | null | undefined;
  name?: string | null;
  className?: string;
  zoom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const frame = `block aspect-[3/2] shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100 ${className}`;
  if (!path) {
    return (
      <div className={`${frame} !flex items-center justify-center text-[10px] text-neutral-400`}>
        ไม่มีรูป
      </div>
    );
  }
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/photo/${path}?w=320`}
      alt={name ?? ""}
      loading="lazy"
      className="size-full object-contain"
    />
  );
  if (!zoom) return <div className={frame}>{img}</div>;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`ดูรูปใหญ่ ${name ?? ""}`}
        className={`${frame} cursor-zoom-in hover:border-[#1D4ED8]`}
      >
        {img}
      </button>
      {open &&
        createPortal(
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="ปิดรูป"
            className="fixed inset-0 z-[100] flex cursor-zoom-out items-center justify-center bg-black/80 p-4"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/photo/${path}`}
              alt={name ?? ""}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </button>,
          document.body,
        )}
    </>
  );
}
