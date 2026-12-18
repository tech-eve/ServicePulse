# Voxa — Thai & English Text-to-Speech

เว็บแอปสร้างเสียงพูดภาษาไทยและอังกฤษจากข้อความ ใช้ Google Cloud Text-to-Speech เป็นบริการสร้างเสียง และใช้ Vercel โฮสต์หน้าเว็บกับ API proxy จึงไม่ต้องติดตั้งหรือดูแล GPU

## ความสามารถ

- หน้าเว็บสลับภาษาไทย/อังกฤษ โดยเลือกภาษาที่จะพูดแยกจากภาษาของหน้าจอ
- ตัวเลือกเสียงไทย `th-TH-Standard-A` หรือ `th-TH-Neural2-C` และเสียงอังกฤษสหรัฐฯ `en-US-Standard-C/D`
- รับข้อความได้สูงสุด 2,000 ตัวอักษร ปรับความเร็ว 0.75–1.25 เท่า
- เล่นเสียงในเว็บและดาวน์โหลด WAV (LINEAR16)
- ยกเลิกการรอคำขอ แสดงสถานะโหลดและข้อผิดพลาด
- ส่ง credential จาก serverless function เท่านั้น ไม่เปิดเผยใน browser

> รายการเสียงนี้ตรวจตามเอกสาร Google ปัจจุบัน: Thai Standard มีเสียงผู้หญิง A หนึ่งเสียง; Thai Neural2-C เป็นอีกทางเลือกหนึ่ง และ Google จัด Neural2 เป็น Premium tier ซึ่งอาจมีอัตราค่าบริการต่างจาก Standard โปรดตรวจราคาใน Google Cloud ก่อนใช้. English Standard-C เป็นเสียงผู้หญิงและ Standard-D เป็นเสียงผู้ชาย. Google ไม่รับ prompt อิสระแบบ “พูดอบอุ่น/ตื่นเต้น” ในเส้นทางนี้

## สถาปัตยกรรม

```text
Browser → Vercel static site + /api/generate → OAuth access token → Google Cloud Text-to-Speech API
```

API ใช้ service-account JSON ใน environment variable ฝั่งเซิร์ฟเวอร์ สร้าง RS256 JWT เพื่อแลก OAuth access token (scope `cloud-platform`) แล้วส่งคำขอ `text:synthesize` ไปยัง Google REST API บน HTTPS

## Google Cloud setup

1. สร้างหรือเลือก Google Cloud project.
2. เปิดใช้งาน billing ให้ project (Google ระบุว่าต้องเปิด billing เพื่อใช้ Cloud TTS; ค่าใช้จ่ายคิดตามการใช้งานและโควตาฟรีที่อาจมี โปรดตรวจราคา/โควตาปัจจุบันก่อนใช้).
3. เปิด **Cloud Text-to-Speech API** ใน API Library.
4. สร้าง service account สำหรับเว็บนี้โดยเฉพาะ; ให้สิทธิ์ **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`) เพื่อใช้ quota/billing ของ project. หลีกเลี่ยง Owner/Editor. จากนั้นสร้าง JSON key. โค้ดปัจจุบันต้องใช้ JSON key; หากองค์กรห้าม key ต้องพัฒนาการยืนยันตัวตนแบบ Workload Identity Federation เพิ่มก่อน จึงจะใช้งานได้.
5. เก็บไฟล์ JSON ไว้เป็นความลับ อย่าส่งให้ผู้อื่นหรือ commit ลง Git.
6. ใน Vercel → Project → Settings → Environment Variables เพิ่ม `GOOGLE_TTS_SERVICE_ACCOUNT_JSON` แล้ววางเนื้อหา JSON ทั้งไฟล์เป็นค่า เลือก Production (และ Preview หากจะทดสอบ Preview).
7. บันทึกค่า แล้ว Redeploy เพื่อให้ Function โหลด environment variable ใหม่.

คู่มือแบบละเอียดสำหรับผู้เริ่มต้นอยู่ใน [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)

## รันในเครื่อง

ต้องมี Node.js 18 ขึ้นไปและ Vercel CLI. คัดลอก `.env.example` เป็น `.env.local` แล้วตั้ง `GOOGLE_TTS_SERVICE_ACCOUNT_JSON` เป็น JSON key จริง (ไฟล์ `.env.local` อยู่ใน `.gitignore`). จากนั้นรัน:

สำหรับ `.env.local` ให้วาง JSON แบบบรรทัดเดียวหลังเครื่องหมาย `=`; คู่มือ `DEPLOYMENT_CHECKLIST.md` มีคำสั่ง PowerShell ช่วยย่อไฟล์ JSON. อย่า commit `.env.local`.

```bash
npm install
npm run dev
```

เปิด URL ที่ Vercel CLI แสดง โดยทั่วไปคือ `http://localhost:3000`. ไม่ต้องติดตั้งโมเดล AI หรือ GPU

## API

`POST /api/generate` รับ JSON:

```json
{"text":"สวัสดีค่ะ","language_code":"th-TH","voice_name":"th-TH-Standard-A","speed":1}
```

ภาษาที่เปิดให้ใช้: `th-TH`, `en-US`. API จะตรวจเสียงกับ allowlist, ตรวจความเร็ว 0.75–1.25, เรียก Google ด้วย `LINEAR16`, ตรวจ RIFF/WAVE และตอบกลับ `audio/wav`; ถ้ามีข้อผิดพลาดจะตอบ JSON พร้อมข้อความ

## ทดสอบ

```bash
node --check api/generate.js
node --check script.js
node --test api/generate.test.js
```

ชุดทดสอบจำลอง OAuth และคำตอบ Google จึงไม่ใช้ credential จริงและไม่ยืนยันว่า project ที่ตั้งค่าจริงสร้างเสียงได้

## ข้อควรทราบด้านค่าใช้จ่ายและความปลอดภัย

- Vercel โฮสต์เว็บและ proxy; Google Cloud เป็นผู้สร้างเสียงและต้องตั้ง billing/API ก่อนใช้งาน
- ตรวจราคาและโควตาฟรีในหน้า pricing ของ Google Cloud ก่อนเผยแพร่ลิงก์ให้ผู้อื่น; การเปิดเว็บสาธารณะอาจทำให้ผู้อื่นใช้โควตาหรือเกิดค่าใช้จ่ายได้
- ห้ามใส่ service-account JSON ใน HTML/JavaScript, GitHub, หรือช่องข้อความในเว็บ. ถ้าคีย์รั่ว ให้ปิด/ลบ key นั้นใน Google Cloud IAM และสร้างใหม่ทันที
- ข้อความพูดจะถูกส่งจาก Vercel ไปยัง Google Cloud เพื่อสังเคราะห์เสียง
- การกดยกเลิกหยุดการรอที่ browser แต่คำขอที่ส่งถึงผู้ให้บริการแล้วอาจยังดำเนินงานต่อ
- เสียงเป็น Google Standard voices ไม่ใช่การโคลนเสียงหรือการกำกับสไตล์ด้วยข้อความ

## ไฟล์หลัก

- `index.html`, `style.css`, `script.js` — เว็บแอป
- `api/generate.js` — Vercel Function สำหรับ service-account OAuth และ Google TTS
- `api/generate.test.js` — API tests แบบ mock
- `vercel.json` — ตั้งค่า Vercel Function และ headers
- `.env.example` — ชื่อตัวแปรลับ (ไม่มี credential)
