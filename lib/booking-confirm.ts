import { thaiDateLabel } from "@/lib/booking";
import { ACK_LABEL } from "@/lib/booking-ack";
import { BOOKING } from "@/lib/constants";

// ข้อความยืนยันรอบถ่ายโปรไฟล์ — ใช้ร่วมกันทั้งที่ระบบส่ง LINE และปุ่มคัดลอก
// via "copy" = แอดมินวางส่งเอง ไม่มีปุ่มรับทราบใต้ข้อความ → ขอให้พิมพ์ตอบแทน

export type ConfirmBooking = {
  full_name: string;
  nickname?: string | null;
  hour: string;
  package: string;
  rescheduled_from_date?: string | null;
  rescheduled_from_hour?: string | null;
};

export function bookingConfirmText(
  b: ConfirmBooking,
  day: { shoot_date: string; location?: string | null } | null,
  via: "line" | "copy",
) {
  const pkg = BOOKING.packages[b.package as keyof typeof BOOKING.packages];
  return [
    "✅ แก้มแดง ยืนยันรอบถ่ายโปรไฟล์",
    [b.full_name, b.nickname ? `(${b.nickname})` : ""].filter(Boolean).join(" "),
    // ย้ายมาจากรอบที่ขอเลื่อน (migration 029) — บอกให้ชัดว่ารอบเดิมยกเลิกแล้ว
    ...(b.rescheduled_from_date
      ? [
          `เลื่อนจากรอบ ${thaiDateLabel(b.rescheduled_from_date)}${b.rescheduled_from_hour ? ` ${b.rescheduled_from_hour} น.` : ""} มาเป็นรอบใหม่ด้านล่างเรียบร้อยแล้วค่ะ`,
        ]
      : []),
    "",
    `วันถ่าย: ${day ? thaiDateLabel(day.shoot_date) : "-"}${day?.location ? ` · ${day.location}` : ""}`,
    `รอบ: ${b.hour} น. · ${pkg ? `${pkg.name} (${pkg.subtitle})` : b.package}`,
    "",
    "ใกล้วันถ่ายทีมงานจะส่งแจ้งเตือนอีกครั้งค่ะ",
    "",
    via === "line"
      ? `📌 รบกวนกดปุ่ม "${ACK_LABEL}" ด้านล่าง (หรือพิมพ์ตอบกลับ รับทราบ) เพื่อยืนยันรอบถ่ายด้วยนะคะ`
      : "📌 รบกวนพิมพ์ตอบกลับ รับทราบ เพื่อยืนยันรอบถ่ายด้วยนะคะ",
    "",
    "ระหว่างรอถ่ายรูปและคอมการ์ดจากแก้มแดง สามารถจัดการโปรไฟล์และเพิ่มรูปถ่ายของตนเองก่อนได้ที่",
    `https://liff.line.me/${process.env.NEXT_PUBLIC_LIFF_ID ?? "2010689219-wGKbITGb"}`,
  ].join("\n");
}
