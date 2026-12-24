import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/Pagination";
import { BackToHome } from "@/components/BackToHome";
import { TalentGridCard } from "@/components/talent/TalentGridCard";
import {
  CATEGORIES,
  CONTACT,
  ETHNICITIES,
  SHOW_TALENT_STATS,
  TALENTS_PAGE_SIZE,
} from "@/lib/constants";
import { nationalityLabel } from "@/lib/nationality";
import {
  getPublicTalentCounts,
  getPublicTalents,
  type RosterFilters,
} from "@/lib/public-roster";
import { formatFollowers, SOCIAL_PLATFORMS } from "@/lib/social";
import { characterLabels, TEXT, type Lang } from "./text";

type RawParams = Record<string, string | undefined>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// ลิงก์เพี้ยนที่มีค่าซ้ำ (?q=a&q=b) จะได้ array — ใช้ตัวแรก
async function readParams(searchParams: SearchParams): Promise<RawParams> {
  const raw = await searchParams;
  return Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
}

const langOf = (params: RawParams): Lang => (params.lang === "en" ? "en" : "th");

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const text = TEXT[langOf(await readParams(searchParams))];
  return { title: text.metaTitle, description: text.metaDescription };
}

const ROLE_TABS = [
  { key: "", text: "all" },
  { key: "model", text: "model" },
  { key: "influencer", text: "influencer" },
  { key: "ai", text: "ai" },
] as const;

const LANGS = [
  { key: "th", label: "TH" },
  { key: "en", label: "EN" },
] as const;

function parseFilters(params: RawParams): RosterFilters {
  const num = (key: string) => {
    const v = params[key];
    const n = v ? Number(v) : undefined;
    return n && Number.isFinite(n) ? n : undefined;
  };
  const pick = (key: string) => {
    const v = params[key];
    return v && v !== "any" ? v : undefined;
  };
  return {
    q: params.q || undefined,
    role: pick("role") as RosterFilters["role"],
    gender: pick("gender"),
    tier: pick("tier"),
    category: pick("category"),
    ethnicity: pick("ethnicity"),
    minHeight: num("min_height"),
    maxHeight: num("max_height"),
    minAge: num("min_age"),
    maxAge: num("max_age"),
  };
}

