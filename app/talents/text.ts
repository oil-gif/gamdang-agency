import type { PaginationText } from "@/components/Pagination";
import type { TalentGridCardText } from "@/components/talent/TalentGridCard";
import type { CATEGORIES, ETHNICITIES } from "@/lib/constants";

// ข้อความทั้งหมดของหน้า /talents แยกตามภาษา (/talents = ไทย · ?lang=en = อังกฤษ)
// แต่ละภาษาห้ามปนอีกภาษา ยกเว้นชื่อคนและชื่อแบรนด์ · TypeScript บังคับให้
// สองภาษามีครบเท่ากัน เพิ่มหมวด/เชื้อชาติใน constants แล้วลืมแปลจะ build ไม่ผ่าน
export type Lang = "th" | "en";

type Text = {
  metaTitle: string;
  metaDescription: string;
  back: string;
  switchLabel: string;
  contactShort: string;
  kicker: string;
  title: string;
  intro: string;
  book: string;
  stats: { total: string; model: string; influencer: string; ai: string };
  movingTitle: string;
  // ลิงก์เว็บเก่ากับ LINE อยู่กลางประโยค เลยแบ่งเป็น 3 ท่อน
  moving: [string, string, string];
  tabs: { all: string; model: string; influencer: string; ai: string };
  filters: string;
  results: (n: number) => string;
  search: string;
  searchHint: string;
  gender: string;
  genders: { female: string; male: string; other: string };
  ethnicity: string;
  ethnicities: Record<(typeof ETHNICITIES)[number]["value"], string>;
  category: string;
  categories: Record<(typeof CATEGORIES)[number], string>;
  any: string;
  height: string;
  age: string;
  min: string;
  max: string;
  apply: string;
  clear: string;
  noName: string;
  card: TalentGridCardText;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  closingTitle: string;
  closingBody: string;
  closingCta: string;
  footer: string;
  pagination: PaginationText;
};

