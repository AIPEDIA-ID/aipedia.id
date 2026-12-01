import { describe, it, expect } from "vitest";
import { presentMembershipStatus, presentEntitlementExpiry } from "../src/lib/membership-ui";

describe("Membership UI presentation (src/lib/membership-ui)", () => {
  describe("presentMembershipStatus — every lifecycle state", () => {
    it("active: positive tone, renewal wording, access live", () => {
      const view = presentMembershipStatus("active");
      expect(view.label).toBe("Aktif");
      expect(view.tone).toBe("positive");
      expect(view.periodLabel).toBe("Perpanjangan berikutnya");
      expect(view.accessLive).toBe(true);
    });

    it("past_due: warning tone, period-end wording, access still live", () => {
      const view = presentMembershipStatus("past_due");
      expect(view.label).toBe("Pembayaran Gagal");
      expect(view.tone).toBe("warning");
      expect(view.periodLabel).toBe("Akses berakhir pada");
      // The D5 rule: grants stay until the period actually ends.
      expect(view.accessLive).toBe(true);
    });

    it("cancelling: warning tone, period-end wording, access still live", () => {
      const view = presentMembershipStatus("cancelling");
      expect(view.label).toBe("Akan Berakhir");
      expect(view.tone).toBe("warning");
      expect(view.periodLabel).toBe("Akses berakhir pada");
      expect(view.accessLive).toBe(true);
    });

    it("expired: neutral tone, access not live", () => {
      const view = presentMembershipStatus("expired");
      expect(view.label).toBe("Kedaluwarsa");
      expect(view.tone).toBe("neutral");
      expect(view.accessLive).toBe(false);
    });
  });

  describe("presentEntitlementExpiry — expiry badges", () => {
    const now = new Date("2026-12-01T00:00:00Z");

    it("perpetual grant (null expiry) shows Selamanya", () => {
      expect(presentEntitlementExpiry(null, now)).toEqual({
        label: "Selamanya",
        tone: "neutral",
      });
    });

    it("membership grant with days remaining shows the countdown", () => {
      const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      expect(presentEntitlementExpiry(in30Days, now)).toEqual({
        label: "30 hari lagi",
        tone: "warning",
      });
    });

    it("expires today reads as one day left", () => {
      const in2Hours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      expect(presentEntitlementExpiry(in2Hours, now).label).toBe("1 hari lagi");
    });

    it("lapsed grant shows Kedaluwarsa", () => {
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      expect(presentEntitlementExpiry(yesterday, now)).toEqual({
        label: "Kedaluwarsa",
        tone: "neutral",
      });
    });
  });
});
