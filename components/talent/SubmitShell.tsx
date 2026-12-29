/** กรอบหน้าส่งงาน — ใช้ร่วมกัน /submit/[token] และ /work/[token] */
export function SubmitShell({
  subtitle,
  children,
}: {
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-[#1D4ED8] to-[#B82233] px-6 py-5 text-white">
          <p className="text-sm font-extrabold tracking-widest">GAMDANG AGENCY</p>
          <p className="mt-0.5 text-xs text-white/75">{subtitle}</p>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
