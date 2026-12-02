import { z } from "zod";
import type { Assistant } from "./assistants";
import { assistantCategories } from "./assistants";

/**
 * Per-specialist long-form sales copy for the data-driven sales template
 * (`/spesialis/[slug]`). Identity, pricing, and avatar come from the
 * specialist SSOT (`_docs/database/assistants.json`, surfaced through
 * `src/data/assistants.ts`); only page copy lives here.
 *
 * Entries are optional per specialist: specialists without an entry get a
 * generic page built from SSOT fields only (see deriveSpecialistPageCopy).
 * Rich sections (problems, comparison, capabilities, platforms) render only
 * when copy provides them — no fabricated claims for uncustomized pages.
 */

const iconSvgSchema = z.string().min(1); // inner SVG path markup, 24x24 viewBox

export const specialistPageSchema = z.object({
  id: z.string().min(1), // must match assistants SSOT id
  metaTitle: z.string().min(1),
  metaDescription: z.string().min(1),
  hero: z.object({
    eyebrow: z.string().min(1), // "<Name> by AIPEDIA"
    headline: z.string().min(1),
    headlineAccent: z.string().min(1),
    description: z.string().min(1),
    pills: z.array(z.string().min(1)).min(1),
    ctaLabel: z.string().min(1),
    secondaryCtaLabel: z.string().min(1),
    disclaimer: z.string().min(1),
    avatarTagline: z.string().min(1),
  }),
  problemsSection: z
    .object({
      kicker: z.string().min(1),
      title: z.string().min(1),
      subtitle: z.string().min(1),
      items: z.object({ title: z.string().min(1), desc: z.string().min(1), icon: iconSvgSchema }).array().min(1),
    })
    .optional(),
  comparison: z
    .object({
      title: z.string().min(1),
      subtitle: z.string().min(1),
      specialistBadge: z.string().min(1),
      genericTitle: z.string().min(1).optional(), // default: "ChatGPT Generic"
      items: z.object({ generic: z.string().min(1), specialist: z.string().min(1) }).array().min(1),
    })
    .optional(),
  capabilitiesSection: z
    .object({
      kicker: z.string().min(1),
      title: z.string().min(1),
      subtitle: z.string().min(1),
      items: z.object({ title: z.string().min(1), desc: z.string().min(1), image: z.string().min(1) }).array().min(1),
    })
    .optional(),
  platformsSection: z
    .object({
      title: z.string().min(1),
      subtitle: z.string().min(1),
      items: z
        .object({ name: z.string().min(1), badge: z.string().min(1), desc: z.string().min(1), icon: z.string().min(1) })
        .array()
        .min(1),
    })
    .optional(),
  pricing: z.object({
    title: z.string().min(1),
    subtitle: z.string().min(1),
    singleName: z.string().min(1),
    singleDescription: z.string().min(1),
    singleFeatures: z.array(z.string().min(1)).min(1),
    singleCtaText: z.string().min(1),
    bundleDescription: z.string().min(1),
    bundleFeatures: z.array(z.string().min(1)).min(1),
    bundleCtaText: z.string().min(1),
  }),
  faqHeader: z.string().min(1).optional(), // default: "Pertanyaan Seputar <name>"
  faqs: z.object({ q: z.string().min(1), a: z.string().min(1) }).array().min(1).optional(),
  closing: z.object({
    title: z.string().min(1),
    subtitle: z.string().min(1),
    ctaLabel: z.string().min(1),
  }),
});

export type SpecialistPageCopy = z.infer<typeof specialistPageSchema>;

