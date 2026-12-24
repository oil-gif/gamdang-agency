"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getOwnedTalent } from "@/actions/talents";
import { needsGuardian } from "@/lib/consent";
import { logConsent, setPublicWeb } from "@/lib/consent-record";
import { isAdminAuthed } from "@/lib/supabase/auth-server";

const SESSION_ERROR =
  "หมดเวลาเข้าสู่ระบบ กรุณาเปิดลิงก์สมัครใหม่อีกครั้งค่ะ (Session expired. Please open the link again.)";
const REQUIRED_ERROR =
  "กรุณาติ๊กข้อยินยอมที่จำเป็นให้ครบค่ะ (Please tick all required items.)";
const SAVE_ERROR =
  "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้งค่ะ (Could not save. Please try again.)";

// ขั้นตอน 3 ของการสมัครผ่าน LINE — ต้องบันทึกสำเร็จก่อน ถึงจะขึ้นว่าส่งข้อมูลแล้ว
export async function saveApplyConsent(
  talentId: string,
  input: { dataUse: boolean; publicWeb: boolean; guardian: boolean },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const talent = await getOwnedTalent(talentId);
  if (!talent) return { ok: false, error: SESSION_ERROR };

  // เช็คซ้ำฝั่ง server — อายุคิดจากวันเกิดในฐานข้อมูล ไม่เชื่อค่าที่ส่งมา
  const guardianNeeded = needsGuardian(talent.dob);
  if (input.dataUse !== true || (guardianNeeded && input.guardian !== true)) {
    return { ok: false, error: REQUIRED_ERROR };
  }

  const publicWeb = input.publicWeb === true;
  const saved =
    (await logConsent({
      talentId,
      source: "apply",
      dataUse: true,
      publicWeb,
      guardian: guardianNeeded ? true : null,
    })) && (await setPublicWeb(talentId, publicWeb));
  if (!saved) return { ok: false, error: SAVE_ERROR };
  return { ok: true };
}

// ข้อความเด้งตอนคนเก่าเข้ามาแก้โปรไฟล์ — ถามเฉพาะเรื่องขึ้นหน้าเว็บ
export async function saveWebConsent(
  talentId: string,
  input: { publicWeb: boolean; guardian: boolean },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const talent = await getOwnedTalent(talentId);
  if (!talent) return { ok: false, error: SESSION_ERROR };

  const publicWeb = input.publicWeb === true;
  const guardianNeeded = publicWeb && needsGuardian(talent.dob);
  if (guardianNeeded && input.guardian !== true) {
    return { ok: false, error: REQUIRED_ERROR };
  }
  const saved =
    (await logConsent({
      talentId,
      source: "apply",
      publicWeb,
      guardian: guardianNeeded ? true : null,
    })) && (await setPublicWeb(talentId, publicWeb));
  if (!saved) return { ok: false, error: SAVE_ERROR };
  return { ok: true };
}

// แอดมินตั้งแทน: เจ้าตัวแจ้งยินยอม/ขอให้นำออกทางแชท โทรศัพท์ หรือเอกสาร
export async function setPublicConsentByAdmin(formData: FormData) {
  if (!(await isAdminAuthed())) redirect("/admin/login");
  const id = String(formData.get("id"));
  const allowed = formData.get("allowed") === "1";
  const saved =
    (await logConsent({ talentId: id, source: "admin", publicWeb: allowed })) &&
    (await setPublicWeb(id, allowed));
  revalidatePath(`/admin/talents/${id}`);
  redirect(
    `/admin/talents/${id}?${saved ? "saved=1" : `error=${encodeURIComponent("บันทึกความยินยอมไม่สำเร็จ กรุณาลองใหม่")}`}`,
  );
}
