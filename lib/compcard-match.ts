// จับคู่ชื่อไฟล์คอมการ์ดกับคนในคิว: รหัส Talent ก่อน แล้วค่อยชื่อเล่น
// ตรงมากกว่า 1 คน = ไม่เดา ให้แอดมินเลือกเอง

export type QueuePerson = {
  id: string;
  code: string;
  name: string;
  nameTh: string | null;
};

const words = (s: string) =>
  s
    .normalize("NFC") // ชื่อไฟล์จาก Mac แยกสระ/วรรณยุกต์มา
    .toLowerCase()
    .replace(/[0-9]+/g, " ")
    .split(/[^\p{L}\p{M}]+/u)
    .filter(Boolean);

export function matchByFileName(fileName: string, people: QueuePerson[]): string | null {
  const base = fileName.replace(/\.[^.]+$/, "");
  const codes = new Set(base.toUpperCase().split(/[^A-Z0-9]+/));
  const byCode = people.filter((p) => p.code && codes.has(p.code.toUpperCase()));
  if (byCode.length === 1) return byCode[0].id;

  const file = ` ${words(base).join(" ")} `;
  let best: { ids: Set<string>; len: number } = { ids: new Set(), len: 0 };
  for (const p of people) {
    for (const n of [p.name, p.nameTh]) {
      const key = words(n ?? "").join(" ");
      if (!key || !file.includes(` ${key} `)) continue;
      if (key.length > best.len) best = { ids: new Set([p.id]), len: key.length };
      else if (key.length === best.len) best.ids.add(p.id);
    }
  }
  return best.ids.size === 1 ? [...best.ids][0] : null;
}