/** Truthful generic FAQs used when a specialist has no custom copy entry. */
export const DEFAULT_FAQS: { q: string; a: string }[] = [
  {
    q: "Ini prompt biasa atau aplikasi?",
    a: "Spesialis ini adalah CustomGPT yang langsung berjalan di dalam akun ChatGPT Anda. Anda tinggal klik link dan langsung bisa tanya jawab tanpa instalasi tambahan.",
  },
  {
    q: "Apakah ini langganan bulanan?",
    a: "Tidak ada langganan bulanan. Anda hanya bayar satu kali untuk akses selamanya (lifetime access).",
  },
  {
    q: "Apakah harus pakai akun ChatGPT Plus yang berbayar?",
    a: "Tidak harus. Spesialis ini dirancang agar dapat digunakan baik pada akun ChatGPT Free maupun Plus.",
  },
  {
    q: "Apakah ada garansi jika tidak cocok?",
    a: "Kami menyediakan garansi 7 hari uang kembali 100% jika Anda sudah mencoba dan merasa hasilnya tidak sesuai dengan klaim di halaman ini.",
  },
];

/** Build a generic, SSOT-only copy entry for specialists without custom copy. */
export function deriveSpecialistPageCopy(assistant: Assistant): SpecialistPageCopy {
  const categoryLabel = assistantCategories[assistant.category].name;
  return {
    id: assistant.id,
    metaTitle: `${assistant.name} — AI ${assistant.role} | AIPEDIA`,
    metaDescription: `${assistant.description} Konsultasi langsung dengan ${assistant.name} via CustomGPT di akun ChatGPT Anda.`,
    hero: {
      eyebrow: `${assistant.name} by AIPEDIA`,
      headline: `Kenalan dengan ${assistant.name},`,
      headlineAccent: `AI Spesialis ${categoryLabel}.`,
      description: assistant.description,
      pills: [`Fokus: ${assistant.role}`, "CustomGPT di ChatGPT", "Bayar sekali, akses lifetime"],
      ctaLabel: `Dapatkan ${assistant.name} Sekarang`,
      secondaryCtaLabel: "Lihat Penawaran",
      disclaimer: "*Dirancang untuk pelaku bisnis dan profesional Indonesia.",
      avatarTagline: assistant.role,
    },
    pricing: {
      title: "Pilih Paket Spesialis Anda",
      subtitle: "Investasi satu kali untuk asisten AI yang siap membantu pekerjaan Anda setiap hari.",
      singleName: `${assistant.name} Only`,
      singleDescription: `Akses penuh ke AI CustomGPT ${assistant.name} (${assistant.role})`,
      singleFeatures: [
        `${assistant.name} CustomGPT (${assistant.role})`,
        "Konsultasi interaktif via ChatGPT",
        "Contoh prompt dan panduan memulai",
        "Kompatibel ChatGPT Free maupun Plus",
      ],
      singleCtaText: `Ambil ${assistant.name}`,
      bundleDescription: `Dapatkan ${assistant.name} + 16 AI Spesialis Lainnya (Full Bundle)`,
      bundleFeatures: [
        `Semua fitur paket ${assistant.name} Only`,
        "+ 16 AI Spesialis lainnya (Copywriting, Pajak, Keuangan, dll)",
        "Bonus Prompt Library & Template SOP Bisnis",
        "Akses seumur hidup termasuk pembaruan materi",
      ],
      bundleCtaText: "Ambil Bundle Lengkap",
    },
    closing: {
      title: `Mulai Konsultasi dengan ${assistant.name}`,
      subtitle: assistant.description,
      ctaLabel: `Ambil ${assistant.name} Sekarang`,
    },
  };
}

/**
 * Resolve copy for a specialist: custom entry when present, otherwise the
 * generic SSOT-derived page. Exported for unit tests.
 */
export function resolveSpecialistPageCopy(assistant: Assistant): SpecialistPageCopy {
  const custom = specialistPages.find((p) => p.id === assistant.id);
  if (custom) return custom;
  const derived = deriveSpecialistPageCopy(assistant);
  return { ...derived, faqs: DEFAULT_FAQS };
}

