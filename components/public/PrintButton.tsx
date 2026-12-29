"use client";

/** inline = วางในหัวรายงานแทนปุ่มลอย (จอมือถือปุ่มลอยบังตัวเลข) */
export function PrintButton({ inline = false }: { inline?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`no-print flex items-center gap-2 bg-gradient-to-r from-[#1D4ED8] to-[#B82233] text-sm font-semibold text-white transition hover:opacity-95 ${
        inline ? "rounded-lg px-4 py-2" : "fixed right-5 bottom-5 z-30 rounded-full px-5 py-3 shadow-lg"
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {inline ? "บันทึก PDF" : "บันทึกเป็น PDF / พิมพ์"}
    </button>
  );
}
