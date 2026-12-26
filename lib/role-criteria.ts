import { calculateAge } from "@/lib/age";
import { nationalityCodes } from "@/lib/nationality";

// อ่านเงื่อนไขนักแสดงจากข้อความ Role ที่ทีมพิมพ์เอง (ไทย/อังกฤษปนกัน) เช่น
// "หลานสาว · อายุประมาณ 6-9ขวบ คนไทย เอเชีย" → หญิง 6-9 ปี เอเชีย
// ใช้เป็น "ค่าเริ่มต้น" ของหน้าแนะนำ Talent เท่านั้น — ทีมแก้ได้ก่อนเสมอ
// ชื่อ Role สำคัญกว่ารายละเอียด: "บทแม่ · แม่ของเด็กหญิง ม.ต้น" ต้องได้แม่ ไม่ใช่เด็ก

export type Gender = "female" | "male" | "other";
export type AgeRange = { min: number; max: number | null };
export type RoleCriteria = {
  genders: Gender[]; // ว่าง = ทุกเพศ
  ages: AgeRange[]; // ช่วงแรก = ค่าเริ่มต้น · ที่เหลือให้กดสลับ (เช่น Mom 30-35 / Son 7-10)
  ethnicities: string[]; // ว่าง = ทุกเชื้อชาติ
  minFollowers: number | null;
};

const U = "(?:ปี|ขวบ|years?|yrs?|y(?![a-z]))"; // หน่วยอายุ
const N = "(?<![\\d,.])(\\d{1,2})"; // เลขอายุ (ไม่ใช่ท่อนหนึ่งของราคา)
const DASH = "\\s*(?:-|–|—|~|to|ถึง|&)\\s*";

function numericAges(text: string): AgeRange[] {
  const found: { at: number; r: AgeRange }[] = [];
  let t = text;
  const take = (re: RegExp, f: (m: RegExpExecArray) => AgeRange | null) => {
    for (const m of [...t.matchAll(re)] as RegExpExecArray[]) {
      const r = f(m);
      if (!r || (r.max !== null && r.max < r.min)) continue;
      found.push({ at: m.index, r });
      t = t.slice(0, m.index) + " ".repeat(m[0].length) + t.slice(m.index + m[0].length);
    }
  };
  const n = (s: string) => parseInt(s, 10);
  const plus = (a: number): AgeRange => ({ min: a, max: a >= 50 ? null : a + 10 });

  // 40s – 50s · Mid 30s · ปลาย 20
  take(new RegExp(`(\\d)0\\s*['’]?s${DASH}(\\d)0\\s*['’]?s`, "gi"), (m) => ({ min: n(m[1]) * 10, max: n(m[2]) * 10 + 9 }));
  take(/(early|mid|late)?[\s-]*(?<!\d)(\d)0\s*['’]?s\b/gi, (m) => {
    const d = n(m[2]) * 10;
    const k = m[1]?.toLowerCase();
    return k === "early" ? { min: d, max: d + 3 } : k === "mid" ? { min: d + 3, max: d + 7 } : k === "late" ? { min: d + 7, max: d + 9 } : { min: d, max: d + 9 };
  });
  take(/(ต้น|กลาง|ปลาย)\s*(\d)0(?!\d)/g, (m) => {
    const d = n(m[2]) * 10;
    return m[1] === "ต้น" ? { min: d, max: d + 3 } : m[1] === "กลาง" ? { min: d + 3, max: d + 7 } : { min: d + 7, max: d + 9 };
  });
  // 3 Y & 7 Y · 6-9 ขวบ · อายุ 18-22
  take(new RegExp(`${N}\\s*${U}?${DASH}(\\d{1,2})\\s*${U}`, "gi"), (m) => ({ min: n(m[1]), max: n(m[2]) }));
  take(new RegExp(`(?:อายุ|age[sd]?|วัย)[^\\d]{0,12}${N}${DASH}(\\d{1,2})(?![\\d,])`, "gi"), (m) => ({ min: n(m[1]), max: n(m[2]) }));
  // 40+ · 20 up · 60 ปีขึ้นไป
  take(new RegExp(`${N}\\s*${U}?\\s*(?:\\+|up\\b|ขึ้นไป)`, "gi"), (m) => plus(n(m[1])));
  // เลขเดี่ยว: 10 Y · หญิงวัย 40 ปี
  take(new RegExp(`${N}\\s*${U}`, "gi"), (m) => {
    const a = n(m[1]);
    const w = a < 13 ? 1 : a < 30 ? 2 : 4;
    return { min: Math.max(a - w, 0), max: a + w };
  });
  // "30-35 รุ่นใหม่" ไม่มีหน่วย — รับเฉพาะตอนไม่เจอแบบอื่น และไม่ใช่ส่วนสูง/วันที่/เวลา
  if (found.length === 0) {
    take(new RegExp(`${N}\\s*[-–]\\s*(\\d{2})(?![\\d,.%:])(?!\\s*(?:ซม|cm|กก|kg|คน|บาท|ชม|น\\.|ม\\.?ค|ก\\.?พ|มี\\.?ค|เม|พ\\.?ค|มิ|ก\\.?ค|ส\\.?ค|ก\\.?ย|ต\\.?ค|พ\\.?ย|ธ\\.?ค|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))`, "gi"), (m) => ({ min: n(m[1]), max: n(m[2]) }));
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.r);
}

