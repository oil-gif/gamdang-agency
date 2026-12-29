import Link from "next/link";
import { addSuggestedTalents, getProjectRoles } from "@/actions/projects";
import { getProject } from "@/lib/project-data";
import { SuggestPicker } from "@/components/admin/SuggestPicker";
import { Button } from "@/components/ui/button";
import { ETHNICITIES } from "@/lib/constants";
import {
  ageRangeTh,
  criteriaSummary,
  ethnicityTh,
  parseRole,
  type Gender,
} from "@/lib/role-criteria";
import { getSuggestions, type SuggestFilter } from "@/lib/suggest";
import { requireAdmin } from "@/lib/supabase/auth-server";

const GENDERS: [Gender, string][] = [
  ["female", "หญิง"],
  ["male", "ชาย"],
  ["other", "LGBTQ+"],
];
const numBox = "h-9 w-20 rounded-md border bg-white px-2 text-sm";
const pill =
  "flex cursor-pointer items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-sm has-[:checked]:border-[#1D4ED8] has-[:checked]:bg-[#1D4ED8]/5";

export default async function SuggestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const many = (k: string) => [sp[k] ?? []].flat();
  const one = (k: string) => many(k)[0] || undefined;
  const num = (k: string) => {
    const v = one(k);
    const n = Number(v);
    return v !== undefined && Number.isFinite(n) && n >= 0 ? n : null;
  };

  const [project, roles] = await Promise.all([getProject(id), getProjectRoles(id)]);
  const role = roles.find((r) => r.id === one("role")) ?? roles[0] ?? null;
  const read = role ? parseRole(role.title, role.description) : null;

  // กดปุ่มกรองแล้ว (f=1) → ใช้ค่าที่ทีมแก้ ช่องว่าง = ไม่กรอง · ยังไม่กด → ใช้ค่าที่อ่านจาก Role
  const edited = one("f") === "1";
  const type = one("type");
  const filter: SuggestFilter = edited
    ? {
        genders: GENDERS.map(([g]) => g).filter((g) => many("g").includes(g)),
        minAge: num("amin"),
        maxAge: num("amax"),
        ethnicities: many("eth"),
        type: type === "model" || type === "influencer" ? type : null,
        minHeight: num("hmin"),
        maxHeight: num("hmax"),
        minFollowers: num("fol"),
        appliedOnly: one("applied") === "1",
      }
    : {
        genders: read?.genders ?? [],
        minAge: read?.ages[0]?.min ?? null,
        maxAge: read?.ages[0]?.max ?? null,
        ethnicities: read?.ethnicities ?? [],
        type: project.project_type === "influencer" ? "influencer" : null,
        minHeight: null,
        maxHeight: null,
        minFollowers: read?.minFollowers ?? null,
        appliedOnly: false,
      };

  const result = await getSuggestions(project, role?.id ?? null, filter);

  const query = (over: Partial<SuggestFilter> = {}) => {
    const f = { ...filter, ...over };
    const q = new URLSearchParams({ f: "1" });
    if (role) q.set("role", role.id);
    f.genders.forEach((g) => q.append("g", g));
    f.ethnicities.forEach((e) => q.append("eth", e));
    if (f.minAge !== null) q.set("amin", String(f.minAge));
    if (f.maxAge !== null) q.set("amax", String(f.maxAge));
    if (f.type) q.set("type", f.type);
    if (f.minHeight !== null) q.set("hmin", String(f.minHeight));
    if (f.maxHeight !== null) q.set("hmax", String(f.maxHeight));
    if (f.minFollowers !== null) q.set("fol", String(f.minFollowers));
    if (f.appliedOnly) q.set("applied", "1");
    return q.toString();
  };
  const base = `/admin/projects/${id}/suggest`;
  const added = num("added");
  const readText = read && criteriaSummary(read);

  return (
    <div className="max-w-5xl space-y-6">
      <Link
        href={`/admin/projects/${id}#talents`}
        className="inline-block text-sm font-medium text-[#1D4ED8] hover:underline"
      >
        ← กลับไปที่ {project.name}
      </Link>
      <h1 className="text-2xl font-bold text-neutral-800">แนะนำ Talent</h1>

      {added !== null && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          เพิ่มเข้าโปรเจกต์แล้ว {added} คน เลือกต่อได้เลย หรือ{" "}
          <Link href={`/admin/projects/${id}#talents`} className="font-semibold underline">
            ไปดูในโปรเจกต์
          </Link>
        </p>
      )}
      {one("error") && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {one("error")}
        </p>
      )}

      {roles.length > 1 && (
        <nav aria-label="เลือก Role" className="flex flex-wrap gap-2">
          {roles.map((r) => (
            <Link
              key={r.id}
              href={`${base}?role=${r.id}`}
              aria-current={r.id === role?.id ? "true" : undefined}
              className={`max-w-64 truncate rounded-full px-3.5 py-1.5 text-sm font-medium ${
                r.id === role?.id
                  ? "bg-[#B82233] text-white"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:border-[#B82233]"
              }`}
            >
              {r.title}
            </Link>
          ))}
        </nav>
      )}

      {/* key → เปลี่ยน Role แล้วช่องกรอกต้องรีเซ็ตตาม (defaultValue อ่านครั้งเดียว) */}
      <form
        key={query()}
        method="GET"
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4"
      >
        <input type="hidden" name="f" value="1" />
        {role && <input type="hidden" name="role" value={role.id} />}
        {role ? (
          <div className="text-sm">
            <p className="font-semibold text-neutral-800">{role.title}</p>
            {role.description && <p className="text-neutral-600">{role.description}</p>}
            <p className="mt-1 text-neutral-500">
              {readText
                ? `ระบบอ่านได้ว่า: ${readText} ถ้าไม่ตรงแก้ด้านล่างได้เลย`
                : "อ่านอายุหรือเพศจากข้อความ Role นี้ไม่ได้ เลือกเงื่อนไขด้านล่างเองได้เลย"}
            </p>
          </div>
        ) : (
          <p className="text-sm text-neutral-600">
            งานนี้ยังไม่มี Role เลือกเงื่อนไขเองได้เลย หรือ{" "}
            <Link
              href={`/admin/projects/${id}?open=roles#roles`}
              className="text-[#1D4ED8] underline"
            >
              เพิ่ม Role ก่อน
            </Link>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="sr-only">เพศ</legend>
            {GENDERS.map(([value, label]) => (
              <label key={value} className={pill}>
                <input
                  type="checkbox"
                  name="g"
                  value={value}
                  defaultChecked={filter.genders.includes(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="flex items-center gap-2 text-sm text-neutral-600">
            อายุ
            <input name="amin" type="number" min={0} aria-label="อายุต่ำสุด" defaultValue={filter.minAge ?? ""} className={numBox} />
            ถึง
            <input name="amax" type="number" min={0} aria-label="อายุสูงสุด" defaultValue={filter.maxAge ?? ""} className={numBox} />
            ปี
          </div>
          {(read?.ages.length ?? 0) > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-600">
              Role นี้มีหลายช่วงอายุ:
              {read!.ages.map((r) => (
                <Link
                  key={ageRangeTh(r)}
                  href={`${base}?${query({ minAge: r.min, maxAge: r.max })}`}
                  className={`rounded-full border px-3 py-1 ${
                    r.min === filter.minAge && r.max === filter.maxAge
                      ? "border-[#1D4ED8] bg-[#1D4ED8]/5 text-[#1D4ED8]"
                      : "border-neutral-300 bg-white"
                  }`}
                >
                  {ageRangeTh(r)}
                </Link>
              ))}
            </div>
          )}
        </div>

        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="mb-1.5 text-sm text-neutral-600">
            เชื้อชาติ (ไม่เลือก = ทุกเชื้อชาติ)
          </legend>
          {ETHNICITIES.map((e) => (
            <label key={e.value} className={pill}>
              <input
                type="checkbox"
                name="eth"
                value={e.value}
                defaultChecked={filter.ethnicities.includes(e.value)}
              />
              {ethnicityTh(e.value)}
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-neutral-600">
          <div className="flex items-center gap-2">
            ส่วนสูง
            <input name="hmin" type="number" min={0} aria-label="ส่วนสูงต่ำสุด" defaultValue={filter.minHeight ?? ""} className={numBox} />
            ถึง
            <input name="hmax" type="number" min={0} aria-label="ส่วนสูงสูงสุด" defaultValue={filter.maxHeight ?? ""} className={numBox} />
            ซม.
          </div>
          <select
            name="type"
            aria-label="ประเภท"
            defaultValue={filter.type ?? ""}
            className="h-9 rounded-md border bg-white px-3"
          >
            <option value="">Model และ Influencer</option>
            <option value="model">Model</option>
            <option value="influencer">Influencer</option>
          </select>
          <label className="flex items-center gap-2">
            ผู้ติดตามอย่างน้อย
            <input name="fol" type="number" min={0} step={1000} defaultValue={filter.minFollowers ?? ""} className={`${numBox} w-28`} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit">หาคนที่ตรง</Button>
          {result.appliedTotal > 0 && (
            <label className={pill}>
              <input type="checkbox" name="applied" value="1" defaultChecked={filter.appliedOnly} />
              เฉพาะคนที่สมัครงานนี้ (รอตรวจ {result.appliedTotal} คน)
            </label>
          )}
          {edited && role && (
            <Link href={`${base}?role=${role.id}`} className="text-sm text-neutral-500 underline">
              กลับไปใช้เงื่อนไขจาก Role
            </Link>
          )}
        </div>
      </form>

      <p className="text-sm text-neutral-600">
        เรียงจากคนที่สมัครงานนี้
        {result.appliedMatches > 0 && ` (ตรงเงื่อนไข ${result.appliedMatches} คน)`} แล้วตามดาวและจำนวนงานที่ลูกค้าเคยเลือก
        ไม่รวมคนที่อยู่ในโปรเจกต์แล้วและคนที่ยังไม่มีรูป
      </p>

      <SuggestPicker
        // เพิ่มเสร็จ/เปลี่ยนเงื่อนไข → ล้างที่เลือกค้างไว้ กันเพิ่มคนที่มองไม่เห็นแล้ว
        key={`${query()}|${one("t") ?? ""}`}
        matches={result.matches}
        matchTotal={result.matchTotal}
        partial={result.partial}
        partialTotal={result.partialTotal}
        roleTitle={role?.title ?? null}
        profileFrom={encodeURIComponent(`${base}?${query()}`)}
        action={addSuggestedTalents.bind(null, id, role?.id ?? null, query())}
      />
    </div>
  );
}
