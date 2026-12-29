# PROJECT-CONTEXT — gamdang-app

> แผนที่โครงสร้างโปรเจกต์ (สแกนจากโค้ดจริง · อัปเดตล่าสุด 2026-12-26) — ไว้ให้คน/AI ที่เพิ่งเข้ามา
> เข้าใจระบบเร็วๆ ว่ามีอะไรอยู่ตรงไหน · **ความคืบหน้า/สิ่งที่ทำไปแล้ว อ่านที่ `PROGRESS.md`**
>
> ⚠️ ไฟล์นี้อยู่บน GitHub — **ห้ามใส่ค่า key/secret/ข้อมูลส่วนตัวของ talent เด็ดขาด**
> (ในนี้มีแค่ "ชื่อ" ตัวแปร ไม่มีค่าจริง)

ระบบหลังบ้าน + LIFF ของ **GAMDANG AGENCY** (เอเจนซี่ Model / Influencer)
Production: `app.gamdangagency.com` (Vercel) · เว็บหน้าบ้าน WordPress แยกอีกตัว

---

## 1. Tech stack

อ่านจาก `package.json`

| ด้าน | ใช้อะไร | เวอร์ชัน |
|---|---|---|
| Framework | **Next.js** (App Router, Server Actions, Turbopack) | 16.2.10 |
| React | react / react-dom | 19.2.4 |
| ภาษา | TypeScript | ^5 |
| Database + Storage | **Supabase** — `@supabase/supabase-js` + `@supabase/ssr` | ^2.110.2 / ^0.12.0 |
| Auth (แอดมิน) | **Supabase Auth** (email/password) ผ่าน `@supabase/ssr` cookie client | — |
| Auth (talent) | **LINE Login + LIFF** → เซสชันเอง (JWT ด้วย **jose**) | `@line/liff` ^2.32.0 (**ห้ามต่ำกว่า 2.31.1** — ช่องโหว่ XSS, LINE จำกัดเวอร์ชันเก่าตั้งแต่ ~24 พ.ย. 2026) / jose ^6.2.3 |
| UI | **Tailwind CSS v4** + **shadcn/ui** (Radix) | tailwindcss ^4 / radix-ui ^1.6.2 |
| ไอคอน / toast | lucide-react · sonner | ^1.24.0 / ^2.0.7 |
| รูปภาพ | **sharp** (ฝั่ง server) · browser-image-compression (ฝั่ง client) | ^0.35.3 / ^2.0.2 |
| อื่นๆ | server-only, clsx, tailwind-merge, class-variance-authority, next-themes | — |

**ไม่มี ORM** — เรียก Supabase client ตรงๆ (`supabase.from(...)`) ไม่มี Prisma/Drizzle
**ไม่มี middleware.ts** — การกันสิทธิ์แอดมินทำที่ `app/admin/(protected)/layout.tsx`

Scripts: `npm run dev` · `build` · `start` · `lint`

---

## 2. โครงสร้างโฟลเดอร์ (ลึก 3 ชั้น)

### `app/`
```
app/
├── (liff)/                    # หน้าที่เปิดในแอป LINE (LIFF)
│   └── apply/
│       ├── page.tsx           # จุด login LINE
│       ├── edit/              # wizard สมัคร/แก้โปรไฟล์ 3 ขั้น
│       └── profiles/          # โปรไฟล์ทั้งหมดของบัญชี LINE นี้
├── admin/
│   ├── (protected)/           # ต้องล็อกอินแอดมิน (layout เช็ค auth)
│   │   ├── layout.tsx · page.tsx      # nav + Dashboard
│   │   ├── talents/ · projects/ · shoots/
│   │   ├── photos/ · approvals/
│   │   ├── compcards/         # คิว "รอคอมการ์ด"
│   │   └── duplicates/        # ตรวจข้อมูลซ้ำ + คนยังไม่ผูก LINE
│   └── login/
├── api/                       # route handlers (ดูข้อ 3)
│   ├── booking/{route,dates,profiles}
│   ├── line/{verify,webhook,webhook-notify,webhook-casting}
│   ├── upload · slot-upload · single-photo · compcard-upload
│   ├── casting-upload · casting-apply-photo · inbox-upload
│   ├── project-cover-upload · talent-photos-zip
├── talents/ · casting/[id]/ · booking/    # หน้าสาธารณะ
├── p/[token]/ · job/[token]/ · submit/[token]/   # ลิงก์เฉพาะกิจ (JWT)
├── photo/[...path]/           # image proxy (WebP→JPEG + resize)
├── images/                    # ไฟล์โลโก้ต้นฉบับ (ที่โค้ดใช้จริงอยู่ public/)
├── layout.tsx · page.tsx · globals.css · style-guide/
```

