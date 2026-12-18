# Quick start — Voxa TTS

เว็บนี้ใช้ Google Cloud Text-to-Speech สร้างเสียงและ Vercel โฮสต์เว็บ/API จึง **ไม่ต้องมี GPU**.

## เตรียมบัญชี/บริการ

- บัญชี Google Cloud และ project ที่เปิด **Cloud Text-to-Speech API** พร้อมเปิด billing
- service account สำหรับแอป ให้ role **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`) แล้วสร้าง JSON key
- บัญชี GitHub และ Vercel

เสียงในแอป: Thai Standard-A และ Thai Neural2-C; English US Standard-C/D. Google จัด Neural2 เป็น Premium tier ซึ่งอาจมีอัตราค่าบริการต่างจาก Standard. ตรวจราคาและโควตาปัจจุบันก่อนใช้จริง

## Deploy

1. ส่งโค้ดขึ้น GitHub แล้วเลือก **Add New → Project** ใน Vercel เพื่อ Import repository.
2. ใช้ Root Directory ค่าเริ่มต้น/ราก repository, Framework Preset **Other**.
3. เพิ่ม environment variable ใน Vercel:
   - Name: `GOOGLE_TTS_SERVICE_ACCOUNT_JSON`
   - Value: วาง JSON key แบบบรรทัดเดียวจาก Google Cloud
   - เลือก Production (และ Preview หากต้องการ)
4. Deploy. หากเพิ่ม/แก้ค่า environment ภายหลัง ให้ Redeploy.
5. ทดสอบพิมพ์ข้อความ เลือกภาษาพูดกับเสียง แล้วกดสร้างเสียงและทดลองเล่น/ดาวน์โหลด WAV.

วิธีย่อไฟล์ key เป็นบรรทัดเดียวอยู่ใน [คู่มือ Deploy แบบละเอียด](DEPLOYMENT_CHECKLIST.md). อย่า commit หรือส่ง service-account JSON ไป GitHub/แชต และห้ามฝังใน JavaScript ฝั่ง browser.

## ทดสอบในเครื่อง

ติดตั้ง Node.js 18+, สร้าง `.env.local` จาก `.env.example`, วาง JSON แบบบรรทัดเดียวหลัง `GOOGLE_TTS_SERVICE_ACCOUNT_JSON=` แล้วรัน `npm install` และ `npm run dev`. อย่าส่ง `.env.local` ขึ้น Git.

## หากมีปัญหา

- **Google Cloud TTS is not configured:** เพิ่มตัวแปร `GOOGLE_TTS_SERVICE_ACCOUNT_JSON` ใน Vercel และ Redeploy.
- **Authorization/API error:** ตรวจว่า JSON ครบ, API เปิดใน project เดียวกับ service account, billing active และ service account มี Service Usage Consumer role.
- **Quota limit / 429:** ตรวจ quotas/usage ใน Google Cloud Console.
- **Invalid WAV:** ตรวจ deployment logs; API นี้ขอ LINEAR16 แล้วแปลง base64 audioContent เป็น WAV.

รายละเอียดและคู่มือทีละขั้นอยู่ใน [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)
