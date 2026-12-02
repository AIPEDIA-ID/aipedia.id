/**
 * Site-wide constants. Single source of truth so a change here (e.g. the
 * customer-service WhatsApp number) applies everywhere it is used.
 */
export const site = {
  name: "AIPEDIA",
  /** WhatsApp number in international format, digits only (no "+"). */
  // TODO(owner): replace with the real customer-service number when provided.
  whatsappNumber: "6281234567890",
} as const;