const AGE_WORDS: [RegExp, AgeRange][] = [
  [/ม\.?\s*ต้น/, { min: 12, max: 15 }],
  [/ม\.?\s*ปลาย/, { min: 15, max: 18 }],
  [/ทารก|เบบี๋|\bbaby\b/i, { min: 0, max: 2 }],
  [/คุณ(ย่า|ยาย|ปู่|ตา)|\bgrand(ma|pa|mother|father)\b/i, { min: 55, max: null }],
  [/กลางคน|middle[\s-]*aged?/i, { min: 40, max: 55 }],
  [/first\s*job/i, { min: 22, max: 27 }],
  [/มหา(วิทยา)?ลัย|นักศึกษา|university|college/i, { min: 18, max: 23 }],
  [/gen\s*z/i, { min: 18, max: 27 }],
  [/วัยรุ่น|\bteen/i, { min: 15, max: 22 }],
  [/ผู้ใหญ่|\badult/i, { min: 25, max: 50 }],
  [/\b(mom|mum|mother|dad|father)\b|แม่|พ่อ/i, { min: 28, max: 45 }],
  [/เด็ก(?!หลาน)|ด\.?\s?[ชญ](?=[\s.]|$)|\b(kids?|child(ren)?|boys?|girls?)\b/i, { min: 3, max: 12 }],
];

const FEMALE = /หญิง|ผญ|ลูกสาว|หลานสาว|สาว|แม่|คุณย่า|คุณยาย|ป้า|นางเอก|ด\.?\s?ญ(?=[\s.]|$)|\b(female|wom[ae]n|lad(y|ies)|girls?|mom|mum|mother|daughter|wife|grandma|bride)\b/i;
const MALE = /ชาย|ผช(?![ก-ฮ])|หนุ่ม|พ่อ|ลุง|คุณปู่|คุณตา|พระเอก|ด\.?\s?ช(?=[\s.]|$)|\b(male|m[ae]n|boys?|dad|father|sons?|husband|grandpa|groom)\b/i;
const LGBT = /lgbt|เกย์|กะเทย|สาวสอง|ทอม|trans(gender)?/i;

function genders(text: string): Gender[] {
  const f = FEMALE.test(text);
  const m = MALE.test(text);
  if (LGBT.test(text)) {
    if (/เกย์/.test(text) && !f) return ["male", "other"];
    return f && !m ? ["female", "other"] : m && !f ? ["male", "other"] : ["other", "male", "female"];
  }
  return f && !m ? ["female"] : m && !f ? ["male"] : [];
}

const hasGender = (t: string) => FEMALE.test(t) || MALE.test(t) || LGBT.test(t);

