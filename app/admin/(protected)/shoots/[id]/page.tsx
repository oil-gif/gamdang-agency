import Link from "next/link";
import {
  createBookingAsAdmin,
  createTalentFromBooking,
  deleteBooking,
  deleteShootDay,
  getShootBookings,
  getShootDay,
  getSlipUrl,
  moveBooking,
  saveShootDay,
  setBookingArrival,
  markBookingNotified,
  resendBookingConfirmLine,
  setBookingStatus,
  toggleShootSlot,
} from "@/actions/shoots";
import { getSlotCounts, slotOpen, thaiDateLabel } from "@/lib/booking";
import { ageLabel, suspiciousDob } from "@/lib/age";
import { BookingSearch } from "@/components/admin/BookingSearch";
import { SlotSquare } from "@/components/admin/SlotSquare";
import { DangerConfirmButton } from "@/components/admin/DangerConfirmButton";
import { FALLBACK_PHRASE, hasDangerCode } from "@/lib/danger";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BOOKING, BOOKING_FREED_STATUSES } from "@/lib/constants";
import { bookingConfirmText } from "@/lib/booking-confirm";
import { BookingCopyButton } from "@/components/admin/BookingCopyButton";
import { LineFailNotice } from "@/components/admin/LineFailNotice";
import { formatThaiDateTime, formatThaiTime, todayTH } from "@/lib/datetime";
import { requireAdmin } from "@/lib/supabase/auth-server";

const STATUS_CHIP: Record<string, { label: string; className: string }> = {
  pending: { label: "⏳ รอตรวจ", className: "bg-amber-100 text-amber-700" },
  approved: { label: "✅ อนุมัติ", className: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "❌ ปฏิเสธ", className: "bg-rose-100 text-rose-700" },
  postponed: {
    label: "🔁 เลื่อนรอบหน้า",
    className: "bg-violet-100 text-violet-700",
  },
};

