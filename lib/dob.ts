// วันเกิดที่พิมพ์เป็น 3 ช่อง (วัน / เดือน / ปี) — ปีใช้ ค.ศ. เป็นหลัก (มีผู้สมัครต่างชาติ)
// ใครพิมพ์ พ.ศ. มาก็แปลงให้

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

/** ปี พ.ศ. → ค.ศ. (พิมพ์ ค.ศ. มาอยู่แล้วคืนค่าเดิม) · ช่วงปีไม่ทับกันจึงแยกได้เอง */
export const toCE = (year: string) =>
  year.length === 4 && Number(year) >= 2400 ? String(Number(year) - 543) : year;

/**
 * iso = "" เมื่อยังกรอกไม่ครบหรือผิด · error = ผิดแน่ๆ แล้ว (ยังพิมพ์ไม่จบไม่ถือว่าผิด)
 */
export function parseDob(
  { day, month, year }: DobParts,
  today: string,
): { iso: string; error: string; at: "day" | "year" | null } {
  const bad = (at: "day" | "year", error: string) => ({ iso: "", error, at });
  const thisYear = Number(today.slice(0, 4));
  const d = Number(day);
  if (day && (d < 1 || d > 31)) return bad("day", "วันที่ต้องเป็น 1–31 (Day must be 1–31)");
  if (year.length < 4) return { iso: "", error: "", at: null };
  const y = Number(toCE(year));
  if (y < 1900 || y > thisYear) return bad("year", "ปีเกิดไม่ถูกต้อง (Please check the year)");
  if (!day || !month) return { iso: "", error: "", at: null };
  const iso = `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  if (d > new Date(Date.UTC(y, Number(month), 0)).getUTCDate())
    return bad("day", "ไม่มีวันที่นี้ในเดือนที่เลือก (No such date)");
  if (iso > today) return bad("year", "วันเกิดเป็นวันในอนาคต (Date is in the future)");
  return { iso, error: "", at: null };
}

export function ageMonths(iso: string, today: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return (ty - y) * 12 + (tm - m) - (td < d ? 1 : 0);
}

/** อายุแบบอ่านง่าย — เด็กเล็กบอกเป็นเดือนจะเห็นปีที่ใส่ผิดได้ทันที */
export function ageText(iso: string, today: string) {
  const months = ageMonths(iso, today);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} เดือน`;
  return rest > 0 ? `${years} ปี ${rest} เดือน` : `${years} ปี`;
}
