# Audit UI AIPEDIA — kekurangan dan rencana perbaikan

**Tanggal audit:** 6 Desember 2026

**Baseline source:** `e4b5910`, working tree bersih saat pemeriksaan dimulai.

**Status baseline:** implementasi UI menyeluruh dihentikan atas permintaan pengguna. Dokumen ini bukan persetujuan untuk mengeksekusi seluruh usulan di bawah.

**Tindak lanjut yang diminta eksplisit:** pengguna kemudian meminta carousel kartu Spesialis langsung dijalankan. Pengecualian terbatas ini telah diimplementasikan: tiga baris kartu kanan–kiri–kanan, filter kategori, jeda/lanjut, hover/focus pause, dan alternatif reduced motion. Tidak ada strip karakter terpisah. Perombakan UI lainnya tetap menunggu persetujuan audit. Verifikasi setelah perubahan ini: 22 tes arsitektur UI lulus; full suite 165 lulus dan 26 dilewati; build berhasil dengan warning Cloudflare/prerender yang sudah ada. Pengujian browser mencakup arah gerak, filter, resize, jeda, ID unik, dan duplikasi visual pada 320/768/1440px. Cabang CSS reduced motion diuji dengan mengaktifkan media rule pada iframe QA, bukan mengubah preferensi sistem operasi.

## 1. Kesimpulan utama

Masalahnya bukan kurang token atau kurang override CSS. Sistem UI belum memiliki kontrak komponen dan komposisi halaman yang benar-benar disepakati, sementara perubahan global sudah diterapkan ke banyak konteks sekaligus.

Akibatnya:

- Kartu terlihat seragam di sebagian properti, tetapi ukuran gambar, panjang konten, posisi footer, dan tujuan aksinya tidak terkontrol.
- Perubahan surface terang/gelap tidak selalu diikuti perubahan warna teks. Masih ada teks putih di atas panel putih pada halaman penjualan.
- Aturan kontrol umum sempat memusatkan item sidebar, padahal sidebar memerlukan alignment kiri. Ini regresi dari implementasi sebelumnya, bukan sekadar masalah preferensi visual.
- Halaman katalog dan dashboard mengandalkan grid panjang tanpa cukup hierarki antara memilih kategori, menelusuri materi, dan membeli akses.
- Gaya berubah berulang kali: tombol pill menjadi rounded rectangle; kartu Spesialis dibingkai, lalu dilepas bingkainya. Perubahan parsial ini belum membentuk arah desain yang disetujui.
- Tes/build dan pemeriksaan overflow sebelumnya dipakai terlalu jauh sebagai bukti bahwa UI sudah rapi. Keduanya tidak membuktikan kualitas komposisi, keterbacaan, maupun konsistensi visual.

**Penilaian:** UI belum layak dinyatakan selesai atau konsisten. Penambahan patch global tanpa baseline visual akan memperbesar risiko regresi.

## 2. Bukti dan batas pemeriksaan

### Metode

1. Meninjau empat screenshot pengguna: kartu Spesialis dengan border prompt berwarna; sidebar member; CTA penutup yang teksnya hilang; dan katalog satu halaman penuh.
2. Pemeriksaan DOM dan computed style pada **25 route × 3 lebar viewport = 75 pemeriksaan** di server development yang aktif, dengan lebar 320, 768, dan 1440px.
3. Pemeriksaan tambahan sidebar pada 1680px, serta pengukuran katalog setelah gambar dimuat/decode.
4. Membaca sumber layout, stylesheet, kartu, navbar/sidebar, showcase, dan checkout.
5. Menjalankan pemeriksaan baseline `make test-file FILE=test/ui-system.test.ts`, tanpa mengubah tes atau implementasi untuk membuatnya hijau.

### Batas penting

- Pemeriksaan 75 kombinasi di atas adalah diagnostik DOM/layout, **bukan 75 persetujuan visual manual**. Screenshot pengguna merupakan bukti visual utama; sumber dan computed style dipakai untuk menelusuri penyebab.
- Pengukuran iframe tidak menggantikan review di perangkat nyata, screenshot penuh setiap route, pengujian keyboard lengkap, atau audit aksesibilitas menyeluruh.
- Halaman dinamis diwakili satu slug per template. Seluruh produk, berita, resource, dan karakter belum diperiksa satu per satu.
- Hanya sesi development/demo yang diperiksa. OAuth, transaksi pembayaran, pengiriman email, dan runtime production tidak dijalankan.
- Keempat screenshot pengguna berasal dari keadaan UI selama iterasi. Sebagian aturan sudah terlanjur berubah sebelum audit dibekukan. Bukti lama dan kondisi source terkini dibedakan di bawah; perubahan source tidak otomatis berarti masalah sudah diterima sebagai selesai.
- Pada 75 pemeriksaan tidak ditemukan horizontal overflow dokumen. **Tetap ada masalah visual besar**, termasuk ukuran media katalog yang berbeda-beda dan teks checkout yang tidak terbaca. Area member juga memiliki scroller internal; tinggi dokumen saja tidak mewakili panjang kontennya.

### Indeks bukti visual pengguna

| ID | Bukti | Masalah yang terlihat |
| --- | --- | --- |
| S1 | Potongan tiga kartu Spesialis | Border kiri hijau/kuning/biru pada prompt, panel bersarang, tipografi kecil/miring, treatment CTA yang tidak terasa satu keluarga. |
| S2 | Dashboard member dengan sidebar | Ikon/label menjorok ke tengah sidebar; jarak besar ke konten utama; hierarki navigasi kurang kuat. |
| S3 | CTA penutup Spesialis | Judul praktis menghilang dan deskripsi sangat pucat di atas bidang terang. |
| S4 | Katalog satu halaman penuh | Grid sangat panjang, media/kartu tidak seimbang, ruang kosong antarkonten, serta fragmen gelap terlihat di sisi kanan beberapa baris. |

Screenshot sesi tidak disalin menjadi aset aplikasi. ID di atas mengacu pada gambar yang dikirim pengguna dalam percakapan ini.

## 3. Temuan terprioritas

### F01 — P0: kontras checkout Pro masih rusak

**Status: terbukti pada runtime dan source saat audit.**

