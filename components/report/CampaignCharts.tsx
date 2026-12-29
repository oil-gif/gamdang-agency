import { PlatformTag } from "@/components/report/PlatformTag";
import { niceMax } from "@/lib/campaign";
import { formatThaiDate } from "@/lib/datetime";
import { formatCount, platformColor } from "@/lib/social-posts";

// กราฟในรายงานลูกค้า — วาดด้วย SVG/HTML ล้วน ไม่ใช้ไลบรารีกราฟ
// เพราะต้อง "Save as PDF" ได้: ไลบรารีที่วาดบน canvas พิมพ์แล้วเบลอหรือหาย
// ⚠️ ทุกชิ้นที่มีสีพื้นต้องใส่ printColorAdjust: "exact" ไม่งั้นพิมพ์ออกมาขาว
export const exact = {
  WebkitPrintColorAdjust: "exact",
  printColorAdjust: "exact",
} as const;

/** ยอดวิวสะสมรายวัน — ต้องมีอย่างน้อย 2 วัน */
export function DailyChart({ rows }: { rows: { day: string; views: number }[] }) {
  const W = 560;
  const H = 210;
  const [left, right, top, bottom] = [62, 26, 14, 32];
  const t = rows.map((r) => Date.parse(r.day));
  const span = t[t.length - 1] - t[0];
  const max = niceMax(Math.max(...rows.map((r) => r.views)));
  const x = (i: number) => left + ((t[i] - t[0]) / span) * (W - left - right);
  const y = (v: number) => H - bottom - (v / max) * (H - top - bottom);
  const line = rows
    .map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(r.views).toFixed(1)}`)
    .join("");
  const last = rows.length - 1;
  // ป้ายวันที่: หัว ท้าย และกลางถ้าไม่ชนกัน
  const middle = rows
    .map((_, i) => i)
    .filter((i) => x(i) > left + 90 && x(i) < W - right - 90)
    .sort((a, b) => Math.abs(x(a) - W / 2) - Math.abs(x(b) - W / 2))[0];
  const labels = [0, ...(middle === undefined ? [] : [middle]), last];
  const day = (d: string) => formatThaiDate(d, { year: undefined });

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`ยอดวิวสะสม ${day(rows[0].day)} ถึง ${day(rows[last].day)}`}
    >
      {[0, max / 2, max].map((v) => (
        <g key={v}>
          <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} stroke="#E5E7EB" />
          <text x={left - 8} y={y(v) + 4} textAnchor="end" className="text-[20px] sm:text-[13px]" fill="#6B7280">
            {formatCount(v)}
          </text>
        </g>
      ))}
      <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="#1D4ED8" opacity={0.08} style={exact} />
      <path d={line} fill="none" stroke="#1D4ED8" strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(rows[last].views)} r={4.5} fill="#1D4ED8" />
      {labels.map((i) => (
        <text
          key={i}
          x={x(i)}
          y={H - 8}
          textAnchor={i === last ? "end" : i === 0 ? "start" : "middle"}
          className="text-[20px] sm:text-[13px]"
          fill="#6B7280"
        >
          {day(rows[i].day)}
        </text>
      ))}
    </svg>
  );
}

/** ยอดวิวแยกช่องทาง เรียงมากไปน้อย */
export function PlatformBars({ rows }: { rows: { key: string; views: number }[] }) {
  const total = rows.reduce((s, r) => s + r.views, 0);
  const max = Math.max(...rows.map((r) => r.views), 1);
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.key}>
          <div className="flex items-center justify-between gap-2 text-sm">
            <PlatformTag platform={r.key} size={18} />
            <span className="tabular-nums text-neutral-700">
              {formatCount(r.views)}
              {total > 0 && (
                <span className="ml-1 text-neutral-500">
                  ({((r.views / total) * 100).toFixed(0)}%)
                </span>
              )}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-neutral-100" style={exact}>
            <div
              className="h-2 rounded-full"
              style={{
                width: `${(r.views / max) * 100}%`,
                backgroundColor: platformColor(r.key),
                ...exact,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
