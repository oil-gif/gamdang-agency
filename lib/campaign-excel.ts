import "server-only";
import type { CampaignReport } from "@/lib/campaign";
import { platformLabel } from "@/lib/social-posts";
import { createXlsx, type Cell } from "@/lib/xlsx";

/** ไฟล์ Excel ของ Report — ลูกค้าโหลดได้ จึงใส่ได้เฉพาะตัวเลขที่อยู่ในหน้ารายงาน */
export function campaignExcel(name: string, r: CampaignReport) {
  const pct = (x: number | null) => (x == null ? null : Math.round(x * 100) / 100);
  const summary: Cell[][] = [
    ["แคมเปญ (Campaign)", name],
    ["Influencers", r.posted.length],
    ["โพสต์ (Posts)", r.total.posts],
    ["ยอดวิว (Views)", r.total.views],
    ["Engagement", r.total.engagement],
    ["ER ต่อวิว (%)", pct(r.total.rate)],
  ];
  if (r.budget != null)
    summary.push(
      ["งบ (Budget, THB)", r.budget],
      ["ต้นทุนต่อวิว (Cost per view, THB)", pct(r.perView)],
      ["ต้นทุนต่อ Engagement (THB)", pct(r.perEngagement)],
    );
  return createXlsx([
    { name: "สรุป", rows: summary, widths: [36, 30] },
    {
      name: "รายโพสต์",
      widths: [20, 14, 12, 12, 12, 12, 12, 14, 10, 60],
      rows: [
        ["ชื่อ", "ช่องทาง", "วิว", "ไลก์", "คอมเมนต์", "แชร์", "เซฟ", "Engagement", "ER (%)", "ลิงก์"],
        ...r.all.map((x): Cell[] => [
          x.person.name,
          platformLabel(x.post.platform),
          x.post.views,
          x.post.likes,
          x.post.comments,
          x.post.shares,
          x.post.saves,
          x.sum.engagement,
          pct(x.sum.rate),
          x.post.url,
        ]),
      ],
    },
    {
      name: "รายวัน",
      widths: [14, 16],
      rows: [["วันที่", "ยอดวิวสะสม"], ...r.daily.map((d): Cell[] => [d.day, d.views])],
    },
  ]);
}

export function excelResponse(name: string, r: CampaignReport) {
  const file = `Report - ${name.replace(/[\\/:*?"<>|\r\n]/g, " ").trim()}.xlsx`;
  return new Response(new Uint8Array(campaignExcel(name, r)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="report.xlsx"; filename*=UTF-8''${encodeURIComponent(file)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