- Pada `/pro`, judul `AIPEDIA Pro Bundle` memiliki computed color putih, sementara parent `.card.card-dark.checkout-card` memiliki background putih.
- Rasio warna solid judul terhadap bidang tersebut adalah **1:1**. Ini bukan sekadar teks terlalu kecil: teksnya tidak terbaca.
- `.checkout-card h2` dan `.price` di `src/pages/pro.astro` masih menggunakan `--color-surface` sebagai warna teks, sementara `src/styles/ui.css` mengubah `.card-dark` menjadi panel terang.
- Aturan koreksi global untuk heading `.card-dark` ternyata belum menjamin hasil akhir pada scoped CSS halaman.

**Penyebab:** surface dan foreground diperlakukan terpisah; nama token surface dipakai sebagai warna teks; scoped CSS dan override global saling bersaing.

**Usulan setelah persetujuan:** tetapkan pasangan background/foreground sebagai kontrak surface, lalu migrasikan panel checkout beserta judul, harga, deskripsi, dan tombolnya sekaligus. Jangan hanya menambah `!important` pada judul.

### F02 — P0 untuk investigasi: fragmen gelap di luar komposisi katalog

**Status: terlihat jelas pada S4; belum berhasil direproduksi pada baseline saat ini.**

- S4 memperlihatkan potongan elemen gelap jauh di kanan kolom kartu pada beberapa ketinggian halaman.
- Pada baseline audit, pemeriksaan bounding box badge terhadap 24 kartu katalog yang tampil tidak menemukan badge keluar dari kartunya, termasuk setelah media dimuat.
- Karena itu, belum dapat dinyatakan bahwa fragmen tersebut pasti tombol, badge, masalah sticky, atau containing block yang salah. Screenshot juga belum menunjukkan viewport CSS, zoom, dan revision yang persis sama dengan baseline audit.

**Usulan:** reproduksi screenshot pada revision/viewport/zoom yang diketahui; identifikasi elemen melalui inspector sebelum menyentuh CSS. Ini harus ditutup dengan bukti elemen penyebab dan screenshot yang setara, bukan dengan `overflow-x: hidden`.

### F03 — P1: frame gambar katalog tidak punya kontrak aspect ratio

**Status: terbukti pada source dan pengukuran media yang sudah dimuat.**

- Pada lebar 1440px, tinggi media di 24 kartu katalog yang tampil bervariasi: **189, 225, 240, 253, 256, sampai 421px**.
- Contoh: `Midjourney Photorealistic Studio` memakai gambar natural 700×875 dan menghasilkan media sekitar 421px; fallback app artwork berada sekitar 189px.
- `.card-image` di `src/components/CatalogCard.astro` tidak menetapkan frame dengan aspect ratio tetap. Dimensi HTML gambar tidak cukup mengendalikan foto dengan rasio natural berbeda.
- Satu foto portrait membuat baris grid lebih tinggi dan menambah ruang kosong pada kartu lain di baris yang sama. Ini langsung berhubungan dengan kesan katalog tidak rata pada S4.

**Usulan:** sepakati satu frame media untuk keluarga kartu katalog; tentukan `cover` untuk foto dan `contain` untuk artwork bila diperlukan. Jangan memotong artwork atau mengganti seluruh foto secara membabi buta. Footer/harga kemudian diselaraskan berdasarkan struktur konten, bukan tinggi gambar natural.

### F04 — P1: sidebar mengalami regresi alignment dan belum mempunyai kontrak sendiri

**Status: regresi sudah teramati; source sebelum audit telah mendapat koreksi parsial, belum disetujui secara visual.**

- S2 dan pengukuran sebelumnya memperlihatkan `justify-content: center` pada item navigasi. Pada viewport 1680px, ikon mulai sekitar 66px dari kiri item; konten utama mulai sekitar 114px setelah sisi sidebar.
- Penyebab regresinya adalah selector kontrol bersama yang mencampur selector sederhana dengan `.mobile-public-menu > summary` dalam satu `:is(...)`. Specificity selector paling kuat ikut diterapkan pada seluruh cabang; aturan center mengalahkan aturan alignment kiri.
- Sebelum pembekuan audit, selector itu sudah dipisahkan dan wrapper konten diubah. Pengukuran terkini: item `flex-start`, offset ikon 13px dan label 45px dari kiri item, gutter utama 32px pada desktop. Lebar sidebar 240px pada desktop dan 220px pada tablet.
- Angka yang membaik tersebut **bukan persetujuan desain**. Header, grouping kategori, label, collapse state, promo, dan footer akun masih perlu dinilai sebagai satu komposisi, bukan potongan terpisah.

**Usulan:** pisahkan kontrak nav item dari button. Tetapkan rel ikon, rel teks, indent anak, jarak antargrup, active/hover/focus, serta expanded/collapsed/mobile states. Jangan pusatkan sidebar hanya untuk menyamakan kontrol dengan navbar.

### F05 — P1: hierarki teks sekunder dan status akses terlalu lemah

**Status: sebagian terukur, sebagian memerlukan pemeriksaan visual/pixel lebih lanjut.**

- Metadata kategori katalog berukuran 13px memiliki rasio warna solid sekitar **3,62:1** terhadap background putih, di bawah 4,5:1 untuk teks normal.
- Badge `GRATIS` pada kartu member berukuran 11px memakai teks putih di atas gradient hijau. Rasio terhadap dua endpoint gradient adalah sekitar **2,22:1 dan 3,07:1**, bukan 4,5:1.
- Penilaian teks di atas gradient/gambar tidak boleh memakai background-color computed saja. Diagnostik awal memberi kandidat false positive pada CTA biru Mita karena background-nya berupa gradient, bukan warna solid; kandidat itu tidak dicatat sebagai kegagalan 1:1.

**Usulan:** kurangi jumlah tingkat teks kecil, gunakan pasangan warna status yang terbaca, dan periksa metadata nyata pada ukuran native. Warna status boleh fungsional, tetapi label akses tidak boleh menjadi mikro-teks yang sulit dibaca.

### F06 — P1: tombol diseragamkan lewat pencocokan nama kelas, bukan API komponen

**Status: terbukti pada source.**

- `src/styles/ui.css` menargetkan seluruh `[class^="btn-"]` dan `[class*=" btn-"]`, sekaligus `.chat-btn`, `.catalog-chip`, dan `.filter-btn`.
- Aturan ini menyatukan display, ukuran minimum, padding, ukuran font, line-height, dan alignment untuk aksi yang tujuannya berbeda.
- `ProductCard.astro` masih memiliki `.btn-buy-pill` dengan tinggi lokal 28px, sedangkan aturan umum memberikan minimum 44px. Dua pemilik ukuran tetap hidup bersamaan.
- Tombol utama, link teks, tombol ikon, filter, nav item, dan aksi dalam kartu tidak seharusnya menjadi identik hanya karena nama kelasnya diawali `btn-`.

