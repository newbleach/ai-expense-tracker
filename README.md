# Expense Tracker — Next.js + Supabase + Vercel

เว็บบันทึกรายรับรายจ่ายภาษาไทย รองรับมือถือ ใช้ Supabase PostgreSQL เป็นฐานข้อมูล และ deploy ได้บน Vercel

## ความสามารถ

- สมัครสมาชิก / เข้าสู่ระบบด้วยอีเมลและรหัสผ่านผ่าน Supabase Auth
- แยกข้อมูลตามบัญชีผู้ใช้ด้วย PostgreSQL Row Level Security (RLS)
- เพิ่มรายการรายรับและรายจ่าย พร้อมหมวดหมู่และวันที่
- คำนวณรายรับรวม รายจ่ายรวม และยอดคงเหลือจากข้อมูลในฐานข้อมูล
- ลบรายการที่บันทึกผิด
- ส่งออกข้อมูลทั้งหมดที่โหลดจากฐานข้อมูลเป็น CSV (UTF-8 BOM เปิดด้วย Excel และโปรแกรมตารางคำนวณได้)
- เพิ่มข้อมูลตัวอย่าง 5 รายการสำหรับลองใช้งาน (ผู้ใช้กดเพิ่มเอง)
- Responsive layout สำหรับ Desktop, Tablet และ Mobile

## Tech stack

- Next.js 16.5.0 (App Router)
- React 19.3.1
- Supabase JS 2.120.0
- Supabase Auth + PostgreSQL + Row Level Security
- Deploy target: Vercel

ต้องใช้ Node.js 20.9 ขึ้นไป (แนะนำ Node.js 22 LTS หรือใหม่กว่า)

---

## 1. สร้าง Supabase project

1. เปิด https://supabase.com/dashboard แล้วสร้าง Project ใหม่
2. ตั้งชื่อโปรเจกต์และรหัสผ่านฐานข้อมูล เก็บรหัสผ่านไว้ในที่ปลอดภัย
3. เมื่อ Project พร้อมแล้ว ไปที่ **SQL Editor**
4. เปิดไฟล์ `supabase/schema.sql` ในโปรเจกต์นี้ คัดลอก SQL ทั้งหมดไปวาง แล้วกด **Run**
5. ไปที่ **Project Settings → API Keys** หรือหน้า Connect แล้วคัดลอก:
   - Project URL
   - Publishable key (`sb_publishable_...`)

> ใช้ Publishable key ฝั่ง Browser ได้ เพราะการเข้าถึงข้อมูลถูกควบคุมด้วย RLS และผู้ใช้ต้องเข้าสู่ระบบก่อน ห้ามใช้ `service_role` หรือ Secret key ในโค้ดฝั่ง Browser หรือในตัวแปรที่ขึ้นต้นด้วย `NEXT_PUBLIC_`

### ตั้งค่า Auth redirect URLs

ใน Supabase ไปที่ **Authentication → URL Configuration** แล้วตั้งค่า:

- Site URL: URL ของเว็บจริง เช่น `https://your-app.vercel.app`
- Redirect URLs เพิ่ม `http://localhost:3000/**` และ `https://your-app.vercel.app/**`

ถ้าใช้ Custom Domain ให้เพิ่ม URL ของโดเมนนั้นด้วย

ระบบอาจส่งอีเมลยืนยันตัวตนหลังสมัครสมาชิก ขึ้นอยู่กับการตั้งค่า Email provider ของ Supabase ผู้ใช้ต้องกดยืนยันก่อนเข้าสู่ระบบเมื่อเปิด Email Confirmation ไว้

---

## 2. รันบนเครื่อง (Local)

เปิด Terminal ในโฟลเดอร์โปรเจกต์:

```bash
npm install
cp .env.example .env.local
```

