// ช่องสัญชาติเป็นช่องพิมพ์เอง มีทั้ง "Thai", "ไทย", "THAILAND", "Thai/American",
// "ไทย-เยอรมัน", พิมพ์ผิด ฯลฯ — หน้า /talents แยกภาษาจึงต้องแปลงเป็นรหัสกลางก่อน
// แล้วค่อยแสดงตามภาษา · ข้อความที่ไม่รู้จักจะ "ไม่โชว์" (มีคนกรอกอีเมลลงช่องนี้
// ซึ่งไม่ควรขึ้นหน้าสาธารณะ) · เจอสัญชาติใหม่ให้เพิ่มแถวในตารางนี้
//
// ⚠️ ลำดับมีผล: คำที่ยาว/เจาะจงกว่าต้องมาก่อน (South African ก่อน African)
const TABLE: [code: string, en: string, th: string, match: RegExp][] = [
  ["za", "South African", "แอฟริกาใต้", /south\s*africa\w*|แอฟริกาใต้/gi],
  ["aa", "African American", "แอฟริกันอเมริกัน", /african[\s-]*american|แอฟริกันอเมริกัน/gi],
  ["kr", "Korean", "เกาหลี", /(south\s*)?korea\w*|เกาหลี(ใต้)?/gi],
  ["nz", "New Zealander", "นิวซีแลนด์", /new\s*zealand\w*|นิวซีแลนด์/gi],
  ["hk", "Hong Kong", "ฮ่องกง", /hong\s*kong(\s*sar)?|ฮ่องกง/gi],
  ["me", "Middle Eastern", "ตะวันออกกลาง", /middle\s*east\w*|ตะวันออกกลาง/gi],
  ["th", "Thai", "ไทย", /thailand|thai|^\s*thail?\s*$|^\s*th\s*$|🇹🇭|ไทย(แลนด์)?|ไืทย|ไืย|ไทน|ไทึ/gi],
  ["us", "American", "อเมริกัน", /america\w*|\busa?\b|อเมริกา|อเมริกัน/gi],
  ["gb", "British", "อังกฤษ", /britis\w*|britain|bristis\w*|\buk\b|england|english|อังกฤษ/gi],
  ["ru", "Russian", "รัสเซีย", /russia\w*|รัสเซีย/gi],
  ["cn", "Chinese", "จีน", /chinese|china|จีน/gi],
  ["tw", "Taiwanese", "ไต้หวัน", /taiwan\w*|ไต้หวัน/gi],
  ["jp", "Japanese", "ญี่ปุ่น", /japan\w*|ญี่ปุ่น/gi],
  ["fr", "French", "ฝรั่งเศส", /french|france|ฝรั่งเศส/gi],
  ["de", "German", "เยอรมัน", /german\w*|เยอรมัน(นี)?|เยอรมนี/gi],
  ["ch", "Swiss", "สวิส", /swiss|switzerland|สวิส(เซอร์แลนด์)?/gi],
  ["se", "Swedish", "สวีเดน", /swedish|sweden|สวีเดน/gi],
  ["nl", "Dutch", "ดัตช์", /dutch|netherlands|holland|ดัตช์|เนเธอร์แลนด์|ฮอลแลนด์/gi],
  ["be", "Belgian", "เบลเยียม", /belgi\w*|เบลเยี่?ยม/gi],
  ["at", "Austrian", "ออสเตรีย", /austria(?!l)\w*|ออสเตรีย/gi],
  ["au", "Australian", "ออสเตรเลีย", /australia\w*|ออสเตรเลีย/gi],
  ["ca", "Canadian", "แคนาดา", /canad\w*|แคนาดา/gi],
  ["it", "Italian", "อิตาลี", /ital\w*|อิตาลี|อิตาเลียน/gi],
  ["es", "Spanish", "สเปน", /spanish|spain|สเปน/gi],
  ["pt", "Portuguese", "โปรตุเกส", /portug\w*|โปรตุเกส/gi],
  ["dk", "Danish", "เดนมาร์ก", /danish|denmark|เดนมาร์ก/gi],
  ["no", "Norwegian", "นอร์เวย์", /norw\w*|นอร์เวย์/gi],
  ["fi", "Finnish", "ฟินแลนด์", /finnish|finland|ฟินแลนด์/gi],
  ["ie", "Irish", "ไอริช", /irish|ireland|ไอริช|ไอร์แลนด์/gi],
  ["pl", "Polish", "โปแลนด์", /polish|poland|โปแลนด์/gi],
  ["ua", "Ukrainian", "ยูเครน", /ukrain\w*|ยูเครน/gi],
  ["by", "Belarusian", "เบลารุส", /belarus\w*|เบลารุส/gi],
  ["ro", "Romanian", "โรมาเนีย", /romania\w*|โรมาเนีย/gi],
  ["hr", "Croatian", "โครเอเชีย", /croatia\w*|โครเอเชีย/gi],
  ["rs", "Serbian", "เซอร์เบีย", /serbia\w*|เซอร์เบีย/gi],
  ["md", "Moldovan", "มอลโดวา", /moldov\w*|มอลโดวา/gi],
  ["hu", "Hungarian", "ฮังการี", /hungar\w*|ฮังการี/gi],
  ["gr", "Greek", "กรีก", /greek|greece|กรีก|กรีซ/gi],
  ["tr", "Turkish", "ตุรกี", /turk(ish|ey|iye)|ตุรกี/gi],
  ["in", "Indian", "อินเดีย", /\bindian?\b|อินเดีย/gi],
  ["id", "Indonesian", "อินโดนีเซีย", /indonesia\w*|อินโดนีเซีย/gi],
  ["pk", "Pakistani", "ปากีสถาน", /pakistan\w*|ปากีสถาน/gi],
  ["ir", "Iranian", "อิหร่าน", /\biran\w*|อิหร่าน/gi],
  ["il", "Israeli", "อิสราเอล", /israel\w*|อิสราเอล/gi],
  ["lb", "Lebanese", "เลบานอน", /leban\w*|เลบานอน/gi],
  ["mm", "Burmese", "เมียนมา", /myanmar|burm\w*|เมียนมาร?์?|พม่า/gi],
  ["la", "Lao", "ลาว", /\blao\w*|ลาว/gi],
  ["kh", "Cambodian", "กัมพูชา", /cambodia\w*|khmer|กัมพูชา|เขมร/gi],
  ["vn", "Vietnamese", "เวียดนาม", /vietnam\w*|เวียดนาม/gi],
  ["my", "Malaysian", "มาเลเซีย", /malay\w*|มาเลเซีย|มาเลย์/gi],
  ["sg", "Singaporean", "สิงคโปร์", /singapor\w*|สิงคโปร์/gi],
  ["ph", "Filipino", "ฟิลิปปินส์", /filipin\w*|philippin\w*|ฟิลิปปินส์/gi],
  ["mn", "Mongolian", "มองโกเลีย", /mongol\w*|มองโกเลีย/gi],
  ["kz", "Kazakh", "คาซัคสถาน", /kazakh\w*|คาซัคสถาน/gi],
  ["uz", "Uzbek", "อุซเบกิสถาน", /uzbek\w*|อุซเบกิสถาน/gi],
  ["br", "Brazilian", "บราซิล", /brazil\w*|บราซิล/gi],
  ["ar", "Argentinian", "อาร์เจนตินา", /argentin\w*|อาร์เจนตินา/gi],
  ["pe", "Peruvian", "เปรู", /peru\w*|เปรู/gi],
  ["cl", "Chilean", "ชิลี", /chile\w*|ชิลี/gi],
  ["co", "Colombian", "โคลอมเบีย", /colombia\w*|โคลอมเบีย/gi],
  ["ve", "Venezuelan", "เวเนซุเอลา", /venezuela\w*|เวเนซุเอลา/gi],
  ["mx", "Mexican", "เม็กซิโก", /mexic\w*|เม็กซิโก|เม็กซิกัน/gi],
  ["ma", "Moroccan", "โมร็อกโก", /morocc\w*|โมร็อกโก/gi],
  ["ng", "Nigerian", "ไนจีเรีย", /nigeria\w*|ไนจีเรีย/gi],
  ["zw", "Zimbabwean", "ซิมบับเว", /zimbabwe\w*|ซิมบับเว/gi],
  ["gn", "Guinean", "กินี", /guinea\w*|กินี/gi],
  ["af", "African", "แอฟริกัน", /africa\w*|แอฟริกัน|แอฟริกา/gi],
];

