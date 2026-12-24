import { calculateAge } from "@/lib/age";

// ข้อความยินยอม (พี่เจ้าของอนุมัติ 2026-12-24) — ใช้ในหน้าสมัคร Apply
// (ครบ 3 ข้อ) และหน้าจองถ่าย (ข้อ 1 ข้อเดียว ไม่บังคับ) · ฟอร์ม casting ไม่ถาม (พี่กำหนด)
// ⚠️ แก้ข้อความเมื่อไหร่ ต้องเปลี่ยน CONSENT_VERSION ด้วย — ฐานข้อมูลเก็บแค่
// เลขฉบับ ถ้าไม่เปลี่ยนจะพิสูจน์ไม่ได้ว่าใครยินยอมข้อความไหน (ฉบับเก่าดูใน git)
export const CONSENT_VERSION = "2026-12-24";

export const CONSENT_TEXT = {
  dataUse: {
    th: "ข้าพเจ้ายินยอมให้ บริษัท แก้มแดง จำกัด (GAMDANG AGENCY) เก็บและใช้ข้อมูลและรูปถ่ายที่ให้ไว้ เพื่อจัดทำฐานข้อมูลนักแสดง พิจารณางาน และนำเสนอต่อลูกค้าของบริษัท",
    en: "I consent to GAMDANG AGENCY storing and using the information and photos provided to maintain its talent database, consider me for jobs, and present me to its clients.",
  },
  publicWeb: {
    th: "ข้าพเจ้ายินยอมให้แสดงรูปถ่าย ชื่อเล่น อายุ เพศ ส่วนสูง น้ำหนัก สัญชาติ และช่องทางโซเชียล บนเว็บไซต์สาธารณะของ GAMDANG AGENCY ซึ่งบุคคลทั่วไปเปิดดูได้ และขอให้นำออกได้ทุกเมื่อ",
    en: "I consent to my photos, nickname, age, gender, height, weight, nationality and social channels being shown on GAMDANG AGENCY's public website, where anyone can see them. I can ask for removal at any time.",
    note: {
      th: "ไม่ติ๊กก็ส่งได้ โปรไฟล์จะไม่ขึ้นหน้าเว็บ แต่ทีมงานยังเสนองานให้ตามปกติ",
      en: "You can leave this unticked: your profile stays off the public site, and we will still offer you jobs.",
    },
  },
  guardian: {
    th: "ข้าพเจ้าเป็นบิดา มารดา หรือผู้ปกครองตามกฎหมายของผู้สมัคร และให้ความยินยอมแทนผู้สมัคร",
    en: "I am the applicant's parent or legal guardian and give consent on the applicant's behalf.",
  },
} as const;

// ข้อผู้ปกครอง: เฉพาะหน้าสมัคร Apply และอายุต่ำกว่า 20 (พี่เจ้าของกำหนด)
export function needsGuardian(dob: string | null | undefined): boolean {
  return !!dob && calculateAge(dob) < 20;
}