export default async function ShootDayDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    added?: string;
    moved?: string;
    linefail?: string;
    lf?: string; // คิวที่ LINE ส่งไม่ออก
    notified?: string;
    linesent?: string;
    bs?: string;
    bpage?: string;
    bq?: string;
    bp?: string; // แพ็กเกจ A | B
    ba?: string; // เช็คอิน in (มาแล้ว) | out (ยังไม่มา)
    bfocus?: string; // โชว์คิวเดียว (กดมาจากช่องในตาราง Overview)
  }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const {
    error, added, moved, linefail, lf, linesent, notified, bs, bpage, bq, bp, ba, bfocus,
  } = await searchParams;
  const [day, bookings, counts] = await Promise.all([
    getShootDay(id),
    getShootBookings(id),
    getSlotCounts(id),
  ]);

  // ===== แบ่งหน้าคิวจอง =====
  // รอบที่มี 77 คิว ส่งหน้าเว็บไป 2 MB (ฟอร์ม 402 อัน ปุ่ม 638 อัน) เบราว์เซอร์
  // ต้องต่อสายให้ครบก่อนปุ่มถึงกดติด — อาการเดียวกับหน้าโปรเจกต์ที่คนเยอะ
  // + ยังต้องขอลิงก์สลิปจาก Storage ทีละใบครบทุกคน (77 คำขอ) ทั้งที่เห็นแค่จอเดียว
  const BOOKINGS_PER_PAGE = 20;
  const statusCounts = {
    pending: bookings.filter((b) => b.status === "pending").length,
    approved: bookings.filter((b) => b.status === "approved").length,
    rejected: bookings.filter((b) => b.status === "rejected").length,
    postponed: bookings.filter((b) => b.status === "postponed").length,
    unsent: 0,
  };
  // อนุมัติแล้วแต่ยังไม่มีใครแจ้งลูกค้า (LINE ส่งไม่ออก/ไม่ผูก LINE) · รอบที่ผ่านไปแล้วไม่ต้องตาม
  const upcoming = day.shoot_date >= todayTH();
  const isUnsent = (b: (typeof bookings)[number]) =>
    upcoming && b.status === "approved" && !b.line_confirm_sent_at;
  statusCounts.unsent = bookings.filter(isUnsent).length;
  const bStatus =
    bs === "pending" ||
    bs === "approved" ||
    bs === "rejected" ||
    bs === "postponed" ||
    bs === "unsent"
      ? bs
      : "all";
  // กรองเพิ่ม 2 มิติ (พี่เจ้าของขอ 2026-09-14): แพ็กเกจ + เช็คอิน · ใช้ร่วมกับ
  // สถานะได้ เช่น "อนุมัติ + Package A + ยังไม่มา" = คนที่ต้องโทรตาม
  const bPkg = bp === "A" || bp === "B" ? bp : "all";
  const bArr = ba === "in" || ba === "out" ? ba : "all";

  const byStatus =
    bStatus === "all"
      ? bookings
      : bookings.filter((b) => (bStatus === "unsent" ? isUnsent(b) : b.status === bStatus));

  // คิวที่ "ถ่ายรอบนี้จริง" — ตัดเลื่อนรอบ/ปฏิเสธออก เพราะคืนที่นั่งไปแล้ว
  // (กติกาเดียวกับ BOOKING_FREED_STATUSES ที่ใช้นับที่นั่ง)
  const activeBookings = bookings.filter(
    (b) => !BOOKING_FREED_STATUSES.includes(b.status as "rejected"),
  );

  // ⚠️ แพ็กเกจนับเฉพาะคนที่จองรอบนี้ (พี่เจ้าของเสนอ 2026-09-14)
  // ของเดิม "ทุกแพ็กเกจ (110)" รวมคนเลื่อนรอบ 4 คนที่ย้ายไปรอบหน้าแล้ว →
  // ตัวเลขห้องถ่าย/ห้องวิดีโอเกินความจริง · ตอนแถวสถานะเป็น "ทั้งหมด" ให้ฐาน
  // การนับ = คิวรอบนี้ (ตรงกับการ์ดสรุปด้านบนเป๊ะ) · ถ้าเลือกสถานะเจาะจง
  // (เช่น เลื่อนรอบ) ก็นับภายในสถานะนั้น จะได้ดูแยกแพ็กเกจของคนเลื่อนได้ด้วย
  const pkgBase = bStatus === "all" ? activeBookings : byStatus;
  const pkgCounts = {
    A: pkgBase.filter((b) => b.package === "A").length,
    B: pkgBase.filter((b) => b.package === "B").length,
  };
  const byPkg =
    bPkg === "all" ? byStatus : pkgBase.filter((b) => b.package === bPkg);

  // ⚠️ เช็คอินนับเฉพาะคน "อนุมัติแล้ว" (พี่เจ้าของเสนอ 2026-09-14)
  // ของเดิมนับจากทุกสถานะ → "ยังไม่มา (110)" รวมคนเลื่อนรอบ 4 + รอตรวจสลิป 1
  // ซึ่งไม่มีใครในนั้นที่ต้องรอเขามาถ่ายวันนี้เลย ตัวเลขพาเข้าใจผิด
  // → คนที่ต้องมาหน้างานจริง = อนุมัติแล้วเท่านั้น (สลิปผ่าน ที่นั่งยืนยันแล้ว)
  const approvedInPkg = bookings.filter(
    (b) =>
      b.status === "approved" && (bPkg === "all" || b.package === bPkg),
  );
  const arrCounts = {
    all: approvedInPkg.length,
    in: approvedInPkg.filter((b) => !!b.arrived_at).length,
    out: approvedInPkg.filter((b) => !b.arrived_at).length,
  };
  // เลือก "มาแล้ว/ยังไม่มา" = ดูเฉพาะคนอนุมัติ (ไม่สนแถวสถานะ) — คนสถานะอื่น
  // ไม่มีความหมายเรื่องเช็คอิน · เลือก "ทั้งหมด" = ไม่กรองเรื่องเช็คอิน
  const byArr =
    bArr === "all"
      ? byPkg
      : approvedInPkg.filter((b) =>
          bArr === "in" ? !!b.arrived_at : !b.arrived_at,
        );

  // ===== สรุปภาพรวมรอบนี้ (แดชบอร์ดบนหัวคิว) =====
  // นับเฉพาะคิวที่ "มาจริง" — ตัดปฏิเสธ/เลื่อนรอบออก เพราะคืนที่นั่งไปแล้ว
  // (กติกาเดียวกับ BOOKING_FREED_STATUSES ที่ใช้นับที่นั่ง)
  const approvedAll = bookings.filter((b) => b.status === "approved");
  const summary = {
    total: activeBookings.length,
    pkgA: activeBookings.filter((b) => b.package === "A").length,
    pkgB: activeBookings.filter((b) => b.package === "B").length,
    // เช็คอินเทียบกับคนที่อนุมัติแล้ว — คนที่ต้องมาหน้างานจริง
    approved: approvedAll.length,
    arrived: approvedAll.filter((b) => !!b.arrived_at).length,
  };
  const arrivedPct =
    summary.approved > 0
      ? Math.round((summary.arrived / summary.approved) * 100)
      : 0;

  // ค้นหา = หาทั้งรอบ ไม่สนสถานะ/หน้า — เช็คอินหน้างานต้องเจอทุกคนเสมอ
  // กดช่องในตาราง Overview → โชว์คิวนั้นคิวเดียว
  //
  // ⚠️ ของเดิมช่องในตารางลิงก์ `#b-<id>` เฉยๆ ซึ่งใช้ได้ตอนที่คิวทั้งรอบอยู่ในหน้า
  // เดียว · พอแบ่งหน้าละ 20 + มีตัวกรอง (ทำไว้ 2026-09-06/14) การ์ดของคนนั้น
  // มักไม่ได้ถูก render อยู่ → กดแล้วไม่มีอะไรเกิดขึ้นเลย (พี่เจ้าของแจ้ง
  // 2026-09-20 จาก iPad) · และ `title` ที่ใช้โชว์ชื่อตอนชี้เมาส์ บนจอสัมผัส
  // ไม่มีทางขึ้น · ให้กดแล้วเปิดการ์ดคนนั้นเลย แก้ทั้งสองเรื่องพร้อมกัน
  const focusId = (bfocus ?? "").trim();
  const focused = focusId ? bookings.find((b) => b.id === focusId) : null;

  const bTerm = (bq ?? "").trim().toLowerCase();
  const searching = bTerm.length > 0;
  const matched = focused
    ? [focused]
    : searching
    ? bookings.filter((b) =>
        `${b.full_name ?? ""} ${b.nickname ?? ""} ${b.nickname_th ?? ""} ${b.phone ?? ""} ${b.email ?? ""}`
          .toLowerCase()
          .includes(bTerm),
      )
    : byArr;
  const bTotalPages = Math.max(
    Math.ceil(matched.length / BOOKINGS_PER_PAGE),
    1,
  );
  const bPage = Math.min(
    Math.max(parseInt(bpage ?? "1", 10) || 1, 1),
    bTotalPages,
  );
  // ตอนค้นหาโชว์ผลทั้งหมด (ปกติไม่กี่คน) ไม่ต้องกดเปลี่ยนหน้าให้เสียเวลา
  const visibleBookings = searching
    ? matched
    : matched.slice((bPage - 1) * BOOKINGS_PER_PAGE, bPage * BOOKINGS_PER_PAGE);
  // แนบไปกับทุกฟอร์มในคิว — ให้ปุ่มที่ redirect พากลับมาหน้าเดิม ไม่เด้งไปหน้า 1
  const viewParam = (() => {
    const p = new URLSearchParams();
    if (bStatus !== "all") p.set("bs", bStatus);
    if (bPkg !== "all") p.set("bp", bPkg);
    if (bArr !== "all") p.set("ba", bArr);
    if (searching && bq) p.set("bq", bq);
    if (bPage > 1) p.set("bpage", String(bPage));
    return p.toString();
  })();

  const bookingHref = (over: {
    bs?: string;
    bp?: string;
    ba?: string;
    bpage?: number;
    bq?: string;
  }) => {
    const p = new URLSearchParams();
    const st = over.bs ?? bStatus;
    if (st !== "all") p.set("bs", st);
    const pk = over.bp ?? bPkg;
    if (pk !== "all") p.set("bp", pk);
    const ar = over.ba ?? bArr;
    if (ar !== "all") p.set("ba", ar);
    const term = over.bq ?? (searching ? (bq ?? "") : "");
    if (term) p.set("bq", term);
    const pg = over.bpage ?? 1;
    if (pg > 1) p.set("bpage", String(pg));
    const str = p.toString();
    return `/admin/shoots/${id}${str ? `?${str}` : ""}#queue`;
  };

  const copyProps = (b: (typeof bookings)[number]) => ({
    text: bookingConfirmText(b, day, "copy"),
    notified: !!b.line_confirm_sent_at,
    action: markBookingNotified,
    hiddenFields: { id: b.id as string, day_id: id, view: viewParam },
  });
  const failed = linefail ? bookings.find((b) => b.id === lf) : undefined;

  // ขอลิงก์สลิปเฉพาะใบที่โชว์จริง — เดิมขอครบทุกคิวทุกครั้งที่เปิดหน้า
  const slipUrls = await Promise.all(
    visibleBookings.map((b) => (b.slip_path ? getSlipUrl(b.slip_path) : null)),
  );

  return (
    <div className="space-y-8">
      <Link
        href="/admin/shoots"
        className="inline-block text-sm font-medium text-[#1D4ED8] hover:underline"
      >
        ← กลับรายการรอบถ่าย
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-neutral-800">
            รอบถ่าย {thaiDateLabel(day.shoot_date)}
          </h1>
          {day.status === "published" ? (
            <Badge className="bg-emerald-600 text-white">เปิดจอง</Badge>
          ) : (
            <Badge variant="outline">Draft (ซ่อน)</Badge>
          )}
        </div>
        {/* ลบรอบ = ลบการจอง+สลิปทั้งรอบ กู้คืนไม่ได้ → ต้องกรอกรหัสยืนยันชั้นที่ 2 */}
        <DangerConfirmButton
          action={deleteShootDay}
          hiddenFields={{ id }}
          label="ลบรอบถ่าย"
          title={`ลบรอบถ่าย ${thaiDateLabel(day.shoot_date)}?`}
          description={`การจองทั้งหมด ${bookings.length} คิว และสลิปโอนเงินของรอบนี้จะถูกลบถาวร — กู้คืนไม่ได้`}
          confirmLabel="ลบรอบถ่ายถาวร"
          needsCode={hasDangerCode()}
          fallbackPhrase={FALLBACK_PHRASE}
        />
      </div>

      {/* เช็คอินหน้างาน — ค้นหาคนจองในรอบนี้ (อยู่บนสุด กดเข้ามาแล้วหาได้เลย)
          sticky: เลื่อนดูรายชื่อไปเรื่อยๆ ช่องค้นหายังติดอยู่บนจอ ไม่ต้องเลื่อน
          กลับขึ้นมาพิมพ์ใหม่ — คู่กับการเอา auto-scroll ตอนพิมพ์ออก
          (พี่เจ้าของแจ้งว่าช่องพิมพ์เด้ง 2026-09-06) */}
      {bookings.length > 0 && (
        <div className="sticky top-2 z-20 rounded-2xl border border-[#1D4ED8]/20 bg-[#1D4ED8]/5 p-4 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-[#1D4ED8]/10">
          <p className="mb-2 text-sm font-semibold text-[#1D4ED8]">
            🏁 เช็คอินหน้างาน — ค้นหาคนจองในรอบนี้ ({bookings.length} คิว)
          </p>
          <BookingSearch
            total={bookings.length}
            shownTotal={visibleBookings.length}
            action={`/admin/shoots/${id}`}
            defaultValue={bq ?? ""}
          />
        </div>
      )}

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {added && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ บันทึกการจองแทนลูกค้าเรียบร้อย (สถานะ: อนุมัติแล้ว)
        </p>
      )}
      {moved && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ ย้ายรอบเรียบร้อย — อย่าลืมแจ้งลูกค้า (กด &quot;📨 ส่ง LINE ยืนยันอีกครั้ง&quot;
          เพื่อส่งรอบใหม่ให้เขา)
        </p>
      )}

      {/* ข้อมูลรอบ */}
      <form
        action={saveShootDay}
        className="grid max-w-3xl grid-cols-1 gap-4 rounded-lg border bg-white p-5 sm:grid-cols-2"
      >
        <input type="hidden" name="id" value={id} />
        <div className="space-y-1.5">
          <Label htmlFor="shoot_date">วันที่ถ่าย *</Label>
          <Input
            id="shoot_date"
            name="shoot_date"
            type="date"
            defaultValue={day.shoot_date}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">สถานะ</Label>
          <select
            id="status"
            name="status"
            defaultValue={day.status}
            className="h-9 w-full rounded-md border border-input bg-white px-2 text-sm shadow-xs"
          >
            <option value="draft">Draft — ซ่อนจากหน้าเว็บ</option>
            <option value="published">เปิดจอง — โชว์หน้าเว็บ</option>
          </select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="location">สถานที่</Label>
          <Input id="location" name="location" defaultValue={day.location ?? ""} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="details">รายละเอียดเพิ่มเติม (โชว์บนการ์ดวัน)</Label>
          <Textarea id="details" name="details" rows={2} defaultValue={day.details ?? ""} />
        </div>
        <div>
          <Button type="submit">บันทึกรอบถ่าย</Button>
        </div>
      </form>

      {/* ===== Photoshoot Overview: ทุกคิวเป็นช่อง คลิกดูข้อมูล/เช็คชื่อ =====
          Package A โผล่ทั้ง 2 ห้อง (กินที่นั่งทั้ง Photo และ Video) */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#1D4ED8]">
          Photoshoot Overview — {thaiDateLabel(day.shoot_date)}
        </h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
          <span className="flex items-center gap-1.5">
            <span className="size-3.5 rounded-sm bg-sky-400" /> มาถึงแล้ว
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3.5 rounded-sm bg-neutral-400" /> อนุมัติแล้ว ยังไม่มา
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3.5 rounded-sm bg-amber-300" /> รอตรวจสลิป
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3.5 rounded-sm bg-neutral-100 ring-1 ring-neutral-200" /> ที่ว่าง
          </span>
          <span className="text-neutral-400">· คลิกช่องเพื่อดูข้อมูลคนจอง</span>
        </div>

        {(
          [
            ["photo", "📷 ห้องถ่ายภาพ", BOOKING.photoCap],
            ["video", "🎬 ห้องวิดีโอ (Package A)", BOOKING.videoCap],
          ] as const
        ).map(([room, roomLabel, cap]) => (
          <div key={room} className="overflow-x-auto rounded-lg border bg-white p-4">
            <p className="mb-3 text-sm font-semibold text-neutral-700">
              {roomLabel} — เต็ม {cap}/ชม.
            </p>
            <div className="space-y-1.5">
              {BOOKING.hours.map((hour) => {
                const roomBookings = bookings
                  .filter(
                    (b) =>
                      b.hour === hour &&
                      // ปฏิเสธ/เลื่อนรอบ = คืนที่นั่งแล้ว ไม่ต้องโชว์ในตารางรอบ
                      !BOOKING_FREED_STATUSES.includes(
                        b.status as "rejected",
                      ) &&
                      (room === "photo" || b.package === "A"),
                  )
                  .sort((a, b) => a.created_at.localeCompare(b.created_at));
                const open = slotOpen(day.slots ?? {}, hour)[room];
                return (
                  <div key={hour} className="flex items-center gap-2">
                    <span
                      className={`w-14 shrink-0 font-mono text-xs ${open ? "text-neutral-600" : "text-neutral-300 line-through"}`}
                    >
                      {hour}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {Array.from({ length: cap }).map((_, i) => {
                        const b = roomBookings[i];
                        if (!b) {
                          return (
                            <span
                              key={i}
                              className={`size-6 rounded-sm ${open ? "bg-neutral-100 ring-1 ring-neutral-200" : "bg-neutral-50"}`}
                            />
                          );
                        }
                        const color = b.arrived_at
                          ? "bg-sky-400 hover:bg-sky-500"
                          : b.status === "pending"
                            ? "bg-amber-300 hover:bg-amber-400"
                            : "bg-neutral-400 hover:bg-neutral-500";
                        return (
                          <SlotSquare
                            key={b.id}
                            href={`/admin/shoots/${id}?bfocus=${b.id}#queue`}
                            label={`${b.full_name}${b.nickname ? ` (${b.nickname})` : ""}`}
                            sub={`Package ${b.package} · ${b.hour} น.${
                              b.arrived_at
                                ? ` · มาถึงแล้ว ${formatThaiTime(b.arrived_at)}`
                                : b.status === "pending"
                                  ? " · รอตรวจสลิป"
                                  : " · ยังไม่มา"
                            }`}
                            color={color}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* ตารางเวลา + เปิด/ปิดห้อง (จำนวนจอง admin เห็นคนเดียว) */}
      <section className="max-w-3xl space-y-3">
        <h2 className="text-lg font-semibold text-[#1D4ED8]">
          ตารางเวลา — จำนวนจอง (เฉพาะแอดมินเห็น)
        </h2>
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-neutral-50 text-left text-neutral-500">
                <th className="px-3 py-2">รอบ</th>
                <th className="px-3 py-2">📷 ห้องถ่ายภาพ (เต็ม {BOOKING.photoCap})</th>
                <th className="px-3 py-2">🎬 ห้องวิดีโอ (เต็ม {BOOKING.videoCap})</th>
              </tr>
            </thead>
            <tbody>
              {BOOKING.hours.map((hour) => {
                const open = slotOpen(day.slots ?? {}, hour);
                const c = counts[hour] ?? { photo: 0, video: 0 };
                const cell = (
                  room: "photo" | "video",
                  isOpen: boolean,
                  booked: number,
                  cap: number,
                ) => (
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        booked >= cap
                          ? "font-semibold text-rose-600"
                          : "text-neutral-700"
                      }
                    >
                      จองแล้ว {booked} / {cap}
                    </span>
                    <form action={toggleShootSlot}>
                      <input type="hidden" name="id" value={id} />
                      <input type="hidden" name="hour" value={hour} />
                      <input type="hidden" name="room" value={room} />
                      <button
                        type="submit"
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          isOpen
                            ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                            : "bg-neutral-200 text-neutral-500 hover:bg-neutral-300"
                        }`}
                      >
                        {isOpen ? "เปิดรับ · กดเพื่อปิด" : "ปิดอยู่ · กดเพื่อเปิด"}
                      </button>
                    </form>
                  </div>
                );
                return (
                  <tr key={hour} className="border-b last:border-0">
                    <td className="px-3 py-2 font-mono font-semibold">{hour}</td>
                    <td className="px-3 py-2">
                      {cell("photo", open.photo, c.photo, BOOKING.photoCap)}
                    </td>
                    <td className="px-3 py-2">
                      {cell("video", open.video, c.video, BOOKING.videoCap)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* แอดมินจองแทน — คนจองเองไม่เป็น / ติดปัญหาอุปกรณ์ / walk-in */}
      <section className="space-y-3">
        <details className="rounded-2xl border border-[#1D4ED8]/25 bg-white p-4">
          <summary className="cursor-pointer text-base font-semibold text-[#1D4ED8]">
            ➕ จองแทนลูกค้า (แอดมินกรอกให้)
          </summary>
          <p className="mt-1.5 text-sm text-neutral-500">
            สำหรับคนที่จองเองไม่เป็นหรือติดปัญหาอุปกรณ์ — ไม่ต้องแนบสลิป ระบบจะ
            <b> บันทึกเป็น &quot;อนุมัติ&quot; ให้เลย</b> (ถือว่าตรวจการจ่ายเงินแล้ว)
            และยังเช็คที่นั่งเต็มให้เหมือนจองปกติ
          </p>
          <form
            action={createBookingAsAdmin}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
            <div className="space-y-1.5">
              <Label htmlFor="ab_hour">รอบเวลา *</Label>
              <select
                id="ab_hour"
                name="hour"
                required
                className="h-9 w-full rounded-md border border-input bg-white px-2 text-sm shadow-xs"
              >
                {BOOKING.hours.map((h) => {
                  const c = counts[h] ?? { photo: 0, video: 0 };
                  const full = c.photo >= BOOKING.photoCap;
                  return (
                    <option key={h} value={h} disabled={full}>
                      {h} น. — เหลือ {Math.max(BOOKING.photoCap - c.photo, 0)} ที่
                      {full ? " (เต็ม)" : ""}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_package">แพ็กเกจ *</Label>
              <select
                id="ab_package"
                name="package"
                required
                className="h-9 w-full rounded-md border border-input bg-white px-2 text-sm shadow-xs"
              >
                {Object.entries(BOOKING.packages).map(([k, p]) => (
                  <option key={k} value={k}>
                    {p.name} — {p.subtitle} (฿{p.price.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_full_name">ชื่อ-นามสกุลจริง *</Label>
              <Input id="ab_full_name" name="full_name" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_nickname_th">ชื่อเล่น (ไทย)</Label>
              <Input id="ab_nickname_th" name="nickname_th" placeholder="เช่น ออย" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_nickname">ชื่อเล่น (อังกฤษ)</Label>
              <Input id="ab_nickname" name="nickname" placeholder="เช่น Oil" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_phone">เบอร์โทร *</Label>
              <Input id="ab_phone" name="phone" type="tel" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_email">Email</Label>
              <Input id="ab_email" name="email" type="email" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_line">LINE ID</Label>
              <Input id="ab_line" name="line_id" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_gender">เพศ</Label>
              <select
                id="ab_gender"
                name="gender"
                className="h-9 w-full rounded-md border border-input bg-white px-2 text-sm shadow-xs"
              >
                <option value="">— เลือก —</option>
                <option value="female">หญิง</option>
                <option value="male">ชาย</option>
                <option value="other">อื่นๆ / LGBTQ+</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_dob">
                วันเกิด{" "}
                <span className="font-normal text-neutral-400">(ปี ค.ศ.)</span>
              </Label>
              <Input id="ab_dob" name="dob" type="date" lang="en-GB" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_nationality">สัญชาติ</Label>
              <Input id="ab_nationality" name="nationality" placeholder="Thai" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_height">ส่วนสูง (ซม.)</Label>
              <Input id="ab_height" name="height" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ab_weight">น้ำหนัก (กก.)</Label>
              <Input id="ab_weight" name="weight" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ab_talents">ความสามารถพิเศษ</Label>
              <Textarea id="ab_talents" name="talents_note" rows={2} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ab_slip">
                สลิปโอนเงิน{" "}
                <span className="font-normal text-neutral-400">
                  (ไม่บังคับ — แนบไว้ตรวจสอบย้อนหลังได้)
                </span>
              </Label>
              <Input
                id="ab_slip"
                name="slip"
                type="file"
                accept="image/*,.pdf"
                className="file:mr-3 file:rounded-md file:border-0 file:bg-[#1D4ED8]/10 file:px-3 file:py-1 file:text-sm file:font-medium file:text-[#1D4ED8]"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit">➕ บันทึกการจอง (อนุมัติเลย)</Button>
            </div>
          </form>
        </details>
      </section>

      {/* คิวตรวจสลิป */}
      {/* scroll-mt-32 (128px) — ต้องเว้นให้พ้นแถบค้นหา sticky ที่สูง ~114px
          ชิปกรองทุกตัวลิงก์มาที่ #queue ถ้าเว้นน้อยกว่านี้การ์ดสรุปจะโดนบังทุกครั้ง */}
      <section id="queue" className="space-y-3 scroll-mt-32">
        <h2 className="text-lg font-semibold text-[#1D4ED8]">
          การจอง ({bookings.length}) — ตรวจสลิปแล้วกดอนุมัติ/ปฏิเสธ
        </h2>

        {linefail && !failed?.line_confirm_sent_at && (
          <LineFailNotice
            reason={linefail}
            booking={
              failed
                ? {
                    name: failed.nickname_th || failed.nickname || failed.full_name,
                    phone: failed.phone,
                    lineId: failed.line_id,
                  }
                : null
            }
            copy={failed ? copyProps(failed) : null}
          />
        )}
        {linesent && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          ✓ ส่งข้อความ LINE ให้ลูกค้าเรียบร้อยแล้ว
        </p>
      )}
        {notified && (
          <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            ✓ บันทึกว่าแจ้งลูกค้าแล้ว
          </p>
        )}

        {focused ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 p-2.5 text-sm">
            <span className="font-semibold text-[#1D4ED8]">
              👁 กำลังดูคิวเดียว — {focused.full_name}
              {focused.nickname ? ` (${focused.nickname})` : ""} ·{" "}
              {focused.hour} น. · Package {focused.package}
            </span>
            <Link
              href={`/admin/shoots/${id}#queue`}
              className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-semibold text-neutral-600 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
            >
              ← ดูคิวทั้งหมด
            </Link>
          </div>
        ) : searching ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 p-2.5 text-sm">
            <span className="font-semibold text-[#1D4ED8]">
              🔍 ค้นทั้งรอบ &quot;{bq}&quot; — พบ {matched.length} คิว
            </span>
            <Link
              href={bookingHref({ bq: "" })}
              className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-semibold text-neutral-600 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
            >
              ✕ ล้างการค้นหา
            </Link>
          </div>
        ) : (
          bookings.length > 0 && (
            <>
              {/* ===== สรุปภาพรวมรอบนี้ — กดการ์ดเพื่อกรองได้เลย =====
                  พี่เจ้าของขอ 2026-09-14: อยากเห็นว่ารูปถ่ายกี่คน VDO กี่คน
                  และเช็คอินมาแล้วกี่คนจากที่จองทั้งหมด โดยไม่ต้องนั่งนับเอง */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Link
                  href={bookingHref({ bp: "all", ba: "all", bs: "all" })}
                  className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm transition hover:border-[#1D4ED8]"
                >
                  <p className="text-[11px] font-semibold text-neutral-500">
                    📋 จองมาจริง
                  </p>
                  <p className="mt-0.5 text-2xl font-bold text-neutral-800">
                    {summary.total}
                    <span className="ml-1 text-sm font-medium text-neutral-400">
                      คน
                    </span>
                  </p>
                  <p className="text-[10px] text-neutral-400">
                    ไม่นับเลื่อนรอบ/ปฏิเสธ
                  </p>
                </Link>
                <Link
                  href={bookingHref({ bp: bPkg === "A" ? "all" : "A" })}
                  className={`rounded-xl border p-3 shadow-sm transition ${
                    bPkg === "A"
                      ? "border-violet-500 bg-violet-50 ring-2 ring-violet-200"
                      : "border-neutral-200 bg-white hover:border-violet-400"
                  }`}
                >
                  <p className="text-[11px] font-semibold text-violet-700">
                    🎬 Package A · รูป + VDO
                  </p>
                  <p className="mt-0.5 text-2xl font-bold text-violet-800">
                    {summary.pkgA}
                    <span className="ml-1 text-sm font-medium text-violet-400">
                      คน
                    </span>
                  </p>
                  <p className="text-[10px] text-violet-500/80">
                    ใช้ห้องถ่ายภาพ + ห้องวิดีโอ
                  </p>
                </Link>
                <Link
                  href={bookingHref({ bp: bPkg === "B" ? "all" : "B" })}
                  className={`rounded-xl border p-3 shadow-sm transition ${
                    bPkg === "B"
                      ? "border-sky-500 bg-sky-50 ring-2 ring-sky-200"
                      : "border-neutral-200 bg-white hover:border-sky-400"
                  }`}
                >
                  <p className="text-[11px] font-semibold text-sky-700">
                    📸 Package B · รูปอย่างเดียว
                  </p>
                  <p className="mt-0.5 text-2xl font-bold text-sky-800">
                    {summary.pkgB}
                    <span className="ml-1 text-sm font-medium text-sky-400">
                      คน
                    </span>
                  </p>
                  <p className="text-[10px] text-sky-500/80">ใช้ห้องถ่ายภาพ</p>
                </Link>
                <Link
                  href={bookingHref({ ba: bArr === "in" ? "all" : "in" })}
                  className={`rounded-xl border p-3 shadow-sm transition ${
                    bArr === "in"
                      ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                      : "border-neutral-200 bg-white hover:border-emerald-400"
                  }`}
                >
                  <p className="text-[11px] font-semibold text-emerald-700">
                    🏁 เช็คอินแล้ว
                  </p>
                  <p className="mt-0.5 text-2xl font-bold text-emerald-800">
                    {summary.arrived}
                    <span className="ml-1 text-sm font-medium text-emerald-500">
                      / {summary.approved}
                    </span>
                  </p>
                  {/* แถบความคืบหน้า — ดูปราดเดียวรู้ว่ามาครบหรือยัง */}
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-emerald-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${arrivedPct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-emerald-600/80">
                    มาแล้ว {arrivedPct}% · ยังไม่มา{" "}
                    {summary.approved - summary.arrived} คน (จากที่อนุมัติ)
                  </p>
                </Link>
              </div>

              {/* ===== ตัวกรอง 3 แถว: สถานะ · แพ็กเกจ · เช็คอิน ===== */}
              <div className="space-y-1.5 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
                {(
                  [
                    {
                      label: "สถานะ",
                      param: "bs" as const,
                      current: bStatus,
                      active: "bg-[#1D4ED8] text-white",
                      hover: "hover:border-[#1D4ED8]",
                      items: [
                        ["all", `ทั้งหมด (${bookings.length})`],
                        ["pending", `⏳ รอตรวจ (${statusCounts.pending})`],
                        ["approved", `✅ อนุมัติ (${statusCounts.approved})`],
                        ["unsent", `🔕 ยังไม่ได้แจ้ง (${statusCounts.unsent})`],
                        ["postponed", `🔁 เลื่อนรอบ (${statusCounts.postponed})`],
                        ["rejected", `❌ ปฏิเสธ (${statusCounts.rejected})`],
                      ],
                    },
                    {
                      label: "แพ็กเกจ",
                      param: "bp" as const,
                      current: bPkg,
                      active: "bg-violet-600 text-white",
                      hover: "hover:border-violet-500",
                      items: [
                        ["all", `ไม่กรอง`],
                        ["A", `🎬 A · รูป+VDO (${pkgCounts.A})`],
                        ["B", `📸 B · รูปอย่างเดียว (${pkgCounts.B})`],
                      ],
                      hint:
                        bStatus === "all"
                          ? `นับเฉพาะคนที่จองรอบนี้ ${pkgCounts.A + pkgCounts.B} คน (ไม่รวมเลื่อนรอบ/ปฏิเสธ)`
                          : `นับภายในสถานะที่เลือก ${pkgCounts.A + pkgCounts.B} คน`,
                    },
                    {
                      label: "เช็คอิน",
                      param: "ba" as const,
                      current: bArr,
                      active: "bg-emerald-600 text-white",
                      hover: "hover:border-emerald-500",
                      items: [
                        ["all", `ไม่กรอง`],
                        ["in", `🏁 มาแล้ว (${arrCounts.in})`],
                        ["out", `⏳ ยังไม่มา (${arrCounts.out})`],
                      ],
                      hint: `นับเฉพาะคนที่อนุมัติแล้ว ${arrCounts.all} คน`,
                    },
                  ] as const
                ).map((row) => (
                  <div
                    key={row.param}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="w-14 shrink-0 px-1 text-[11px] font-semibold text-neutral-500">
                      {row.label}
                    </span>
                    {"hint" in row && row.hint && (
                      <span className="order-last text-[10px] text-neutral-400">
                        · {row.hint}
                      </span>
                    )}
                    {row.items.map(([key, label]) => (
                      <Link
                        key={key}
                        href={bookingHref({ [row.param]: key })}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          row.current === key
                            ? `${row.active} shadow-sm`
                            : `border border-neutral-300 bg-white text-neutral-600 ${row.hover}`
                        }`}
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                ))}
                {(bStatus !== "all" || bPkg !== "all" || bArr !== "all") && (
                  <div className="flex items-center gap-2 border-t border-neutral-200 pt-1.5">
                    <span className="text-[11px] text-neutral-500">
                      กรองอยู่ — เจอ <b>{matched.length}</b> คิว
                    </span>
                    <Link
                      href={bookingHref({ bs: "all", bp: "all", ba: "all" })}
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      ✕ ล้างตัวกรองทั้งหมด
                    </Link>
                  </div>
                )}
              </div>
            </>
          )
        )}

        {!searching && !focused && matched.length > BOOKINGS_PER_PAGE && (
          <p className="text-xs text-neutral-500">
            แสดง {(bPage - 1) * BOOKINGS_PER_PAGE + 1}–
            {(bPage - 1) * BOOKINGS_PER_PAGE + visibleBookings.length} จาก{" "}
            {matched.length} คิว
            <span className="ml-1 text-neutral-400">
              — หาคนใดคนหนึ่ง ให้พิมพ์ชื่อในช่องเช็คอินด้านบนแล้วกด Enter
            </span>
          </p>
        )}

        <div className="space-y-2">
          {visibleBookings.map((b, i) => {
            const chip = STATUS_CHIP[b.status] ?? STATUS_CHIP.pending;
            // โปรไฟล์ Talent คือข้อมูลที่ทีมงานแก้ได้และดูแลอยู่ — ยึดเป็นหลัก
            // ส่วน b.dob คือสำเนาตอนจอง แก้ไม่ได้ เลยค้างเป็นของเก่า
            const tp = b.talent as {
              dob?: string | null;
              height_cm?: number | null;
            } | null;
            const shownDob = tp?.dob ?? b.dob;
            const shownHeight = tp?.height_cm ?? b.height;
            const mismatch = suspiciousDob(shownDob, shownHeight);
            return (
              <div
                key={b.id}
                id={`b-${b.id}`}
                data-b-search={`${b.full_name ?? ""} ${b.nickname ?? ""} ${b.phone ?? ""} ${b.email ?? ""}`.toLowerCase()}
                className="scroll-mt-32 rounded-xl border bg-white p-4 shadow-sm target:border-[#1D4ED8] target:ring-2 target:ring-[#1D4ED8]/30"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {/* ชื่อ · แพ็กเกจ · เวลา ขึ้นก่อน แล้วค่อยป้ายสถานะ (พี่เจ้าของขอ
                      2026-09-22) — กวาดตาหาคนจากชื่อ ไม่ต้องข้ามป้าย 3 อันทุกใบ */}
                  <span className="font-semibold text-neutral-800">
                    {b.full_name}
                    {b.nickname ? ` (${b.nickname})` : ""}
                  </span>
                  <span className="rounded bg-[#1D4ED8]/10 px-1.5 py-px text-xs font-bold text-[#1D4ED8]">
                    Package {b.package}
                  </span>
                  <span className="font-mono text-sm text-neutral-600">
                    {b.hour} น.
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.className}`}>
                    {chip.label}
                  </span>
                  {b.arrived_at && (
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                      🏁 มาถึงแล้ว{" "}
                      {formatThaiTime(b.arrived_at)}
                    </span>
                  )}
                  {/* ย้ายมาจากรอบที่ขอเลื่อน (migration 029) — บอกพนักงาน
                      หน้างานว่าจ่ายไว้แล้วตั้งแต่รอบเดิม ไม่ต้องเก็บเงินซ้ำ */}
                  {b.rescheduled_from_date && (
                    <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                      🔁 เลื่อนมาจาก {thaiDateLabel(b.rescheduled_from_date)}
                      {b.rescheduled_from_hour ? ` ${b.rescheduled_from_hour} น.` : ""}
                      {b.slip_path ? " · จ่ายแล้ว" : ""}
                    </span>
                  )}
                  {/* ปุ่ม "รับทราบค่ะ" ใต้ LINE ยืนยัน (migration 030) — โชว์เฉพาะคิว
                      ที่ได้ข้อความแบบมีปุ่มแล้ว คิวเก่าไม่มีปุ่มให้กด อย่าขึ้นว่า "ยังไม่ตอบ" */}
                  {b.line_ack_at ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      💬 รับทราบแล้ว{" "}
                      {formatThaiDateTime(b.line_ack_at, { year: undefined })}
                    </span>
                  ) : isUnsent(b) ? (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      🔕 ยังไม่ได้แจ้งยืนยัน
                    </span>
                  ) : b.line_confirm_sent_at && b.status === "approved" && !b.line_user_id ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      ✓ แจ้งแล้ว
                    </span>
                  ) : b.line_confirm_sent_at && b.status === "approved" ? (
                    <span
                      className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                      title="ส่ง LINE ยืนยันแล้ว แต่ลูกค้ายังไม่กดรับทราบ — ใกล้วันถ่ายควรโทรเช็ค"
                    >
                      ⏳ ยังไม่กดรับทราบ LINE
                    </span>
                  ) : null}
                  <span className="ml-auto text-xs text-neutral-400">
                    จองเมื่อ{" "}
                    {formatThaiDateTime(b.created_at, { year: undefined })}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-neutral-500">
                  📞 {b.phone}
                  {b.line_id ? ` · LINE: ${b.line_id}` : ""}
                  {b.email ? ` · ${b.email}` : ""}
                  {b.gender
                    ? ` · ${b.gender === "male" ? "ชาย" : b.gender === "female" ? "หญิง" : "อื่นๆ"}`
                    : ""}
                  {shownDob ? ` · อายุ ${ageLabel(shownDob)}` : ""}
                  {mismatch && (
                    <span
                      className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                      title={`${mismatch} — ควรโทรเช็คกับผู้ปกครองก่อนทำคอมการ์ด`}
                    >
                      ⚠️ {mismatch}
                    </span>
                  )}
                  {b.nationality ? ` · ${b.nationality}` : ""}
                  {b.height ? ` · สูง ${b.height} ซม.` : ""}
                  {b.weight ? ` · หนัก ${b.weight} กก.` : ""}
                </p>
                {b.talents_note && (
                  <p className="mt-1 text-sm text-neutral-500">
                    ความสามารถพิเศษ: {b.talents_note}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {slipUrls[i] ? (
                    <Button asChild size="sm" variant="outline">
                      <a href={slipUrls[i]!} target="_blank" rel="noopener noreferrer">
                        🧾 ดูสลิปโอนเงิน
                      </a>
                    </Button>
                  ) : (
                    <span className="text-xs text-neutral-400">ไม่มีสลิป</span>
                  )}

                  {/* เช็คชื่อหน้างาน */}
                  <form action={setBookingArrival}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                    <input type="hidden" name="arrived" value={b.arrived_at ? "0" : "1"} />
                    <Button
                      type="submit"
                      size="sm"
                      className={
                        b.arrived_at
                          ? "bg-neutral-200 text-neutral-600 hover:bg-neutral-300"
                          : "bg-sky-500 text-white hover:bg-sky-600"
                      }
                    >
                      {b.arrived_at ? "↩︎ ยกเลิกเช็คชื่อ" : "🏁 มาถึงแล้ว"}
                    </Button>
                  </form>

                  {/* ดึงเข้าระบบสมัครสมาชิก (talent) */}
                  {b.talent_id ? (
                    <Button asChild size="sm" variant="outline">
                      {/* ?from= พาปุ่มย้อนกลับในหน้า Talent กลับมาที่คิวใบนี้
                          (หน้า/สถานะเดิม + เลื่อนไปที่การ์ดคนนี้เลย) แทนที่จะ
                          กลับรายการ Talent แล้วแอดมินต้องไล่หาใหม่
                          — พี่เจ้าของแจ้ง 2026-08-30 · ?from ยังติดไปกับปุ่ม
                          บันทึกด้วย (hidden "from" ใน TalentForm) */}
                      <Link
                        href={`/admin/talents/${b.talent_id}?from=${encodeURIComponent(
                          `/admin/shoots/${id}${viewParam ? `?${viewParam}` : ""}#b-${b.id}`,
                        )}`}
                      >
                        👤 ดูโปรไฟล์ Talent
                      </Link>
                    </Button>
                  ) : (
                    <form action={createTalentFromBooking}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                      <Button type="submit" size="sm" variant="outline">
                        ➕ เพิ่มเข้าระบบ Talent
                      </Button>
                    </form>
                  )}
                  <span className="flex-1" />
                  {b.status !== "approved" && (
                    <form action={setBookingStatus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                      <input type="hidden" name="status" value="approved" />
                      <Button
                        type="submit"
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                        title="อนุมัติแล้วระบบจะส่ง LINE ยืนยันรอบถ่ายให้อัตโนมัติ"
                      >
                        ✅ อนุมัติ + ส่ง LINE
                      </Button>
                    </form>
                  )}
                  {/* อนุมัติแล้ว → ส่งข้อความยืนยันซ้ำได้ (เผื่อคนจองหาไม่เจอ) */}
                  {b.status === "approved" && b.line_user_id && (
                    <form action={resendBookingConfirmLine}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                      <Button type="submit" size="sm" variant="outline">
                        📨 ส่ง LINE ยืนยันอีกครั้ง
                      </Button>
                    </form>
                  )}
                  {b.status === "approved" && upcoming && (
                    <BookingCopyButton {...copyProps(b)} strong={isUnsent(b)} />
                  )}
                  {/* ขอเลื่อนเอง — คนละเรื่องกับ "ปฏิเสธ" (ไม่ผ่าน) · คืนที่นั่ง
                      เหมือนกัน แต่ไปโผล่แท็บ "คนขอเลื่อนรอบ" ให้ตามต่อได้ */}
                  {b.status !== "postponed" && (
                    <form action={setBookingStatus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="day_id" value={id} />
                      <input type="hidden" name="view" value={viewParam} />
                      <input type="hidden" name="status" value="postponed" />
                      <Button type="submit" size="sm" variant="outline">
                        🔁 เลื่อนไปรอบหน้า
                      </Button>
                    </form>
                  )}
                  {b.status !== "rejected" && (
                    <form action={setBookingStatus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                      <input type="hidden" name="status" value="rejected" />
                      <Button type="submit" size="sm" variant="outline">
                        ❌ ปฏิเสธ (คืนที่นั่ง)
                      </Button>
                    </form>
                  )}
                  {b.status !== "pending" && (
                    <form action={setBookingStatus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                      <input type="hidden" name="status" value="pending" />
                      <Button type="submit" size="sm" variant="ghost">
                        ↩︎ กลับเป็นรอตรวจ
                      </Button>
                    </form>
                  )}
                  {/* ย้ายรอบ / เปลี่ยนแพ็กเกจ (ลูกค้าขอเลื่อน) */}
                  <form
                    action={moveBooking}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1"
                  >
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="day_id" value={id} />
                    <input type="hidden" name="view" value={viewParam} />
                    <span className="text-[11px] text-neutral-400">ย้ายไป</span>
                    <select
                      name="hour"
                      defaultValue={b.hour}
                      aria-label="รอบเวลา"
                      className="rounded-md border border-neutral-300 bg-white px-1.5 py-0.5 text-[11px]"
                    >
                      {BOOKING.hours.map((h) => {
                        const c = counts[h] ?? { photo: 0, video: 0 };
                        const left = Math.max(
                          BOOKING.photoCap - c.photo + (h === b.hour ? 1 : 0),
                          0,
                        );
                        return (
                          <option key={h} value={h}>
                            {h} ({left} ที่ว่าง)
                          </option>
                        );
                      })}
                    </select>
                    <select
                      name="package"
                      defaultValue={b.package}
                      aria-label="แพ็กเกจ"
                      className="rounded-md border border-neutral-300 bg-white px-1.5 py-0.5 text-[11px]"
                    >
                      {Object.keys(BOOKING.packages).map((k) => (
                        <option key={k} value={k}>
                          Package {k}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="rounded-md bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-semibold text-white hover:opacity-90"
                    >
                      ย้าย
                    </button>
                  </form>
                  {/* ลบการจองรายคน (เช่นรายการทดสอบ) — ต้องใช้รหัสยืนยัน */}
                  <DangerConfirmButton
                    action={deleteBooking}
                    hiddenFields={{ id: b.id, day_id: id }}
                    label="🗑 ลบการจอง"
                    title={`ลบการจองของ ${b.full_name}?`}
                    description={`คิว ${b.hour} น. · Package ${b.package} — ข้อมูลการจองและสลิปจะถูกลบถาวร (ที่นั่งจะถูกคืนให้รอบนี้)`}
                    confirmLabel="ลบการจองถาวร"
                    needsCode={hasDangerCode()}
                    fallbackPhrase={FALLBACK_PHRASE}
                  />
                </div>
              </div>
            );
          })}
          {bookings.length === 0 && (
            <p className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-neutral-400">
              ยังไม่มีการจองในรอบนี้
            </p>
          )}
          {bookings.length > 0 && visibleBookings.length === 0 && (
            <p className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-neutral-400">
              {searching
                ? "ไม่พบคิวที่ตรงกับคำค้นในรอบนี้"
                : "ไม่มีคิวในสถานะนี้"}
            </p>
          )}
        </div>

        {/* เปลี่ยนหน้า (ไม่โชว์ตอนค้นหา เพราะค้นหาแสดงผลครบอยู่แล้ว) */}
        {!searching && !focused && bTotalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-1">
            {bPage > 1 ? (
              <Link
                href={bookingHref({ bpage: bPage - 1 })}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                ← ก่อนหน้า
              </Link>
            ) : (
              <span className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs text-neutral-300">
                ← ก่อนหน้า
              </span>
            )}
            <span className="px-2 text-xs font-semibold text-neutral-500">
              หน้า {bPage} / {bTotalPages}
            </span>
            {bPage < bTotalPages ? (
              <Link
                href={bookingHref({ bpage: bPage + 1 })}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                ถัดไป →
              </Link>
            ) : (
              <span className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs text-neutral-300">
                ถัดไป →
              </span>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
