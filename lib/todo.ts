import "server-only";
import { todayTH } from "@/lib/datetime";
import { getShootWaits } from "@/lib/shoot-wait";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { supabase } from "@/lib/supabase/server";

// "งานที่ต้องทำ" บน Dashboard — รวมของที่ค้างอยู่ตามหน้าต่างๆ มาไว้ที่เดียว
// อ่านอย่างเดียว ไม่แก้ข้อมูล · ข้อไหนเป็น 0 ไม่ต้องโชว์

export type ProjectTodo = {
  id: string;
  name: string;
  shootingDate: string | null;
  chips: { label: string; href: string }[];
};

export type PastProject = {
  id: string;
  name: string;
  shootingDate: string;
  influencer: boolean;
};

const countBy = <T,>(rows: T[], key: (r: T) => string) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  return m;
};

export async function getTodo() {
  const today = todayTH();
  const [{ data: open, error }, noPhoto, unsent, waits] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, status, project_type, shooting_date, client_sent_at")
      .in("status", ["active", "draft"])
      .order("shooting_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("talents")
      .select("id, any_photo:talent_photos!talent_photos_talent_id_fkey(id)", {
        count: "exact",
        head: true,
      })
      .eq("status", "active")
      .is("any_photo", null),
    // จองรอบที่ยังไม่ถึง อนุมัติแล้ว แต่ LINE ยืนยันยังไม่เคยส่งถึง
    supabase
      .from("shoot_bookings")
      .select("id, shoot_day:shoot_days!inner(id, shoot_date)")
      .eq("status", "approved")
      .is("line_confirm_sent_at", null)
      .gte("shoot_day.shoot_date", today),
    getShootWaits(),
  ]);
  if (error) throw new Error(error.message);

  const past: PastProject[] = [];
  const live: NonNullable<typeof open> = [];
  for (const p of open ?? []) {
    if (p.shooting_date && p.shooting_date < today) {
      past.push({
        id: p.id,
        name: p.name,
        shootingDate: p.shooting_date,
        influencer: p.project_type === "influencer",
      });
    } else if (p.status === "active") live.push(p);
  }

  const ids = live.map((p) => p.id as string);
  const [apps, roles, inJob] =
    ids.length === 0
      ? [[], [], []]
      : await Promise.all([
          fetchAll<{ project_id: string }>((a, b) =>
            supabase
              .from("project_applications")
              .select("project_id")
              .in("project_id", ids)
              .eq("status", "pending")
              .order("id")
              .range(a, b),
          ),
          fetchAll<{ id: string; project_id: string }>((a, b) =>
            supabase
              .from("project_roles")
              .select("id, project_id")
              .in("project_id", ids)
              .order("display_order")
              .order("id")
              .range(a, b),
          ),
          fetchAll<{
            project_id: string;
            role_id: string | null;
            client_interested: boolean | null;
            talent_response: string | null;
          }>((a, b) =>
            supabase
              .from("project_talents")
              .select("project_id, role_id, client_interested, talent_response")
              .in("project_id", ids)
              .order("id")
              .range(a, b),
          ),
        ]);

  const waiting = countBy(apps, (a) => a.project_id);
  const size = countBy(inJob, (t) => t.project_id);
  const filled = new Set(inJob.map((t) => t.role_id));
  const noReply = countBy(
    inJob.filter(
      (t) =>
        t.client_interested && t.talent_response !== "accepted" && t.talent_response !== "declined",
    ),
    (t) => t.project_id,
  );

  const projects: ProjectTodo[] = live
    .map((p) => {
      const base = `/admin/projects/${p.id}`;
      const empty = roles.filter((r) => r.project_id === p.id && !filled.has(r.id));
      const chips: ProjectTodo["chips"] = [];
      const add = (n: number | undefined, label: string, href: string) => {
        if (n) chips.push({ label: label.replace("#", String(n)), href });
      };
      add(noReply.get(p.id), "ลูกค้าเลือกแล้ว ยังไม่ตอบรับ # คน", `${base}#talents`);
      add(waiting.get(p.id), "ผู้สมัครรอตรวจ # คน", `${base}?open=applications#applications`);
      add(empty.length, "# Role ยังไม่มีคน", `${base}/suggest?role=${empty[0]?.id}`);
      if (!p.client_sent_at && size.get(p.id)) {
        chips.push({ label: "ยังไม่ส่งลูกค้า", href: `${base}?open=send#send-client` });
      }
      return { id: p.id, name: p.name, shootingDate: p.shooting_date, chips };
    })
    .filter((p) => p.chips.length > 0);

  const unsentDays = countBy(
    (unsent.data ?? []) as unknown as { shoot_day: { id: string } }[],
    (b) => b.shoot_day.id,
  );

  const shootWaits = [...waits.values()].filter((w) => w.status === "active").length;

  return {
    noPhoto: Math.max((noPhoto.count ?? 0) - shootWaits, 0),
    shootWaits,
    unsentConfirms: unsent.data?.length ?? 0,
    unsentDayId: [...unsentDays.keys()][0] ?? null,
    projects,
    past,
  };
}
