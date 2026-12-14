# ServicePulse — ระบบประเมินบริการรายสาขา

เว็บแอปประเมินบริการและ Dashboard สำหรับผู้บริหาร ใช้ Google Sheet เป็นฐานข้อมูล, Apps Script เป็น backend และ Vercel สำหรับเว็บไซต์/API proxy

## โครงสร้างข้อมูลแบบตาราง

ระบบจัดเก็บแต่ละประเภทเป็นแท็บและคอลัมน์แยกกัน ไม่เก็บ configuration หรือคะแนนแบบ JSON ในตารางหลัก:

| ชีต | คอลัมน์ |
|---|---|
| `Branches` | `branchId`, `branchName`, `location`, `active` |
| `Criteria` | `criterionId`, `criterionName`, `description`, `maxScore`, `active` |
| `AppSettings` | `settingKey`, `settingValue` |
| `Responses` | `responseId`, `createdAt`, `branchId`, `comment` |
| `Ratings` | `responseId`, `criterionId`, `criterionName`, `score`, `maxScore`, `sequence` |
| `User` | `username`, `password`, `active`, `displayName`, `passwordHash`, `salt`, `deviceId` |

คำตอบหนึ่งรายการอยู่ใน `Responses` หนึ่งแถว และคะแนนแต่ละหัวข้อแยกเป็นแถวใน `Ratings` จึงกรอง/ทำ Pivot Table ใน Google Sheets หรือดาวน์โหลดเป็น Excel ได้สะดวก

## 1. ตั้งค่า Google Sheet และ Apps Script

1. เปิดหรือสร้าง Google Sheet เป้าหมาย แล้วเลือก **Extensions → Apps Script**
2. นำ `apps-script/Code.gs` ไปวางใน `Code.gs` แล้วบันทึก
3. เลือกฟังก์ชัน `setup` แล้วกด **Run** หนึ่งครั้งและอนุญาตสิทธิ์ ระบบสร้างแท็บตารางข้างต้นภายในชีตเดิม
4. หากมีข้อมูลจากเวอร์ชันเก่าที่เก็บ config/คะแนนเป็น JSON ใน `Settings`/`Feedback`, `setup()` จะพยายามย้ายข้อมูลเข้า `Branches`, `Criteria`, `AppSettings`, `Responses`, `Ratings` และเปลี่ยนชื่อชีตเก่าเป็น `Legacy_Settings_JSON`/`Legacy_Feedback_JSON` เพื่อเก็บสำรอง การย้ายทำครั้งเดียว อย่าลบชีต legacy จนกว่าจะตรวจข้อมูลใหม่เรียบร้อย
5. สำหรับการติดตั้งครั้งแรก ให้สร้างผู้ดูแลคนแรกในแท็บ `User`: A=username, B=password ชั่วคราว, C=TRUE, D=ชื่อแสดง, E/F/G เว้นว่าง แล้วรัน `setup()` เมื่อ Login สำเร็จระบบจะใส่ salted hash และ salt ใน E/F พร้อมล้างรหัสผ่านจาก B และผูกบัญชีกับ browser/device ID ใน G หลังจากมีบัญชีแรกแล้ว จัดการผู้ใช้เพิ่มเติมได้จากหน้าเว็บ
6. Deploy **Web app** โดย Execute as: **Me**, Who has access: **Anyone** (ลูกค้าต้องส่งคะแนนโดยไม่ login) แล้วคัดลอก URL ลงท้าย `/exec` เมื่อแก้สคริปต์ให้ Deploy เป็น New version

### เพิ่ม/เปลี่ยนผู้ใช้

- หลัง Login เปิดเมนู **จัดการผู้ใช้** เพื่อเพิ่ม แก้ไข/ปิดบัญชี เปลี่ยนรหัสผ่าน ปลดการผูกอุปกรณ์ หรือ ลบบัญชีได้จากเว็บ โดยไม่ต้องเข้า Google Sheet
- ระบบไม่แสดงรหัสผ่านเดิม เก็บเฉพาะ salted hash; รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร และ Username เปลี่ยนไม่ได้ (หากต้องการชื่อใหม่ ให้สร้างบัญชีใหม่แล้วลบบัญชีเดิม)
- ป้องกันการปิด/ลบบัญชีที่กำลัง Login และป้องกันการปิด/ลบผู้ดูแลที่ใช้งานได้คนสุดท้าย
- บัญชีผูกกับ browser/profile แรกที่ login สำเร็จ โดยค่า device ID เก็บในคอลัมน์ G; การใช้ browser profile อื่นหรือเคลียร์ข้อมูลเว็บไซต์อาจถูกมองเป็นอุปกรณ์ใหม่ หากต้องการย้ายเครื่อง ให้ล้างค่า G ของผู้ใช้นั้นในชีต `User` ก่อนให้ login บนอุปกรณ์ใหม่
- รหัสผ่านถูก hash แบบ salted SHA-256 วนซ้ำ 1,000 รอบ หลัง login ครั้งแรก; session หมดอายุไม่เกิน 6 ชั่วโมง

