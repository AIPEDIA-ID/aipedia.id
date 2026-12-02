/**
 * Pure presentation mapping for membership lifecycle state (D6). The account
 * page and dashboard render from these labels; the logic is unit-tested in
 * test/membership-ui.test.ts so every lifecycle state stays pinned.
 */
import type { MembershipStatus } from "./data/types";

export type MembershipTone = "positive" | "warning" | "neutral";

export interface MembershipStatusPresentation {
  /** Short label shown in the status badge. */
  label: string;
  /** Semantic tone of the badge. */
  tone: MembershipTone;
  /** One-line explanation of what this state means for the member. */
  description: string;
  /** Wording for the period-end date line ("Perpanjangan berikutnya" / …). */
  periodLabel: string;
  /** True when access is still live in this state (fail-closed check agrees). */
  accessLive: boolean;
}

const PRESENTATIONS: Record<MembershipStatus, MembershipStatusPresentation> = {
  active: {
    label: "Aktif",
    tone: "positive",
    description: "Keanggotaan all-access Anda aktif dan semua materi pro terbuka.",
    periodLabel: "Perpanjangan berikutnya",
    accessLive: true,
  },
  past_due: {
    label: "Pembayaran Gagal",
    tone: "warning",
    description:
      "Pembayaran berulang terakhir gagal. Akses masih terbuka sampai periode berakhir — perbaiki metode pembayaran agar keanggotaan tetap lanjut.",
    periodLabel: "Akses berakhir pada",
    accessLive: true,
  },
  cancelling: {
    label: "Akan Berakhir",
    tone: "warning",
    description:
      "Permintaan pembatalan diterima. Akses tetap terbuka sampai periode berakhir; aktifkan kembali sebelum tanggal tersebut untuk melanjutkan.",
    periodLabel: "Akses berakhir pada",
    accessLive: true,
  },
  expired: {
    label: "Kedaluwarsa",
    tone: "neutral",
    description: "Keanggotaan telah berakhir. Berlangganan kembali untuk membuka semua materi.",
    periodLabel: "Berakhir pada",
    accessLive: false,
  },
};

export function presentMembershipStatus(status: MembershipStatus): MembershipStatusPresentation {
  return PRESENTATIONS[status];
}

export type ExpiryBadge = {
  label: string;
  tone: MembershipTone;
};

/**
 * Badge for one entitlement row: perpetual grants show "Selamanya",
 * membership grants show the days remaining ("3 hari lagi"), lapsed grants
 * show "Kedaluwarsa". Pure — tested.
 */
export function presentEntitlementExpiry(
  expiresAt: Date | null | undefined,
  now: Date = new Date(),
): ExpiryBadge {
  if (!expiresAt) {
    return { label: "Selamanya", tone: "neutral" };
  }
  const ms = expiresAt.getTime() - now.getTime();
  if (ms <= 0) {
    return { label: "Kedaluwarsa", tone: "neutral" };
  }
  const days = Math.ceil(ms / (1000 * 60 * 60 * 24));
  return { label: days === 1 ? "1 hari lagi" : `${days} hari lagi`, tone: "warning" };
}
