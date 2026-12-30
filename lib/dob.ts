// วันเกิดที่พิมพ์เป็น 3 ช่อง (วัน / เดือน / ปี) — ปีใส่ได้ทั้ง ค.ศ. และ พ.ศ.

export const MONTHS = [
  "ม.ค. (Jan)", "ก.พ. (Feb)", "มี.ค. (Mar)", "เม.ย. (Apr)", "พ.ค. (May)", "มิ.ย. (Jun)",
  "ก.ค. (Jul)", "ส.ค. (Aug)", "ก.ย. (Sep)", "ต.ค. (Oct)", "พ.ย. (Nov)", "ธ.ค. (Dec)",
] as const;

export type DobParts = { day: string; month: string; year: string };

/** เลขล้วน รับเลขไทยด้วย */
export const digits = (v: string, max: number) =>
  v
    .replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50))
    .replace(/\D/g, "")
    .slice(0, max);

export function splitDob(dob: string | null | undefined): DobParts {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob ?? "");
  return m
    ? { day: String(Number(m[3])), month: String(Number(m[2])), year: m[1] }
    : { day: "", month: "", year: "" };
}

/**
 * iso = "" เมื่อยังกรอกไม่ครบหรือผิด · error = ผิดแน่ๆ แล้ว (ยังพิมพ์ไม่จบไม่ถือว่าผิด)
 * ช่วงปี ค.ศ. กับ พ.ศ. ไม่ทับกัน จึงแยกได้เองโดยไม่ต้องให้เลือก
 */
export function parseDob(
  { day, month, year }: DobParts,
  today: string,
): { iso: string; error: string; at: "day" | "year" | null } {
  const bad = (at: "day" | "year", error: string) => ({ iso: "", error, at });
  const thisYear = Number(today.slice(0, 4));
  const d = Number(day);
  if (day && (d < 1 || d > 31)) return bad("day", "วันที่ต้องเป็น 1–31 ค่ะ");
  if (year.length < 4) return { iso: "", error: "", at: null };
  let y = Number(year);
  if (y >= 2400) y -= 543;
  if (y < 1900 || y > thisYear) return bad("year", "ปีเกิดไม่ถูกต้อง ลองตรวจอีกครั้งค่ะ");
  if (!day || !month) return { iso: "", error: "", at: null };
  const iso = `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  if (d > new Date(Date.UTC(y, Number(month), 0)).getUTCDate())
    return bad("day", "ไม่มีวันที่นี้ในเดือนที่เลือกค่ะ");
  if (iso > today) return bad("year", "วันเกิดเป็นวันในอนาคต ลองตรวจอีกครั้งค่ะ");
  return { iso, error: "", at: null };
}

/** อายุแบบอ่านง่าย — เด็กเล็กบอกเป็นเดือนจะเห็นปีที่ใส่ผิดได้ทันที */
export function ageText(iso: string, today: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let months = (ty - y) * 12 + (tm - m);
  if (td < d) months -= 1;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} เดือน`;
  return rest > 0 ? `${years} ปี ${rest} เดือน` : `${years} ปี`;
}
