# AIPEDIA Marketing Plan — Q1 2027 (Des 2026 – Feb 2027)

> Status: Draft v1.0 — disusun 2 Des 2026.
> Sumber kebenaran produk: `SUMMARY.md`, `strategy.md`, `database/assistants.json`.
> Dokumen ini menjawab "apa rencana pemasarannya", bukan "kenapa keputusan strategis dibuat" (itu tetap di `strategy.md`).

---

## 0. Asumsi Utama (Load-Bearing Assumption)

**Asumsi:** iklan Meta per-produk tunggal (sniper) dengan budget Rp50k/hari masih bisa menghasilkan CPA di bawah harga jual untuk produk low-ticket Rp87k–128k di pasar UMKM Indonesia.

- **Yang mengonfirmasi:** benchmark e-commerce Indonesia menunjukkan CPM ~Rp40k, CTR ~1,5%, CVR landing page 2–5% → CPA realistis Rp53k–89k. Rentang ini *nyaris sama* dengan harga produk kita, artinya frontend hampir break-even dan profit sesungguhnya ada di order bump (Rp288k) + backend email bundle (CPA ≈ Rp0).
- **Yang akan mematahkan asumsi:** jika CPA live terbukti konsisten > Rp95k setelah 3–4 variasi hook berbeda, maka model "profit dari frontend" tidak berdiri — harus geser ke model lead-magnet/upsell lebih agresif atau naikkan AOV lebih dahulu sebelum scale.
- **Cara cek sebelum komit:** lihat data live campaign MITA di Ads Manager; jangan scale asumsi apa pun tanpa minimal 72 jam data, sesuai gate di `strategy.md`.

---

## 1. Ringkasan Eksekutif

AIPEDIA menjual **AI Spesialis siap pakai** (CustomGPT + Skills) ke pemilik usaha Indonesia. Rencana 90 hari ini menjalankan Factory Loop v2.0 pada 3 kampanye produk (TIRA x FINA, WANDA, WITA/GITA), dengan 4 gerbang:

1. **Frontend (Sniper):** 1 campaign per produk, 1 adset broad, 2 video angle testing, budget Rp50k/hari, max loss Rp200k per launch.
2. **Backend (Bank):** tiap buyer ditangkap (Pixel + Sheet + Email), di-follow-up email blast mingguan untuk jual bundle 17 spesialis.
3. **Konten & kreatif:** rotasi hook tiap 72 jam saat CTR turun; tiap campaign punya PRD sendiri di `_docs/campaign/`.
4. **Pengukuran:** satu dashboard mingguan (CTR, CPA, AOV, bump rate, backend revenue) — angka diputuskan di Section 8.

---

## 2. Riset Pasar (Desember 2026)

### 2.1 Ukuran pasar & adopsi

| Fakta | Angka | Sumber |
|---|---|---|
| Jumlah UMKM Indonesia | 65+ juta | Pertama Partners (2026) |
| Adopsi AI organisasi Indonesia | ~26% | Pertama Partners (2026) — angka organisasi, bukan spesifik UMKM |
| UMKM yang pakai AI "secara serius" | < 20% | Colabs (2026) |
| UMKM pakai tools digital harian | ~63% | Matthews Wong (2025) |
| UMKM pakai media sosial untuk bisnis | ~93% | CPA Australia Small Business Survey 2025–26 |
| UMKM dengan >10% omzet dari online | 64,3% | CPA Australia (2025) |
| UMKM dengan >10% penjualan via pembayaran digital | 69% | CPA Australia (2025) |
| Pengguna ChatGPT aktif mingguan Indonesia | Top-5 pasar global OpenAI, tumbuh 3x dalam setahun | Marketing-Interactive (2026) |
| ChatGPT Go Indonesia | Rp75.000/bulan (termasuk Custom GPT) | OpenAI via Marketing-Interactive (2026) |

**Artinya:** masalahnya bukan *sadar AI* — owner usaha sudah pakai ChatGPT sehari-hari. Masalahnya *AI generik kasih jawaban generik*. Pasar sudah edukasi gratis oleh OpenAI; kita jual lapisan spesialisasi di atasnya.

### 2.2 Pain point UMKM (urut keparahan)

1. **Biaya naik & pajak** — 38% menyebut kenaikan biaya sebagai hambatan tumbuh #1 (CPA Australia 2025). Coretax jadi panic keyword musiman (cek kalender pajak: masa SPT).
2. **Cash flow & pembukuan** — 62% mungkin butuh pendanaan eksternal; laporan keuangan masih "di kepala".
3. **Konten sosial media** — beban produksi harian (foto, video, caption, balas DM) di 3+ platform.
4. **Closing via WhatsApp** — mayoritas penjualan ditutup di WA, tapi balasan lambat & tidak konsisten.
5. **Iklan boncos** — owner pakai Meta Ads tanpa framework diagnosa; persis pain point MITA.