### `components/`
```
components/
├── admin/          # AdminNav, TalentRowCard, TalentProfileHeader,
│                   # CollapsibleSection (กล่องพับหน้าโปรเจกต์),
│                   # DragOrderList (ลากวางจัดลำดับ Talent/Role),
│                   # TalentExtraInfo (ข้อมูลเพิ่มเติมให้ลูกค้า),
│                   # TalentFilterPanel, DangerConfirmButton, ProjectForm,
│                   # LineLinkButton, ConsentBox, InboxUploader, BookingSearch,
│                   # TalentThumb (กรอบรูป 3:2 แตะขยาย), TodoPanel, ApplicationList,
│                   # CompcardBulkUpload, SuggestPicker, QuickTalentUpload,
│                   # CompcardQueue (คิวคอมการ์ด แยกแท็บตามรอบ), DuplicateGroup (รวมใบซ้ำ),
│                   # BookingCopyButton + LineFailNotice (คัดลอกข้อความยืนยันเมื่อ LINE ส่งไม่ได้) ...
├── compcard/       # CompcardStudio, CompcardGenerator (วาดการ์ดบน canvas),
│                   # CompcardSlots, CropperModal, ConfirmStep,
│                   # ModelPhotoStep, LegacyCompcard, AwaitingCompcard,
│                   # SinglePhotoUpload
├── talent/         # TalentForm, TalentPhotos, ProfileCard, PhotoUploader,
│                   # TalentGridCard, AddProfileButton, CastingPhotoUploader
├── booking/        # BookingWizard
├── casting/        # CastingApply
├── public/         # TalentCards (ModelCard/InfluCard/PrintMiniCard), PrintButton
├── ui/             # shadcn: button, card, input, select, dialog, table ...
├── ConsentCheckbox.tsx · NicknameHint.tsx (เตือนเมื่อกรอกชื่อเต็มในช่องชื่อเล่น)
└── Pagination.tsx · SocialIcon.tsx · BackToHome.tsx · LiffBackButton.tsx
```

### `lib/` และ `actions/` (ตรรกะหลัก)
```
lib/
├── auth/talent-session.ts    # JWT เซสชัน talent + token (job/submit/link)
├── supabase/server.ts        # service-role client (server-only)
├── supabase/auth-server.ts   # cookie client ของแอดมิน + isAdminAuthed()
├── line-messaging.ts · line-verify.ts · admin-notify.ts
├── compcard.ts               # สเปคคอมการ์ด (ขนาด/กรอบ/สี/CTA)
├── booking.ts · casting.ts · public-link.ts · public-talents.ts (หน้าแรก `/`)
├── public-roster.ts          # รายชื่อหน้า /talents (แคช) · public-roster-cache.ts = ตัวล้างแคช
├── consent.ts                # ข้อความยินยอม + เลขฉบับ + ใครต้องถูกถาม (asksConsent)
├── consent-record.ts         # logConsent() / setPublicWeb()
├── role-criteria.ts          # อ่านอายุ/เพศ/เชื้อชาติจากข้อความ Role + เทียบกับคน (ใช้ฝั่ง client ได้)
├── suggest.ts                # แนะนำ Talent ให้ Role + addTalentsToRole()
├── applications.ts           # รับ/ปฏิเสธ/กดคืนใบสมัครหลายใบ
├── todo.ts                   # "งานที่ต้องทำ" บน Dashboard (อ่านอย่างเดียว)
├── compcard-queue.ts · compcard-match.ts   # เข้าคิวรอคอมการ์ดเอง · จับคู่ชื่อไฟล์กับคน
├── shoot-wait.ts             # ป้าย "รอถ่ายโปรไฟล์/รอคอมการ์ด/เลื่อนรอบ" ของคนที่ยังไม่มีรูป
├── merge-talents.ts          # รวมโปรไฟล์ซ้ำ: ย้ายทุกอย่างก่อน แล้วค่อยลบใบเก่า
├── booking-confirm.ts        # ข้อความยืนยันรอบถ่าย ใช้ร่วมกันทั้ง LINE และปุ่มคัดลอก
├── shrink-image.ts           # ย่อรูปในเบราว์เซอร์ก่อนส่ง (กันชนลิมิต 4.5 MB ของ Vercel)
├── supabase/fetch-all.ts     # อ่านตารางที่เกิน 1,000 แถว
├── nationality.ts            # แปลงช่องสัญชาติที่พิมพ์เอง → ไทย/อังกฤษ
├── danger.ts                 # รหัสยืนยันชั้นที่ 2 ก่อนลบถาวร
├── datetime.ts               # ⚠️ ต้องใช้แทน toLocale* (ล็อก Asia/Bangkok)
├── extra-details.ts          # ข้อมูลเพิ่มเติมที่ลูกค้าถาม (ติ๊กโชว์เอง)
├── social-posts.ts           # โพสต์ influencer แยกช่องทาง + engagement
│                             # (socialIconKey: "instagram" → "ig" ของ SocialIcon)
├── youtube-stats.ts          # ดึงยอดวิว YouTube (ต้องมี YOUTUBE_API_KEY)
├── age.ts · social.ts · tier.ts · storage.ts · site.ts · constants.ts · zip.ts

actions/   (Server Actions — "use server")
talents.ts · projects.ts · shoots.ts · casting-apply.ts · photos.ts ·
photo-inbox.ts · submission.ts · job-notify.ts · job-response.ts ·
client-selection.ts · project-links.ts · public-link.ts · talent-link.ts · consent.ts · auth.ts
```