## 2. ข้อมูลตัวอย่าง

รัน `setup()` ให้เสร็จ แล้วเปิด/รีโหลดหน้า Google Sheet จะมีเมนู **ServicePulse** ให้เลือก **สร้างข้อมูลตัวอย่าง** ระบบเพิ่ม 90 คำตอบจำลองกระจายย้อนหลัง 6 เดือน ลงใน `Responses` และ `Ratings` โดยใช้ response ID ที่ขึ้นต้นด้วย `SAMPLE-` ข้อมูลจริงไม่ถูกลบหรือเขียนทับ

เลือก **ServicePulse → ล้างเฉพาะข้อมูลตัวอย่าง** เพื่อลบเฉพาะแถวที่ ID ขึ้นต้น `SAMPLE-` เท่านั้น สามารถเลือกฟังก์ชัน `seedSampleData` ใน Apps Script แล้ว Run ได้เช่นกัน; กรณีรันจาก Apps Script editor อาจต้องเปิดชีตแล้วรันเมนูเพื่อแสดงกล่องยืนยัน

## 3. Deploy บน Vercel

1. นำโปรเจกต์ขึ้น GitHub แล้ว Import repository ใน Vercel
2. ใช้ Build Command `npm run build`, Output Directory `dist`
3. ที่ Vercel **Project Settings → Environment Variables** เพิ่ม `GAS_WEB_APP_URL` เท่ากับ URL Apps Script `/exec` เลือก Production แล้ว Redeploy
4. ทดสอบลิงก์แบบประเมินและตรวจข้อมูลใน `Responses`/`Ratings`

## 4. Login, Dashboard, กราฟ และ Export

ผู้บริหารเปิด URL หลักโดยไม่ใส่ `?branch=...` แล้วเข้าสู่ระบบด้วย username/password ในแท็บ `User` ทุกหน้าหลังบ้านต้อง Login; ลูกค้าที่เข้าลิงก์สาขาจะเห็นเฉพาะหน้าให้คะแนน Endpoint สาธารณะส่งเฉพาะการตั้งค่าแบบประเมิน

Dashboard แสดงแนวโน้มคะแนนเฉลี่ย 8 สัปดาห์ หรือ 6 เดือนปฏิทิน และกรองทุกสาขาหรือสาขาเดียวได้ เลือก **ส่งออกรายงาน CSV** เพื่อดาวน์โหลดคำตอบตามช่วงเวลา/ตัวกรองปัจจุบัน ไฟล์เป็น UTF-8 มี BOM เปิดภาษาไทยใน Excel ได้ หากต้องการ `.xlsx` ให้เปิด CSV ใน Excel แล้ว Save As เป็น Excel Workbook

ระบบยังไม่มี rate limit การลองรหัสผ่าน; ควรใช้รหัสผ่านที่คาดเดายากและจำกัดผู้มีสิทธิ์แก้แท็บ `User`

## 5. ลิงก์แยกสาขา

ผู้ดูแลเข้าเมนู **ลิงก์สาขา → เพิ่มสาขา** กรอกชื่อ/สถานที่ แล้วบันทึก ลิงก์เฉพาะสาขาอยู่ในรูป `https://โดเมน/?branch=branchId` ใช้ปุ่มทดสอบและคัดลอกเพื่อนำไปทำ QR Code การเปลี่ยนชื่อไม่เปลี่ยน Branch ID เดิม ควรเก็บสาขาที่มีประวัติไว้

ตั้ง timezone ของ Apps Script เป็น `Asia/Bangkok` และจำกัดสิทธิ์ Spreadsheet ให้เฉพาะผู้เกี่ยวข้อง

## พัฒนาในเครื่อง

ใช้ Node.js 20+: `npm install`, `npm run dev`; ตรวจ production build ด้วย `npm run build`
