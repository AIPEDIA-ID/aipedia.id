/**
 * Shared nav active-state rule (pure, unit-testable).
 *
 * NavLinks.astro renders the top nav on every Base-layout page; this decides
 * which pill is active. Kept free of DOM so the Spesialis rule can be tested
 * against both /spesialis and the /spesialis/[slug] detail route.
 */
export function isNavActive(href: string, path: string): boolean {
  if (href === "/dashboard") return path === "/dashboard";
  if (href === "/catalog") return path === "/catalog" || path.startsWith("/products");
  if (href === "/spesialis") return path === "/spesialis" || path.startsWith("/spesialis/");
  if (href === "/library") return path === "/library" || path.startsWith("/library") || path.startsWith("/r/");
  if (href === "/news") return path === "/news" || path.startsWith("/news");
  return path === href || path.startsWith(href + "/");
}
