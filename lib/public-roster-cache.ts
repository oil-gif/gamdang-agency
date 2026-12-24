import "server-only";
import { revalidateTag } from "next/cache";

export const PUBLIC_ROSTER_TAG = "public-roster";

// เรียกทุกครั้งที่แก้อะไรที่มีผลกับหน้า /talents (ข้อมูล รูป ดาว อนุมัติ ลบ ฯลฯ)
// คนถัดไปที่เปิด /talents จะได้ข้อมูลใหม่ทันที
//
// expire: 0 = ทิ้งของเก่าเลย ไม่ใช่ "max" ที่ยังส่งของเก่าให้อีก 1 คน —
// คนที่กดขอลบประวัติต้องหายจากหน้าสาธารณะทันที
//
// ห้าม throw เด็ดขาด: ถูกเรียกจากหน้าสมัคร/อัพรูป/casting ถ้าล้างแคชไม่สำเร็จ
// ก็แค่รอหมดอายุเอง (ดู ROSTER_TTL) ไม่ใช่ทำให้คนสมัครไม่ผ่าน
export function refreshPublicRoster() {
  try {
    revalidateTag(PUBLIC_ROSTER_TAG, { expire: 0 });
  } catch (e) {
    console.error("refreshPublicRoster failed", e);
  }
}