---

## 3. Route ทั้งหมด

### 🌐 Public (ใครก็เข้าได้)
| Route | ทำอะไร |
|---|---|
| `/` | หน้าแรก 3 แท็บ (Model / Influencer / AI Model) |
| `/talents` | แกลเลอรีทาเลนต์ (active + มีรูป + ไม่ได้ขอลบ) + ตัวกรอง · ไทยเป็นค่าเริ่มต้น `?lang=en` = อังกฤษ · ข้อความอยู่ใน `app/talents/text.ts` |
| `/casting` | ประกาศงานที่เปิดรับสมัคร |
| `/casting/[id]` | รายละเอียดงาน + ฟอร์มสมัคร (สมาชิก / กรอกเอง) |
| `/booking` | จองคิวถ่ายโปรไฟล์ · เปิดจากแชท LINE (ไม่ใช่ LIFF) → `OpenInLineApp` พาเข้า `liff.line.me/<BOOKING_LIFF_ID>` ให้คิวผูก LINE |
| `/photo/[...path]` | image proxy — เสิร์ฟรูปเป็น JPEG (`?w=` ย่อ, `?dl=` ดาวน์โหลด) |
| `/style-guide` | หน้า dev-only (ลบได้ ไม่กระทบระบบ) |

### 🔗 ลิงก์เฉพาะกิจ (เข้าได้ด้วย JWT ในลิงก์ ไม่ต้องล็อกอิน)
| Route | ใคร | อายุ token |
|---|---|---|
| `/p/[token]` | **ลูกค้า** — ดู proposal + กด "สนใจ" | ตั้งวันหมดอายุต่อลิงก์ (เก็บใน `project_links`) |
| `/r/[token]` | **ลูกค้า** — ดู Casting Report (token ใบเดียวกับ `/p`) | เหมือน `/p` · ต้องยอมรับ T&C ที่ `/p` ก่อน |
| `/job/[token]` | talent — ดูงานที่ถูกเสนอ + ตอบรับ/ปฏิเสธ | 14 วัน |
| `/submit/[token]` | talent — ส่งรูป/ลิงก์ผลงาน | 60 วัน |

อายุ token อื่นๆ (ตั้งใน `lib/auth/talent-session.ts`): เซสชัน talent **30 วัน** · ลิงก์ผูกบัญชี `?link=` **30 วัน** (แก้จาก 7 วัน เมื่อ 2026-08-09)

### 📱 Talent (LIFF — ต้อง login LINE)
| Route | ทำอะไร |
|---|---|
| `/apply` | จุดเข้า → verify LINE → สร้างเซสชัน |
| `/apply/profiles` | รายการโปรไฟล์ของบัญชีนี้ (1 LINE = หลายลูก) + ขอลบประวัติ |
| `/apply/edit` | wizard 3 ขั้น: ข้อมูล → รูป/คอมการ์ด → ยืนยัน+ยินยอม (ถามเฉพาะโปรไฟล์ที่สร้างตั้งแต่ 2026-12-24) |

### 🔐 Admin (ต้องล็อกอิน Supabase Auth)
`/admin/login` · `/admin` (Dashboard) · `/admin/talents` `[id]` `new` ·
`/admin/projects` `[id]` `[id]/suggest` `[id]/print` `[id]/report` `new` ·
`/admin/shoots` `[id]` · `/admin/photos` · `/admin/approvals` ·
`/admin/compcards` (คิวรอคอมการ์ด · `?round=` วันถ่าย/`none`/`all`) · `/admin/duplicates` (ข้อมูลซ้ำ + รวมเป็นใบเดียว)
ตัวกรองที่ใช้บ่อย: `/admin/shoots/[id]?bs=unsent` = คิวที่ยังไม่ได้แจ้งยืนยัน

### ⚙️ API (route handlers)
| Route | ทำอะไร |
|---|---|
| `POST /api/line/verify` | ตรวจ LINE id/access token → ออกเซสชัน talent |
| `POST /api/line/webhook` | **OA หลัก** — postback ปุ่มรับงาน/ปฏิเสธ + ข้อความจากปุ่ม "รับทราบค่ะ" ของคิวจองถ่าย (ตรวจ signature) |
| `POST /api/line/webhook-notify` | OA `gamdangprofile` — ตอบ group id |
| `POST /api/line/webhook-casting` | OA `Gamdang Casting` — ตอบ group id |
| `POST /api/booking` | จองคิว (CORS เปิดให้ WP) → RPC `book_shoot_slot` |
| `GET /api/booking/dates` | วันที่เปิดจอง (คืน boolean ไม่บอกจำนวนที่เหลือ) |
| `POST /api/booking/profiles` | โปรไฟล์ของบัญชี LINE (prefill ฟอร์มจอง) |
| `POST /api/upload` | อัพรูป gallery/compcard (แอดมิน + เจ้าของ) |
| `POST /api/slot-upload` | รูป 1 ช่องของคอมการ์ด → `talents.compcard_slots` |
| `POST /api/single-photo` | รูปหลักรูปเดียว (Influencer / รอคอมการ์ด) |
| `POST /api/compcard-upload` | บันทึกคอมการ์ดที่ canvas วาด (แทนใบเดิม) |
| `POST /api/casting-upload` · `/api/casting-apply-photo` | รูปตอนส่งงาน / ตอนสมัคร casting |
| `POST /api/quick-talent` | **แอดมินเท่านั้น** — 1 คอมการ์ด = 1 ใบร่าง talent (`status='draft'`) พร้อมอัพรูป · ใช้โดย "เพิ่มด่วนจากคอมการ์ด" |
| `POST /api/inbox-upload` | batch upload เข้า photo inbox |
| `POST /api/project-cover-upload` | รูปปกประกาศงาน (1200×630) |
| `GET /api/talent-photos-zip` | **แอดมินเท่านั้น** — ดาวน์โหลดรูปทั้งหมดเป็น ZIP |