### 2.3 Lanskap kompetitor & harga

| Segmen | Contoh | Harga | Implikasi |
|---|---|---|---|
| Prompt pack generik | SNISHOP (150 prompt), Templatku, WebMarket | Rp2.600–49.000 | **Terkomoditis & perang harga. Jangan masuk kategori ini.** |
| Ebook/panduan AI | DigPro (100+ prompt) | ~Rp31.000 | Sama — commodity |
| Asisten konten AI | DigPro KontenPro | ~Rp49.000 | Kompetitor terdekat WITA/SONA |
| Akses multi-AI | Nusantara Creative | Rp49.000/bln | Kompetisi pada akses, bukan hasil |
| Edukasi AI bisnis | Rahasia Dagang | Rp150.000–200.000 | Validasi rentang harga kita |
| Custom GPT/toolkit vertikal | (pusat kita) | Rp149.000–499.000 | Positioning kita: Rp87k entry, Rp128k bundle, Rp288k full skills |
| Chatbot WA / implementasi | Wati dkk | Rp200.000–750.000/bln; setup Rp3–50 juta | Bukan kompetitor langsung, tapi jadi *anchor mahal* — bandingkan "Rp128k sekali vs Rp750k/bulan" |

**Insight kompetitif:** kategori "prompt murah" sudah rusak di bawah Rp50k. AIPEDIA tidak boleh menyebut produknya "prompt" — sell-nya **"AI Spesialis" (karyawan digital yang sudah dilatih)**, dengan knowledge base + skills sebagai bukti pembeda. Pembeda kedua: bahasa & konteks lokal (pajak Indonesia, Coretax, HPP, WA), yang tidak dimiliki produk luar.

### 2.4 Benchmark Meta Ads Indonesia (model perencanaan awal)

Tidak ada benchmark nasional resmi Indonesia; ini model awal dari data e-commerce global + adaptasi lokal, untuk diganti data live setelah 72 jam pertama:

| Metrik | Asumsi awal | Catatan |
|---|---|---|
| CPM | Rp40.000 | Rentang planning Rp20k–80k |
| CTR (link) | 1,5% | Kill kreatif di bawah 0,8% (gate `strategy.md`) |
| CPC | Rp2.500–4.000 | |
| CVR landing page | 2–5% | < 2% = perbaiki offer/LP sebelum tambah budget |
| CPA | Rp53.000–89.000 | Target profit butuh < Rp65k (AOV 87k) atau < Rp95k (AOV 128k) |

**Sisi matematika yang menentukan:** dengan harga Tier 1 Rp87k, CPA Rp65k hampir break-even frontend. Profit model ini hidup di **order bump (AOV → Rp288k)** dan **backend bundle**. Konsekuensi praktis: kreatif dan landing page harus diarahkan ke *kualitas klik* (buyer yang butuh bundle), bukan murahnya klik.

---

## 3. Positioning & Messaging

**Positioning statement:**
> Untuk pemilik usaha Indonesia yang sudah pakai ChatGPT tapi hasilnya generik, AIPEDIA menyediakan **AI Spesialis** — karyawan digital yang sudah dilatih dengan knowledge base satu pekerjaan spesifik (iklan, pajak, keuangan, WA) — siap pakai dalam 5 menit, harga sekali bayar mulai Rp87rb.

- **Musuh generik (generic enemy):** "ChatGPT yang jawabannya standar internasional, gak paham pajak Indonesia, gak paham HPP warung."
- **Pillar pesan per kategori produk:**
  - Frontend sniper: *spesifik, panik, terukur* — satu masalah, satu solusi, angka.
  - Backend bundle: *tim lengkap* — "kamu udah punya TIRA, ini 16 rekan kerjanya".
- **Larangan pesan:** jangan pakai kata "prompt", "tool", "AI murah". Pakai "spesialis", "karyawan digital", "beres dalam 5 menit".

## 4. ICP & Segmen (untuk adset broad)

**Inti:** owner usaha 1–20 karyawan, omzet Rp5–500 jt/bulan, aktif jual online (IG/WA/marketplace), sudah pernah coba ChatGPT, umur 25–45. Fase keputusan instan (impulse buy < Rp150k) — konsisten dengan strategi "clash with instant buyers" di tier produk.

**Prioritas vertikal untuk angle:** kuliner/warung & F&B, toko online/reseller, jasa lokal (salon, bengkel, klinik), dan pekerja lepas/agency kecil (untuk MITA/WITA).

---

## 5. Kalender Kampanye 90 Hari

