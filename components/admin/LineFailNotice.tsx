import { BookingCopyButton } from "@/components/admin/BookingCopyButton";
import { LINE_FAIL_TEXT, type LineFailReason } from "@/lib/line-messaging";

// อนุมัติสำเร็จแต่ LINE ส่งไม่ออก — ต้องบอกแอดมินให้ชัด พร้อมปุ่มคัดลอกไปส่งเอง
// (โควตาฟรีของ LINE คือ 300 ข้อความ/เดือน)
export function LineFailNotice({
  reason,
  booking,
  copy,
}: {
  reason: string;
  booking: { name: string; phone: string | null; lineId: string | null } | null;
  copy: React.ComponentProps<typeof BookingCopyButton> | null;
}) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm"
    >
      <p className="font-bold text-amber-900">
        ⚠️ อนุมัติแล้ว แต่ LINE ส่งไม่ออก{booking ? ` — รบกวนแจ้ง ${booking.name} เอง` : ""}
      </p>
      <p className="text-amber-800">
        {reason === "no-line"
          ? "คนนี้ไม่ได้ผูก LINE กับระบบ"
          : (LINE_FAIL_TEXT[reason as LineFailReason] ?? LINE_FAIL_TEXT.failed)}
      </p>
      {booking && (
        <p className="font-medium text-neutral-800">
          📞 {booking.phone ?? "-"}
          {booking.lineId ? ` · LINE: ${booking.lineId}` : ""}
        </p>
      )}
      {copy && (
        <div className="flex flex-wrap items-center gap-2">
          <BookingCopyButton {...copy} strong />
        </div>
      )}
    </div>
  );
}
