"use client";

import { useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { bestRoleId, type RoleCriteria } from "@/lib/role-criteria";
import { shrinkImage } from "@/lib/shrink-image";

// lib/storage.ts เป็น server-only (มันดึง supabase client มาด้วย) — import
// จากฝั่ง client ไม่ได้ · URL รูปเป็นแค่ path คงที่ เขียนตรงนี้เองสั้นกว่า
const photoUrl = (path: string) => `/photo/${path}?w=480`;

type QuickRole = { id: string; title: string; criteria: RoleCriteria };

type Draft = {
  id: string;
  code: string;
  photo_path: string;
  fileName: string;
};

// "⚡ เพิ่มด่วนจากคอมการ์ด"
//
// ปัญหาเดิม: บาง talent เรามีแค่คอมการ์ด ไม่รู้วันเกิด/ส่วนสูง → เอาเข้าโปรเจกต์
// ไปเสนอลูกค้าไม่ได้ เพราะต้องกรอกฟอร์มเต็มทีละคน (พี่เจ้าของแจ้ง 2026-09-08)
//
// ที่นี่: เลือกรูปทีเดียวหลายใบ → ระบบสร้าง "ใบร่าง" ให้ทันทีใบละคน พร้อมรูป
// → แอดมินพิมพ์ชื่อ + ส่วนสูง (บังคับ) แล้วกดบันทึกเข้าโปรเจกต์รวดเดียว
// อายุ/น้ำหนัก/เพศ มีก็ใส่ ไม่มีก็ปล่อยว่าง — คอมการ์ดผู้ใหญ่บางคนไม่ใส่อายุ
// (พี่เจ้าของกำหนด 2026-12-26)
export function QuickTalentUpload({
  projectId,
  roles,
  saveAction,
  discardAction,
}: {
  projectId: string;
  roles: QuickRole[];
  saveAction: (formData: FormData) => Promise<void>;
  discardAction: (formData: FormData) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(0); // จำนวนรูปที่ยังอัพไม่เสร็จ
  const [err, setErr] = useState<string | null>(null);
  const [, startDiscard] = useTransition();

  // ทิ้งใบร่างทีละใบ (อัพผิดรูป/ซ้ำ) — ปุ่มนี้อยู่ในแถวซึ่งอยู่ใน <form> อยู่แล้ว
  // ซ้อน <form> ซ้อนกันไม่ได้ตามสเปค HTML เลยเรียก action ตรงๆ จาก JS แทน
  function discard(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    const fd = new FormData();
    fd.set("id", id);
    fd.set("project_id", projectId);
    startDiscard(() => {
      void discardAction(fd);
    });
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErr(null);
    const list = Array.from(files);
    setBusy(list.length);

    // อัพทีละใบ (ไม่ยิงพร้อมกันทั้งหมด) — รูปคอมการ์ดไฟล์ใหญ่ ยิง 20 ใบพร้อมกัน
    // มีสิทธิ์โดน limit ของ Vercel และแรมฝั่ง sharp
    for (const file of list) {
      try {
        const data = await shrinkImage(file);
        const res = await fetch("/api/quick-talent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "อัพโหลดไม่สำเร็จ");
        setDrafts((prev) => [
          ...prev,
          { ...json, fileName: file.name.replace(/\.[^.]+$/, "") },
        ]);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "อัพโหลดไม่สำเร็จ");
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-[#1D4ED8]/40 bg-[#1D4ED8]/5 p-4 text-center">
        <p className="text-sm font-semibold text-[#1D4ED8]">
          เลือกคอมการ์ดได้ทีละหลายรูป
        </p>
        <p className="mt-0.5 text-xs text-neutral-500">
          ระบบจะสร้างใบร่างให้รูปละ 1 คน · กรอก <b>ชื่อ</b> กับ <b>ส่วนสูง</b> ก็เข้าโปรเจกต์ได้เลย
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <button
          type="button"
          disabled={busy > 0}
          onClick={() => fileRef.current?.click()}
          className="mt-3 rounded-full bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy > 0 ? `กำลังอัพโหลด... เหลือ ${busy} รูป` : "📤 เลือกรูปคอมการ์ด"}
        </button>
        {err && <p className="mt-2 text-xs text-rose-600">{err}</p>}
      </div>

      {drafts.length > 0 && (
        <form action={saveAction} className="space-y-3">
          <p className="text-sm font-semibold text-neutral-700">
            อัพแล้ว {drafts.length} คน — กรอกชื่อกับส่วนสูงแล้วกดบันทึก
          </p>
          {drafts.map((d) => (
            <DraftRow key={d.id} d={d} roles={roles} onDiscard={() => discard(d.id)} />
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <SaveButton count={drafts.length} uploading={busy > 0} />
          </div>
        </form>
      )}

    </div>
  );
}

const FIELD =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2 text-sm text-neutral-800 outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20";

function Field({
  label,
  note,
  className = "",
  children,
}: {
  label: string;
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-xs font-medium text-neutral-600">
        {label}
        {note && <span className="ml-1 font-normal text-neutral-400">({note})</span>}
      </span>
      {children}
    </label>
  );
}

// 1 ใบร่าง = 1 แถว · ใส่เพศ/อายุแล้วเลือก Role ที่ตรงให้เอง จนกว่าแอดมินจะเลือกเอง
function DraftRow({
  d,
  roles,
  onDiscard,
}: {
  d: Draft;
  roles: QuickRole[];
  onDiscard: () => void;
}) {
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const years = parseInt(age, 10);
  const auto =
    bestRoleId(
      {
        gender: gender || null,
        // แปลงอายุเป็นวันเกิดแบบเดียวกับ saveQuickTalents
        dob: years > 0 && years < 100 ? `${new Date().getFullYear() - years}-01-01` : null,
      },
      roles,
    ) ?? roles[0]?.id;

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-white p-3 shadow-sm sm:flex-row sm:items-start">
      <input type="hidden" name="qt_id" value={d.id} />
      <div className="aspect-[3/2] w-full shrink-0 overflow-hidden rounded-lg border bg-neutral-50 sm:w-48">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl(d.photo_path)} alt="" className="size-full object-contain" />
      </div>
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Field label="ชื่อ *" className="col-span-2">
          <input name="qt_name" required defaultValue={d.fileName} className={FIELD} />
        </Field>
        {roles.length > 0 && (
          <Field label="Role" className="col-span-2">
            <select
              name="qt_role"
              value={picked ?? auto}
              onChange={(e) => setPicked(e.target.value)}
              className={FIELD}
            >
              <option value="">— ไม่ระบุ Role —</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="เพศ">
          <select
            name="qt_gender"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className={FIELD}
          >
            <option value="">ไม่ระบุ</option>
            <option value="female">หญิง</option>
            <option value="male">ชาย</option>
            <option value="other">อื่นๆ</option>
          </select>
        </Field>
        <Field label="อายุ (ปี)" note="ไม่บังคับ">
          <input
            name="qt_age"
            type="number"
            min={1}
            max={99}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className={FIELD}
          />
        </Field>
        <Field label="ส่วนสูง (ซม.) *">
          <input
            name="qt_height"
            type="number"
            required
            min={30}
            max={230}
            className={FIELD}
          />
        </Field>
        <Field label="น้ำหนัก (กก.)" note="ไม่บังคับ">
          <input name="qt_weight" type="number" min={5} max={200} className={FIELD} />
        </Field>
        <div className="col-span-full flex items-center justify-between">
          <span className="font-mono text-[10px] text-neutral-400">{d.code}</span>
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-500 hover:border-rose-300 hover:text-rose-600"
          >
            🗑 ทิ้งใบนี้
          </button>
        </div>
      </div>
    </div>
  );
}

// ปุ่มบันทึกต้องบอกสถานะให้ชัด — ของเดิมกดแล้วข้อความไม่เปลี่ยน ปุ่มไม่ถูกปิด
// บันทึก 10 คนใช้เวลาหลายวินาที แอดมินเลยนึกว่าปุ่มค้างแล้วกดซ้ำ
// (พี่เจ้าของแจ้ง 2026-09-08) · useFormStatus อ่านสถานะของ <form> ที่ครอบอยู่
function SaveButton({
  count,
  uploading,
}: {
  count: number;
  uploading: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || uploading}
      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? (
        <>
          <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          กำลังบันทึก {count} คน... อย่าปิดหน้านี้
        </>
      ) : (
        <>✓ บันทึกและเพิ่มเข้าโปรเจกต์ ({count} คน)</>
      )}
    </button>
  );
}
