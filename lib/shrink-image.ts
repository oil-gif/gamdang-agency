// ย่อรูปในเบราว์เซอร์ก่อนส่ง (ใช้ได้เฉพาะฝั่ง client)
//
// ⚠️ ห้ามส่งไฟล์เต็มขนาด: คอมการ์ดจากดีไซเนอร์ 4000x3000 = 22 MB พอเป็น base64
// ~30 MB → เกินลิมิต body ของ Vercel (4.5 MB) อัพไม่ผ่านบน production ทั้งที่รัน
// ในเครื่องผ่าน (วัดจริง 2026-09-08) · เซิร์ฟเวอร์ยังย่อซ้ำเป็น 1800px เหมือนเดิม
const MAX_EDGE = 2000;

export async function shrinkImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์นี้ย่อรูปไม่ได้");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.9);
}