function ethnicities(raw: string): string[] {
  const out = new Set<string>();
  // ตัดสิ่งที่มีชื่อเชื้อชาติแต่ไม่ได้หมายถึงหน้าตา: ภาษา · สีผม · "ไม่ออกฝรั่ง"
  let t = raw
    .replace(/ภาษา\s*(ไทย|อังกฤษ|จีน|ญี่ปุ่น|เกาหลี)/g, " ")
    .replace(/speaks?\s+\w+|(english|thai|chinese)[\s-]*(speaking|skills?|language)/gi, " ")
    .replace(/(dark|brown|black|blonde?|white)(\s*(to|\/|-|or)\s*(dark|brown|black))?\s*hair/gi, " ")
    .replace(/ไม่(ออก|เอา|ดู|ใช่|ต้อง)?\s*(หน้า|ลุค)?\s*ฝรั่ง/g, " ");
  const eat = (re: RegExp, ...v: string[]) => {
    if (!re.test(t)) return;
    v.forEach((x) => out.add(x));
    t = t.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"), " ");
  };
  // "ลูกครึ่งฝรั่ง Mixed Caucasian Black" = ลูกครึ่งทั้งก้อน
  eat(/(ไทย\s*)?ลูกครึ่ง(ฝรั่ง|ไทย|เอเชีย|ยุโรป)?|mixed(?:[\s-]+(?:race|african|caucasian|asian|black|american|european|thai))*/i, "mixed_race");
  eat(/afro[\s-]*latin\w*/i, "african_black", "hispanic_latino");
  eat(/\b(s\.?|south|latin)\s*american?\b|latin\w*|hispanic|brazil\w*|colombia\w*|mexic\w*|ลาติน|บราซิล/i, "hispanic_latino");
  eat(/north\s*african/i, "south_asian_me", "african_black");
  eat(/afric\w*|afro\w*|jamaica\w*|\bblack\b(?!\s*pink)|แอฟริก\S*|ผิวสี(?!ขาว|แทน)/i, "african_black");
  eat(/middle\s*east\w*|arab\w*|\bindian?\b|pakistan\w*|south\s*asian|อินเดีย|ปากี\S*|อาหรับ|ตะวันออกกลาง|แขก/i, "south_asian_me");
  eat(/\basian?\b|chinese|japan\w*|korea\w*|filipin\w*|\bthai\b|ไทย|เอเชี\S*|ญี่?ปุ่น|เกาหลี|จีน|ฟิลิปปินส์/i, "asian");
  eat(/caucasian|western|europe\w*|\bwhite\b(?!\s*(shirt|dress))|british|american?\b|\busa\b|ฝรั่ง|ยุโรป|อังกฤษ|อเมริก\S*|รัสเซีย|russian/i, "caucasian");
  return [...out];
}

export function parseRole(title: string, description?: string | null): RoleCriteria {
  const d = description ?? "";
  const both = `${title}\n${d}`;
  let ages = numericAges(title);
  if (ages.length === 0) ages = numericAges(d);
  const word = (t: string) => AGE_WORDS.find(([re]) => re.test(t))?.[1];
  if (ages.length === 0) {
    const w = word(title) ?? word(d);
    if (w) ages = [w];
  }
  const key = (r: AgeRange) => `${r.min}-${r.max}`;
  ages = [...new Map(ages.map((r) => [key(r), r])).values()];
  const f = both.match(/(?:ผู้ติดตาม|followers?)[^\d]{0,12}([\d,]{3,})/i);
  return {
    genders: genders(hasGender(title) ? title : d),
    ages,
    ethnicities: ethnicities(both),
    minFollowers: f ? parseInt(f[1].replace(/,/g, ""), 10) || null : null,
  };
}

// ===== ฝั่ง Talent =====
const ETHNICITY_BY_CODE: Record<string, string> = Object.fromEntries(
  Object.entries({
    asian: "th kr hk cn tw jp ph vn mm la kh my sg id mn kz uz",
    caucasian: "us gb ru fr de ch se nl be at au ca nz it es pt dk no fi ie pl ua by ro hr rs md hu gr",
    south_asian_me: "me in pk ir il lb tr ma",
    african_black: "za aa ng zw gn af",
    hispanic_latino: "br ar pe cl co ve mx",
  }).flatMap(([eth, codes]) => codes.split(" ").map((c) => [c, eth])),
);

