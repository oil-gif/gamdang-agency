import "server-only";

type Page = PromiseLike<{ data: unknown; error: { message: string } | null }>;

// PostgREST คืนสูงสุด 1,000 แถวต่อครั้งโดยไม่ฟ้องอะไร — ตารางที่โตได้เกินนั้น
// (talents, talent_photos, project_applications) ต้องอ่านทีละหน้าจนหมด
// ใส่ .order() ที่ไม่ซ้ำกัน (เช่น id) เสมอ ไม่งั้นแถวซ้ำ/หายระหว่างหน้า
export async function fetchAll<T>(build: (from: number, to: number) => Page): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