แก้ `.env.local` ให้เป็นค่าจริงจาก Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxx
```

จากนั้นรัน:

```bash
npm run dev
```

เปิด http://localhost:3000 แล้วสมัครสมาชิกเพื่อเริ่มใช้งาน

ตรวจสอบ production build ก่อน deploy ได้ด้วย:

```bash
npm run build
npm run start
```

---

## 3. Deploy บน Vercel

### วิธีแนะนำ: GitHub → Vercel

1. สร้าง Git repository แล้ว push โค้ดโปรเจกต์นี้ขึ้น GitHub
2. เข้า https://vercel.com/new แล้วเลือก Import Git Repository
3. เลือก repository นี้ (Framework จะตรวจพบเป็น Next.js โดยอัตโนมัติ)
4. ในหน้า Environment Variables เพิ่มค่าทั้งสองตัวนี้สำหรับ **Production**, **Preview** และ **Development** ตามที่ต้องการ:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. กด Deploy
6. เมื่อ Deploy เสร็จ คัดลอก Production URL ไปเพิ่มใน Supabase → Authentication → URL Configuration ตามหัวข้อก่อนหน้า

หลังแก้ Environment Variables ต้อง Redeploy เพื่อให้ Build ใหม่ได้รับค่าเหล่านั้น

### Deploy ผ่าน CLI

```bash
npm install
npm install -g vercel
vercel login
vercel link
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
vercel deploy
vercel deploy --prod
```

เมื่อ CLI ถาม Environment ให้เลือกตามที่ต้องการ (Production/Preview/Development) และใส่ค่าจริงจาก Supabase

---

## 4. วิธีใช้งาน

1. เปิดเว็บแล้วเลือกสมัครสมาชิก
2. ยืนยันอีเมลหากระบบร้องขอ แล้วเข้าสู่ระบบ
3. เลือกประเภทรายการ: รายรับ หรือ รายจ่าย
4. กรอกชื่อ หมวดหมู่ จำนวนเงิน และวันที่ จากนั้นกด **บันทึกรายการ**
5. Dashboard จะคำนวณยอดใหม่จากข้อมูลในฐานข้อมูล
6. กดไอคอนถังขยะเพื่อลบรายการ
7. กด **ส่งออก CSV** เพื่อดาวน์โหลดรายการทั้งหมดเป็นไฟล์ CSV ที่เปิดใน Excel ได้

สูตรคงเหลือ: `รายรับรวม - รายจ่ายรวม`

## 5. โครงสร้างโปรเจกต์

```text
expense-tracker-vercel/
├── app/
│   ├── globals.css       # UI และ Responsive styles
│   ├── layout.js         # Root layout + metadata
│   ├── page.js           # หน้าแรก
│   └── tracker.js        # Auth, CRUD, Summary, CSV export
├── lib/
│   └── supabase.js       # Supabase browser client
├── supabase/
│   └── schema.sql        # Table, index, grants, RLS policies
├── .env.example
├── .gitignore
├── next.config.mjs
├── package.json
└── README.md
```

## 6. ข้อควรทราบด้านความปลอดภัยและข้อมูล

- ข้อมูลธุรกรรมถูกแยกด้วย `user_id` และบังคับผ่าน RLS policy ที่ฐานข้อมูล ไม่ได้พึ่งการซ่อนข้อมูลด้วยหน้าเว็บอย่างเดียว
- Publishable key ไม่ใช่รหัสผ่านฐานข้อมูล แต่ RLS ต้องถูกตั้งค่าตาม SQL ที่ให้มาด้วย
- ห้ามเผยแพร่ Supabase Secret key หรือ `service_role` key
- CSV Export สร้างจากข้อมูลธุรกรรมที่ดึงจากบัญชีผู้ใช้ปัจจุบัน และทำเป็น UTF-8 BOM เพื่อให้ Excel อ่านภาษาไทยได้ดี
- ไม่มีการสร้างข้อมูลตัวอย่างอัตโนมัติ ผู้ใช้สามารถกดเพิ่มข้อมูลตัวอย่างได้เมื่อบัญชียังไม่มีรายการ
- หากต้องการข้อมูลจริงต่อเนื่อง อย่าลบ Supabase project หรือ table `transactions`
