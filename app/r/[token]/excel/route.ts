import { getCampaignReport } from "@/lib/campaign-data";
import { excelResponse } from "@/lib/campaign-excel";
import { getLinkWithProject, isLinkOpen } from "@/lib/public-link";

// ลูกค้าโหลด Report เป็น Excel — เงื่อนไขเดียวกับหน้า /r/[token]
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const link = await getLinkWithProject((await params).token);
  if (!link?.project || !isLinkOpen(link) || link.project.project_type !== "influencer")
    return new Response("Not found", { status: 404 });
  const { project, report } = await getCampaignReport(link.project_id, link.role_ids ?? null);
  return excelResponse(project.name, report);
}