**Usulan:** definisikan varian peran dan ukuran yang sedikit tetapi eksplisit. Berbagi token/focus policy tidak berarti memaksakan seluruh geometri dan justification yang sama.

### F07 — P1: katalog terlalu banyak meminta keputusan sebelum produk terbaca

**Status: terlihat pada S4 dan struktur source.**

- Urutan saat ini: judul → category tiles → banner All-Access yang besar → heading katalog → filter jenis → chips kategori → pencarian → grid → pagination → newsletter/footer.
- Category tiles menavigasi ke `/library/...`, sedangkan chips di bawah memfilter katalog. Dua bentuk kategori yang terlihat berdekatan menjalankan tugas berbeda dan bisa memindahkan konteks pengguna.
- Foto generik yang berulang dan fallback artwork dengan bentuk serupa membuat isi produk sulit dibedakan, meskipun markup kartu sudah seragam.
- Pemeriksaan desktop menampilkan 24 kartu per halaman. Banyaknya item bukan satu-satunya masalah; hierarki antara browsing, filter, dan upsell belum jelas.

**Usulan:** sepakati satu pintu utama untuk menelusuri katalog, bedakan navigasi kategori dari filter, dan tentukan porsi upsell. Review satu viewport atas dan satu halaman penuh, bukan kartu secara terisolasi.

### F08 — P1: dashboard terlalu menyerupai dump library

**Status: terbukti pada runtime.**

- Dashboard demo merender **101 kartu materi**, bukan ringkasan kecil.
- Tinggi scroller `.dashboard-main` sekitar **14.731px pada tablet 768px**, **9.812px pada 1440px**, dan **9.406px pada 1680px** dalam pemeriksaan ini.
- Dokumen utama tetap setinggi viewport karena workspace memakai scroller internal. Pemeriksaan `document.scrollWidth`/tinggi dokumen tidak menilai kepadatan atau beban scroll ini.
- Dashboard, Vault, dan Koleksi belum cukup dibedakan berdasarkan tugas pengguna.

**Usulan:** tentukan pekerjaan utama dashboard. Bila data tersedia, prioritaskan kelanjutan belajar, koleksi, atau materi terpilih dengan jumlah terbatas; browsing lengkap tetap di library. Jangan membuat progress, statistik, atau personalisasi palsu demi dekorasi.

### F09 — P1: komposisi Spesialis berubah tanpa baseline yang disepakati

**Status: bukti S1, source terkini, dan perubahan parsial sebelum audit.**

- Border prompt berwarna, panel prompt bersarang, italic, badge kategori, dan frame kartu telah menjadi sasaran perubahan berulang.
- Penambahan tinggi minimum pada prompt sempat menciptakan ruang kosong artifisial. Tinggi tersebut sudah dicabut sebelum audit; test-nya justru masih mewajibkannya.
- Source terkini mengarah ke item tanpa frame, tetapi komposisi itu **belum mendapat persetujuan pengguna**. Jangan menganggap penghapusan border otomatis menghasilkan layout yang rapi.
- Halaman direktori memiliki 17 item, comparison, highlights, platform, pricing, FAQ, dan CTA. Tinggi dokumen desktop sekitar 6.230px pada diagnostik awal; setiap bagian perlu punya fungsi yang jelas.

**Klarifikasi pengguna setelah audit:** yang bergerak adalah **kartu Spesialis**, bukan deretan karakter/avatar terpisah. Tiga baris kartu bergerak **atas ke kanan, tengah ke kiri, bawah ke kanan**. Strip karakter yang sebelumnya dibuat merupakan salah interpretasi dan dihapus. Tidak ada aksen border samping pada prompt. Carousel kartu harus dapat dijeda dan menghormati reduced motion; pengguna kemudian meminta implementasi carousel ini secara eksplisit, sehingga bagian terbatas ini sudah dijalankan tanpa melanjutkan perombakan UI lain. Klarifikasi ini tidak otomatis menghapus avatar di seluruh detail karakter.

**Usulan:** sepakati satu komposisi item dan hero pada desktop/mobile, lalu cek 17 variasi konten. Jangan lagi berganti antara boxed/unboxed atau tinggi tetap tanpa pembandingan seluruh grid.

### F10 — P1: semantic surface belum diterapkan lintas template

**Status: terbukti pada source dan beberapa kondisi runtime.**

- S3 memperlihatkan kegagalan white-on-white pada CTA direktori Spesialis. Varian `inverse-surface` dan token inverse baru diperkenalkan sebelum audit, tetapi itu belum menyelesaikan seluruh template penjualan; F01 masih terjadi pada `/pro`.
- Template `/spesialis/mita` masih memakai `.closing-box` dengan gradient biru dan copy putih dari `SpecialistSalesPage.astro`, berbeda dari arah neutral LearnEdge yang sedang dituju.
- Warna surface, label, separator, dan foreground masih dipakai lintas makna. Mengubah `--color-surface` atau background global bisa merusak teks yang bergantung pada asumsi lama.

**Usulan:** audit konsumen surface light/dark/brand/status satu per satu. Latar dan seluruh foreground-nya harus dimigrasikan sebagai satu unit. Warna separator bukan warna body text.

### F11 — P1: markup dan aksesibilitas checkout perlu review khusus

**Status: terbukti pada markup; seluruh perilaku belum diuji.**

- `ProductCard.astro`, yang diimpor beranda, menaruh `<button>` di dalam anchor kartu. Ini nested interactive content yang tidak valid dan perlu ditinjau bersama event delegation checkout.
- Tombol tersebut memanggil `stopPropagation()`, sedangkan handler checkout terdelegasi di `document`. Jangan menyimpulkan perilakunya benar hanya karena modal ada di halaman.
- `CheckoutHandler.astro` menggunakan backdrop/card biasa dengan `aria-hidden`; markup dialog belum memiliki `role="dialog"`, `aria-modal`, dan hubungan judul yang eksplisit.
- Ada penanganan Escape dan fokus awal ke email. Itu belum membuktikan focus trap, fokus kembali ke pemicu, atau background menjadi inert.

**Usulan:** audit alur buka/tutup modal dan keyboard tanpa mengirim pembayaran. Setelah disetujui, pisahkan aksi detail dan beli secara semantik, lalu lengkapi kontrak dialog. Tidak ada transaksi dijalankan selama audit ini.

