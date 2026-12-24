// ช่องติ๊กยินยอม 1 ข้อ · หน้าสมัคร Apply ส่ง checked+onChange (คุมเอง)
// หน้าจองถ่ายส่ง name (อ่านจาก FormData ตอนกดส่ง)
export function ConsentCheckbox({
  text,
  optional,
  ...input
}: {
  text: { th: string; en?: string };
  optional?: boolean;
  name?: string;
  required?: boolean;
  checked?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border-2 border-neutral-200 bg-white px-4 py-3 text-[13px] leading-5 text-neutral-600 transition has-[:checked]:border-[#1D4ED8] has-[:checked]:bg-[#1D4ED8]/5">
      <input
        type="checkbox"
        {...input}
        className="mt-0.5 size-4 shrink-0 accent-[#1D4ED8]"
      />
      <span>
        <b className={optional ? "text-neutral-400" : "text-rose-500"}>
          {optional ? "(ไม่บังคับ / Optional) " : "* "}
        </b>
        {text.th}
        {text.en && (
          <span className="mt-1 block text-xs leading-4 text-neutral-400">{text.en}</span>
        )}
        {optional && (
          <span className="mt-1 block text-xs font-medium leading-4 text-neutral-500">
            ไม่ติ๊กก็ส่งได้ โปรไฟล์จะไม่ขึ้นหน้าเว็บ แต่ทีมงานยังเสนองานให้ตามปกติ
            <span className="block font-normal text-neutral-400">
              You can leave this unticked: your profile stays off the public site, and
              we will still offer you jobs.
            </span>
          </span>
        )}
      </span>
    </label>
  );
}