export const TEXT: Record<Lang, Text> = {
  th: {
    metaTitle: "ทาเลนต์ของเรา — GAMDANG AGENCY",
    metaDescription:
      "รวมโมเดล อินฟลูเอนเซอร์ และเอไอโมเดลของ GAMDANG AGENCY ค้นหาตามเพศ อายุ ส่วนสูง เชื้อชาติ และหมวดหมู่",
    back: "หน้าหลัก",
    switchLabel: "เลือกภาษา",
    contactShort: "ติดต่อ / จ้างงาน",
    kicker: "เอเจนซี่โมเดลและอินฟลูเอนเซอร์",
    title: "ทาเลนต์ของเรา",
    intro:
      "รวมโมเดล อินฟลูเอนเซอร์ และเอไอโมเดลของเรา เลือกดูตามเพศ อายุ ส่วนสูง เชื้อชาติ หรือหมวดหมู่ได้เลยค่ะ ชี้ที่รูปเพื่อดูรายละเอียด",
    book: "จองทาเลนต์ทางไลน์",
    stats: {
      total: "ทาเลนต์",
      model: "โมเดล",
      influencer: "อินฟลูเอนเซอร์",
      ai: "เอไอโมเดล",
    },
    movingTitle: "เรากำลังทยอยย้ายฐานข้อมูลทาเลนต์",
    moving: [
      "โปรไฟล์ในหน้านี้คือส่วนที่ย้ายมาแล้วจากระบบเดิม ",
      " และยังมีทาเลนต์อีกจำนวนมากที่ยังไม่ขึ้นหน้านี้ หากต้องการดูทั้งหมด หรือให้ทีมงานคัดคนให้ตรงกับงาน ทักไลน์ ",
      " ได้เลยค่ะ",
    ],
    tabs: {
      all: "ทั้งหมด",
      model: "โมเดล",
      influencer: "อินฟลูเอนเซอร์",
      ai: "เอไอโมเดล",
    },
    filters: "ตัวกรอง",
    results: (n) => `${n.toLocaleString("en-US")} คน`,
    search: "ค้นหา (ชื่อเล่น / รหัส)",
    searchHint: "เช่น มิ้นท์",
    gender: "เพศ",
    genders: { female: "หญิง", male: "ชาย", other: "อื่นๆ / เพศทางเลือก" },
    ethnicity: "เชื้อชาติ",
    ethnicities: {
      asian: "เอเชีย",
      mixed_race: "ลูกครึ่ง",
      caucasian: "ผิวขาว / ตะวันตก",
      south_asian_me: "เอเชียใต้ / อินเดีย / ตะวันออกกลาง",
      african_black: "ผิวสี / แอฟริกัน",
      hispanic_latino: "ลาตินอเมริกา",
    },
    category: "หมวดหมู่",
    categories: {
      Beauty: "ความงาม",
      Food: "อาหาร",
      Travel: "ท่องเที่ยว",
      Lifestyle: "ไลฟ์สไตล์",
      Fashion: "แฟชั่น",
      Tech: "เทคโนโลยี",
      Fitness: "ฟิตเนส",
      Parenting: "แม่และเด็ก",
      Pet: "สัตว์เลี้ยง",
      Others: "อื่นๆ",
    },
    any: "ทั้งหมด",
    height: "ส่วนสูง (ซม.)",
    age: "อายุ (ปี)",
    min: "ต่ำสุด",
    max: "สูงสุด",
    apply: "ค้นหา",
    clear: "ล้างตัวกรอง",
    noName: "(ไม่มีชื่อ)",
    card: {
      noPhoto: "ไม่มีรูป",
      model: "โมเดล",
      influ: "อินฟลู",
      ai: "เอไอ",
      cm: " ซม.",
      kg: " กก.",
    },
    emptyTitle: "ไม่พบทาเลนต์ตามเงื่อนไขนี้",
    emptyBody:
      "ยังมีทาเลนต์อีกหลายคนที่ยังไม่ขึ้นหน้านี้ เพราะเรากำลังทยอยย้ายข้อมูลจากระบบเดิม บอกทีมงานได้เลยค่ะว่ากำลังมองหาแบบไหน เราจะคัดคนให้",
    emptyCta: "สอบถามทางไลน์",
    closingTitle: "ยังไม่เจอคนที่ใช่?",
    closingBody:
      "เรายังมีทาเลนต์อีกมากที่ไม่ได้อยู่ในหน้านี้ ส่งรายละเอียดงานมาได้เลยค่ะ ทั้งลักษณะคนที่ต้องการ ช่วงอายุ ลุค และวันถ่าย ทีมงานจะคัดคนให้ ส่วนใหญ่ภายในวันเดียวกัน",
    closingCta: "ติดต่อไลน์ทางการ",
    footer:
      "เอเจนซี่โมเดลและอินฟลูเอนเซอร์ · ทาเลนต์ทุกคนรับงานผ่านเอเจนซี่เท่านั้น กรุณาอย่าติดต่อทาเลนต์โดยตรง",
    pagination: {
      nav: "เลื่อนหน้า",
      first: "หน้าแรก",
      prev: "ก่อนหน้า",
      next: "ถัดไป",
      last: "หน้าสุดท้าย",
      page: "หน้า",
    },
  },
  en: {
    metaTitle: "Our Talents — GAMDANG AGENCY",
    metaDescription:
      "Models, Influencers and AI Models at GAMDANG AGENCY. Filter by gender, age, height, ethnicity and category.",
    back: "Back to Home",
    switchLabel: "Choose language",
    contactShort: "Contact / Hire",
    kicker: "Modeling & Influencer Agency",
    title: "Our Talents",
    intro:
      "Browse our roster of Models, Influencers and AI Models. Filter by gender, age, height, ethnicity or category — hover any card to see full details.",
    book: "Book a talent — LINE",
    stats: {
      total: "Talents",
      model: "Models",
      influencer: "Influencers",
      ai: "AI Models",
    },
    movingTitle: "We're still migrating our full talent database",
    moving: [
      "The profiles shown here are the ones already moved over from our previous system at ",
      ". We have many more talents available — for the complete roster or a tailored shortlist for your job, please contact our Official LINE ",
      ".",
    ],
    tabs: {
      all: "All",
      model: "Model",
      influencer: "Influencer",
      ai: "AI Model",
    },
    filters: "Filters",
    results: (n) => `${n.toLocaleString("en-US")} result${n === 1 ? "" : "s"}`,
    search: "Search (nickname / code)",
    searchHint: "e.g. Mint",
    gender: "Gender",
    genders: { female: "Female", male: "Male", other: "Other / LGBTQ+" },
    ethnicity: "Ethnicity",
    ethnicities: {
      asian: "Asian",
      mixed_race: "Mixed Race",
      caucasian: "Caucasian / White",
      south_asian_me: "South Asian / Indian / Middle Eastern",
      african_black: "African / Black",
      hispanic_latino: "Hispanic / Latino",
    },
    category: "Category",
    categories: {
      Beauty: "Beauty",
      Food: "Food",
      Travel: "Travel",
      Lifestyle: "Lifestyle",
      Fashion: "Fashion",
      Tech: "Tech",
      Fitness: "Fitness",
      Parenting: "Parenting",
      Pet: "Pet",
      Others: "Others",
    },
    any: "All",
    height: "Height (cm)",
    age: "Age (yr)",
    min: "Min",
    max: "Max",
    apply: "Apply Filters",
    clear: "Clear",
    noName: "(No name)",
    card: {
      noPhoto: "No photo",
      model: "MODEL",
      influ: "INFLU",
      ai: "AI",
      cm: "cm",
      kg: "kg",
    },
    emptyTitle: "No talents match these filters",
    emptyBody:
      "Not everyone is on this page yet — we're still migrating profiles from our previous system. Tell us what you need and our team will shortlist talents for you.",
    emptyCta: "Ask us on LINE",
    closingTitle: "Can't find the right face?",
    closingBody:
      "Our full roster is larger than what's listed here. Send us your brief — casting requirements, age range, look and shooting date — and we'll shortlist talents for you, usually the same day.",
    closingCta: "Contact Official LINE",
    footer:
      "Modeling & Influencer Agency · All talents are represented exclusively through the agency; please do not contact talents directly.",
    pagination: {
      nav: "Pagination",
      first: "First page",
      prev: "Previous",
      next: "Next",
      last: "Last page",
      page: "Page",
    },
  },
};

const THAI = /[\u0E00-\u0E7F]/;

// บุคลิกของ AI Model เป็นช่องพิมพ์เอง — โชว์เฉพาะที่ตรงภาษา ไม่ให้ปนกัน
const CHARACTER_TH: Record<string, string> = {
  energetic: "สดใส มีพลัง",
  cute: "น่ารัก",
  elegant: "สง่างาม",
  cool: "เท่",
  friendly: "เป็นมิตร",
  confident: "มั่นใจ",
  professional: "มืออาชีพ",
};

export function characterLabels(raw: string, lang: Lang): string[] {
  return raw
    .split("/")
    .map((c) => c.trim())
    .flatMap((c) => {
      if (!c) return [];
      if (lang === "en") return THAI.test(c) ? [] : [c];
      return THAI.test(c) ? [c] : (CHARACTER_TH[c.toLowerCase()] ?? []);
    });
}