export default async function PublicTalentsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await readParams(searchParams);
  const lang = langOf(params);
  const text = TEXT[lang];
  const filters = parseFilters(params);
  const role = filters.role ?? "";
  const page = Math.max(parseInt(params.page ?? "1", 10) || 1, 1);
  // ปิดแถบตัวเลขอยู่ = ไม่ต้องยิง query นับเลย (ดู SHOW_TALENT_STATS)
  const [{ talents, total }, counts] = await Promise.all([
    getPublicTalents(filters, page),
    SHOW_TALENT_STATS ? getPublicTalentCounts() : null,
  ]);
  const totalPages = Math.max(Math.ceil(total / TALENTS_PAGE_SIZE), 1);

  // สร้างลิงก์โดยคงตัวกรองและภาษาเดิม เปลี่ยนเฉพาะ key ที่ส่งมา (role / page / lang)
  const hrefWith = (overrides: Record<string, string | undefined>) => {
    const merged: RawParams = { ...params, ...overrides };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (v && v !== "any") sp.set(k, v);
    }
    const qs = sp.toString();
    return `/talents${qs ? `?${qs}` : ""}`;
  };

  // ล้างตัวกรอง = เหลือแค่แท็บกับภาษาที่เลือกอยู่
  const clearQs = new URLSearchParams();
  if (role) clearQs.set("role", role);
  if (lang === "en") clearQs.set("lang", "en");
  const clearHref = clearQs.size > 0 ? `/talents?${clearQs}` : "/talents";

  return (
    <div lang={lang} className="min-h-screen bg-neutral-50">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <BackToHome label={text.back} />
            <span className="bg-gradient-to-r from-[#1D4ED8] to-[#B82233] bg-clip-text text-base font-extrabold tracking-widest text-transparent">
              GAMDANG AGENCY
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <nav
              aria-label={text.switchLabel}
              className="flex overflow-hidden rounded-full border border-neutral-200 text-xs font-bold"
            >
              {LANGS.map((l) => (
                <Link
                  key={l.key}
                  href={hrefWith({ lang: l.key === "en" ? "en" : undefined })}
                  hrefLang={l.key}
                  aria-current={l.key === lang ? "true" : undefined}
                  className={`px-2.5 py-2 transition sm:px-3 ${
                    l.key === lang
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-white text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <a
              href={CONTACT.lineUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={text.contactShort}
              className="rounded-full bg-[#06C755] px-3 py-2 text-xs font-semibold text-white sm:px-4"
            >
              {/* มือถือแถบหัวแคบ ใส่ข้อความเต็มไม่พอ */}
              <span className="sm:hidden">LINE</span>
              <span className="hidden sm:inline">{text.contactShort}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* ===== Hero: บอกว่าเราเป็นใคร + ตัวเลขจริงสร้างความน่าเชื่อถือ ===== */}
        <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
          <div className="relative bg-gradient-to-br from-[#1D4ED8] via-[#5b2b8f] to-[#B82233] px-6 py-9 text-white sm:px-10 sm:py-11">
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white/70">
              {text.kicker}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
              {text.title}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">
              {text.intro}
            </p>
            <a
              href={CONTACT.lineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#1D4ED8] shadow-sm transition hover:bg-white/90"
            >
              {text.book} {CONTACT.lineId}
            </a>
          </div>

          {/* แถบตัวเลข: นับจากฐานข้อมูลจริง ไม่ใช่ตัวเลขปั้น
              ซ่อนอยู่จนกว่าจะย้ายฐานข้อมูลเสร็จ — เปิดกลับที่ SHOW_TALENT_STATS */}
          {SHOW_TALENT_STATS && counts && (
            <dl className="grid grid-cols-2 divide-neutral-200 border-t border-neutral-200 sm:grid-cols-4 sm:divide-x">
              {[
                { label: text.stats.total, value: counts.total },
                { label: text.stats.model, value: counts.model },
                { label: text.stats.influencer, value: counts.influencer },
                { label: text.stats.ai, value: counts.ai },
              ].map((s) => (
                <div key={s.label} className="px-6 py-4 text-center">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                    {s.label}
                  </dt>
                  <dd className="mt-0.5 text-2xl font-extrabold text-neutral-800">
                    {s.value.toLocaleString("en-US")}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* ===== กำลังย้ายฐานข้อมูลจากระบบเดิม — บอกลูกค้าว่าที่เห็นยังไม่ครบ ===== */}
        <section className="mt-4 rounded-2xl border border-[#1D4ED8]/20 bg-[#1D4ED8]/5 px-5 py-4">
          <p className="text-sm font-bold text-[#1D4ED8]">
            {text.movingTitle}
          </p>
          <p className="mt-1 text-sm leading-6 text-neutral-600">
            {text.moving[0]}
            <a
              href="https://www.gamdang.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#1D4ED8] underline underline-offset-2"
            >
              www.gamdang.com
            </a>
            {text.moving[1]}
            <a
              href={CONTACT.lineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#06C755] underline underline-offset-2"
            >
              {CONTACT.lineId}
            </a>
            {text.moving[2]}
          </p>
        </section>

        {/* แท็บบทบาท */}
        <div className="mt-6 flex flex-wrap gap-2">
          {ROLE_TABS.map((t) => {
            const active = role === t.key;
            return (
              <Link
                key={t.key}
                href={hrefWith({ role: t.key || undefined, page: undefined })}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-[#1D4ED8] to-[#B82233] text-white shadow"
                    : "border border-neutral-200 bg-white text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {text.tabs[t.text]}
              </Link>
            );
          })}
        </div>

        {/* ตัวกรอง (GET form — คง role และภาษาปัจจุบันไว้) */}
        <details
          className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
          open
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">
            <span>{text.filters}</span>
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-600">
              {text.results(total)}
            </span>
          </summary>
          <form
            method="get"
            className="grid grid-cols-2 gap-3 border-t border-neutral-100 p-4 sm:grid-cols-3 lg:grid-cols-4"
          >
            {role && <input type="hidden" name="role" value={role} />}
            {lang === "en" && <input type="hidden" name="lang" value="en" />}
            <div className="col-span-2 space-y-1 sm:col-span-3 lg:col-span-1">
              <label htmlFor="q" className="text-xs font-medium text-neutral-500">
                {text.search}
              </label>
              <input
                id="q"
                name="q"
                defaultValue={params.q ?? ""}
                placeholder={text.searchHint}
                className="h-10 w-full rounded-lg border border-neutral-300 px-3 text-sm"
              />
            </div>

            <Field label={text.gender} name="gender" value={params.gender}>
              <option value="any">{text.any}</option>
              <option value="female">{text.genders.female}</option>
              <option value="male">{text.genders.male}</option>
              <option value="other">{text.genders.other}</option>
            </Field>

            <Field label={text.ethnicity} name="ethnicity" value={params.ethnicity}>
              <option value="any">{text.any}</option>
              {ETHNICITIES.map((e) => (
                <option key={e.value} value={e.value}>
                  {text.ethnicities[e.value]}
                </option>
              ))}
            </Field>

            <Field label={text.category} name="category" value={params.category}>
              <option value="any">{text.any}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {text.categories[c]}
                </option>
              ))}
            </Field>

            <RangeField
              label={text.height}
              text={text}
              minName="min_height"
              maxName="max_height"
              minVal={params.min_height}
              maxVal={params.max_height}
            />
            <RangeField
              label={text.age}
              text={text}
              minName="min_age"
              maxName="max_age"
              minVal={params.min_age}
              maxVal={params.max_age}
            />

            <div className="col-span-2 flex items-end gap-2 border-t border-neutral-100 pt-4 sm:col-span-3 lg:col-span-4">
              <button
                type="submit"
                className="rounded-lg bg-gradient-to-r from-[#1D4ED8] to-[#B82233] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                {text.apply}
              </button>
              <Link
                href={clearHref}
                className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-medium text-neutral-500 transition hover:bg-neutral-50"
              >
                {text.clear}
              </Link>
            </div>
          </form>
        </details>

        {/* กริดการ์ด */}
        <div className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {talents.map((t) => {
            const top = t.top;
            const topPlatform = SOCIAL_PLATFORMS.find((p) => p.key === top?.key);
            return (
              <TalentGridCard
                key={t.id}
                photoPath={t.photo}
                name={t.nameEn ?? t.nameTh ?? text.noName}
                nameSub={t.nameEn && t.nameTh ? t.nameTh : null}
                code={t.code}
                gender={t.gender}
                ageText={t.age?.label ?? null}
                heightCm={t.heightCm}
                weightKg={t.weightKg}
                nationality={nationalityLabel(t.nationality, lang)}
                roles={{ model: t.model, influ: t.influ, ai: t.ai }}
                socials={SOCIAL_PLATFORMS.filter((p) => t.socials.includes(p.key))}
                topFollower={
                  top && topPlatform
                    ? {
                        short: topPlatform.short,
                        color: topPlatform.color,
                        count: formatFollowers(top.followers),
                      }
                    : null
                }
                characters={
                  t.character ? characterLabels(t.character, lang) : undefined
                }
                text={text.card}
              />
            );
          })}
          {talents.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center">
              <p className="text-sm font-semibold text-neutral-600">
                {text.emptyTitle}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-neutral-500">
                {text.emptyBody}
              </p>
              <a
                href={CONTACT.lineUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block rounded-full bg-[#06C755] px-5 py-2.5 text-sm font-semibold text-white"
              >
                {text.emptyCta} {CONTACT.lineId}
              </a>
            </div>
          )}
        </div>

        <div className="pt-6">
          <Pagination
            page={page}
            totalPages={totalPages}
            hrefFor={(p) => hrefWith({ page: String(p) })}
            text={text.pagination}
          />
        </div>

        {/* ===== ปิดท้ายด้วย CTA ชัดๆ — ลูกค้าเลื่อนมาถึงล่างสุดต้องรู้ว่าติดต่อยังไง ===== */}
        <section className="mt-12 rounded-3xl bg-gradient-to-br from-[#1D4ED8] via-[#5b2b8f] to-[#B82233] px-6 py-9 text-center text-white sm:px-10">
          <h2 className="text-xl font-extrabold sm:text-2xl">
            {text.closingTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-white/80">
            {text.closingBody}
          </p>
          <a
            href={CONTACT.lineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-block rounded-full bg-white px-6 py-3 text-sm font-bold text-[#1D4ED8] shadow-sm transition hover:bg-white/90"
          >
            {text.closingCta} {CONTACT.lineId}
          </a>
          <p className="mt-4 text-xs text-white/60">
            {CONTACT.websites.map((w, i) => (
              <span key={w.url}>
                {i > 0 && " · "}
                <a
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-white"
                >
                  {w.label}
                </a>
              </span>
            ))}
          </p>
        </section>

        <footer className="mt-8 border-t border-neutral-200 pt-6 text-center text-xs leading-5 text-neutral-400">
          © GAMDANG AGENCY — {text.footer}
        </footer>
      </main>
    </div>
  );
}

function Field({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="text-xs font-medium text-neutral-500">
        {label}
      </label>
      <select
        id={name}
        name={name}
        defaultValue={value ?? "any"}
        className="h-10 w-full rounded-lg border border-neutral-300 bg-white px-2 text-sm"
      >
        {children}
      </select>
    </div>
  );
}

function RangeField({
  label,
  text,
  minName,
  maxName,
  minVal,
  maxVal,
}: {
  label: string;
  text: { min: string; max: string };
  minName: string;
  maxName: string;
  minVal?: string;
  maxVal?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-neutral-500">{label}</label>
      <div className="flex items-center gap-1">
        <input
          name={minName}
          type="number"
          defaultValue={minVal ?? ""}
          placeholder={text.min}
          className="h-10 w-full rounded-lg border border-neutral-300 px-2 text-sm"
        />
        <span className="text-neutral-400">–</span>
        <input
          name={maxName}
          type="number"
          defaultValue={maxVal ?? ""}
          placeholder={text.max}
          className="h-10 w-full rounded-lg border border-neutral-300 px-2 text-sm"
        />
      </div>
    </div>
  );
}
