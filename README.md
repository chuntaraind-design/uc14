# UC-14 Miana Pura — Block Atlas

> یونین کونسل 14 (میانہ پورہ)، ضلع سیالکوٹ — 19 مردم شماری بلاکس
> **Live app:** `https://<your-username>.github.io/<repo-name>/`

آف لائن چلنے والی موبائل ایپ — نقشہ، فہرست، رپورٹ اور انتخابی معلومات۔

---

## 🚀 GitHub پر لگانے کے بعد (2 قدم)

### قدم 1 — Pages آن کریں
`Settings` ▸ بائیں مینو میں **Pages** ▸
*Source* = **Deploy from a branch** ›
*Branch* = **main** اور فولڈر = **/(root)** › **Save**

1–2 منٹ بعد ایپ یہاں چلے گی:
```
https://<your-username>.github.io/<repo-name>/
```

### قدم 2 — فون پر ایپ انسٹال کریں
وہ لنک فون کے Chrome میں کھولیں ▸ مینو (⋮) ▸ **Install app / Add to Home screen**
آئیکن ہوم اسکرین پر آ جائے گا، اور **انٹرنیٹ کے بغیر** مکمل چلے گا۔

---

## 📱 APK (Android install فائل)

اس repo میں GitHub Action موجود ہے۔ ہر push پر خودکار APK بنتا ہے:

`Actions` ٹیب ▸ **build-apk** ▸ تازہ ترین run ▸ نیچے **Artifacts** ▸ `uc14-atlas-apk` ڈاؤن لوڈ کریں
(اس میں `app-debug.apk` ہو گی — فون میں انسٹال کرنے کے لیے "Unknown sources" کی اجازت دینی پڑے گی)

> Actions پہلی بار خودکار چلے گا جب آپ push کریں گے۔ اگر نہ چلے تو Actions ٹیب ▸ build-apk ▸ **Run workflow** دبائیں۔
> ⚠️ Actions چلانے کے لیے آپ کے GitHub اکاؤنٹ پر verification/کوٹہ ہونا ضروری ہے؛ Pages تو بغیر کسی چیز کے فوراً چل جاتا ہے۔

---

## 📂 فائلیں

```
index.html        ایپ کی ساخت
styles.css        ڈیزائن
app.js            منطق (نقشہ، تلاش، رپورٹ)
blocks.json       19 بلاکس کا ڈیٹا
basemap.jpg       OSM بیس میپ (آف لائن)
fonts/            اردو فونٹ
icons/            ایپ آئیکنز
manifest.json     PWA manifest
sw.js             سروس ورکر (آف لائن کیش)
capacitor/        APK بنانے کا پروجیکٹ
.github/workflows/build-apk.yml
```

## ⚠️ نوٹ
نقشے کے نشانات **محلِ وقوع** بتاتے ہیں، بلاک کی سرکاری حدود نہیں۔ قانونی حد کے لیے
**District Election Commissioner (Sialkot)** سے آفیشل بلاک میپ لیں۔
بیس میپ: © OpenStreetMap contributors (ODbL)۔
