"use client";

import { useState } from "react";
import { saveTalent, saveTalentSelf } from "@/actions/talents";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { NicknameHint } from "@/components/NicknameHint";
import { SocialIcon } from "@/components/SocialIcon";
import { CATEGORIES, ETHNICITIES } from "@/lib/constants";
import { SOCIAL_PLATFORMS } from "@/lib/social";

type Talent = {
  id?: string;
  code?: string;
  nickname_th?: string | null;
  nickname_en?: string | null;
  full_name?: string | null;
  gender?: string | null;
  dob?: string | null;
  ethnicities?: string[] | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  measurements?: string | null;
  nationality?: string | null;
  phone?: string | null;
  email?: string | null;
  contact_line_or_whatsapp?: string | null;
  note?: string | null;
  is_model?: boolean;
  is_influencer?: boolean;
  is_ai_model?: boolean;
  character?: string | null;
  portfolio_links?: string[] | null;
  intro_video_url?: string | null;
  status?: string;
  ig_handle?: string | null;
  ig_followers?: number;
  tiktok_handle?: string | null;
  tiktok_followers?: number;
  youtube_handle?: string | null;
  youtube_followers?: number;
  facebook_handle?: string | null;
  facebook_followers?: number;
  lemon8_handle?: string | null;
  lemon8_followers?: number;
  categories?: string[];
};

