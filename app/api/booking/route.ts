import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { BOOKING } from "@/lib/constants";
import { pushLineMessage } from "@/lib/line-messaging";
import { thaiDateLabel } from "@/lib/booking";
import { verifyLineIdToken } from "@/lib/line-verify";
import { SITE_URL } from "@/lib/site";
import { logConsent, setPublicWeb } from "@/lib/consent-record";
import { supabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

function err(code: string, status = 400) {
  return NextResponse.json({ ok: false, code }, { status, headers: CORS });
}

// รับการจอง: validate → เก็บสลิปลง bucket ส่วนตัว → จองแบบ atomic
// (book_shoot_slot ใน DB — เช็คความจุ+insert ใน lock เดียว ปิด race)
// body = JSON base64 (แนวเดียวกับ upload อื่นๆ ของระบบ):
// { day_id, package, hour, full_name, nickname?, phone, line_id?, email?,
//   height, weight, talents?, slip: dataURL(jpg/png/webp/pdf), website? }
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return err("invalid");

  // honeypot กันสแปม — bot กรอกช่องซ่อน → ทิ้งเงียบๆ แบบระบบเดิม
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true }, { headers: CORS });
  }

  const str = (v: unknown) =>
    typeof v === "string" && v.trim() !== "" ? v.trim().slice(0, 500) : null;

  const dayId = str(body.day_id);
  const pkg: "A" | "B" | null =
    body.package === "A" || body.package === "B" ? body.package : null;
  const hour = (BOOKING.hours as readonly string[]).includes(body.hour)
    ? (body.hour as string)
    : null;
  // บังคับ: ชื่อเล่น(อังกฤษ) + เบอร์ + อีเมล + สัญชาติ · ชื่อจริงไม่บังคับ
  const nickname = str(body.nickname);
  const nicknameTh = str(body.nickname_th);
  // ส่วนสูง/น้ำหนัก — เจ้าหน้าที่ใช้ทำคอมการ์ด ต้องมีตั้งแต่ตอนจอง
  const height = str(body.height);
  const weight = str(body.weight);
  const fullNameRaw = str(body.full_name);
  const phone = str(body.phone);
  const email = str(body.email);
  const nationality = str(body.nationality);
  const gender = ["male", "female", "other"].includes(body.gender)
    ? (body.gender as string)
    : null;
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dob ?? "")) ? body.dob : null;
  const slip = typeof body.slip === "string" ? body.slip : "";
  if (
    !dayId || !pkg || !hour || !nickname || !nicknameTh ||
    !height || !weight || !phone || !email || !slip
  ) {
    console.error("booking invalid:", {
      dayId: !!dayId, pkg: !!pkg, hour: !!hour,
      nickname: !!nickname, nickname_th: !!nicknameTh,
      height: !!height, weight: !!weight,
      phone: !!phone, email: !!email, slip: !!slip,
    });
    return err("invalid");
  }
  // ตาราง shoot_bookings มี full_name NOT NULL — ไม่มีชื่อจริงใช้ชื่อเล่นแทน
  const fullName = fullNameRaw ?? nickname;

  // ===== สลิป: รูป (บีบเป็น jpg) หรือ PDF ≤ ~3.5MB =====
  const match = slip.match(/^data:([\w/+.-]+);base64,(.+)$/);
  if (!match) return err("upload");
  const mime = match[1].toLowerCase();
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 3.5 * 1024 * 1024) return err("upload");

  let slipBuffer: Buffer;
  let ext: string;
  let contentType: string;
  if (mime === "application/pdf") {
    if (!buf.subarray(0, 5).toString().startsWith("%PDF")) return err("upload");
    slipBuffer = buf;
    ext = "pdf";
    contentType = "application/pdf";
  } else if (["image/jpeg", "image/png", "image/webp"].includes(mime)) {
    try {
      slipBuffer = await sharp(buf)
        .rotate()
        .resize({ width: 2000, withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();
    } catch {
      return err("upload");
    }
    ext = "jpg";
    contentType = "image/jpeg";
  } else {
    return err("upload");
  }

  const slipPath = `${dayId}/${randomUUID()}.${ext}`;
  const blob = new Blob([new Uint8Array(slipBuffer)], { type: contentType });
  const { error: uploadError } = await supabase.storage
    .from("booking-slips")
    .upload(slipPath, blob, { contentType });
  if (uploadError) return err("upload", 500);

  // ===== จองแบบ atomic =====
  const { data: bookingId, error } = await supabase.rpc("book_shoot_slot", {
    p_day: dayId,
    p_package: pkg,
    p_hour: hour,
    p_full_name: fullName,
    p_nickname: nickname,
    p_phone: phone,
    p_line_id: str(body.line_id),
    p_email: email,
    p_height: height,
    p_weight: weight,
    p_talents: str(body.talents),
    p_slip_path: slipPath,
    p_photo_cap: BOOKING.photoCap,
    p_video_cap: BOOKING.videoCap,
  });
  // gender/dob ไม่เกี่ยวกับความจุ — อัพเดตแยกหลังจองสำเร็จ
  // (ไม่ต้องแก้ signature ของ book_shoot_slot)
  if (error) {
    // ที่เต็ม/ปิดพอดี — ลบสลิปที่เพิ่งอัพทิ้ง
    await supabase.storage.from("booking-slips").remove([slipPath]);
    const code = error.message.includes("full") ? "full" : "invalid";
    if (code === "invalid") console.error("booking rpc error:", error.message);
    return err(code, 409);
  }

  // ชื่อเล่นไทย — เก็บแยกหลัง RPC จะได้ไม่ต้องแก้ signature ของ book_shoot_slot
  // (ยังไม่ได้รัน migration 023 → update พลาด แต่ห้ามให้การจองล้ม)
  const { error: thErr } = await supabase
    .from("shoot_bookings")
    .update({ nickname_th: nicknameTh })
    .eq("id", bookingId);
  if (thErr) console.error("booking nickname_th update failed:", thErr.message);

  // เชื่อม LINE ถ้าเปิดจอง "ในแอป LINE" (ส่ง id token มา) — เก็บ line_user_id
  // ไว้กับการจอง เพื่อผูกโปรไฟล์ให้แม่อัตโนมัติตอนแอดมินดึงเข้าระบบ talent
  const lineIdToken =
    typeof body.line_id_token === "string" ? body.line_id_token : "";
  const lineProfile = lineIdToken ? await verifyLineIdToken(lineIdToken) : null;

  // สมาชิกเดิมแตะเลือกโปรไฟล์ตอนจอง → ผูก talent_id เข้าการจองเลย
  // (เชื่อเฉพาะเมื่อ talent นั้นเป็นของบัญชี LINE ที่ verify ผ่าน — กันปลอม id)
  let talentId: string | null = null;
  const claimedTalentId = str(body.talent_id);
  if (claimedTalentId && lineProfile) {
    const { data: owned } = await supabase
      .from("talents")
      .select("id")
      .eq("id", claimedTalentId)
      .eq("line_user_id", lineProfile.lineUserId)
      .maybeSingle();
    if (owned) talentId = owned.id;
  }

  if (gender || dob || nationality || lineProfile) {
    const full = {
      gender,
      dob,
      nationality,
      talent_id: talentId,
      line_user_id: lineProfile?.lineUserId ?? null,
      line_display_name: lineProfile?.name ?? null,
      line_picture_url: lineProfile?.picture ?? null,
    };
    const { error: updErr } = await supabase
      .from("shoot_bookings")
      .update(full)
      .eq("id", bookingId);
    // เผื่อ migration (nationality/line_*) ยังไม่ถูกรัน — อย่าให้ทั้งชุดหายไป
    // เพราะ column เดียวไม่มี ลองบันทึกเฉพาะ gender/dob อีกรอบ
    if (updErr) {
      await supabase
        .from("shoot_bookings")
        .update({ gender, dob })
        .eq("id", bookingId);
    }
  }

  // บันทึกความยินยอม — ลูกค้าโอนเงินมาแล้ว ห้ามให้การจองล้มเพราะเรื่องนี้
  // (แท็บที่เปิดค้างก่อนมีช่องติ๊กจะไม่ส่งค่ามา → ไม่บันทึก ดีกว่าบันทึกเท็จ)
  if (body.consent_data === true) {
    const publicWeb = body.consent_public === true;
    await logConsent({ talentId, bookingId, source: "booking", dataUse: true, publicWeb });
    // สมาชิกเดิม: ติ๊ก = อนุญาต · ไม่ติ๊ก ≠ ขอถอน จึงไม่ไปซ่อนโปรไฟล์ที่มีอยู่
    if (talentId && publicWeb) await setPublicWeb(talentId, true);
  }

  // แจ้งเตือนแอดมินทาง LINE (best-effort — พังก็ไม่ทำให้การจองล้ม)
  // ADMIN_LINE_NOTIFY_ID = group id (แจ้งเข้ากลุ่ม) ถ้าไม่ตั้งใช้ user id เดิม
  const adminLineId =
    process.env.ADMIN_LINE_NOTIFY_ID || process.env.ADMIN_LINE_USER_ID;
  if (adminLineId) {
    try {
      const { data: day } = await supabase
        .from("shoot_days")
        .select("shoot_date, location")
        .eq("id", dayId)
        .single();
      await pushLineMessage(adminLineId, [
        {
          type: "text",
          text: [
            "📸 มีจองถ่ายโปรไฟล์ใหม่!",
            `วันถ่าย: ${day ? thaiDateLabel(day.shoot_date) : "-"} ${day?.location ?? ""}`,
            `รอบ: ${hour} น. · Package ${pkg} (฿${BOOKING.packages[pkg].price.toLocaleString()})`,
            `ชื่อ: ${fullName}${str(body.nickname) ? ` (${str(body.nickname)})` : ""}`,
            `โทร: ${phone}${str(body.line_id) ? ` · LINE: ${str(body.line_id)}` : ""}`,
            "",
            `ตรวจสลิปที่: ${SITE_URL}/admin/shoots`,
          ].join("\n"),
        },
      ], process.env.NOTIFY_LINE_ACCESS_TOKEN);
    } catch (e) {
      console.error("LINE admin notify failed", e);
    }
  }

  return NextResponse.json({ ok: true, id: bookingId }, { headers: CORS });
}