Mengikuti Factory Loop: IDEATION → BUILD → LAUNCH (sniper) → MONITOR 72 jam → BANK.

| Periode | Kampanye | Produk | Status PRD | Fokus |
|---|---|---|---|---|
| Des W1–W2 | **MITA** | Mita-X (Meta Ads specialist) | Ada (`campaign/MITA.md`) — *in progress* | Selesaikan kreatif + pixel + test launch |
| Des W3–W4 | **TIRA x FINA** | Bundle iklan + keuangan | Ada (`campaign/TIRA.md`) | Launch akhir Des — *panic keyword: tutup buku tahunan & PPh akhir tahun* |
| Jan W1–W2 | **WANDA** | WhatsApp Business specialist | PRD belum ada | Angle: "pembeli tanya, balasannya molor" |
| Jan W3–W4 | **WITA** | Copywriting & content | PRD belum ada | Angle: "stok ide konten habis tiap Senin" |
| Feb W1–W2 | **GITA** | Visual ads | PRD belum ada | Angle: creative fatigue + "kalah bersaing sama kompetitor yang kontennya rapi" |
| Feb W3–W4 | **SONA** atau re-run pemenang | Konten sosmed / scale winner | PRD belum ada | Re-run produk CPA terbaik dari Des–Jan dengan budget 2x |

Aturan kalender: **satu produk aktif dalam satu waktu** di frontend (agar budget & pembelajaran tidak berebut); produk lain masuk antrean KILL → ideasi ulang.

## 6. Rencana Konten & Kreatif

### 6.1 Struktur produksi per kampanye
Per launch, siapkan (sesuai template MITA/TIRA):
- 2 video utama (angle berbeda, 15–30 detik, format UGC/talking head + screen-record demo CustomGPT-nya — demo hasil > klaim).
- 3 hook varian per video untuk uji 72 jam pertama.
- 1 set carousel/still untuk retargeting (social proof + perbandingan "ChatGPT generik vs AI Spesialis" — comparison table WAJIB per `strategy.md`).
- Landing page dari template `/tira` (Hero > Problem > Comparison > Capability > Pricing, 2-tier decoy + order bump Myr.id).

### 6.2 Kaidah kreatif (dari riset, bukan selera)
- **Demo di 5 detik pertama.** Pasar kita skeptis ("AI = omong kosong"); tampilkan output nyata (TIRA mengaudit iklan, FINA menghitung HPP) sebelum menyebut harga.
- **Angka rupiah di hook** ("boncos Rp3jt/bulan", "denda Rp500rb") — panic keyword bekerja pada kerugian konkret.
- **Anchor harga kompetitor** dalam creative retargeting: "Chatbot WA: Rp750rb/bulan. WANDA: sekali bayar."
- Rotasi kreatif: CTR < 0,8% selama 48 jam → ganti hook; 2x ganti hook masih gagal → KILL sesuai gate.

### 6.3 Contoh konten ad siap pakai

**Kampanye: TIRA x FINA (Desember)**
- *Hook A (Cuan bocor):* "Iklan laris, tapi kok saldo nambahnya dikit?"
- *Hook B (Pajak akhir tahun):* "Tahun udah mau habis. Udah beres tutup bukumu, atau masih dihitung pakai jari?"
- *Hook C (FOMO founder):* "Owner lain udah pakai 2 AI spesialis buat 2 masalah ini."
- *Primary text:* "Banyak owner fokus di ROAS, lupa HPP dan cashflow. TIRA tugasnya datengin pembeli, FINA tugasnya ngitung cuan bersih kamu. Jangan sampai omset gede, untungnya tipis. Bundle TIRA x FINA, 128k sekali bayar."
- *Headline:* "Omset Naik, Cuan Gak Bocor"

**Kampanye: WANDA (Januari)**
- *Hook A:* "Pembeli nanya jam 9 malam. Siapa yang jawab?"
- *Hook B:* "Chat balasan kamu 4 jam kemudian = pembeli udah di toko sebelah."
- *Primary text:* "Mayoritas jualan online di Indonesia ditutup lewat WhatsApp. Tapi balasannya molor, gak konsisten, dan gak jual. WANDA itu AI Spesialis WhatsApp Business: auto-buat balasan jualan, template follow-up, dan closing yang lebih cepat. Sekali bayar, bukan langganan."
- *Headline:* "Jualan di WA, Beresin dalam 5 Menit"

**Kampanye: WITA (Januari)**
- *Hook A:* "Tiap Senin nulis caption sampai jam 2 pagi?"
- *Hook B:* "ChatGPT bilang 'berikut 10 ide konten'. Isinya? Sama kayak 100 ribu orang lain."
- *Primary text:* "WITA bukan prompt generik. Ini AI Spesialis copywriting yang udah dilatih gaya bahasa jualan Indonesia — dari hook sampai CTA, siap pakai untuk IG, WA Status, dan iklan kamu."
- *Headline:* "Stok Konten Kamu, Gak Akan Habis Lagi"