export function TalentForm({
  talent,
  error,
  mode = "admin",
  from,
}: {
  talent?: Talent;
  error?: string;
  mode?: "admin" | "self";
  /** หน้าที่กดเข้ามา — บันทึกเสร็จจะได้กลับไปที่เดิมได้ */
  from?: string;
}) {
  const [isModel, setIsModel] = useState(talent?.is_model ?? false);
  const [isInfluencer, setIsInfluencer] = useState(talent?.is_influencer ?? false);
  const [isAiModel, setIsAiModel] = useState(talent?.is_ai_model ?? false);
  const action = mode === "self" ? saveTalentSelf : saveTalent;
  // self: สูง/หนัก/สัญชาติ บังคับเฉพาะ Model (Influencer ล้วนไม่ต้องกรอก)
  const modelFieldsRequired = mode === "self" && isModel;

  // หลังบ้าน: จัดการ์ดเป็น 2 คอลัมน์ (จอกว้าง) เลื่อนน้อยลง แก้ไว
  // ฝั่ง talent (LIFF บนมือถือ) คงเป็นคอลัมน์เดียวเหมือนเดิม
  const isAdmin = mode === "admin";
  return (
    <form
      action={action}
      className={
        isAdmin
          ? "grid grid-cols-1 grid-flow-row-dense items-start gap-6 lg:grid-cols-2"
          : "max-w-3xl space-y-6"
      }
    >
      {mode === "admin" && talent?.id && (
        <>
          <input type="hidden" name="id" value={talent.id} />
          {/* จำหน้าที่กดเข้ามา — บันทึกเสร็จจะได้กลับมาที่โปรไฟล์นี้พร้อมปุ่มย้อนกลับเดิม */}
          {from && <input type="hidden" name="from" value={from} />}
        </>
      )}
      {/* self mode: ระบุว่าแก้โปรไฟล์ลูกคนไหน (server เช็คสิทธิ์ตามบัญชี LINE) */}
      {mode === "self" && talent?.id && (
        <input type="hidden" name="talent_id" value={talent.id} />
      )}

      {error && (
        <div
          className={`rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive ${
            isAdmin ? "lg:col-span-2" : ""
          }`}
        >
          {error}
        </div>
      )}

      {/* self: เลือกบทบาทก่อน — กำหนดว่าจะต้องกรอก/อัพโหลดอะไรต่อ */}
      {mode === "self" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1D4ED8]">
              สมัครเป็น <span className="font-normal text-[#1D4ED8]/60">(Apply as)</span>{" "}
              <span className="text-[#B82233]">*</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-neutral-200 p-4 transition has-[[data-state=checked]]:border-[#1D4ED8] has-[[data-state=checked]]:bg-[#1D4ED8]/5">
                <Checkbox
                  name="is_model"
                  checked={isModel}
                  onCheckedChange={(v) => setIsModel(v === true)}
                  className="mt-0.5"
                />
                <span>
                  <span className="block font-bold text-neutral-800">🎬 Model</span>
                  <span className="mt-0.5 block text-xs leading-4 text-neutral-500">
                    งานถ่ายแบบ โฆษณา เดินแบบ — มีคอมการ์ด (ต้องกรอกส่วนสูง/น้ำหนัก)
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-neutral-200 p-4 transition has-[[data-state=checked]]:border-[#B82233] has-[[data-state=checked]]:bg-[#B82233]/5">
                <Checkbox
                  name="is_influencer"
                  checked={isInfluencer}
                  onCheckedChange={(v) => setIsInfluencer(v === true)}
                  className="mt-0.5"
                />
                <span>
                  <span className="block font-bold text-neutral-800">⭐ Influencer</span>
                  <span className="mt-0.5 block text-xs leading-4 text-neutral-500">
                    รีวิว คอนเทนต์ โซเชียล — อัพรูปเดียวพอ ไม่ต้องทำคอมการ์ด
                  </span>
                </span>
              </label>
            </div>
            <p className="text-xs leading-5 text-neutral-400">
              เลือกได้ทั้ง 2 ถ้าทำทั้งคู่ — <b className="text-neutral-500">ใช้ข้อมูลชุดเดียวกัน</b>{" "}
              กรอกเพิ่มแค่ช่องทางโซเชียล + ผู้ติดตาม · ถ้าเลือก Model ระบบจะให้ทำคอมการ์ด
              แล้ว<b className="text-neutral-500">ใช้รูปหลักเป็นรูป Influencer ให้อัตโนมัติ</b> ไม่ต้องอัพซ้ำ
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-[#1D4ED8]">
            ข้อมูลส่วนตัว <span className="font-normal text-[#1D4ED8]/60">(Personal Info)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {mode === "admin" && talent?.id && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="code">
                รหัสประจำตัว (Code) — แก้ได้ เช่นใส่รหัสจากระบบเก่า FF979D
              </Label>
              <Input
                id="code"
                name="code"
                defaultValue={talent?.code ?? ""}
                className="max-w-48 font-mono"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="nickname_en">ชื่อเล่น (English) *</Label>
            <Input
              id="nickname_en"
              name="nickname_en"
              placeholder="เช่น Som, Tammy"
              defaultValue={talent?.nickname_en ?? ""}
              required
            />
            <NicknameHint inputId="nickname_en" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nickname_th">ชื่อเล่น (ไทย)</Label>
            <Input
              id="nickname_th"
              name="nickname_th"
              defaultValue={talent?.nickname_th ?? ""}
            />
            <NicknameHint inputId="nickname_th" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="full_name">ชื่อ-นามสกุลจริง (Full Name)</Label>
            <Input
              id="full_name"
              name="full_name"
              defaultValue={talent?.full_name ?? ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gender">เพศ (Gender) *</Label>
            <Select name="gender" defaultValue={talent?.gender ?? undefined} required>
              <SelectTrigger id="gender" className="w-full">
                <SelectValue placeholder="เลือกเพศ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="female">หญิง (Female)</SelectItem>
                <SelectItem value="male">ชาย (Male)</SelectItem>
                <SelectItem value="other">อื่นๆ / LGBTQ+</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dob">
              วันเกิด (Date of Birth) *{" "}
              <span className="font-normal text-muted-foreground">— ปี ค.ศ. เช่น 2025</span>
            </Label>
            <Input
              id="dob"
              name="dob"
              type="date"
              defaultValue={talent?.dob ?? ""}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="height_cm">
              ส่วนสูง (Height, cm.){modelFieldsRequired && " *"}
            </Label>
            <Input
              id="height_cm"
              name="height_cm"
              type="number"
              placeholder="เช่น 120"
              defaultValue={talent?.height_cm ?? ""}
              required={modelFieldsRequired}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="weight_kg">
              น้ำหนัก (Weight, kg.){modelFieldsRequired && " *"}
            </Label>
            <Input
              id="weight_kg"
              name="weight_kg"
              type="number"
              placeholder="เช่น 25"
              defaultValue={talent?.weight_kg ?? ""}
              required={modelFieldsRequired}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="measurements">
              รอบอก/เอว/สะโพก, ไซส์รองเท้า (Measurements — พิมพ์อิสระ)
            </Label>
            <Input
              id="measurements"
              name="measurements"
              defaultValue={talent?.measurements ?? ""}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="nationality">
              สัญชาติ (Nationality){modelFieldsRequired && " *"}
            </Label>
            <Input
              id="nationality"
              name="nationality"
              placeholder="เช่น Thai, Thai/American"
              defaultValue={talent?.nationality ?? ""}
              required={modelFieldsRequired}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-[#1D4ED8]">
            เชื้อชาติ <span className="font-normal text-[#1D4ED8]/60">(Ethnicity)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ETHNICITIES.map((e) => (
            <label
              key={e.value}
              className="flex cursor-pointer items-start gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm transition hover:border-neutral-300 has-[[data-state=checked]]:border-[#1D4ED8] has-[[data-state=checked]]:bg-[#1D4ED8]/5"
            >
              <Checkbox
                name="ethnicities"
                value={e.value}
                defaultChecked={talent?.ethnicities?.includes(e.value) ?? false}
                className="mt-0.5"
              />
              <span>{e.label}</span>
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-[#1D4ED8]">
            ติดต่อ <span className="font-normal text-[#1D4ED8]/60">(Contact)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="phone">เบอร์โทร (Phone) *</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={talent?.phone ?? ""}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={talent?.email ?? ""}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="contact_line_or_whatsapp">LINE ID / WhatsApp</Label>
            <Input
              id="contact_line_or_whatsapp"
              name="contact_line_or_whatsapp"
              defaultValue={talent?.contact_line_or_whatsapp ?? ""}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="note">โน้ต ภายใน (Internal Note)</Label>
            <Textarea id="note" name="note" defaultValue={talent?.note ?? ""} />
          </div>
        </CardContent>
      </Card>

      <Card className={isAdmin ? "lg:col-span-2" : ""}>
        <CardHeader>
          <CardTitle className="text-[#1D4ED8]">
            ผลงาน &amp; คลิปแนะนำตัว{" "}
            <span className="font-normal text-[#1D4ED8]/60">(Portfolio)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {mode === "self" && (
            <p className="rounded-xl bg-[#1D4ED8]/5 px-3.5 py-2.5 text-xs leading-5 text-neutral-500">
              💼 ใส่ไว้ก่อนได้เลย (ไม่บังคับ) — <b>ทีมงานจะส่งให้ลูกค้าดูทันทีตอนเสนองาน</b>{" "}
              ไม่ต้องมากรอกใหม่ตอนตามแคส ถ้ายังไม่มีเว้นว่างได้ค่ะ
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="intro_video_url">
              ลิงก์คลิปแนะนำตัว (Intro Clip — TikTok / YouTube / Drive)
            </Label>
            <Input
              id="intro_video_url"
              name="intro_video_url"
              inputMode="url"
              placeholder="https://..."
              defaultValue={talent?.intro_video_url ?? ""}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="portfolio_links">
              {mode === "self"
                ? "ลิงก์ผลงานที่เคยทำ (บรรทัดละ 1 ลิงก์ สูงสุด 5 — ถ้ามี)"
                : "ลิงก์ผลงาน (บรรทัดละ 1 ลิงก์ สูงสุด 5 — talent ส่งเองผ่านฟอร์ม casting ได้ด้วย)"}
            </Label>
            <Textarea
              id="portfolio_links"
              name="portfolio_links"
              rows={4}
              placeholder={"https://...\nhttps://..."}
              defaultValue={(talent?.portfolio_links ?? []).join("\n")}
            />
          </div>
        </CardContent>
      </Card>

      {/* self: บทบาทเลือกไว้บนสุดแล้ว — การ์ดนี้เฉพาะ admin (มี AI + สถานะ) */}
      {mode === "admin" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1D4ED8]">
              บทบาท & สถานะ{" "}
              <span className="font-normal text-[#1D4ED8]/60">(Role & Status)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-medium transition hover:border-neutral-300 has-[[data-state=checked]]:border-[#1D4ED8] has-[[data-state=checked]]:bg-[#1D4ED8]/5">
                <Checkbox
                  name="is_model"
                  checked={isModel}
                  onCheckedChange={(v) => setIsModel(v === true)}
                />
                เป็น Model
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-medium transition hover:border-neutral-300 has-[[data-state=checked]]:border-[#B82233] has-[[data-state=checked]]:bg-[#B82233]/5">
                <Checkbox
                  name="is_influencer"
                  checked={isInfluencer}
                  onCheckedChange={(v) => setIsInfluencer(v === true)}
                />
                เป็น Influencer
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-medium transition hover:border-neutral-300 has-[[data-state=checked]]:border-violet-500 has-[[data-state=checked]]:bg-violet-50">
                <Checkbox
                  name="is_ai_model"
                  checked={isAiModel}
                  onCheckedChange={(v) => setIsAiModel(v === true)}
                />
                เป็น AI Model
              </label>
            </div>
            {isAiModel && (
              <div className="space-y-1.5">
                <Label htmlFor="character">
                  Character (คั่นด้วย / เช่น Energetic / Fun)
                </Label>
                <Input
                  id="character"
                  name="character"
                  placeholder="Energetic / Fun"
                  defaultValue={talent?.character ?? ""}
                />
              </div>
            )}
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="status">สถานะ (Status)</Label>
              <Select name="status" defaultValue={talent?.status ?? "pending"}>
                <SelectTrigger id="status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">รออนุมัติ</SelectItem>
                  <SelectItem value="active">อนุมัติแล้ว</SelectItem>
                  <SelectItem value="rejected">ปฏิเสธ</SelectItem>
                  <SelectItem value="inactive">ไม่ใช้งาน</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {isInfluencer && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1D4ED8]">
                ความเชี่ยวชาญ <span className="font-normal text-[#1D4ED8]/60">(Expertise)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CATEGORIES.map((c) => (
                <label
                  key={c}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm transition hover:border-neutral-300 has-[[data-state=checked]]:border-[#B82233] has-[[data-state=checked]]:bg-[#B82233]/5"
                >
                  <Checkbox
                    name="categories"
                    value={c}
                    defaultChecked={talent?.categories?.includes(c) ?? false}
                  />
                  {c}
                </label>
              ))}
            </CardContent>
          </Card>

          <Card className={isAdmin ? "lg:col-span-2" : ""}>
            <CardHeader>
              <CardTitle className="text-[#1D4ED8]">
                โซเชียล & ผู้ติดตาม{" "}
                <span className="font-normal text-[#1D4ED8]/60">(Social & Followers)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl bg-[#1D4ED8]/5 px-3.5 py-2.5 text-xs leading-5 text-neutral-500">
                📌 กรอก<b>อย่างน้อย 1 ช่องทาง</b> (ผู้ติดตามขั้นต่ำ 3,000 คน) —
                วางเป็น<b>ลิงก์โปรไฟล์เต็ม</b> คัดลอกจากปุ่ม &quot;แชร์โปรไฟล์&quot;
                ในแอปนั้นๆ ได้เลย
                <span className="mt-0.5 block text-neutral-400">
                  (Add at least 1 channel with 3,000+ followers. Paste your full
                  profile link.)
                </span>
              </div>
              {SOCIAL_PLATFORMS.map((p) => {
                const handleVal =
                  (talent?.[`${p.key}_handle` as keyof Talent] as string) ?? "";
                const folVal =
                  (talent?.[`${p.key}_followers` as keyof Talent] as number) ?? 0;
                return (
                  <div
                    key={p.key}
                    className="rounded-xl border border-neutral-200 p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <SocialIcon platform={p.key} size={28} title={p.label} />
                      <span className="text-sm font-semibold text-neutral-800">
                        {p.label}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1 sm:col-span-2">
                        <Label
                          htmlFor={`${p.key}_handle`}
                          className="text-xs font-normal text-muted-foreground"
                        >
                          ลิงก์โปรไฟล์ {p.label} ({p.label} URL)
                        </Label>
                        <Input
                          id={`${p.key}_handle`}
                          name={`${p.key}_handle`}
                          inputMode="url"
                          placeholder={`${p.base}username`}
                          defaultValue={handleVal}
                          className="h-10"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          htmlFor={`${p.key}_followers`}
                          className="text-xs font-normal text-muted-foreground"
                        >
                          ผู้ติดตาม (Followers)
                        </Label>
                        <Input
                          id={`${p.key}_followers`}
                          name={`${p.key}_followers`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          placeholder="เช่น 50000"
                          defaultValue={folVal > 0 ? folVal : ""}
                          className="h-10"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}

      {mode === "self" ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
          <div className="mx-auto max-w-3xl">
            <Button
              type="submit"
              className="h-12 w-full bg-gradient-to-r from-[#1D4ED8] to-[#B82233] text-base font-semibold text-white shadow-sm hover:opacity-95"
            >
              บันทึก & ถัดไป: รูปถ่าย (Save & next: Photos) →
            </Button>
          </div>
        </div>
      ) : (
        <div className="sticky bottom-0 z-10 -mx-1 flex gap-3 border-t border-neutral-200 bg-neutral-100/80 px-1 py-3 backdrop-blur lg:col-span-2">
          <Button type="submit" className="px-8">
            บันทึกข้อมูล (Save)
          </Button>
        </div>
      )}
    </form>
  );
}