### F12 — P1: CSS terpisah file, tetapi kepemilikan masih tumpang tindih

**Status: terbukti pada source.**

- `tokens.css` sudah dipisahkan dari `ui.css` dan `legacy.css`, tetapi halaman/component scoped CSS tetap menyimpan warna, padding, shadow, radius, dan state historis.
- Scoped selectors Astro dan CSS global unlayered dapat mengalahkan utility Tailwind atau saling mengalahkan berdasarkan specificity/order. Nama token yang sama tidak menjamin hasil computed yang sama.
- `legacy.css` masih berisi fondasi yang aktif digunakan, bukan arsip inert. Membekukannya dengan hash tidak menghilangkan konflik cascade.

**Usulan:** buat peta pemilik per komponen sebelum migrasi. Perbaiki owning rule dan consumer-nya, bukan menambahkan selector yang makin kuat pada akhir file. Setiap pengurangan legacy harus eksplisit dan punya daftar consumer.

### F13 — P2: halaman auth dan footer belum dibedakan menurut konteks

**Status: struktur route/layout dan diagnostik diperiksa; review visual rinci masih diperlukan.**

- Layout publik umumnya membawa navigasi dan footer/newsletter yang sama ke halaman konten, login, register, serta pemulihan akun.
- Formulir autentikasi perlu fokus; newsletter dan banyak jalur keluar dapat menambah beban visual yang tidak membantu tugas masuk/daftar.
- Footer katalog/landing merupakan blok besar setelah halaman listing yang sudah panjang. Proporsinya perlu dinilai bersama konten, bukan sebagai komponen terpisah.

**Usulan:** sepakati varian shell marketing, auth, sales, dan workspace berdasarkan tugas. Gunakan komponen bersama, tetapi jangan memaksakan struktur halaman yang sama untuk semua konteks.

### F14 — P1: pemeriksaan regresi saat ini tidak membuktikan kualitas visual

**Status: terbukti dari baseline test.**

- `make test-file FILE=test/ui-system.test.ts` saat audit menghasilkan **20 lulus, 1 gagal** dari 21 tes.
- Tes `keeps Specialist examples free of colored side borders and nested decoration` masih mengharuskan string `var(--specialist-prompt-height)`, padahal tinggi tetap tersebut sudah dicabut karena menambah ruang kosong.
- Ini contoh tes yang mengunci keputusan implementasi yang keliru, bukan acceptance criteria visual yang benar.
- Hash CSS dan pemeriksaan import berguna untuk arsitektur, tetapi tidak menangkap foto portrait yang merusak grid, teks checkout putih di atas putih, atau sidebar yang tampak tidak proporsional.

**Usulan:** setelah desain disetujui, ubah kontrak tes mengikuti hasil yang diinginkan. Tambahkan checklist/screenshot pembanding komponen dan halaman utuh; tidak perlu langsung menambah framework besar. Tes tidak diubah dalam audit ini. Full suite dan build terbaru belum dijalankan ulang, sehingga hasil hijau sebelumnya bukan status final source ini.

### F15 — P1: dokumentasi dan proses review memberi kesan selesai terlalu dini

**Status: terbukti dari catatan lama dan iterasi ini.**

- Review lama di lampiran masih menyarankan tombol timbul, aksen biru/kuning, gradient, serta memberi status banyak halaman sebagai “Selesai”. Itu tidak lagi mewakili arahan visual terbaru pengguna.
- Style guide baru menggambarkan struktur dan niat implementasi, tetapi belum merupakan desain visual yang disetujui pengguna.
- Kekeliruan proses sebelumnya: mengeksekusi perubahan lintas halaman sebelum audit menyeluruh; mengganti keputusan styling saat menerima potongan screenshot; lalu menyatakan selesai berdasarkan test/build/overflow.

**Usulan:** setujui audit dan satu sample komposisi terlebih dahulu. Baru setelah itu perbarui guide menjadi kontrak yang benar-benar disepakati, lalu lakukan rollout bertahap. Catatan historis dipertahankan sebagai arsip, bukan instruksi aktif.

### F16 — P1: newsletter belum memiliki kontrak warna, geometri, dan state yang utuh

**Tindak lanjut atas persetujuan pengguna:** footer dan artikel kini memakai `Newsletter.astro` yang sama, dengan surface default/inverse, label terhubung, input dan tombol beradius sama serta tinggi 44px. Ukuran judul/copy/input/label/tombol/keterangan mengikuti token tipografi: 18/16/16/14/14/14px. Teks field kini ink di atas putih; pada viewport 320px, input footer melebar dari sekitar 106px menjadi 273px. Typografi link, heading kolom, dan copy footer juga diselaraskan ke token. Handler localStorage/alert dan success palsu dihapus. Karena belum ada layanan pengiriman, kontrol disabled dengan penjelasan eksplisit dan tautan berita, bukan mengklaim email berhasil didaftarkan. Diagnostik DOM pada 320/375/768/1440px menunjukkan label terhubung, ID unik, dan tidak ada overflow. Pemeriksaan screenshot akhir terhalang preview yang tidak berada di depan, sehingga belum ada persetujuan visual penuh. Tes: 168 lulus, 26 dilewati; build berhasil dengan warning lama Cloudflare/prerender. Temuan di bawah dipertahankan sebagai bukti baseline sebelum perbaikan.

**Status: audit lanjutan, tanpa perubahan implementasi.** Footer bersama dan form dalam artikel diperiksa lewat DOM/computed style pada `/news/chatgpt-canvas-sop-bisnis-umkm` di 320/768/1440px. Form tidak disubmit; perilaku submit ditelusuri dari source.

