import { getCampaignReport } from "@/lib/campaign-data";
import { excelResponse } from "@/lib/campaign-excel";
import { isAdminAuthed } from "@/lib/supabase/auth-server";

// layout ของ /admin ไม่ครอบ route handler — ต้องเช็คล็อกอินเอง
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthed())) return new Response("Unauthorized", { status: 401 });
  const { project, report } = await getCampaignReport((await params).id);
  return excelResponse(project.name, report);
}
