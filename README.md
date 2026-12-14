# ServicePulse — ระบบประเมินบริการรายสาขา

เว็บแอปภาษาไทยสำหรับรับคะแนนความพึงพอใจ แยกตามสาขาผ่านลิงก์เฉพาะสาขา พร้อม Dashboard รายสัปดาห์/รายเดือน ระบบจัดการหัวข้อ คะแนนและสาขา ใช้ **Vercel (เว็บ + API proxy)**, **Google Apps Script (backend)** และ **Google Sheets (ฐานข้อมูล)**

## ความสามารถ

- แบบประเมินลูกค้าเปิดจาก URL `https://โดเมนของคุณ/?branch=รหัสสาขา` แต่ละ URL ผูกกับสาขาโดยตรง
- ให้ดาวรายหัวข้อ คะแนนสูงสุดต่อหัวข้อเลือก 3, 4, 5 หรือ 10 ได้ และเพิ่ม/แก้ไข/ปิดหัวข้อได้
- เพิ่ม/แก้ไข/ปิด/ลบสาขา คัดลอกลิงก์เฉพาะสาขา และเปิดแบบประเมินเพื่อตรวจสอบ
- Dashboard ตัวชี้วัดรวม ตารางเปรียบเทียบสาขา และคะแนนแยกหัวข้อ เลือก 7 วัน หรือ 30 วัน และกรองสาขา
- รายการคำตอบและความคิดเห็น พร้อมส่งออก CSV
- Google Apps Script ตรวจสอบสาขาที่ active และคะแนนฝั่ง server ก่อนจัดเก็บ
- Apps Script URL และ admin token ไม่ถูกส่งไปยัง browser: Vercel API ทำหน้าที่ proxy

> **ตัวอย่าง UI:** เมื่อยังไม่ตั้ง `GAS_WEB_APP_URL` จะเปิดด้วยข้อมูลตัวอย่างเพื่อสำรวจหน้าจอ การส่ง/การบันทึกจริงจะทำงานเมื่อเชื่อมต่อ Apps Script แล้ว

## 1. สร้าง Google Sheet และ Deploy Apps Script