/** เชื้อชาติที่กรอกไว้ + ที่เดาได้จากสัญชาติ (30% ไม่ได้กรอกเชื้อชาติ แต่กรอกสัญชาติ) */
export function talentEthnicities(
  own: string[] | null | undefined,
  nationality: string | null | undefined,
): string[] {
  const out = new Set(own ?? []);
  const groups = new Set(
    nationalityCodes(nationality).flatMap((c) => ETHNICITY_BY_CODE[c] ?? []),
  );
  if (groups.size > 1) out.add("mixed_race");
  else if (out.size === 0) groups.forEach((g) => out.add(g));
  return [...out];
}

type TalentFacts = {
  gender?: string | null;
  dob?: string | null;
  ethnicities?: string[] | null;
  nationality?: string | null;
};

/** อายุอยู่ในช่วงใดช่วงหนึ่งของ Role ไหม · ไม่รู้อายุ/Role ไม่ได้ระบุ = null */
export function ageFits(dob: string | null | undefined, ages: AgeRange[]): boolean | null {
  if (!dob || ages.length === 0) return null;
  const age = calculateAge(dob);
  return ages.some((r) => age >= r.min && age <= (r.max ?? 200));
}

/** เทียบคนกับ Role ทีละข้อ: ตรงกี่ข้อ และข้อไหนขัด (ข้อที่ไม่รู้ข้อมูลไม่นับ) */
export function roleFit(t: TalentFacts, c: RoleCriteria): { hits: number; wrong: string[] } {
  const eth = talentEthnicities(t.ethnicities, t.nationality);
  const checks: [boolean | null, string][] = [
    [
      c.genders.length > 0 && t.gender ? c.genders.includes(t.gender as Gender) : null,
      "เพศ",
    ],
    [ageFits(t.dob, c.ages), "อายุ"],
    [
      c.ethnicities.length > 0 && eth.length > 0
        ? eth.some((e) => c.ethnicities.includes(e))
        : null,
      "เชื้อชาติ",
    ],
  ];
  return {
    hits: checks.filter(([ok]) => ok === true).length,
    wrong: checks.filter(([ok]) => ok === false).map(([, label]) => label),
  };
}

/** Role ที่เหมาะกับคนนี้ที่สุด — ขัดกันแม้ข้อเดียวตัดทิ้ง ที่เหลือเอา Role ที่ตรงหลายข้อสุด */
export function bestRoleId(
  t: TalentFacts,
  roles: { id: string; criteria: RoleCriteria }[],
): string | null {
  let best: { id: string; hits: number } | null = null;
  for (const { id, criteria } of roles) {
    const { hits, wrong } = roleFit(t, criteria);
    if (wrong.length === 0 && hits > (best?.hits ?? 0)) best = { id, hits };
  }
  return best?.id ?? null;
}

const GENDER_TH: Record<Gender, string> = { female: "หญิง", male: "ชาย", other: "LGBTQ+" };
const ETHNICITY_TH: Record<string, string> = {
  asian: "เอเชีย",
  mixed_race: "ลูกครึ่ง",
  caucasian: "ฝรั่ง",
  south_asian_me: "อินเดีย/ตะวันออกกลาง",
  african_black: "แอฟริกัน",
  hispanic_latino: "ลาติน",
};
export const genderTh = (g: string | null | undefined) => GENDER_TH[g as Gender] ?? null;
export const ethnicityTh = (e: string) => ETHNICITY_TH[e] ?? e;
export const ageRangeTh = (r: AgeRange) => (r.max === null ? `${r.min}+ ปี` : `${r.min}–${r.max} ปี`);

/** "หญิง · 6–9 ปี · เอเชีย" — null = อ่านเงื่อนไขไม่ได้ */
export function criteriaSummary(c: RoleCriteria): string | null {
  const parts = [
    c.genders.map((g) => GENDER_TH[g]).join("/"),
    c.ages.map(ageRangeTh).join(" หรือ "),
    c.ethnicities.map(ethnicityTh).join("/"),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
