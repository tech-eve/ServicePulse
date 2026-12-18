# คู่มือ Deploy เว็บ Voxa สำหรับมือใหม่

คู่มือนี้อธิบายการนำเว็บสร้างเสียงขึ้นออนไลน์โดยใช้ **Google Cloud Text-to-Speech** และ **Vercel**. ไม่ต้องติดตั้งหรือดูแล GPU. ต้องตั้งค่า Google Cloud หนึ่งครั้งก่อน เพราะ Google เป็นผู้สร้างเสียงและ API มีเงื่อนไขเรื่อง billing/โควตา

## ภาพรวม: มีสองบริการ

1. **Vercel** เก็บหน้าเว็บและ API ตัวกลาง ซึ่งรับคำขออย่างปลอดภัยแล้วส่งไป Google

1. **Google Cloud Text-to-Speech** สร้างเสียงไทย/อังกฤษและส่งไฟล์กลับ

```
ผู้ใช้ → เว็บบน Vercel → API ตัวกลางบน Vercel → Google Cloud TTS → ไฟล์ WAV กลับมา
```

ไม่มี GPU server แยก. แต่ต้องเปิด API และ billing ใน Google Cloud; อาจมีค่าใช้จ่ายตามจำนวนอักขระและชนิดเสียง ตรวจราคา/โควตาฟรีปัจจุบันก่อนเริ่มใช้จริง

## สิ่งที่ต้องเตรียม

- บัญชี Google สำหรับ Google Cloud project

- บัญชี GitHub และ Vercel

- คอมพิวเตอร์ที่มีโฟลเดอร์โปรเจกต์นี้

- เวลาตั้งค่าและเก็บรักษา service-account key อย่างปลอดภัย

## ส่วนที่ 1: ตั้ง Google Cloud TTS

### 1. เลือกหรือสร้าง Cloud project