1. เข้า [script.google.com](https://script.google.com/) แล้วสร้างโปรเจกต์ Apps Script ใหม่
2. วางไฟล์ `apps-script/Code.gs` ลงใน `Code.gs` และบันทึก
3. ใน Apps Script เลือกฟังก์ชัน `setup` แล้วกด **Run** หนึ่งครั้ง จากนั้นอนุญาตสิทธิ์เข้าถึง Google Sheets แอปจะสร้าง Spreadsheet และแท็บ `Settings`, `Feedback` ให้อัตโนมัติ ดู URL ชีตได้ที่ Execution log
4. เปิด **Project Settings → Script properties → Add script property** แล้วตั้ง:
   - `ADMIN_TOKEN` = สุ่ม secret ยาวอย่างน้อย 32 ตัวอักษร (เก็บเป็นความลับ)
   - `SPREADSHEET_ID` ถูกสร้างให้โดย `setup()` อัตโนมัติ อย่าเปลี่ยน หากต้องการเปลี่ยนฐานข้อมูล ให้แก้ property นี้อย่างระมัดระวัง
5. เลือก **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone** (แบบประเมินต้องเปิดรับจากลูกค้าโดยไม่ล็อกอิน)
   - Deploy และคัดลอก URL ที่ลงท้าย `/exec`
6. เมื่อแก้ Code.gs ภายหลัง ให้ **Deploy → Manage deployments → Edit → New version → Deploy** เพื่ออัปเดต Web App

## 2. Deploy เว็บและ API บน Vercel

1. นำโฟลเดอร์นี้ขึ้น GitHub repository ที่เป็นส่วนตัวหรือ public ตามนโยบายองค์กร แล้วสร้างโปรเจกต์บน [Vercel](https://vercel.com/) โดย import repository นี้
2. ตั้งค่า **Environment Variable** ใน Vercel Project Settings:
   - Name: `GAS_WEB_APP_URL`
   - Value: URL Web App Apps Script ที่ลงท้าย `/exec`
   เลือก Production (และ Preview ตามต้องการ) แล้ว Redeploy
3. ใช้ Build Command `npm run build` และ Output Directory `dist` (ระบุไว้ใน `vercel.json` แล้ว)
4. เปิด URL ที่ได้จาก Vercel; ทดสอบส่งคำตอบหนึ่งครั้งและตรวจแท็บ `Feedback` ใน Google Sheets
5. เข้าเมนู **ลิงก์สาขา** เพื่อคัดลอก URL ของแต่ละสาขา นำไปสร้าง QR Code/พิมพ์ติดจุดบริการ

## 3. เปิดโหมดผู้ดูแล

ในหน้า **ตั้งค่าแบบประเมิน** กดบันทึก แล้วกรอกค่า `ADMIN_TOKEN` เดียวกับที่บันทึกใน Apps Script Script Properties โทเค็นจะถูกเก็บเฉพาะใน session ของ browser ที่ใช้อยู่เพื่อเรียกผ่าน proxy จากนั้นผู้ดูแลจึงบันทึกสาขาและแบบประเมินลง Google Sheets ได้ ห้ามใส่ `ADMIN_TOKEN` ใน source code หรือ Environment Variable แบบ `VITE_*` ซึ่งจะเปิดเผยในหน้าเว็บ

## โครงสร้างข้อมูล Google Sheets

- `Settings`: JSON config ในเซลล์ `B2` มีรายการสาขา, หัวข้อประเมิน และข้อความขอบคุณ
- `Feedback`: `createdAt`, `branchId`, `scoresJson`, `scoreIdsJson`, `comment`, `userAgent`
- เก็บคะแนนเป็น snapshot พร้อม ID ของหัวข้อในแต่ละคำตอบ เพื่อคำนวณข้อมูลเก่าย้อนหลังได้แม้แก้ชื่อหัวข้อภายหลัง

## ข้อควรทราบก่อนใช้งานจริง

- Dashboard นิยาม **รายสัปดาห์ = 7 วันล่าสุด** และ **รายเดือน = เดือนปฏิทินที่เลือก** โดยใช้เวลาที่ Apps Script บันทึก; timezone ของ Apps Script แนะนำ `Asia/Bangkok`
- แบบประเมินสาธารณะไม่ต้องล็อกอิน จึงควรหลีกเลี่ยงการถามข้อมูลส่วนบุคคลที่ไม่จำเป็น และระบุประกาศความเป็นส่วนตัวขององค์กรตามนโยบายที่เกี่ยวข้อง
- Google Sheets เหมาะกับปริมาณเริ่มต้น/ปานกลาง หากปริมาณคำตอบสูงควรพิจารณา database ที่รองรับ concurrency และ rate limiting เพิ่มเติม
- แนะนำจำกัดผู้มีสิทธิ์เข้าถึง Apps Script project และ Spreadsheet เฉพาะผู้ดูแลที่จำเป็น
- ข้อมูลตัวอย่างใน browser จะไม่ถูกเขียนลง Sheet และจะแสดงป้าย “โหมดตัวอย่าง” จนกว่าจะโหลด config จาก backend สำเร็จ

## พัฒนาในเครื่อง

ต้องใช้ Node.js 20+; เริ่มด้วย `npm install` แล้ว `npm run dev` เปิด URL ที่ Vite แสดง การ build ตรวจสอบใช้ `npm run build` ทั้ง local serverless API บน Vercel จะต้องมี `GAS_WEB_APP_URL` จึงเรียก backend จริงได้


## รายงานรายเดือนและส่งออก Excel/CSV

เลือก **รายเดือน** ใน Dashboard เพื่อดูข้อมูลของเดือนปฏิทิน (เช่น 1–31 ธันวาคม) ใช้ปุ่มลูกศรซ้าย/ขวาเพื่อเลือกเดือนก่อนหน้า/กลับมาเดือนล่าสุด จากนั้นกด **ส่งออกรายงาน CSV** ไฟล์จะตั้งชื่อ `service-ratings-YYYY-MM.csv` และมี BOM UTF-8 เพื่อให้ Excel เปิดภาษาไทยได้ถูกต้อง โดยมีวันเวลา สาขา คะแนนรายหัวข้อ และความคิดเห็น หากต้องการไฟล์ `.xlsx` โดยตรงสามารถเปิด CSV ด้วย Excel แล้วเลือก **Save As → Excel Workbook (.xlsx)** ได้

CSV จะส่งออกตามช่วงวันที่และสาขาที่เลือกบน Dashboard ขณะนั้น ไม่ใช่ทุกแถวในชีตโดยไม่กรอง

## จำกัดสิทธิ์หน้า Dashboard

โค้ดปัจจุบันล็อกทุกหน้าหลังบ้าน (Dashboard, รายการคำตอบ, จัดการสาขา และตั้งค่า) ด้วย `ADMIN_TOKEN`:

1. สร้างรหัสสุ่มยาวอย่างน้อย 32 ตัวอักษร แล้วบันทึกใน Apps Script **Project Settings → Script properties → `ADMIN_TOKEN`**
2. Deploy Apps Script เวอร์ชันใหม่หลังใช้โค้ดล่าสุด (`Manage deployments → Edit → New version → Deploy`)
3. ผู้ดูแลเปิดเว็บ กรอก token ที่หน้าเข้าสู่ระบบ; token อยู่ใน `sessionStorage` ของ browser session และถูกส่งผ่าน Vercel API ไปตรวจบน Apps Script
4. ปุ่ม **ออกจากระบบ** ล้าง token จาก session browser

endpoint `public` สำหรับแบบประเมินส่งคืนเฉพาะ config; คะแนนและความคิดเห็นถูกส่งคืนผ่าน `admin` หลังตรวจ token เท่านั้น อย่าเปิดเผย token หรือแชร์หน้าต่าง session ผู้ดูแล หาก token รั่ว ให้เปลี่ยนค่า Script Property และ Deploy เวอร์ชันใหม่ทันที

**ข้อจำกัด:** token เดียวเป็นการคุมสิทธิ์แบบ shared password ไม่มีรายชื่อผู้ใช้/บทบาท/บันทึกการเข้าระบบ และไม่ได้ทำ rate-limit การลองรหัส ระบบนี้เหมาะสำหรับกลุ่มผู้ดูแลขนาดเล็ก หากต้องการมาตรฐานองค์กร แนะนำเพิ่ม Google OAuth/SSO หรือ Vercel middleware ที่ยืนยันอีเมลผู้ใช้ก่อนเข้าหน้า `/admin` พร้อมจำกัด allowlist และเพิ่ม rate limiting โดยคง Apps Script token ไว้เฉพาะฝั่ง server ไม่ควรใช้เพียงการซ่อนปุ่มหรือหน้าเว็บ เพราะไม่ป้องกันการเรียก API โดยตรง

## สร้างและกำหนดลิงก์แยกสาขา

1. ผู้ดูแลเข้าสู่ระบบหลังบ้าน แล้วเปิดเมนู **ลิงก์สาขา**
2. กด **เพิ่มสาขา**; กรอกชื่อและจังหวัด/สถานที่ แล้วกด **บันทึกการเปลี่ยนแปลง** เพื่อบันทึก config ลงชีต `Settings`
3. ระบบสร้าง branch ID เฉพาะให้สาขาโดยอัตโนมัติ และประกอบ URL จากโดเมนปัจจุบันในรูป `https://โดเมน/?branch=branch-id`
4. ใช้ **ทดสอบลิงก์** เพื่อตรวจว่าชื่อสาขาบนหน้าแบบประเมินถูกต้อง แล้วกด **คัดลอก** เพื่อนำ URL ไปสร้าง QR code หรือส่งให้สาขา
5. เมื่อต้องการหยุดรับคะแนน ให้ตั้ง `active: false` ผ่านการปิดใช้งานใน config (หรือเพิ่มตัวควบคุมสถานะในหน้าจัดการตาม workflow องค์กร); API ปฏิเสธการส่งคะแนนของสาขาที่ไม่ active

สร้าง/แก้ชื่อสาขาได้โดยผู้ดูแลและบันทึกทุกครั้ง ลิงก์เดิมยังอิง `branch ID` เดิมแม้เปลี่ยนชื่อ หลีกเลี่ยงการลบสาขาที่มีประวัติคะแนน หากต้องการรักษาการอ้างอิงย้อนหลังให้ปิดใช้งานแทน