1. **Kontras input footer rusak.** Footer mengubah `--color-label` menjadi `#f5f5f7` dan `--color-tertiary-label` menjadi putih ber-opacity. `.newsletter-input` mewarisi warna itu, tetapi `.newsletter-input-group` tetap putih melalui `--color-surface`. Warna teks efektif adalah `rgb(245,245,247)` di atas putih: sekitar **1,09:1**. Placeholder sekitar **1,05:1**. Ini membuat field terlihat kosong dan email yang diketik sulit dibaca; bukan sekadar pilihan warna yang kurang menarik.
2. **Geometri berasal dari tiga sistem.** Panel memakai radius 16px, pembungkus input radius 9999px, dan tombol radius 10px. Wrapper memiliki padding vertikal 4px, sehingga group menjadi **54px** sementara input/tombol minimum **44px**. Treatment capsule/inset lama masih hidup, tetapi tombolnya sudah diubah menjadi rounded rectangle oleh CSS global. Kombinasi itu belum didesain ulang sebagai satu kontrol.
3. **Pada mobile, ruang email terdesak.** Di viewport 320px, panel newsletter sekitar 265×228px, group input 207px, dan bidang email hanya **106,3px** setelah padding dan tombol sekitar 79,7px. Tidak ada overflow dokumen, tetapi area untuk tugas utama justru sangat sempit. Ini tidak terdeteksi oleh pemeriksaan overflow saja.
4. **Label dan fokus tidak utuh.** Kedua form tidak memiliki `<label>` yang terhubung; footer juga tidak memiliki `aria-label`. Placeholder menjadi satu-satunya petunjuk di dalam field dan hilang saat pengguna mengetik. Input footer secara eksplisit meniadakan outline dan shadow dengan `!important`; penggantinya adalah focus ring ink ber-opacity 0,12 pada group di konteks footer gelap, bukan state fokus input yang dirancang konsisten.
5. **Dua form untuk tugas yang sama berbeda bahasa visual dan perilaku.** Form artikel memakai input dan tombol terpisah, input rounded-full, serta susunan kolom pada mobile. Footer menaruh tombol rounded rectangle di dalam capsule putih. Pada artikel yang sama, keduanya muncul sebagai dua ajakan newsletter. Input artikel berwarna gelap dan tidak mengalami bug warna putih footer tersebut.
6. **Feedback keberhasilan tidak sesuai implementasi subscription.** Handler footer hanya menyimpan email ke `localStorage`, menunggu 400ms, lalu menyatakan terdaftar, termasuk saat penyimpanan lokal gagal. Handler artikel hanya menampilkan `alert()` dan mengosongkan input. Kedua handler tidak mengirim pendaftaran ke API newsletter. Tidak ada satu kontrak loading/error/success yang nyata dan konsisten.

**Pemilik masalah:** `src/styles/tokens.css` untuk alias warna footer; `src/components/Footer.astro` untuk warna input, capsule, padding, label, dan handler; `src/styles/ui.css` untuk tombol/form controls global dan focus override; `src/pages/news/[slug].astro` untuk duplikasi form artikel dan handler alert.

**Usulan, belum diimplementasikan:** gunakan satu komponen form newsletter dengan varian surface yang eksplisit; warna input harus mengikuti surface input, bukan mewarisi warna footer. Gunakan label email yang menetap, bentuk field/tombol yang satu keluarga, dan susunan bertumpuk pada mobile agar email mendapat lebar penuh. Kurangi lapisan pembungkus/padding yang tidak membantu. Gunakan feedback inline yang sama pada kedua lokasi; konfirmasi subscription hanya setelah ada integrasi yang benar-benar berhasil. Tentukan apakah artikel memerlukan CTA newsletter kedua sebelum mempertahankan keduanya.

## 4. Cakupan per route

Semua route di tabel diperiksa pada 320/768/1440px lewat DOM/computed style. “Tidak ada blocker baru” bukan persetujuan visual atau bukti seluruh interaksi sudah benar.

| Route | Penilaian audit dan tindak lanjut |
| --- | --- |
| `/` | Tinjau alur hero → bukti → konten → CTA; ProductCard/checkout dan konsistensi navigasi memerlukan review. |
| `/catalog` | Prioritas utama komposisi: F02, F03, F05, F07. Uji foto portrait, artwork, semua jenis item, dan halaman penuh. |
| `/products/starter-pack-prompt` | Template detail produk diperiksa; perlu kontrak panel beli, light/dark, CTA, dan modal yang konsisten. Slug lain belum diperiksa. |
| `/spesialis` | F09/F10; komposisi item dan hero belum disetujui; carousel yang diminta berisi kartu, bergerak kanan–kiri–kanan, bukan strip karakter. |
| `/spesialis/mita` | Template masih memiliki closing gradient biru; perlu penyatuan semantic surface. Tidak menganggap computed contrast solid-only sebagai bukti teks gagal di atas gradient. |
| `/pro` | F01 terkonfirmasi: heading checkout putih di atas putih. Periksa harga dan seluruh teks panel bersama-sama. |
| `/news` | Tidak ada blocker baru dari diagnostik terbatas; review ritme cover, grid, dan newsletter secara visual. |
| `/news/chatgpt-canvas-sop-bisnis-umkm` | Satu template artikel diperiksa; lebar baca, heading, link, cover, dan konten panjang perlu review visual khusus. |
| `/tools` | Tinjau konsistensi kartu direktori, logo, dan tujuan link; jangan disamakan dengan tombol checkout. |
| `/services` | Tinjau hierarki layanan, CTA kontak, dan hubungan menu Layanan dengan anchor section. |
| `/about` | Tidak ada blocker baru dari diagnostik terbatas; audit komposisi narasi, bukan menambah kartu dekoratif. |
| `/contact` | Review fokus form/channel, labels, feedback error/sukses; pengiriman form tidak dijalankan. |
| `/login` | Review shell auth, fokus form, state error/loading dan navigasi kembali; OAuth tidak dijalankan. |
| `/register` | Review kepadatan form, persetujuan, error, dan shell auth; pendaftaran tidak dikirim. |
| `/forgot-password` | Review pesan, form state, dan return path; email pemulihan tidak dikirim. |
| `/privasi`, `/ketentuan` | Keduanya ada dan berhasil dirender; catatan lama yang meragukan keberadaan route tidak berlaku. Lebar baca dan navigasi legal perlu review. |
| `/app/dashboard` | F04/F05/F08; 101 kartu dan scroller panjang perlu keputusan IA, bukan hanya spacing. |
| `/app/library` | Bedakan fungsi browsing dari dashboard; akses badge dan grid harus ikut kontrak kartu. |
| `/app/library/llm-prompt` | Periksa breadcrumb, kategori/subkategori dan empty state; hanya satu kategori diwakili di audit ini. |
| `/app/my-library` | Bedakan materi dimiliki/disimpan dari seluruh library; badge dan aksi perlu hierarki jelas. |
| `/app/account` | Review layout identitas, email panjang, riwayat, dan form; jangan melebarkan semua konten hanya untuk menyamakan dashboard. |
| `/app/r/prompts/custom-ai/ai-marketing-assistant` | Template baca diperiksa; review lebar baca, copy, locked/unlocked, dan navigasi balik. Slug/format lain belum dicakup. |
| `/payment/success` | Route dirender tanpa menjalankan transaksi; paid/pending/failed yang terkait data transaksi nyata belum diverifikasi. |
| `/404` | Pesan dan return path ada; detail visual belum disetujui. |

