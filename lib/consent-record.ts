import "server-only";
import { CONSENT_VERSION } from "@/lib/consent";
import { refreshPublicRoster } from "@/lib/public-roster-cache";
import { supabase } from "@/lib/supabase/server";

type Consent = {
  talentId?: string | null; // ว่างได้เฉพาะตอนจองถ่าย (ยังไม่มีโปรไฟล์)
  bookingId?: string;
  source: "apply" | "admin" | "booking";
  dataUse?: boolean | null;
  publicWeb: boolean | null; // null = ไม่ได้ถาม (หน้าจองถ่าย)
  guardian?: boolean | null;
};

/** เก็บประวัติ 1 แถว · คืน false ถ้าไม่สำเร็จ (ไม่ throw — ผู้เรียกตัดสินใจเอง) */
export async function logConsent(c: Consent): Promise<boolean> {
  const { error } = await supabase.from("consents").insert({
    talent_id: c.talentId ?? null,
    ...(c.bookingId ? { booking_id: c.bookingId } : {}),
    source: c.source,
    data_use: c.dataUse ?? null,
    public_web: c.publicWeb,
    guardian: c.guardian ?? null,
    text_version: CONSENT_VERSION,
  });
  if (error) console.error("consent log failed:", c.source, error.message);
  return !error;
}

/** ตั้งว่าโปรไฟล์นี้ขึ้นหน้าเว็บสาธารณะได้ไหม แล้วให้หน้าเว็บอัปเดตทันที */
export async function setPublicWeb(talentId: string, allowed: boolean): Promise<boolean> {
  const { error } = await supabase
    .from("talents")
    .update({ public_consent: allowed })
    .eq("id", talentId);
  if (error) console.error("public_consent update failed:", error.message);
  refreshPublicRoster();
  return !error;
}
