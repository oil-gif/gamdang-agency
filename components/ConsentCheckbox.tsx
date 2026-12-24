// ช่องติ๊กยินยอม 1 ข้อ · หน้าสมัคร Apply ส่ง checked+onChange (คุมเอง)
// หน้าจองถ่ายส่ง name (อ่านจาก FormData ตอนกดส่ง)
export function ConsentCheckbox({
  text,
  optional,
  ...input
}: {
  text: { th: string; en?: string; note?: { th: string; en: string } };
  optional?: boolean;
  name?: string;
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
        {text.note && (
          <span className="mt-1 block text-xs font-medium leading-4 text-neutral-500">
            {text.note.th}
            <span className="block font-normal text-neutral-400">{text.note.en}</span>
          </span>
        )}
      </span>
    </label>
  );
}