## 5. Keputusan yang harus disepakati sebelum implementasi

1. **Komposisi katalog:** proporsi banner All-Access, satu sistem filter yang jelas, keluarga kartu dan frame gambar.
2. **Komposisi direktori Spesialis:** boxed atau unboxed, hierarki nama/peran/prompt, serta ukuran dan kepadatan tiga baris **kartu**. Isi carousel bukan gambar karakter terpisah; arah kanan–kiri–kanan sudah ditentukan pengguna.
3. **Navigasi member:** lebar dan kepadatan sidebar, rel ikon/teks, grouping, collapsed/tablet/mobile states, serta fungsi dashboard dibanding Vault/Koleksi.
4. **Surface dan type hierarchy:** kapan panel gelap dipakai, pasangan warna teksnya, dan tingkat teks kecil yang masih terbaca.
5. **Peran kontrol:** tombol primary/secondary/text/icon, filter, dan nav item harus jelas; jangan kembali menyatukan semuanya lewat prefix class.

Belum ada keputusan di atas yang boleh dianggap disetujui hanya karena source sudah terlanjur berubah selama iterasi.

## 6. Rencana perbaikan bertahap — menunggu persetujuan

### Tahap A — kunci baseline dan desain contoh

- Setujui temuan dan batas lingkup.
- Pilih satu contoh katalog dan satu contoh workspace untuk desktop dan mobile.
- Tandai bagian yang dipertahankan, diganti, atau perlu reproduksi. Jangan membuat redesign seluruh repo sekaligus.

### Tahap B — tutup blocker yang dapat dibuktikan

- Perbaiki panel checkout yang tidak terbaca beserta seluruh pasangannya.
- Reproduksi dan identifikasi fragmen katalog S4.
- Tetapkan frame media katalog dan tutup regresi alignment/sidebar.
- Validasi screenshot setara sebelum/sesudah; jangan menutupi masalah dengan clipping dokumen.

### Tahap C — bangun kontrak komponen yang kecil dan jelas

- Rapikan kontrol berdasarkan peran, surface berdasarkan foreground/background, dan kartu berdasarkan struktur media/content/footer.
- Gunakan token yang ada; hapus konflik pada owning rule secara terencana, bukan append override baru.
- Tinjau modal checkout dan navigasi keyboard tanpa transaksi.

### Tahap D — rollout per template, bukan per screenshot

- Urutan: katalog/detail produk → workspace/sidebar/library → Spesialis/detail karakter → halaman pendukung.
- Periksa seluruh consumer komponen yang diubah sebelum melanjutkan template lain.
- Pertahankan avatar Spesialis, artwork umum, data/entitlement, harga, route, dan production guard login demo.

### Tahap E — verifikasi dan dokumentasi final

- Review viewport atas, tengah, bawah, dan halaman penuh pada desktop/tablet/mobile, termasuk satu desktop lebar.
- Uji kategori/filter/search/pagination/empty state, collapsed sidebar, menu mobile, focus/Escape, long content, dan reduced motion.
- Periksa kontras normal text 4,5:1 dan large text 3:1 pada background yang benar, termasuk gradient/gambar secara visual/pixel.
- Jalankan focused tests, full suite, build, dan diff check setelah implementasi yang disetujui; laporkan skipped tests dan warning dengan jujur.
- Selaraskan style guide dengan desain yang sudah diterima, bukan dengan niat implementasi sementara.

## 7. Kriteria selesai

- Tidak ada teks inti yang menghilang pada panel light/dark.
- Tidak ada elemen yang terlepas dari kartu atau mengambang di sisi halaman tanpa tujuan.
- Frame media dan struktur footer konsisten dalam keluarga kartu, termasuk saat foto portrait benar-benar dimuat.
- Alignment sidebar benar pada expanded/collapsed/tablet/mobile; active state tidak menggeser geometri.
- Jarak section, kepadatan listing, dan hierarki CTA diterima melalui review tampilan utuh, bukan hanya angka CSS.
- Tidak ada tinggi konten tetap yang dipakai untuk menyembunyikan masalah komposisi tanpa alasan yang disepakati.
- Tidak ada strip karakter terpisah di hero Spesialis. Carousel berisi tiga baris kartu kanan–kiri–kanan, dapat dijeda, dan menghormati reduced motion. Carousel kartu sudah diimplementasikan atas instruksi eksplisit pengguna; persetujuan audit tetap diperlukan untuk perombakan UI lainnya.
- Tes dan build hijau diperlukan, tetapi **tidak cukup** untuk menyatakan UI rapi. Persetujuan visual pengguna tetap menjadi gate.

---

<details>
<summary>Arsip review 24 Oktober 2026 — dipertahankan untuk riwayat, bukan arahan desain aktif</summary>

## Review desain AIPEDIA per halaman (arsip)

**Tanggal:** 24 Oktober 2026  
**Cakupan:** halaman yang terdaftar di `src/pages`, komponen bersama, dan tampilan beranda yang berjalan di `http://localhost:4321/`.

Dokumen ini adalah review visual dan arahan perbaikan, bukan perubahan UI. Tombol timbul adalah pilihan desain yang disengaja dan dipertahankan. Fokus review adalah komposisi halaman, susunan konten, hierarki visual, palet warna, tipografi, serta penggunaan visual pendukung.

## Ringkasan temuan

Kesan datar terutama muncul dari komposisi dan distribusi visual yang terlalu seragam:

- Banyak bagian memakai latar pucat yang sama, rata tengah, dan ritme kartu yang serupa; mata tidak mendapat perubahan fokus yang berarti saat menggulir.
- Biru, amber/gold, hijau status, dan abu-abu belum memiliki pembagian peran yang konsisten. Gold juga tercatat sebagai aksen high-impact, sehingga perlu dibatasi jelas agar tidak bersaing dengan warna aksi.
- Pill, badge, statistik, garis pemisah, dan CTA tersebar di berbagai section. Banyak elemen meminta perhatian bersamaan, tetapi belum ada satu visual utama yang memberi identitas kuat.

**Arah yang disarankan:** pertahankan tombol timbul. Bangun karakter lewat komposisi hero, kontras antarsection, tipografi, gambar/preview nyata, dan jeda visual. Tidak perlu mengubah treatment tombol untuk memberi halaman lebih banyak rasa; variasikan susunan dan warna section.