/** Custom long-form copy; empty entries fall back to deriveSpecialistPageCopy. */
export const specialistPages: SpecialistPageCopy[] = [
  {
    id: "mita",
    metaTitle: "Mita — AI Konsultan Meta Ads & Funnel untuk Bisnis Indonesia",
    metaDescription:
      "AI Spesialis Meta Ads yang tau kapan iklan harus dimatikan, kapan harus di-scale. Evaluasi funnel, audit adset boncos dalam 5 menit, dan kalkulator ROAS.",
    hero: {
      eyebrow: "Mita by AIPEDIA",
      headline: "Iklan Boncos Terus?",
      headlineAccent: "Biar Mita yang Auditin 5 Menit.",
      description:
        "AI Spesialis Meta Ads yang tau kapan iklan harus dimatikan, kapan harus di-scale. Dilatih khusus dengan 11 playbook optimasi pasar Indonesia.",
      pills: ["Audit Metrik Ads Manager", "3 Angle Iklan & Copywriting", "Kalkulator Budget & ROAS"],
      ctaLabel: "Dapatkan Mita Sekarang",
      secondaryCtaLabel: "Lihat Kemampuan Mita",
      disclaimer: "*Dirancang untuk advertiser, pemilik toko online, UMKM, dan digital marketer Indonesia.",
      avatarTagline: "Meta Ads & Funnel Specialist",
    },
    problemsSection: {
      kicker: "PROBLEM ADVERTISER",
      title: "Iklan Meta Anda Sering Boncos?",
      subtitle: "Tiga penyakit utama yang bikin budget promosi habis tanpa hasil penjualan.",
      items: [
        {
          title: "Spend 500rb Gak Ada yang Beli",
          desc: "Sudah bakar budget iklan harian tapi konversi penjualan nihil. Margin keuntungan habis hanya untuk bayar biaya impresi dan traffic.",
          icon: `<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>`,
        },
        {
          title: "CTR Bagus Tapi Gak Closing",
          desc: "Banyak audiens yang mengklik link iklan Anda, tapi begitu masuk ke landing page atau chat WhatsApp, tidak ada satupun yang membeli.",
          icon: `<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>`,
        },
        {
          title: "Takut Scale, Takut Boncos",
          desc: "Saat iklan sedang bagus-bagusnya, Anda bingung dan ragu untuk menaikkan budget karena takut performa drop atau algoritma reset.",
          icon: `<path d="M12 9v4M12 17h.01M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" stroke-linecap="round" stroke-linejoin="round"/>`,
        },
      ],
    },
    comparison: {
      title: "Kenapa Tanya Iklan ke ChatGPT Biasa Tidak Cukup?",
      subtitle:
        "AI umum tidak tahu benchmark metrik di pasar lokal. Mita membawa kerangka berpikir media buyer berpengalaman.",
      specialistBadge: "BENCHMARK INDONESIA",
      items: [
        {
          generic: "Hanya menyarankan tips generik seperti 'coba perluas targeting minat'",
          specialist: "Diagnosa metrik presisi: identifikasi bottleneck (Creative vs LP vs Offer)",
        },
        {
          generic: "Tidak paham batas standar CTR, CPR, dan CPM pasar Indonesia",
          specialist: "11 Knowledge base Meta Ads pasar Indonesia + benchmark industri lokal",
        },
        {
          generic: "Menulis copy iklan yang kaku dan berisiko terkena penalty Meta Policy",
          specialist: "Formula copywriting konversi tinggi yang aman dari kata-kata banned iklan",
        },
        {
          generic: "Tidak bisa memberikan rekomendasi scaling budget matematis",
          specialist: "Kalkulator target ROAS, batas CAC maksimal, dan panduan scaling 20% rule",
        },
      ],
    },
    capabilitiesSection: {
      kicker: "KEMAMPUAN UTAMA",
      title: "Kemampuan Spesialis Mita",
      subtitle: "Sparring partner harian saat Anda mengatur campaign di Ads Manager.",
      items: [
        {
          title: "Audit Iklan Boncos 5 Menit",
          desc: "Ketik atau paste metrik Ads Manager Anda (CTR, CPC, CPR, Frequency), Mita langsung beri diagnosa tajam: matikan atau pertahankan.",
          image: "/screenshots/1.png",
        },
        {
          title: "Bikin 3 Angle Iklan Otomatis",
          desc: "Generate variasi copy, hook 3 detik pembuka, headline konversi, dan penawaran (offer) yang siap dites split A/B.",
          image: "/screenshots/2.png",
        },
        {
          title: "Kalkulator Budget & ROAS",
          desc: "Hitung batas maksimal Customer Acquisition Cost (CAC) dan target Break-Even ROAS secara akurat berdasarkan margin bisnismu.",
          image: "/screenshots/3.png",
        },
        {
          title: "Review Creative Sebelum Tayang",
          desc: "Dapatkan feedback objektif mengenai hook visual, headline gambar, dan keselarasan pesan sebelum Anda membakar budget promosi.",
          image: "/screenshots/4.png",
        },
        {
          title: "Aturan Pasti: Kapan Scale, Kapan Cut",
          desc: "SOP jelas membaca status Learning Limited, frekuensi adset jenuh, dan threshold CPA agar scale iklan terarah dan aman.",
          image: "/screenshots/5.png",
        },
        {
          title: "Siap Sedia 24 Jam Penuh",
          desc: "Mita siap menjadi sparring partner kapanpun Anda membuka Ads Manager di malam hari untuk evaluasi performa campaign.",
          image: "/screenshots/6.png",
        },
      ],
    },
    platformsSection: {
      title: "Tersedia di Platform yang Biasa Anda Pakai",
      subtitle: "Gunakan langsung di akun ChatGPT Anda atau jalankan audit mendalam lewat Claude.",
      items: [
        {
          name: "ChatGPT (CustomGPT)",
          badge: "Free & Plus",
          desc: "Konsultasi interaktif cepat, tanya-jawab strategi adset, dan diagnosis metrik harian langsung via aplikasi ChatGPT.",
          icon: "/vendors/chatgpt.svg",
        },
        {
          name: "Claude (Skills & Logic)",
          badge: "Audit Mendalam",
          desc: "Unggah ekspor file CSV dari Ads Manager untuk dianalisis secara menyeluruh dengan logika pemrosesan data tinggi.",
          icon: "/vendors/claude.svg",
        },
        {
          name: "IDE & AI Agents (Codex)",
          badge: "Workflow Otomatis",
          desc: "Eksekusi SOP marketing & audit report langsung di dalam workspace IDE Cursor atau VSCode secara terstruktur.",
          icon: "/vendors/codex.svg",
        },
      ],
    },
    pricing: {
      title: "Pilih Paket Spesialis Anda",
      subtitle: "Investasi satu kali untuk menghemat jutaan rupiah budget iklan yang boncos.",
      singleName: "Mita Only",
      singleDescription: "Akses penuh ke AI CustomGPT Mita (Meta Ads Specialist)",
      singleFeatures: [
        "Mita CustomGPT (11 Meta Ads Knowledge Bases)",
        "Audit metrik campaign, adset, & creative",
        "Generator copy iklan & formula hook anti-skip",
        "Kompatibel ChatGPT Free maupun Plus",
      ],
      singleCtaText: "Ambil Mita",
      bundleDescription: "Dapatkan Mita + 16 AI Spesialis Lainnya (Full Bundle)",
      bundleFeatures: [
        "Semua fitur paket Mita Only",
        "+ 16 AI Spesialis lainnya (Copywriting, Video, Desain, dll)",
        "Bonus Prompt Library & SOP Marketing Bisnis",
        "Akses seumur hidup termasuk pembaruan materi",
      ],
      bundleCtaText: "Ambil Bundle Paling Laku",
    },
    faqHeader: "Pertanyaan Seputar Mita",
    faqs: [
      {
        q: "Ini prompt biasa atau aplikasi?",
        a: "Mita adalah CustomGPT cerdas yang sudah dibekali 11 knowledge base playbook Meta Ads. Anda tinggal klik link dan langsung bisa berdiskusi di dalam akun ChatGPT Anda.",
      },
      {
        q: "Bedanya paket Mita Only dan Bundle 17 Spesialis?",
        a: "Paket Mita Only hanya mencakup Mita (Spesialis Meta Ads). Paket bundle memberikan Mita PLUS 16 AI Spesialis lainnya (Copywriting, Desain, Website, Pajak, Keuangan, SEO, dsb).",
      },
      {
        q: "Apakah Mita bisa mengoperasikan Ads Manager saya secara otomatis?",
        a: "Tidak. Mita adalah asisten konsultan strategi. Anda memberikan data/screenshot metrik atau brief, lalu Mita memberikan analisa, copy, dan arahan tindakan yang harus Anda lakukan.",
      },
      {
        q: "Apakah harus pakai akun ChatGPT Plus yang berbayar?",
        a: "Tidak harus! CustomGPT Mita dirancang agar dapat digunakan baik pada akun ChatGPT Free maupun ChatGPT Plus.",
      },
      {
        q: "Bagaimana jika saya masih pemula di Meta Ads?",
        a: "Mita sangat ramah pemula. Mita akan memandu Anda mulai dari memilih struktur campaign, merancang angle penawaran, hingga membaca metrik iklan tanpa istilah rumit yang membingungkan.",
      },
      {
        q: "Apakah ada garansi jika tidak cocok?",
        a: "Kami menyediakan garansi 7 hari uang kembali 100% jika Anda sudah mencoba berkonsultasi dengan Mita dan merasa saran yang diberikan tidak sesuai dengan klaim di halaman ini.",
      },
    ],
    closing: {
      title: "Stop Buang Budget Iklan Tanpa Arah",
      subtitle: "Ajak Mita mengaudit campaign Anda hari ini dan temukan kebocoran funnel bisnismu.",
      ctaLabel: "Ambil Mita Sekarang",
    },
  },
  {
    id: "teja",
    metaTitle: "TEJA — Asisten AI Spesialis Pajak UMKM Indonesia",
    metaDescription:
      "AI Spesialis Pajak UMKM: hitung PPh Final 0.5% otomatis, panduan Coretax DJP step-by-step, simulasi denda, dan konsultasi 24 jam dengan bahasa santai.",
    hero: {
      eyebrow: "TEJA by AIPEDIA",
      headline: "Pusing Urusan Pajak UMKM?",
      headlineAccent: "Biar TEJA yang Bantuin.",
      description:
        "AI Spesialis Pajak UMKM yang siap bantu hitung PPh Final 0.5%, panduan lapor Coretax, dan jawab kebingungan harian seputar pajak bisnismu 24/7.",
      pills: ["Update Aturan 2026", "Panduan Coretax Step-by-Step", "Bahasa Warung, Bukan Pasal UU"],
      ctaLabel: "Dapatkan TEJA Sekarang",
      secondaryCtaLabel: "Lihat Kemampuan TEJA",
      disclaimer: "*Disclaimer: TEJA adalah AI asisten edukasi pajak bisnis, bukan konsultan pajak resmi berkantor hukum.",
      avatarTagline: "Pajak UMKM Specialist",
    },
    problemsSection: {
      kicker: "PROBLEM UMUM",
      title: "Urusan Pajak Bisnis Bikin Pusing?",
      subtitle: "Tantangan nyata yang sering dialami pemilik usaha di Indonesia.",
      items: [
        {
          title: "Pusing Lapor Pajak",
          desc: "Masih bingung cara lapor PPh Final UMKM dan SPT Tahunan? TEJA bantu jelaskan aturannya step-by-step tanpa ribet.",
          icon: `<path d="M12 9v4M12 17h.01M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" stroke-linecap="round" stroke-linejoin="round"/>`,
        },
        {
          title: "Takut Kena Denda",
          desc: "Sering was-was dapat surat imbauan dari kantor pajak karena telat lapor atau salah hitung kewajiban pajak bulanan?",
          icon: `<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>`,
        },
        {
          title: "Konsultan Pajak Mahal",
          desc: "Mau tanya-tanya seputar pajak bisnis UMKM tapi budget belum cukup untuk sewa konsultan pajak bulanan?",
          icon: `<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>`,
        },
      ],
    },
    comparison: {
      title: "Kenapa ChatGPT Biasa Berbahaya untuk Pajak?",
      subtitle: "AI generik dilatih dengan data global lama. TEJA di-training khusus dengan peraturan pajak Indonesia terbaru.",
      specialistBadge: "UPDATE 2026 & AKURAT",
      genericTitle: "ChatGPT / Gemini Generic",
      items: [
        {
          generic: "Jawaban sering memakai acuan aturan pajak lama yang sudah tidak berlaku",
          specialist: "Knowledge base update 2026: regulasi PMK PPh Final 0.5% & sistem Coretax terbaru",
        },
        {
          generic: "Belum paham sistem alur Coretax DJP yang baru diluncurkan",
          specialist: "Panduan teknis Coretax DJP step-by-step mulai dari login sampai lapor",
        },
        {
          generic: "Menjelaskan dengan bahasa pasal undang-undang yang rumit dan bikin bingung",
          specialist: "Menjelaskan dengan bahasa warung sehari-hari + simulasi angka omzet Anda",
        },
        {
          generic: "Hitungan denda dan simulasi sanksi sering ngawur dan tidak akurat",
          specialist: "Simulasi estimasi denda terkalibrasi sesuai ketentuan resmi Pasal 7 KUP",
        },
      ],
    },
    capabilitiesSection: {
      kicker: "FITUR & KEMAMPUAN",
      title: "Kemampuan Spesialis TEJA",
      subtitle: "Didesain khusus untuk mempermudah operasional perpajakan bisnis harian.",
      items: [
        {
          title: "Konsultasi Pajak UMKM",
          desc: "Tanya apa saja seputar pajak UMKM, TEJA bantu jelaskan dengan bahasa warung yang mudah dipahami—bukan bahasa pasal UU.",
          image: "/screenshots/1.png",
        },
        {
          title: "Panduan Lapor Pajak",
          desc: "Dapatkan panduan step-by-step cara lapor SPT Tahunan dan SPT Masa secara online tanpa perlu datang antre di kantor pajak.",
          image: "/screenshots/2.png",
        },
        {
          title: "Hitung PPh Final Otomatis",
          desc: "Cukup berikan total omzet bulanan Anda, TEJA hitungkan PPh Final 0.5% secara instan dan tepat untuk bisnis Anda.",
          image: "/screenshots/3.png",
        },
        {
          title: "Simulasi Estimasi Denda",
          desc: "Telat bayar atau lapor? TEJA bantu hitung estimasi potensi sanksi sesuai Pasal 7 KUP agar Anda bisa mempersiapkan antisipasi.",
          image: "/screenshots/4.png",
        },
        {
          title: "Panduan Coretax DJP",
          desc: "Bingung sistem perpajakan baru? TEJA pandu alur pemakaian Coretax mulai dari aktivasi akun sampai submit SPT online.",
          image: "/screenshots/5.png",
        },
        {
          title: "Siap 24 Jam Kapan Saja",
          desc: "Konsultasi kapan pun Anda butuh, bahkan saat sedang rekap pembukuan malam hari. TEJA selalu standby tanpa hari libur.",
          image: "/screenshots/6.png",
        },
      ],
    },
    platformsSection: {
      title: "Tersedia di Platform yang Biasa Kamu Pakai",
      subtitle: "Langsung terhubung dengan akun ChatGPT atau Claude Anda tanpa perlu instalasi aplikasi baru.",
      items: [
        {
          name: "ChatGPT (CustomGPT)",
          badge: "Free & Plus",
          desc: "Konsultasi tanya-jawab pajak UMKM, simulasi hitungan PPh Final 0.5%, dan panduan Coretax via ChatGPT.",
          icon: "/vendors/chatgpt.svg",
        },
        {
          name: "Claude (Skills & Logic)",
          badge: "Analisis Laporan",
          desc: "Unggah rekap omzet atau laporan keuangan Excel/CSV untuk dianalisis kewajiban perpajakannya secara detail.",
          icon: "/vendors/claude.svg",
        },
      ],
    },
    pricing: {
      title: "Pilih Paket Spesialis Anda",
      subtitle: "Sekali bayar untuk akses selamanya. Tanpa biaya bulanan atau tagihan tersembunyi.",
      singleName: "TEJA Only",
      singleDescription: "Akses penuh ke AI CustomGPT TEJA (Pajak UMKM)",
      singleFeatures: [
        "Tanya jawab perpajakan UMKM unlimited via ChatGPT",
        "Hitung PPh Final 0.5% otomatis dari omzet usaha",
        "Panduan alur Coretax DJP sampai lapor tuntas",
        "Kompatibel ChatGPT versi Free maupun Plus",
      ],
      singleCtaText: "Ambil TEJA",
      bundleDescription: "Dapatkan TEJA + FINA (Finance) + 15 AI Spesialis Lainnya",
      bundleFeatures: [
        "Semua fitur paket TEJA Only",
        "+ AI FINA (Finance & Cash Flow Specialist)",
        "+ 15 AI Spesialis lainnya (Full Ekosistem)",
        "Bonus Template Excel SOP Keuangan & Pembukuan",
        "Akses pembaruan aturan pajak ke depannya",
      ],
      bundleCtaText: "Ambil Bundle Lebih Hemat",
    },
    faqHeader: "Pertanyaan Seputar TEJA",
    faqs: [
      {
        q: "Ini prompt atau aplikasi terpisah?",
        a: "TEJA adalah CustomGPT yang langsung berjalan di dalam platform ChatGPT. Anda tinggal klik link yang diberikan dan langsung bisa tanya jawab tanpa instalasi aplikasi tambahan.",
      },
      {
        q: "Bedanya paket tunggal dan bundle?",
        a: "Paket tunggal hanya mencakup akses TEJA (Spesialis Pajak UMKM). Sedangkan paket bundle memberikan TEJA + FINA (Finance Specialist) + 15 AI Spesialis lainnya dalam ekosistem AIPEDIA.",
      },
      {
        q: "Apakah data keuangan bisnis saya aman?",
        a: "Sangat aman. Kami tidak menyimpan rekaman chat atau angka omzet Anda. Semua percakapan diproses langsung di akun ChatGPT Anda sendiri sesuai standar privasi OpenAI.",
      },
      {
        q: "Apakah TEJA bisa bantu hitung pajak PT atau CV?",
        a: "Bisa banget! TEJA dirancang khusus untuk UMKM (baik Wajib Pajak Orang Pribadi maupun Badan seperti CV/PT) dengan peredaran bruto tertentu.",
      },
      {
        q: "Kalau ada pembaruan aturan pajak baru bagaimana?",
        a: "Database TEJA diperbarui secara berkala mengikuti aturan PMK terbaru dan panduan Coretax resmi pemerintah tanpa biaya tambahan.",
      },
      {
        q: "Apakah bisa dipakai di handphone?",
        a: "Bisa! Selama Anda memiliki aplikasi ChatGPT di smartphone (iOS / Android), TEJA dapat dibuka dan diajak konsultasi kapan saja.",
      },
      {
        q: "Apakah wajib langganan ChatGPT Plus (berbayar)?",
        a: "Tidak wajib. TEJA kompatibel dan bisa langsung digunakan baik pada akun ChatGPT versi Free maupun Plus.",
      },
      {
        q: "Apakah ini sistem langganan bulanan?",
        a: "Tidak ada langganan bulanan. Anda hanya bayar satu kali untuk akses selamanya (lifetime access).",
      },
      {
        q: "Apakah TEJA bisa otomatis lapor langsung ke web DJP?",
        a: "Tidak. TEJA bertindak sebagai asisten edukasi yang menghitung, mensimulasikan, dan memandu alur lapor. Untuk submit resmi, Anda tetap login ke portal DJP / Coretax.",
      },
    ],
    closing: {
      title: "Mulai Hitung Pajak Usahamu Tanpa Pusing",
      subtitle: "Akses TEJA sekarang dan pastikan kewajiban perpajakan bisnismu beres tanpa drama.",
      ctaLabel: "Ambil TEJA Sekarang",
    },
  },
];

/** Lookup custom copy by SSOT id (e.g. "mita"); undefined when none exists. */
export function getSpecialistPageCopy(id: string): SpecialistPageCopy | undefined {
  return specialistPages.find((p) => p.id === id);
}