### 6.4 Email backend (BANK)
- Trigger 24 jam setelah pembelian: onboarding + minta masuk Google Sheet/Pixel.
- **Email blast Jumat:** "Kamu punya [Spesialis X], ini 16 rekan kerjanya" → tawarkan bundle dengan CPA ≈ Rp0. Target konversi baseline 3–5% dari daftar buyer (diukur mulai Januari).

---

## 7. Budget

| Item | Per launch | Kuartal (3 launch + retargeting) |
|---|---|---|
| Test sniper | Rp50.000/hari × 3 hari = Rp150.000 | Rp450.000 |
| Monitor window (72 jam, extend jika CPA hijau) | maks +Rp50.000 | +Rp150.000 |
| **Max loss per produk (gate `strategy.md`)** | **Rp200.000** | Rp600.000 |
| Retargeting produk pemenang | — | Rp300.000 |
| Konten produksi (tooling/voiceover/edit) | ~Rp100.000 | Rp300.000 |
| **Total kuartal** | | **± Rp1,2 juta** |

Budget ini disengaja kecil — Factory Loop adalah mesin *validasi murah*, bukan mesin volume. Scale hanya produk dengan CPA < Rp65k, dan saat itu angka budget dihitung ulang (bukan di dokumen ini).

## 8. KPI & Dashboard Mingguan

| Metrik | Hijau | Kuning | Merah |
|---|---|---|---|
| CTR (link) | > 1,5% | 0,8–1,5% | < 0,8% → ganti hook/kill |
| CPA | < Rp65.000 → SCALE | 65–95k → monitor | > Rp95.000 → KILL |
| AOV | > Rp128k (bump rate > 25%) | 87–128k | = Rp87k (bump gagal) |
| CVR landing page | > 3% | 2–3% | < 2% → perbaiki LP |
| Backend: open rate email | > 35% | 20–35% | < 20% |
| Backend: konversi bundle | > 5% | 3–5% | < 3% |

Ritme: review tiap Senin (data 7 hari), keputusan SCALE/KILL/IDEATE dicatat di `strategy.md` (decision log) dan progres checkbox di `_docs/task/marketing.md`.

## 9. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| CPA struktural > harga produk (asumsi utama runtuh) | Geser beban profit ke bump + backend; jika tetap merah, uji lead-magnet (mini-guide gratis → jual bundle via email) |
| ChatGPT Go (Rp75rb/bln) menurunkan persepsi nilai produk sekali bayar | Framing: ChatGPT Go = mesinnya; AIPEDIA = pelatih + knowledge base-nya. Jangan lawan harga, lawan *waktu setup* |
| Perang harga prompt pack (< Rp50k) | Never compete on price di kategori itu; enforce larangan kata "prompt" di semua kreatif |
| Creative fatigue cepat di audience broad kecil | Rotasi hook 48–72 jam; bank kreatif 2 minggu ke depan sebelum launch |
| Rekomendasi AI keliru soal pajak (risiko reputasi, produk TIRA) | Disclaimer di LP & deliverable: TIRA = asisten, bukan konsultan pajak bersertifikat; verifikasi final tetap milik pemilik usaha |

## 10. Sumber Riset (diakses 2 Des 2026)

- Pertama Partners — *The Indonesia AI Opportunity: 65 Million MSMEs and a 26% Adoption Rate* (2026): pertamapartners.com
- CPA Australia — *Asia-Pacific Small Business Survey 2025–26, Indonesia summary* (adopsi sosmed 93%, online revenue 64,3%, biaya 38%, pendanaan 62%)
- Colabs — *Implementasi AI untuk UMKM Indonesia 2026* (< 20% UMKM pakai AI serius; proyeksi 75% pada 2030)
- Marketing-Interactive — peluncuran ChatGPT Go Indonesia Rp75.000/bln (2026)
- Genesis Insights, cworks.id, Nusantara Creative, Rahasia Dagang, DigPro, SNISHOP, Templatku, WebMarket — pemetaan kompetitor & harga
- WordStream / Triple Whale / protonmedia.co.id — benchmark Meta Ads (CTR 1,5–2%, CPM global US$8–15) → diadaptasi ke model rupiah Section 2.4

> Catatan integritas: angka benchmark Meta Ads Indonesia adalah *model perencanaan*, bukan rata-rata nasional terverifikasi — tidak ada sumber publik yang kredibel untuk itu. Ganti dengan data live akun kita setelah kampanye pertama.