1. เปิด [Google Cloud Console](https://console.cloud.google.com/).

1. เลือก project ที่มีอยู่ หรือสร้าง project ใหม่ ตั้งชื่อที่จำง่าย เช่น `voxa-tts`.

1. จดว่าเลือก project ใด และใช้ project เดียวกันสำหรับการเปิด API กับสร้าง service account.

### 2. เปิด Billing และ Cloud Text-to-Speech API

1. ใน Cloud Console เปิด **Billing** แล้วเชื่อม billing account กับ project ตามขั้นตอนของ Google. Google ระบุว่าต้องเปิด billing เพื่อใช้ Text-to-Speech API; ดูราคาและโควตาล่าสุดก่อนใช้งาน.

1. เปิด [Cloud Text-to-Speech API ใน API Library](https://console.cloud.google.com/apis/library/texttospeech.googleapis.com) โดยตรวจ project selector ที่แถบบนให้เป็น project ที่ตั้งใจใช้.

1. กด **Enable**. ถ้าปุ่มขึ้นว่าเปิดอยู่แล้ว ให้ตรวจว่าเป็น project ถูกตัว.

### 3. สร้าง service account สำหรับแอป

1. ไปที่ **IAM & Admin → Service Accounts**.

1. กด **Create Service Account**. ชื่อแนะนำ: `voxa-vercel-tts`.

1. ในขั้นตอนให้สิทธิ์ project ให้เลือก **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`). Role นี้ให้ permission `serviceusage.services.use` เพื่อใช้ quota/billing ของ project; ไม่ต้องให้ Owner/Editor. หากหน้าสร้างบัญชีข้ามขั้นตอนนี้ ให้เปิด IAM ของ project แล้วเพิ่ม role ให้ service account ที่เพิ่งสร้าง.

1. เปิด service account ที่สร้าง → แท็บ **Keys** → **Add Key → Create new key → JSON** แล้วดาวน์โหลดไฟล์.

1. เก็บไฟล์นี้อย่างปลอดภัย. JSON มี private key ที่ให้ระบบเรียก API ในนาม service account ได้. ห้ามอัปโหลดลง GitHub, ส่งในแชต หรือวางในหน้าเว็บ. โค้ดปัจจุบันใช้ JSON key; หากนโยบายองค์กรปิด key ต้องพัฒนาการยืนยันตัวตนแบบ Workload Identity Federation เพิ่มก่อน จึงจะใช้กับเว็บนี้ได้.

### 4. ตรวจเก็บ credential

ไฟล์ที่ดาวน์โหลดมีลักษณะประมาณนี้ (ค่าด้านล่างเป็นตัวอย่าง ไม่ใช่ key ใช้งานจริง):

```json
{
  "type": "service_account",
  "project_id": "your-project-id",
  "private_key_id": "...",
  "private_key": "-----BEGIN PRIVATE KEY-----\\n...",
  "client_email": "voxa-vercel-tts@your-project-id.iam.gserviceaccount.com",
  "token_uri": "https://oauth2.googleapis.com/token"
}
```

อย่าแก้ไขไฟล์จริง และอย่าส่งเนื้อหาให้ผู้ช่วยหรือบุคคลอื่น. ทั้งไฟล์จะเก็บใน Vercel เป็นตัวแปรลับเพียงตัวเดียว

หากต้องการคัดลอก JSON เป็นบรรทัดเดียว ให้เปิด PowerShell แล้วรันคำสั่งนี้ (แทน `YOUR-KEY.json` ด้วยชื่อไฟล์จริง). คำสั่งจะคัดลอกค่าที่ถูกย่อไว้ไปยัง clipboard; วางลงใน Vercel Environment Variable หรือ `.env.local` ได้เลย. อย่าวางผลลัพธ์ในแชต:

```powershell
(Get-Content -Raw "$HOME\Downloads\YOUR-KEY.json" | ConvertFrom-Json | ConvertTo-Json -Compress) | Set-Clipboard
```

## ส่วนที่ 2: ส่งโค้ดขึ้น GitHub ด้วย GitHub Desktop

วิธีนี้ใช้หน้าต่างโปรแกรม ไม่ต้องพิมพ์คำสั่ง Git.

### 1. ติดตั้งและเข้าสู่ระบบ

1. ดาวน์โหลด GitHub Desktop จาก [desktop.github.com](https://desktop.github.com/) แล้วติดตั้ง.

1. เปิดโปรแกรมและ Sign in to GitHub.com (ถ้ายังไม่มีบัญชี ให้สร้างที่ [github.com](https://github.com/)).

### 2. เพิ่มโฟลเดอร์เว็บ

1. ใน GitHub Desktop เลือก **File → Add Local Repository…**.

1. กด **Choose…** แล้วเลือกโฟลเดอร์โปรเจกต์ เช่น `C:\Users\ASUS\OneDrive\Desktop\ETC`.

1. กด **Add repository**.

1. ตรวจแท็บ **Changes** ว่ามี `index.html`, `style.css`, `script.js`, `api/generate.js` และคู่มือต่าง ๆ.

1. ตรวจให้แน่ใจว่าไม่มีไฟล์ service-account JSON จริง และไม่มี `.env.local` ในรายการ. `.gitignore` กันไฟล์เหล่านี้ตามชื่อมาตรฐาน แต่โปรดตรวจซ้ำทุกครั้ง.

### 3. Commit และ Publish

1. ช่อง **Summary** พิมพ์ `Switch Voxa to Google Cloud TTS`.

1. กด **Commit to master** (หรือชื่อ branch ที่เห็น).

1. กด **Publish repository**.

1. ตั้งชื่อ เช่น `voxa-tts`, เลือก **Keep this code private**, แล้ว Publish.

## ส่วนที่ 3: เชื่อม GitHub กับ Vercel

1. เปิด [Vercel Dashboard](https://vercel.com/) แล้วเข้าสู่ระบบ.

1. เลือก **Add New… → Project**.

1. เชื่อม GitHub หากระบบถาม, เลือก repository `voxa-tts`, แล้วกด **Import**.

1. ถ้ามี Vercel Project เดิมที่ใช้ repository นี้ ให้เลือก project เดิมแทนการสร้างซ้ำ.

1. ตรวจค่า:
  - **Root Directory:** รากของ repository (ค่าเริ่มต้น หากเห็น `index.html` และ `api`)
  - **Framework Preset:** Other
  - **Build Command:** ปล่อยค่าเริ่มต้นหรือใช้ `npm run build`
  - **Output Directory:** ปล่อยว่าง

1. ยังไม่กด Deploy จนกว่าจะตั้ง secret ตามส่วนถัดไป.

## ส่วนที่ 4: เพิ่ม service-account JSON ใน Vercel

1. ในหน้าตั้งค่าก่อน Deploy เปิด **Environment Variables**. หาก project สร้างไปแล้ว ให้ไป **Project → Settings → Environment Variables**.

1. เพิ่มแถวใหม่:

   | ช่อง | ค่า |
   | --- | --- |
   | **Name** | `GOOGLE_TTS_SERVICE_ACCOUNT_JSON` |
   | **Value** | วางเนื้อหา JSON ทั้งหมดจากไฟล์ key ที่ดาวน์โหลด |
   | **Environment** | เลือก Production; เลือก Preview เพิ่มหากจะทดสอบ preview deployment |

1. กด **Save**. วาง JSON เป็นค่า environment variable เท่านั้น ไม่วางใน source code หรือช่องพิมพ์ข้อความในเว็บ.

1. หาก Vercel แจ้งว่าค่าหลายบรรทัดไม่ถูกต้อง ให้ตรวจว่าคัดลอกตั้งแต่ `{` ถึง `}` ครบและเป็น JSON ตามต้นฉบับ. อย่าแปลง/แชร์ key ในเว็บไซต์ออนไลน์.

1. ถ้าคุณไม่มั่นใจว่าคีย์ถูกคัดลอกครบ ให้สร้าง service-account key ใหม่ใน Google Cloud แล้วลบ key เก่าที่ไม่ได้ใช้.

### Deploy ครั้งแรก

1. กด **Deploy** แล้วรอจนแสดงสถานะ **Ready**.

1. กด **Visit** เพื่อเปิดเว็บไซต์.

1. พิมพ์ข้อความสั้น ๆ, เลือกภาษาพูดและเสียง, กด **สร้างเสียงพูด**.

1. เมื่อเสียงพร้อม ให้กด Play หรือดาวน์โหลด WAV.

1. ลองทั้งตัวอย่างภาษาไทยและ English.

## ส่วนที่ 5: ปรับปรุงเว็บภายหลัง

เมื่อแก้โค้ดในเครื่อง:

1. เปิด GitHub Desktop แล้วดูรายการ Changes.

1. ตรวจว่าไม่มี credential/secret ติดอยู่.

1. Commit การเปลี่ยนแปลง และกด **Push origin**.

1. Vercel จะสร้าง deployment ใหม่อัตโนมัติจาก GitHub.

ถ้าแก้ Environment Variable: เปิด Vercel → Project → Settings → Environment Variables → Save แล้วไป **Deployments → Redeploy**. ค่าใหม่ไม่เปลี่ยน deployment เก่าจนกว่าจะสร้าง deployment ใหม่

## ทดสอบในเครื่อง (ไม่บังคับ)

1. ติดตั้ง Node.js 18 ขึ้นไปจาก [nodejs.org](https://nodejs.org/).

1. ในโฟลเดอร์โปรเจกต์ คัดลอก `.env.example` เป็น `.env.local`.

1. เปิด `.env.local` ด้วย Notepad และวาง JSON service-account ทั้งไฟล์หลังเครื่องหมาย `=` ของ `GOOGLE_TTS_SERVICE_ACCOUNT_JSON`. อย่าส่งไฟล์นี้ขึ้น Git.

1. เปิด Terminal ในโฟลเดอร์โปรเจกต์ รัน `npm install` แล้ว `npm run dev`.

1. เปิด URL ที่ CLI แสดง (โดยทั่วไป `http://localhost:3000`).

หรือรัน API tests โดยไม่ใช้ key จริง: `node --test api/generate.test.js`.

## แก้ปัญหาทั่วไป

| อาการ | สิ่งที่ควรตรวจ |
| --- | --- |
| แจ้ง `GOOGLE_TTS_SERVICE_ACCOUNT_JSON` ยังไม่ได้ตั้งค่า | เพิ่มตัวแปรใน Environment Variables ของ Vercel ให้ตรงชื่อ และ Redeploy |
| แจ้งว่า JSON ไม่ถูกต้อง | วางเนื้อหา key ทั้งไฟล์ ตรวจ `{}`/เครื่องหมายคำพูดให้ครบ และไม่เพิ่ม quote ครอบทั้งค่าโดยไม่จำเป็น |
| 401/403 หรือ authorization failed | ตรวจว่า key ยังใช้ได้, API เปิดใน project เดียวกัน, billing active และตรวจ IAM/โควตาใน Cloud Console; หลีกเลี่ยงการแก้ด้วย Owner role แบบกว้าง |
| 429 / quota limit | ดู API quotas/usage ใน Google Cloud Console และตรวจ billing/quotas |
| API not enabled | เปิด Cloud Text-to-Speech API ใน project ที่เกี่ยวข้อง แล้ว Redeploy (ถ้ามีการเปลี่ยน env) |
| หน้าเว็บขึ้นแต่สร้างเสียงไม่ได้ | เปิด Vercel → Project → Functions/Logs หรือ Deployments → Function Logs เพื่ออ่านข้อความผิดพลาด โดยไม่แชร์ private key |
| Deploy ไม่ผ่าน | ตรวจ Build Logs, Root Directory และให้แน่ใจว่า `api/generate.js` อยู่ใน repository |

## ความเป็นส่วนตัวและค่าใช้จ่าย

- คำขอข้อความเดินทางจาก browser ผ่าน Vercel ไป Google Cloud เพื่อสังเคราะห์เสียง. อย่าส่งข้อมูลลับ/ข้อมูลส่วนบุคคลที่ไม่ควรส่งให้ผู้ให้บริการ.

- เว็บนี้เปิดเป็น URL ที่ผู้ใช้อื่นเข้าถึงได้. ก่อนแชร์สาธารณะควรพิจารณาจำกัดผู้ใช้/เพิ่ม rate limit เพื่อป้องกันการใช้ API และค่าใช้จ่ายโดยไม่ได้รับอนุญาต.

- Google Cloud TTS ต้องเปิด billing. ตรวจราคาปัจจุบันและติดตาม Budget alerts/usage; budget alert เป็นการแจ้งเตือน ไม่ใช่การปิดค่าใช้จ่ายอัตโนมัติ.

- ถ้า service-account key รั่ว ให้ปิด/ลบ key นั้นทันทีใน **IAM & Admin → Service Accounts → Keys**, สร้าง key ใหม่ และอัปเดต Vercel Environment Variable พร้อม Redeploy.

## แหล่งข้อมูล Google

- [Cloud Text-to-Speech API: ก่อนเริ่มต้น](https://docs.cloud.google.com/text-to-speech/docs/before-you-begin)

- [REST `text:synthesize`](https://docs.cloud.google.com/text-to-speech/docs/reference/rest/v1/text/synthesize)

- [Authentication](https://docs.cloud.google.com/text-to-speech/docs/authentication)

- [รายการเสียงและชนิดเสียง](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types)

- [Vercel Environment Variables](https://vercel.com/docs/environment-variables/managing-environment-variables)