## Pelajaran dari situs referensi

### God of Prompt

[God of Prompt](https://godofprompt.ai/) memakai struktur landing yang berangkat dari satu janji besar (“Everything You Need to Win With AI”), diikuti dua jalur tindakan, logo/bukti kepercayaan, angka produk, lalu kategori prompt yang dapat dijelajahi. Setelah itu mereka memperlihatkan fitur lewat demonstrasi konteks prompt, paket unggulan, produk baru, cerita pendiri, testimoni, bukti manfaat, newsletter, FAQ, dan CTA penutup. Ini memberi landing alur dari **janji → bukti → cara kerja/produk → kepercayaan → keberatan → keputusan**.

Secara visual, tampilan yang saya lihat memakai latar putih berpola titik sangat halus, navigasi hitam, ilustrasi utama bergaya line-art, tipografi display besar, serta aksen kuning terang dan hitam. Logo mitra dan statistik menjadi bukti sosial dengan warna lebih tenang. Identitas visual muncul dari ilustrasi, tipografi, dan komposisi yang kontras. Hal yang layak diadaptasi adalah satu ilustrasi khas, pengelompokan kategori yang mudah dipindai, demonstrasi fitur yang menunjukkan hasil nyata, serta kontras antara bagian editorial dan bagian produk.

Yang perlu dihindari: meniru semua section sekaligus. Homepage God of Prompt sangat panjang dan mengulang paket/CTA berkali-kali; untuk AIPEDIA, pilih proof dan section yang benar-benar membantu pengguna memahami katalog dan memutuskan langkah berikutnya.

### AI Black Magic

[AI Black Magic](https://aiblackmagic.com/) membuka dengan klaim audiens dan keberlanjutan update, lalu menampilkan antarmuka library, logo organisasi, demo koneksi ke Claude/ChatGPT, penjelasan pendekatan “no fluff”, contoh kategori konten, pencarian, konten terbaru, persona pengguna, social proof, pricing, FAQ, dan CTA akhir. Struktur ini membuat produk terasa nyata karena yang dijual langsung diperlihatkan dalam konteks pemakaian: preview prompt, agent/skill, tutorial, workflow, dan pencarian.

Hero yang saya lihat menggunakan gradient warna lime–biru–ungu dengan headline hitam dan highlight neon lime; tombol CTA memakai lime, kontras tinggi. Setelah hero, bagian konten berganti antara surface terang, teks besar, visual produk, dan section yang lebih padat. Ini memberi energi dan kedalaman, tetapi gradien jenuh dan highlight neon adalah identitas yang sangat kuat-jangan dipindahkan ke AIPEDIA secara mentah.

Yang layak diadaptasi adalah preview materi yang benar-benar berasal dari produk, contoh hasil/flow, section “baru minggu ini”, penjelasan jelas untuk siapa produk dibuat, dan satu pencarian yang terlihat berfungsi. Jadikan kategori produk beragam secara isi, tetapi tetap satukan warna dan komponen dasarnya. Hindari klaim angka, frekuensi update, atau bukti sosial kecuali memang terverifikasi di AIPEDIA.

### Terjemahan referensi untuk AIPEDIA

- **Warna:** jangan menjadikan seluruh landing putih-ke-abu-abu dengan aksen biru tipis. Pertahankan biru sebagai aksen aksi, lalu tambahkan **kuning hangat sebagai aksen ketiga**. Kandidat awal: `#F2C94C` untuk highlight/elemen kecil dengan teks gelap; cek kontras pada ukuran teks dan kondisi aktual sebelum dipakai. Tempatkan kuning hanya pada satu peran di tiap area-misalnya highlight kata di hero, satu label unggulan, atau detail ilustrasi-dan hindari mewarnai semua badge/harga/CTA sekaligus. Hijau dan merah tetap khusus untuk status. Jangan meniru neon lime AI Black Magic atau kuning terang God of Prompt secara mentah.
- **Gradient hitam:** gunakan sebagai warna bidang untuk satu atau dua block yang memang perlu menjadi titik fokus-bukan lapisan di semua kartu. Kandidat terbaik adalah hero landing atau CTA penutup; pilih salah satu sebagai block gelap utama, dan gunakan block kedua hanya bila alur konten membutuhkannya. Arah warna yang disarankan: charcoal `#17191F` menuju navy gelap `#20283A`, dengan peralihan lembut; hindari hitam pekat penuh agar tetap punya nuansa dan teks tidak terasa keras. Di dalam block, pakai judul putih, copy putih redup dengan kontras memadai, biru untuk aksi yang sesuai sistem, dan kuning `#F2C94C` untuk satu highlight kecil. Jangan menggunakan kuning sebagai body text atau memenuhi block dengan banyak elemen aksen.
- **Komposisi:** variasikan section terang, block gradient gelap pilihan, lalu kembali ke section terang. Pergantian ini menandai bab konten dan memberi ritme saat scroll. Buat hero asimetris: copy dan CTA di satu sisi, preview prompt/library atau ilustrasi brand di sisi lain. Jika hero menggunakan gradient gelap, CTA penutup sebaiknya memakai section terang atau visual berbeda agar tidak terasa mengulang.
- **Bukti produk:** ganti sebagian kartu generik dengan preview materi sungguhan-potongan prompt yang dapat disalin, contoh sebelum/sesudah, cuplikan kursus, atau langkah workflow. Ini cara paling langsung untuk memberi landing “feels” dan kepercayaan.
- **Kepadatan:** setiap section perlu punya tugas yang jelas dan satu heading yang membawa cerita maju. Ringkas section yang mengulang statistik, manfaat, atau ajakan beli.
- **Kartu dan tombol:** tombol timbul tetap dipakai sesuai desain. Bedakan section dan jenis konten lewat layout, warna latar, tipografi, serta gambar/preview; jangan mengandalkan treatment tombol untuk membentuk hierarki halaman.

## Sistem visual lintas halaman - prioritas P0

1. **Tetapkan peran warna dan karakter brand.** Pertahankan biru untuk aksi, coba kuning hangat `#F2C94C` sebagai aksen ketiga dengan teks gelap, dan simpan hijau/merah untuk status. Batasi kuning ke highlight kecil; jangan jadikan warna semua tombol atau badge.
2. **Tentukan satu block gradient gelap sebagai focal point landing.** Mulai dari hero *atau* CTA akhir dengan gradient charcoal `#17191F` ke navy gelap `#20283A`; gunakan block lain hanya bila punya peran cerita yang berbeda. Terapkan putih untuk judul, copy redup yang tetap terbaca, biru pada aksi yang relevan, dan satu highlight kuning.
3. **Susun hierarki melalui layout.** Gunakan lebar, alignment, skala heading, komposisi visual, dan ruang antarsection untuk menentukan fokus. Tombol timbul tetap mengikuti keputusan desain yang ada.
4. **Variasikan ritme section.** Susun section terang, block gradient gelap pilihan, lalu kembali ke dasar terang. Gunakan gambar editorial, preview materi, atau demo produk untuk memecah repetisi kartu.
5. **Satukan geometri.** Gunakan radius sedang untuk kartu dan field, radius penuh khusus chip dan tombol. Tombol utama, tombol sekunder, dan CTA yang saat ini punya implementasi lokal perlu mengikuti tinggi, padding, radius, serta state hover/active/focus yang sama.
6. **Kurangi aksen dekoratif berulang.** Badge seperti “PRO”, “GRATIS”, “HEMAT”, angka statistik, eyebrow, dan garis pemisah perlu dipakai berdasarkan fungsi. Banyak label kapital/berwarna di satu viewport membuat tampilan terasa seperti promosi yang saling bersaing.
7. **Perjelas ritme layout.** Tetapkan jarak antarsection, lebar baca teks, ukuran heading, dan kepadatan kartu. Hindari judul dan deskripsi berulang yang tidak memberi informasi baru.

## Review per halaman

| Halaman / route | Prioritas | Review dan status perbaikan |
|---|---:|---|
| **Beranda** `/` | P1 | **Selesai:** Hero asimetris dengan copy fokus konversi, 3-langkah workflow dengan tipografi bersih (14px), tombol timbul tanpa ikon panah berlebih, pembuktian terverifikasi. |
| **Katalog** `/catalog` | P1 | **Selesai:** Rute standar `/catalog`, bundel unggulan terkurasi, list poin tipografis (`•`) tanpa emoji bintang atau ikon centang berulang. |
| **Detail produk dinamis** `/products/[slug]` | P1 | **Selesai:** Rute standar `/products/[slug]`, sticky box checkout dengan poin keuntungan rapi, section "Yang Anda Dapatkan" menggunakan bullet tipografis, note garansi tanpa ikon shield dekoratif. |
| **Library** `/library` | P1 | **Selesai:** Highlight materi baru tanpa emoji api (`🔥`), search bar fungsional, tabs kategori bersih, dan kartu prompt bersih dari fake code-well atau decorative badges. |
| **Kategori/subkategori library dinamis** `/library/[...slug]` | P2 | Rute library dinamis dengan breadcrumb jelas dan pemisahan navigasi kategori vs daftar konten. |
| **Dashboard** `/dashboard` | P1 | **Selesai:** Workspace header tenang, hitungan materi terbuka, search ⌘K fungsional, dan tautan aksi tanpa ikon panah chevron yang redundan. |
| **Detail resource dinamis** `/r/[...slug]` | P1 | **Selesai:** Tipografi baca fokus dan nyaman, tombol salin tactile yang fungsional, serta panel akses/lock yang bersih tanpa dekorasi berlebihan. |
| **Berita / daftar artikel** `/news` | P2 | **Selesai:** Grid editorial artikel bersih, form newsletter terintegrasi, dan tipografi judul tajam tanpa badge gold yang bersaing dengan tombol aksi. |
| **Berita / detail artikel** `/news/[slug]` | P2 | **Selesai:** Lebar baca optimal, cover pembuka visual, share button fungsional, related articles dengan ukuran teks terbaca (14px). |
| **Tentang** `/about` | P2 | **Selesai:** Rute standar `/about`, narasi manusiawi dengan 3 wayfinder prinsip tipografis (`01 / PRINSIP`, `02 / MODEL`, `03 / IMPLEMENTASI`), tanpa kotak ikon dekoratif. |
| **Kontak** `/contact` | P2 | **Selesai:** Rute standar `/contact`, kartu channel kontak berbasis tipografi bersih tanpa kotak ikon warna-warni, form feedback instan. |
| **Masuk** `/login` | P2 | **Selesai:** Rute standar `/login`, kartu fokus tenang, ukuran teks terbaca (14px), tombol Google netral dan tombol submit timbul. |
| **Daftar** `/register` | P2 | **Selesai:** Rute standar `/register`, form terstruktur, persetujuan syarat ketentuan dengan teks terbaca (14px). |
| **Lupa kata sandi** `/forgot-password` | P3 | **Selesai:** Rute standar `/forgot-password`, formulir pemulihan tenang dengan tautan kembali yang jelas. |
| **Akun** `/account` | P2 | **Selesai:** Rute standar `/account`, profil pengguna bersih, riwayat pesanan dengan badge status semantik, menu pengaturan tipografis tanpa kotak ikon berwarna. |
| **Pembayaran selesai** `/payment/success` | P1 | **Selesai:** Rute standar `/payment/success`, hero status semantik (paid/pending/failed), ringkasan transaksi tajam, instruksi langkah selanjutnya dengan teks terbaca (14px). |
| **404** `/404` | P3 | **Selesai:** Pesan ringkas, navigasi kembali ke beranda/katalog yang jelas. |
| **Template halaman** `/template` | P3 | Template komponen internal bersih untuk konsistensi layout sistem. |

## Urutan pengerjaan yang disarankan

1. **P0 - Kunci sistem visual:** tetapkan peran biru, kuning aksen, warna status, tipografi, lebar konten, dan ritme section.
2. **P1 - Alur inti:** beranda → katalog → detail produk → library/resource → dashboard → status pembayaran.
3. **P2 - Konten dan akun:** artikel, tentang, kontak, masuk/daftar, dan akun.
4. **P3 - Halaman pendukung:** lupa password, 404, template.

## Catatan cakupan

Review ini memakai struktur dan style source di `src/pages`, `src/layouts`, `src/components`, `src/styles/tokens.css`, serta inspeksi beranda lokal. Halaman dinamis ditinjau sebagai template dan rekomendasinya berlaku untuk seluruh slug yang dihasilkan data. Belum ada screenshot visual untuk setiap route, jadi detail kondisi runtime seperti variasi konten tertentu, viewport sempit, dan data pengguna belum diverifikasi satu per satu. Route kebijakan/ketentuan yang ditautkan dari UI tidak tampak sebagai file di `src/pages`; sebaiknya diperiksa sebagai tindak lanjut cakupan produk.

</details>

