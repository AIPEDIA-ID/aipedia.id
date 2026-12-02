import { z } from "zod";

/**
 * Data source for informational services (AI workflow, software development,
 * software QA, web & SEO). Services are NOT checkout SKUs: their CTA is
 * informational (contact form), never a purchase path.
 */

export const serviceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** Icon name from the shared Icon component set. */
  icon: z.string().min(1),
  description: z.string().min(1),
  /** Optional informational CTA href (e.g. "/contact"). Never a checkout SKU. */
  ctaHref: z.string().startsWith("/").optional(),
  ctaLabel: z.string().optional(),
});

export type Service = z.infer<typeof serviceSchema>;

export const services: Service[] = [
  {
    id: "ai-workflow",
    title: "AI Workflow",
    icon: "layers",
    description:
      "Rancang alur kerja yang memanfaatkan AI untuk mengurangi pekerjaan berulang dan merapikan proses tim.",
    ctaHref: "/contact",
    ctaLabel: "Diskusikan proyek",
  },
  {
    id: "software-development",
    title: "Software Development",
    icon: "terminal",
    description:
      "Bangun website, dashboard, aplikasi internal, atau integrasi yang sesuai kebutuhan produk dan operasional.",
    ctaHref: "/contact",
    ctaLabel: "Diskusikan proyek",
  },
  {
    id: "software-qa",
    title: "Software QA",
    icon: "check",
    description:
      "Uji alur dan fitur aplikasi, temukan bug, lalu susun laporan yang jelas sebelum produk dirilis.",
    ctaHref: "/contact",
    ctaLabel: "Diskusikan proyek",
  },
  {
    id: "web-seo",
    title: "Web & SEO",
    icon: "compass",
    description:
      "Perbaiki struktur website, pengalaman halaman, dan fondasi SEO agar mudah ditemukan dan digunakan.",
    ctaHref: "/contact",
    ctaLabel: "Diskusikan proyek",
  },
];

export function getService(id: string): Service | undefined {
  return services.find((s) => s.id === id);
}
