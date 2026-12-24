import { calculateAge } from "@/lib/age";

// ข้อความยินยอม (พี่เจ้าของอนุมัติ 2026-12-24) — ใช้ในหน้าสมัคร Apply
// (ข้อเดียว) ข้อความเด้งตอนแก้โปรไฟล์ และหน้าจองถ่าย (ข้อ 1 ข้อเดียว ไม่บังคับ) · ฟอร์ม casting ไม่ถาม (พี่กำหนด)
// ⚠️ แก้ข้อความเมื่อไหร่ ต้องเปลี่ยน CONSENT_VERSION ด้วย — ฐานข้อมูลเก็บแค่
// เลขฉบับ ถ้าไม่เปลี่ยนจะพิสูจน์ไม่ได้ว่าใครยินยอมข้อความไหน (ฉบับเก่าดูใน git)
export const CONSENT_VERSION = "2026-12-24";

export const CONSENT_TEXT = {
  dataUse: {
    th: "ข้าพเจ้ายินยอมให้ บริษัท แก้มแดง จำกัด (GAMDANG AGENCY) เก็บและใช้ข้อมูลและรูปถ่ายที่ให้ไว้ เพื่อจัดทำฐานข้อมูลนักแสดง พิจารณางาน และนำเสนอต่อลูกค้าของบริษัท",
    en: "I consent to GAMDANG AGENCY storing and using the information and photos provided to maintain its talent database, consider me for jobs, and present me to its clients.",
  },
  publicWeb: {
    th: "ข้าพเจ้ายินยอมให้แสดงรูปและข้อมูลโปรไฟล์บนเว็บไซต์ GAMDANG AGENCY และขอให้นำออกได้ทุกเมื่อ",
    en: "I consent to my photos and profile being shown on the GAMDANG AGENCY website. I can ask for removal at any time.",
    note: {
      th: "ไม่ติ๊ก = ไม่ขึ้นหน้าเว็บ แต่ทีมงานยังเสนองานให้ตามปกติ",
      en: "Unticked = not on the website. We will still offer you jobs.",
    },
  },
} as const;

// ขั้นยืนยันของ Apply มีข้อเดียว (พี่กำหนด: รวบให้สั้น) — ติ๊ก = ยินยอมทั้งหมดในข้อความ
// guardian = อายุต่ำกว่า 20 · web = false เมื่อเคยเลือกไม่ขึ้นเว็บไว้ (ไม่พูดถึงเว็บ)
export function applyConsentText({ guardian, web }: { guardian: boolean; web: boolean }) {
  return {
    th:
      `ข้าพเจ้า${guardian ? "เป็นผู้ปกครองของผู้สมัคร " : ""}ยืนยันว่าข้อมูลและรูปเป็นจริง ` +
      "และยินยอมให้ บริษัท แก้มแดง จำกัด (GAMDANG AGENCY) เก็บและใช้เพื่อทำ Comp Card เสนองานให้ลูกค้า" +
      (web ? " และแสดงบนเว็บไซต์ โดยขอให้นำออกได้ทุกเมื่อ" : ""),
    en:
      (guardian ? "I am the applicant's parent or guardian. " : "") +
      "I confirm the information and photos are real, and consent to GAMDANG AGENCY storing and using them for comp cards and job proposals to clients" +
      (web ? ", and showing them on its website. I can ask for removal at any time." : "."),
  };
}

// ข้อผู้ปกครอง: เฉพาะหน้าสมัคร Apply และอายุต่ำกว่า 20 (พี่เจ้าของกำหนด)
export function needsGuardian(dob: string | null | undefined): boolean {
  return !!dob && calculateAge(dob) < 20;
}
