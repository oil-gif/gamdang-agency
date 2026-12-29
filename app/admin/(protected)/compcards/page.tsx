import { getAwaitingCompcardTalents } from "@/actions/talents";
import { CompcardQueue } from "@/components/admin/CompcardQueue";
import { requireAdmin } from "@/lib/supabase/auth-server";

// คิว "รอคอมการ์ดจากแก้มแดง" — ?round=2026-11-22 | none | all
export default async function CompcardQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ round?: string }>;
}) {
  await requireAdmin();
  const [talents, { round }] = await Promise.all([getAwaitingCompcardTalents(), searchParams]);
  // อ่านเวลาครั้งเดียวตอน render ฝั่ง server (ไม่เรียกใน loop)
  return <CompcardQueue talents={talents} selected={round} now={new Date().getTime()} />;
}