---

## 4. ตาราง Supabase ที่โค้ดเรียกจริง

| ตาราง | ใช้ทำอะไร | ไฟล์หลักที่เรียก |
|---|---|---|
| **talents** | โปรไฟล์นักแสดง/อินฟลูฯ (แกนกลางของระบบ · `status`: active/pending/rejected/**draft**) | `actions/talents.ts`, `actions/casting-apply.ts`, `actions/projects.ts`, `actions/shoots.ts`, `actions/photos.ts`, `actions/submission.ts`, `actions/photo-inbox.ts`, `api/line/verify`, `api/upload`, `api/slot-upload`, `api/single-photo`, `api/compcard-upload`, `api/talent-photos-zip`, `api/booking/*`, `lib/public-talents.ts` |
| **talent_photos** | รูปทุกชนิด (`kind`: gallery / compcard / casting) | `actions/photos.ts`, `actions/talents.ts`, `actions/projects.ts`, `actions/casting-apply.ts`, `actions/photo-inbox.ts`, `api/upload`, `api/slot-upload`, `api/single-photo`, `api/compcard-upload`, `api/casting-upload`, `api/talent-photos-zip`, `app/(liff)/apply/edit/page.tsx`, `lib/public-talents.ts` |
| **projects** | งาน/โปรเจกต์ + ประกาศ casting | `actions/projects.ts`, `actions/casting-apply.ts`, `lib/casting.ts` |
| **project_talents** | talent ที่อยู่ในงาน (การ์ดเสนอลูกค้า, สถานะตอบรับ, ผลงานที่ส่ง) | `actions/projects.ts`, `actions/job-notify.ts`, `actions/job-response.ts`, `actions/submission.ts`, `actions/client-selection.ts`, `actions/talents.ts`, `api/line/webhook`, `api/casting-upload`, `app/job/[token]`, `app/submit/[token]` |
| **campaign_work** | งาน Influencer รายคน: ค่าตัว, ราคาลูกค้า, กำหนดส่ง, ดราฟต์, ปิดยอด (หลังบ้านเท่านั้น) | `actions/campaign.ts`, `lib/campaign-data.ts` |
| **campaign_forms** / **campaign_guests** | ลิงก์ส่งงานของคนนอกระบบ (`/work/[token]`) และงานที่ส่งเข้ามา | `actions/guests.ts`, `lib/guests.ts` |
| **post_stats** | ยอดของแต่ละโพสต์ วันละแถว (กราฟรายวัน) | `lib/campaign-data.ts` |
| **project_roles** | Role ที่เปิดรับในงาน | `actions/projects.ts`, `actions/casting-apply.ts`, `lib/casting.ts` |
| **project_applications** | ใบสมัคร casting (pending/approved/rejected) | `actions/casting-apply.ts`, `actions/projects.ts` |
| **project_links** | ลิงก์ proposal ของลูกค้า (token, T&C, วันหมดอายุ, `role_ids` = โชว์เฉพาะบทที่เลือก) | `actions/project-links.ts`, `actions/public-link.ts`, `actions/client-selection.ts`, `lib/public-link.ts` |
| **shoot_days** | รอบวันถ่ายโปรไฟล์ + เปิด/ปิดสล็อตรายชั่วโมง | `actions/shoots.ts`, `api/booking`, `lib/booking.ts` |
| **shoot_bookings** | การจองคิวถ่าย + สลิป + เช็คอินหน้างาน (`status`: pending/approved/rejected/**postponed**) · `rescheduled_from_*` = ย้ายมาจากรอบที่ขอเลื่อน · `line_confirm_sent_at`/`line_ack_at` = ส่ง LINE ยืนยัน/ลูกค้ากดรับทราบ | `actions/shoots.ts`, `actions/talents.ts`, `api/booking`, `api/line/webhook`, `lib/booking.ts` |
| **consents** | ประวัติความยินยอม (`source`: apply/booking/admin · เพิ่มอย่างเดียว ไม่แก้ของเก่า · `public_web` null = ไม่ได้ถาม) · ค่าที่หน้าเว็บใช้จริงคือ `talents.public_consent` | `lib/consent-record.ts`, `actions/shoots.ts`, `components/admin/ConsentBox.tsx`, `app/(liff)/apply/edit/page.tsx` |
| **photo_inbox** | รูป batch ที่ยังไม่จับคู่กับ talent | `actions/photo-inbox.ts`, `api/inbox-upload` |

**RPC**: `book_shoot_slot` — จองคิวแบบ atomic (advisory lock กันจองชน) → เรียกจาก `api/booking` และ `actions/shoots.ts`
· `reschedule_booking` (029) — ย้ายใบจองที่ `postponed` ไปวันใหม่ ใช้ล็อกเดียวกัน · ลงรอบ draft ได้ · ไม่สนสวิตช์ปิดหน้าเว็บ แต่เคารพจำนวนที่นั่งเสมอ
**Storage buckets**: `talent-photos` (สาธารณะผ่าน proxy) · `booking-slips` (**ส่วนตัว** — ดูผ่าน signed URL เท่านั้น)
**Migrations**: `supabase/migrations/` (ล่าสุด `034_campaign_guests.sql`) — schema แก้ที่นี่ ไม่มี ORM migrate
· ที่เพิ่มมาหลัง 019: `020` ส่ง proposal ให้ลูกค้าแล้ว · `021` โน้ตภายในของงาน ·
`022` ข้อมูลเพิ่มเติม · `023` ชื่อเล่นไทยในฟอร์มจอง · `024` ลิงก์ผลงาน influencer ·
`025` สถานะจอง **postponed** (เลื่อนรอบ — คืนที่นั่ง แก้ทั้ง CHECK และ RPC `book_shoot_slot`) ·
`026` สถานะ talent **draft** (ใบร่างจากคอมการ์ด) · `027` `project_links.role_ids` (ลิงก์เฉพาะบท) ·
`028` `projects.client_select_notified_at` (กันแจ้ง LINE ซ้ำตอนลูกค้ากดเลือก) ·
`029` ย้ายคนเลื่อนรอบ (`rescheduled_from_date/hour/at` + RPC `reschedule_booking`) — **เก็บเป็นวันที่ธรรมดา
ห้ามเพิ่ม FK ตัวที่ 2 ไป `shoot_days`** ไม่งั้น `shoot_day:shoot_days(...)` ทั้งระบบพัง (ambiguous) ·
`030` ปุ่มรับทราบใน LINE (`line_confirm_sent_at`, `line_ack_at`) ·
`031` ตาราง `consents` + `talents.public_consent` · `032` ความยินยอมจากหน้าจองถ่าย (`consents.booking_id`) · `033` ตาราง `campaign_work` + `post_stats` · `034` ตาราง `campaign_forms` + `campaign_guests`
**ไฟล์รูปคงที่**: `public/` — `gamdang-logo.png` (โลโก้บนคอมการ์ด), `gamdang-modeling.png`, `gamdang-influencer.png`, `promptpay-gamdang.jpg` (QR จ่ายเงินค่าถ่าย)

---

## 5. ไฟล์ core — แก้ต้องระวังมาก ⚠️

| ไฟล์ | ทำไมห้ามแตะมั่ว |
|---|---|
| `lib/supabase/server.ts` | client ที่ถือ **service-role key** — ถ้าหลุดไปฝั่ง browser = ข้อมูลทั้งระบบเปิดโล่ง (ต้องเป็น server-only เสมอ) |
| `lib/supabase/auth-server.ts` | เซสชันแอดมิน + `isAdminAuthed()` ที่ทุก API ใช้ตัดสินสิทธิ์ |
| `app/admin/(protected)/layout.tsx` | **ประตูเดียว**ที่กันหน้าแอดมินทั้งหมด (ไม่มี middleware) — พังเมื่อไหร่ = หลังบ้านเปิดสาธารณะ |
| `components/report/CampaignCharts.tsx` | กราฟใน Report — **SVG ล้วน ห้ามเปลี่ยนเป็นไลบรารีกราฟ** (canvas พิมพ์ PDF แล้วหาย) · ทุกสีพื้นต้องมี `printColorAdjust: "exact"` |
| `components/report/CastingReportView.tsx` | เนื้อ Casting Report ใช้ร่วมกันทั้งหน้าแอดมินและลิงก์ลูกค้า `/r/[token]` · **ขนาดรูปในนี้คุมการแบ่งหน้า PDF** การ์ดต้องสูงไม่เกิน ~210mm ไม่งั้นเกิดหน้าว่าง |
| `app/manifest.ts` + `app/apple-icon.png` + `app/admin/layout.tsx` | ไอคอน/ชื่อตอนกด "เพิ่มไปยังหน้าจอโฮม" · **ห้ามใส่ `start_url` ใน manifest** — จะบังคับให้เปิดหน้าแรกเสมอ แม้ผู้ใช้บันทึกหน้า `/admin` ไว้ (เคยพลาดมาแล้ว 2026-09-18 แก้ 2026-09-19) · ไอคอนต้องมีพื้นทึบ iOS ไม่รองรับพื้นโปร่งใส · `app/admin/layout.tsx` มีไว้ตั้งชื่อ "GAMDANG Admin" ให้ไอคอนหลังบ้านแยกจากเว็บสาธารณะ |
| `app/photo/[...path]/route.ts` | ส่งรูปทั้งเว็บ (แปลงเป็น JPEG ให้ LINE เปิดได้) · **ห้ามเปลี่ยนเป็น redirect ไปโดเมน Supabase** — `CompcardGenerator` วาดรูปจากที่นี่ลง canvas ถ้าต่างโดเมน canvas taint ปุ่มสร้างคอมการ์ดพัง · รูปย่อ `?w=320` เก็บถาวรที่ `_cache/w320/…` ใน storage (ลด CPU ของ Vercel) · **ไม่เก็บขนาดเต็ม** เพราะ +662 MB เกิน 1 GB ของ Supabase ฟรี |
| `lib/constants.ts` → `BOOKING_FREED_STATUSES` | สถานะจองที่ "ไม่ถือที่นั่ง" (rejected/postponed) · **DB ก็ใช้กติกาเดียวกันใน `book_shoot_slot`** แก้ที่เดียวไม่พอ ต้องแก้คู่กันเสมอ ไม่งั้นที่นั่งค้างจนคนอื่นจองไม่ได้ |
| `actions/projects.ts` → `getProjectTalents(id, onlyRoleIds?)` | จุดเดียวที่ทุกหน้าฝั่งลูกค้าดึงรายชื่อ (`/p`, `/r`, print PDF, report หลังบ้าน) · ตัวเลขทั้งหมด (จำนวน Talent, ที่ลูกค้าเลือก, การแบ่งหน้า A4) คำนวณจาก array นี้ → **กรองที่นี่ที่เดียว ทุกหน้าถูกตาม** |
| `components/admin/DragOrderList.tsx` | ลากวางจัดลำดับ · **ห้ามเก็บ node ไว้ใน state** (เก็บได้แค่ลำดับ id) ไม่งั้นปุ่มในการ์ดกดแล้วหน้าจอไม่อัปเดต |
| `lib/auth/upload-guard.ts` | ยามของ API อัพรูปทั้ง 5 ตัว — แอดมิน/เจ้าของเท่านั้น · **ห้ามกลับไปเขียนแบบ `if (session && ...)`** เพราะจะกลายเป็น "ไม่มี session = ผ่าน" (ช่องโหว่ที่ปิดไป 2026-08-20) |
| `lib/auth/talent-session.ts` | ออก/ตรวจ JWT ของ talent + token ของ `/job` `/submit` `?link=` — แก้ผิด = ลิงก์เก่าใช้ไม่ได้ทั้งหมด หรือคนอื่นเข้าโปรไฟล์ข้ามบัญชีได้ |
| `app/api/line/verify/route.ts` | ทางเข้าเดียวของ talent — เคยพังทั้งระบบมาแล้ว (ดู GOTCHA เรื่อง LIFF scope / `liff.logout()` ใน PROGRESS.md) |
| `app/api/line/webhook*.ts` (3 ไฟล์) | รับ webhook จาก LINE — **ต้องตรวจ `x-line-signature` เสมอ** ห้ามถอดออก |
| `app/api/booking/route.ts` + `supabase/migrations/007_booking.sql` (`book_shoot_slot`) | **เกี่ยวกับเงิน** — จองคิว/รับสลิป · logic กันจองเกิน-จองชนอยู่ใน RPC ห้ามข้ามไป insert ตรงๆ |
| `actions/shoots.ts` | ตรวจสลิป/อนุมัติ/ย้ายรอบ/คืนที่นั่ง + ส่ง LINE ยืนยันลูกค้า · **ส่งยืนยันทุกทางต้องผ่าน `sendBookingConfirmedLine()`** ตัวเดียว (ได้ปุ่มรับทราบ + บันทึกเวลาส่ง) · คิวไม่มี `line_user_id` → ใช้ `talents.line_user_id` แทน แล้วจดกลับที่คิว · ส่งไม่ออกทุกกรณี (no-line/blocked/quota/failed) ต้องขึ้นกรอบเตือนแอดมิน |
| `components/booking/OpenInLineApp.tsx` | พาคนที่กดลิงก์หน้าจองในแชท LINE เข้า LIFF · **กันลูป 3 ชั้น** (UA มี LIFF / URL มี `?liff=1` หรือ `liff.state` / ครั้งเดียวต่อแท็บ) ห้ามถอด — เด้งวนเมื่อไหร่หน้าจองใช้ไม่ได้ |
| `lib/public-roster.ts` + `lib/public-roster-cache.ts` | แคชรายชื่อหน้า `/talents` · **ห้ามใส่ข้อมูลที่หน้านั้นไม่ได้โชว์** (เบอร์ อีเมล LINE ชื่อจริง วันเกิด ดาว) · เพิ่ม action/API ที่แก้ข้อมูลหรือรูปทาเลนต์ → **ต้องเรียก `refreshPublicRoster()`** ไม่งั้นหน้าเว็บค้างของเก่าถึง 10 นาที · เปลี่ยนรูปร่าง `RosterTalent` → ขยับเลข v ของคีย์แคช |
| `lib/consent.ts` | ข้อความยินยอม · **แก้ข้อความ = ต้องเปลี่ยน `CONSENT_VERSION`** เพราะ DB เก็บแค่เลขฉบับ · หน้าเว็บสาธารณะที่ดึงรายชื่อใหม่ **ต้องกรอง `.not("public_consent","is",false)`** ไม่งั้นคนที่ขอเอาออกจะโผล่ |
| `lib/casting.ts` | `isCastingClosed()` = ติ๊กปิดเอง **หรือ** เลยวันถ่าย · ห้ามเช็ค `casting_closed` ตรงๆ ในที่ที่ตัดสินว่ารับสมัครอยู่ไหม |
| `lib/booking-ack.ts` | ข้อความของปุ่ม "รับทราบค่ะ" + ตัวอ่าน `#ref` ที่ webhook ใช้ · **ห้ามจับแค่คำว่า "รับทราบ"** — ข้อความแจ้งงาน casting ก็ขอให้ตอบคำนี้ แยกไม่ออก |
| `lib/danger.ts` + `components/admin/DangerConfirmButton.tsx` | รหัสยืนยันชั้นที่ 2 ก่อน "ลบถาวร" ทุกจุด — ถอดออก = แอดมินเผลอลบข้อมูลจริงได้ |
| `lib/merge-talents.ts` | **ลบแถวใน `talents` = รูป/งาน/ใบสมัคร/ความยินยอมหายตาม (cascade)** และคิวจองหลุด (`talent_id` เป็น null) → โปรไฟล์ซ้ำต้องรวมผ่าน `mergeTalents()` ห้ามลบตรงๆ · เพิ่มตารางที่ชี้มาที่ `talents` = ต้องเพิ่มการย้ายที่นี่ด้วย |
| `lib/compcard.ts` | สเปคคอมการ์ด (ขนาด/กรอบ/สี/CTA) — แก้ที่นี่ที่เดียว ทุกใบเปลี่ยนตาม |
| `lib/datetime.ts` | ⚠️ **ต้องใช้แทน `toLocaleString/DateString/TimeString` เสมอ** — Vercel รันเป็น UTC เคยทำเวลาเพี้ยน 7 ชม. |
| `app/photo/[...path]/route.ts` | proxy รูปทั้งเว็บ (WebP→JPEG ให้ LINE webview เปิดได้) — พังคือรูปหายทั้งระบบ |

**GOTCHA สำคัญ** (รายละเอียดเต็มใน `PROGRESS.md`)
- ⚠️ **`sharp` ต้องปักหมุด binary ของ linux เอง** — `package.json` มี
  `optionalDependencies`: `@img/sharp-linux-x64` + `@img/sharp-libvips-linux-x64`
  และ `next.config.ts` มี `serverExternalPackages` + `outputFileTracingIncludes`
  **ห้ามลบทิ้ง** ลบเมื่อไหร่ = รูปพังทั้งเว็บ (เคยเกิดจริง 2026-08-19 นาน 6 ชม.)
- อัพไฟล์ขึ้น Supabase Storage ต้องห่อเป็น **Blob** ไม่ใช่ Node Buffer (บน Vercel ไฟล์จะเสีย)
- ⚠️ **PostgREST คืนสูงสุด 1,000 แถวต่อคำสั่งโดยไม่แจ้ง error** (พลาดมาแล้ว 3 รอบ) — `talents` และ
  `talent_photos` เกินแล้วทั้งคู่ ใช้ `fetchAll()` จาก `lib/supabase/fetch-all.ts` · และ `.in()` ที่ใส่ id หลายร้อยตัว = Bad Request
- ไฟล์ `"use server"` **export ได้เฉพาะ async function** (ค่าคงที่ต้องย้ายไป `lib/`)
- รูปทุก route เก็บที่ **ด้านยาว ≤1600px + WebP q80** — ห้ามเก็บไฟล์ต้นฉบับ

---

## 6. Hosting / โควตา — เรื่องที่ทำเว็บล่มได้โดยไม่ต้องแก้โค้ดผิด

> อัปเดต 2026-09-18 · ตัวเลขเปลี่ยนได้ ดูของจริงที่ dashboard เสมอ

| | สถานะ | ต้องระวัง |
|---|---|---|
| **Vercel** | ทีม `gamdang` · **Pro** (อัปจาก Hobby 2026-09-17 ตอน Fluid Active CPU 4h37m/4h) | Hobby เกินโควตา = **รอครบ 30 วัน** ถึงใช้ได้อีก (ไม่ใช่รีเซ็ตต้นเดือน) · Hobby ห้ามใช้เชิงพาณิชย์ · **Spend Management** ถ้าเปิด "Pause production" ไว้ เว็บจะหยุดเองเมื่อถึงวงเงิน และ **ไม่ resume เอง** |
| **Supabase** | โปรเจกต์ `gamdang-agency` (Singapore) · **Free** · DB nano | **ไม่มี backup เลย** — ข้อมูลหาย = หายถาวร · Storage **1 GB** ใช้ไป ~470 MB แล้วและโตทุกวันจากคนสมัคร → **ห้ามเก็บสำเนารูปขนาดเต็ม** (จะ +662 MB) |

**`vercel.json` → `regions: ["sin1"]`**: function รันที่ Singapore ติดกับ DB (ย้ายจาก iad1 2026-12-24)
ห้ามลบ — หน้าเว็บจะกลับไปช้า 2–5 เท่า

**`vercel.json` → `ignoreCommand`**: ข้าม deploy ถ้า commit ตั้งแต่ deploy ล่าสุด
แก้แค่ไฟล์ `.md` · ทุก deploy ล้าง CDN cache → รูปถูกแปลงใหม่หมด เปลือง CPU
· เทียบกับ `VERCEL_GIT_PREVIOUS_SHA` **ไม่ใช่ `HEAD^`** (push โค้ด+doc รวดเดียว
จะข้ามผิด โค้ดไม่ขึ้นเว็บ) · ทุกกรณีที่ไม่ชัวร์ = deploy · **ห้ามถอด `|| exit 1`** (รหัสอื่นนอกจาก 0/1
ทำให้ deploy ล้ม เช่นมีเกิน 10 commit ตั้งแต่ deploy ล่าสุด) · **ควรรวมงานแล้ว
deploy ทีเดียว** แทน deploy ทุกการแก้เล็กๆ

---

## 7. Environment variables (ชื่อเท่านั้น — ไม่มีค่าจริงในไฟล์นี้)

ตั้งที่ **Vercel → Settings → Environment Variables** และ `.env.local` (ซึ่ง gitignore ไว้)

### Supabase
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` — service role, **server-only**

### LINE — เข้าสู่ระบบ / LIFF
- `LINE_CHANNEL_ID` — ใช้ verify id/access token
- `LINE_SESSION_SECRET` — เซ็น JWT เซสชัน talent
- `NEXT_PUBLIC_LIFF_ID` — LIFF สมัคร/โปรไฟล์ (endpoint `/apply`)
- `NEXT_PUBLIC_BOOKING_LIFF_ID` — LIFF จองถ่าย (endpoint `/booking`)
- ⚠️ Endpoint จริงของ LIFF ทั้ง 2 ตัวคือ `https://app.gamdangagency.com/apply` และ `/booking` (ตรวจผ่าน LIFF API 2026-11-12)
  — หน้า LINE Developers อาจโชว์แค่โดเมน **ห้ามเปลี่ยนเป็นหน้าแรก** (หน้าแรกไม่ได้โหลด LIFF ลิงก์ใน Rich Menu/ข้อความจะไม่ล็อกอิน)
  · ลิงก์ `liff.line.me/<id>` ไม่ผูกกับเวอร์ชัน SDK — อัปเดต SDK แล้ว Rich Menu ไม่ต้องแก้

### LINE — OA หลัก (คุยกับ talent)
- `LINE_MESSAGING_ACCESS_TOKEN`
- `LINE_MESSAGING_CHANNEL_SECRET`

### LINE — OA แจ้งเตือนแอดมิน (`gamdangprofile`, โควตาแยก)
- `NOTIFY_LINE_ACCESS_TOKEN`
- `NOTIFY_LINE_CHANNEL_SECRET`
- `ADMIN_LINE_NOTIFY_ID` — group id ที่รับแจ้งเตือน
- `ADMIN_LINE_USER_ID` — fallback ถ้าไม่ได้ตั้ง group

### LINE — OA งาน Casting (`Gamdang Casting`, โควตาแยก)
- `CASTING_LINE_ACCESS_TOKEN`
- `CASTING_LINE_CHANNEL_SECRET`
- `CASTING_LINE_GROUP_ID`

### ดึงยอดวิว YouTube (Engagement ของงาน Influencer)
- `YOUTUBE_API_KEY` — YouTube Data API v3 · ใช้ดึงวิว/ไลก์/คอมเมนต์ของคลิปที่ influencer
  ส่งงาน (`lib/youtube-stats.ts`) · **ไม่ตั้งก็ใช้ระบบได้** แค่ต้องกรอกตัวเลขเอง
  · โควตาฟรี 10,000 หน่วย/วัน (1 คลิป = 1 หน่วย) · จำกัดสิทธิ์ไว้เฉพาะ YouTube Data API v3
  · IG/TikTok/Facebook ดึงแบบนี้ไม่ได้ ต้องให้ influencer แต่ละคน OAuth เข้ามา

### เว็บ / ความปลอดภัย
- `NEXT_PUBLIC_SITE_URL` — โดเมนแอป (ลิงก์แชร์/OG/token ทั้งหมดอิงตัวนี้)
- `NEXT_PUBLIC_MAIN_SITE_URL` — เว็บหลัก WordPress (ปุ่ม "กลับหน้าหลัก")
- `ADMIN_DANGER_CODE` — รหัสยืนยันก่อน "ลบถาวร"
- `NODE_ENV` — ตั้งโดย Next.js เอง

> ⚠️ `NEXT_PUBLIC_*` ถูกฝังลงไฟล์ที่ browser โหลดได้ → **ห้ามใส่ความลับใน prefix นี้**
> และค่าเหล่านี้ถูก bake ตอน build → แก้แล้วต้อง **redeploy**
