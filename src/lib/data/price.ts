/**
 * Centralized parser for assistant price strings.
 *
 * The specialist SSOT stores prices as display strings ("86k", "Rp86.000");
 * checkout and the view-model need integer IDR. Keep this the single place
 * that knows the shorthand grammar — checkout.ts keeps its own inline parse
 * (do not touch the Midtrans flow), so any new format must land in both.
 */

/** Parse an assistant price string like "86k" into integer IDR (86k -> 86000). */
export function parseAssistantPrice(raw: string): number {
  const cleaned = raw.trim().toLowerCase();

  const kiloMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*k$/);
  if (kiloMatch) {
    const value = parseFloat(kiloMatch[1].replace(",", "."));
    if (!Number.isFinite(value)) {
      throw new Error(`Unparseable assistant price: "${raw}"`);
    }
    return Math.round(value * 1000);
  }

  // Digits only (with optional thousand separators): "86000", "Rp86.000".
  const digits = cleaned.replace(/[^\d]/g, "");
  if (digits && /^\d+(?:[.,]\d{3})*$/.test(cleaned.replace(/^(rp)\s*/i, ""))) {
    return parseInt(digits, 10);
  }

  throw new Error(`Unparseable assistant price: "${raw}"`);
}
