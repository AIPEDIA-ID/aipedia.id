/**
 * AIPEDIA Auth Configuration & Mock Control
 *
 * Central switch for authentication behavior:
 * - mockBypass:
 *   - true: All material & pages are freely accessible without login (demo/review mode).
 *   - false: Login required. Protected pages check the user session.
 *
 * The bypass can still be toggled interactively in the browser during development:
 * - Enable free access:  /api/auth/mock-toggle?enable=true
 * - Disable free access: /api/auth/mock-toggle?enable=false
 *
 * Production hardening: every mock/demo affordance (bypass cookie, mock sessions,
 * mock endpoints) is inert in a production runtime — see isProductionRuntime().
 */
export const AUTH_CONFIG = {
  mockBypass: false,
};

export const MOCK_BYPASS_COOKIE = 'aipedia_bypass';

/**
 * True when the app runs in a production runtime (Astro production build or
 * NODE_ENV=production). Mock sessions carry full-access grants, so they must
 * never be honored where real money and entitlements are at stake.
 */
export function isProductionRuntime(): boolean {
  if (import.meta.env?.PROD) return true;
  return (
    typeof process !== 'undefined' && process.env?.NODE_ENV === 'production'
  );
}