const LABELS = new Map(TABLE.map(([code, en, th]) => [code, { en, th }]));

/** "Thai/American" → ["th","us"] เรียงตามที่เจ้าตัวพิมพ์ · อ่านไม่ออก → [] */
export function nationalityCodes(raw: string | null | undefined): string[] {
  if (!raw) return [];
  // "Russian, can speak English" = พูดอังกฤษได้ ไม่ใช่สัญชาติอังกฤษ
  let text = raw.replace(/(can\s+)?speaks?\s+\w+/gi, (m) => " ".repeat(m.length));
  const found: { code: string; at: number }[] = [];
  for (const [code, , , re] of TABLE) {
    text = text.replace(re, (m, ...args) => {
      const at = args.find((a) => typeof a === "number") as number;
      found.push({ code, at });
      // เว้นว่างแทนที่ เพื่อไม่ให้แถวล่างจับคำเดิมซ้ำ และตำแหน่งไม่เลื่อน
      return " ".repeat(m.length);
    });
  }
  found.sort((a, b) => a.at - b.at);
  return [...new Set(found.map((f) => f.code))];
}

export function nationalityLabel(codes: string[], lang: "th" | "en"): string | null {
  const names = codes.flatMap((c) => LABELS.get(c)?.[lang] ?? []);
  return names.length > 0 ? names.join("/") : null;
}
