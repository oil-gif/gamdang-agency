// Report งาน Influencer — ใช้ร่วมกันหน้าแอดมิน /admin/projects/[id]/report
// และลิงก์ลูกค้า /r/[token] · ข้อมูลที่เข้ามาถึงตรงนี้ลูกค้าเห็นได้ทั้งหมด
// (ค่าตัวและราคารายคนถูกตัดไว้ที่ lib/campaign.ts แล้ว)
import { Fragment } from "react";
import Link from "next/link";
import { PrintButton } from "@/components/public/PrintButton";
import { DailyChart, exact, PlatformBars } from "@/components/report/CampaignCharts";
import { PlatformTag } from "@/components/report/PlatformTag";
import type { CampaignReport } from "@/lib/campaign";
import { getCampaignReport } from "@/lib/campaign-data";
import { CONTACT } from "@/lib/constants";
import { formatThaiDateTime } from "@/lib/datetime";
import { formatCount, platformLabel } from "@/lib/social-posts";
import { getPhotoProxyUrl } from "@/lib/storage";

const int = (n: number | null | undefined) => (n == null ? "–" : n.toLocaleString("en-US"));
const baht = (n: number) =>
  `฿${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const rate = (n: number | null) => (n == null ? "–" : `${n.toFixed(1)}%`);

/** คนที่ไม่มีรูป (เช่น คนนอกระบบ) ใช้ตัวอักษรแรกของชื่อแทน */
const initial = (name: string) => name.match(/[\p{Lo}\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "•";

const card = "report-block rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5";

export async function CampaignReportView({
  id,
  roleIds,
  excelHref,
  forClient,
}: {
  id: string;
  roleIds?: string[] | null;
  excelHref: string;
  forClient: boolean;
}) {
  const { project, report, updatedAt, invited } = await getCampaignReport(id, roleIds);
  return (
    <CampaignReportBody
      name={project.name}
      clientName={project.client_name}
      report={report}
      updatedAt={updatedAt}
      excelHref={excelHref}
      admin={forClient ? null : { projectId: id, invited }}
    />
  );
}

export function CampaignReportBody({
  name,
  clientName,
  report: r,
  updatedAt,
  excelHref,
  admin,
}: {
  name: string;
  clientName?: string | null;
  report: CampaignReport;
  updatedAt: string | null;
  excelHref: string;
  /** null = ลูกค้าเปิดจากลิงก์ */
  admin: { projectId: string; invited: number } | null;
}) {
  const hasViews = r.total.views > 0;
  const kpis = [
    {
      label: "ยอดวิวรวม",
      en: "Total views",
      value: hasViews ? int(r.total.views) : "–",
      main: true,
    },
    {
      label: "การมีส่วนร่วม",
      en: "Engagement",
      value: r.total.engagement > 0 ? formatCount(r.total.engagement) : "–",
    },
    { label: "ER ต่อวิว", en: "Engagement rate", value: rate(r.total.rate) },
    ...(r.perView != null
      ? [{ label: "ต้นทุนต่อวิว", en: `Budget ฿${int(r.budget)}`, value: baht(r.perView) }]
      : []),
    ...(r.perEngagement != null
      ? [
          {
            label: "ต้นทุนต่อ Engagement",
            en: "Cost per engagement",
            value: baht(r.perEngagement),
          },
        ]
      : []),
  ];
  const showShares = r.all.some((x) => x.post.shares != null);
  const showSaves = r.all.some((x) => x.post.saves != null);
  const hasDash = r.all.some(
    (x) =>
      x.post.views == null ||
      x.post.likes == null ||
      x.post.comments == null ||
      (showShares && x.post.shares == null) ||
      (showSaves && x.post.saves == null),
  );
  const showDaily = r.daily.length >= 2;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 pb-10 print:max-w-none print:space-y-3 print:p-px">
      <style>{`
        @page { size: A4 portrait; margin: 10mm; }
        @media print {
          .no-print { display: none !important; }
          .report-block, .report-row { break-inside: avoid; }
          body { background: white !important; }
        }
      `}</style>

      {admin && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-4 py-3 text-sm">
          <span className="text-neutral-500">
            ส่งผลงานแล้ว {r.posted.length} คน จาก {admin.invited} คนในโปรเจกต์
          </span>
          <Link
            href={`/admin/projects/${admin.projectId}/campaign`}
            className="font-medium text-[#1D4ED8] hover:underline"
          >
            ← ติดตามงาน
          </Link>
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-neutral-500">
            รายงานผลแคมเปญ (Campaign Report) · GAMDANG AGENCY
          </p>
          <h1 className="mt-0.5 text-2xl font-bold text-balance text-neutral-900 sm:text-3xl">
            {name}
          </h1>
          <p className="text-sm text-neutral-500">
            {[
              clientName,
              updatedAt ? `อัปเดตล่าสุด ${formatThaiDateTime(updatedAt)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {r.posted.length > 0 && (
          <div className="no-print flex gap-2">
            <a
              href={excelHref}
              className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
            >
              โหลด Excel
            </a>
            <PrintButton inline />
          </div>
        )}
      </header>

      {r.posted.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-500">
          {admin
            ? "ยังไม่มีใครส่งลิงก์โพสต์ — ขอลิงก์ได้จากหน้าติดตามงาน"
            : "กำลังรวบรวมผลงาน จะแสดงที่หน้านี้เมื่อมีโพสต์แรกค่ะ"}
        </p>
      ) : (
        <>
          <dl
            className={`report-block grid grid-cols-2 overflow-hidden rounded-2xl border border-neutral-200 bg-white ${
              kpis.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-3"
            }`}
          >
            {kpis.map((k) => (
              <div
                key={k.label}
                className={`border-b border-neutral-100 p-4 last:border-b-0 sm:border-r sm:border-b-0 sm:last:border-r-0 ${
                  k.main ? "col-span-2 sm:col-span-1" : ""
                }`}
              >
                <dt className="text-xs text-neutral-600">{k.label}</dt>
                <dd
                  className={`text-2xl font-bold tabular-nums ${
                    k.main ? "text-[#1D4ED8]" : "text-neutral-900"
                  }`}
                >
                  {k.value}
                </dd>
                <dd className="text-[11px] text-neutral-500">{k.en}</dd>
              </div>
            ))}
          </dl>

          {hasViews && (
            <div className={showDaily ? "grid gap-4 sm:grid-cols-[1.6fr_1fr] print:gap-3" : ""}>
              {showDaily && (
                <section className={card}>
                  <h2 className="mb-2 font-semibold text-neutral-800">
                    ยอดวิวสะสมรายวัน{" "}
                    <span className="text-xs font-normal text-neutral-500">(Views over time)</span>
                  </h2>
                  <DailyChart rows={r.daily} />
                </section>
              )}
              <section className={card}>
                <h2 className="mb-3 font-semibold text-neutral-800">
                  ยอดวิวแต่ละช่องทาง{" "}
                  <span className="text-xs font-normal text-neutral-500">(By platform)</span>
                </h2>
                <PlatformBars
                  rows={r.byPlatform.map((x) => ({ key: x.key, views: x.sum.views }))}
                />
              </section>
            </div>
          )}

          {r.best.length > 1 && (
            <section className={card}>
              <h2 className="mb-3 font-semibold text-neutral-800">
                โพสต์ที่ทำผลงานดีที่สุด{" "}
                <span className="text-xs font-normal text-neutral-500">(Top posts)</span>
              </h2>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {r.best.map((x) => (
                  <a
                    key={`${x.person.id}${x.post.url}`}
                    href={x.post.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block aspect-[3/4] overflow-hidden rounded-xl bg-neutral-700 text-white sm:aspect-square"
                    style={exact}
                  >
                    {!x.person.photo && (
                      <span
                        aria-hidden
                        className="flex size-full items-center justify-center bg-gradient-to-br from-[#1D4ED8] to-[#B82233] pb-10 text-5xl font-bold text-white/60"
                        style={exact}
                      >
                        {initial(x.person.name)}
                      </span>
                    )}
                    {x.person.photo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getPhotoProxyUrl(x.person.photo)}
                        alt=""
                        className="size-full object-cover object-top"
                      />
                    )}
                    <span
                      className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2 pt-10 sm:p-3 sm:pt-12"
                      style={exact}
                    >
                      <b className="block text-base leading-tight sm:text-xl">
                        {formatCount(x.post.views)} วิว
                      </b>
                      <span className="block truncate text-[11px] sm:text-xs">
                        {x.person.name} · {platformLabel(x.post.platform)}
                      </span>
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
            <h2 className="mb-2 font-semibold text-neutral-800">
              ผลรายคน{" "}
              <span className="text-xs font-normal text-neutral-500">(By influencer)</span>
            </h2>
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-right text-sm whitespace-nowrap tabular-nums print:text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs text-neutral-500 [&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                    <th className="text-left">ชื่อ</th>
                    <th className="text-left">ช่องทาง</th>
                    <th>วิว</th>
                    <th>ไลก์</th>
                    <th>คอมเมนต์</th>
                    {showShares && <th>แชร์</th>}
                    {showSaves && <th>เซฟ</th>}
                    <th>ER</th>
                    <th>โพสต์</th>
                  </tr>
                </thead>
                <tbody>
                  {r.posted.map((p) => (
                    <Fragment key={p.id}>
                      {p.posts.map((post, i) => (
                        <tr
                          key={i}
                          className={`report-row [&>td]:px-2 [&>td]:py-2 ${
                            i === 0 ? "border-t border-neutral-100" : ""
                          }`}
                        >
                          <td className="text-left font-semibold text-neutral-800">
                            {i === 0 && (
                              <span className="flex items-center gap-2">
                                <span
                                  className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-200 text-neutral-600"
                                  style={exact}
                                >
                                  {!p.photo && <span aria-hidden>{initial(p.name)}</span>}
                                  {p.photo && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={getPhotoProxyUrl(p.photo, 320)}
                                      alt=""
                                      className="size-full object-cover object-top"
                                    />
                                  )}
                                </span>
                                {p.name}
                              </span>
                            )}
                          </td>
                          <td className="text-left">
                            <PlatformTag platform={post.platform} size={18} />
                          </td>
                          <td className="font-semibold text-neutral-900">{int(post.views)}</td>
                          <td>{int(post.likes)}</td>
                          <td>{int(post.comments)}</td>
                          {showShares && <td>{int(post.shares)}</td>}
                          {showSaves && <td>{int(post.saves)}</td>}
                          <td>
                            {rate(
                              r.all.find((x) => x.person.id === p.id && x.post === post)?.sum
                                .rate ?? null,
                            )}
                          </td>
                          <td>
                            <a
                              href={post.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-[#1D4ED8] underline underline-offset-2"
                            >
                              เปิดดู
                            </a>
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            {hasDash && (
              <p className="mt-2 text-xs text-neutral-500">
                – คือยังไม่มีตัวเลข หรือช่องทางนั้นไม่เปิดเผย
              </p>
            )}
          </section>
        </>
      )}

      <footer className="space-y-1 pt-2 text-center text-xs text-neutral-500">
        <p>
          LINE Official{" "}
          <a href={CONTACT.lineUrl} className="font-semibold text-neutral-700 underline">
            {CONTACT.lineId}
          </a>
          {CONTACT.websites.map((w) => (
            <span key={w.url}>
              {" · "}
              <a href={w.url} className="underline">
                {w.label}
              </a>
            </span>
          ))}
        </p>
        <p>เอกสารนี้เป็นความลับ จัดทำสำหรับลูกค้าโปรเจกต์นี้เท่านั้น</p>
      </footer>
    </div>
  );
}
