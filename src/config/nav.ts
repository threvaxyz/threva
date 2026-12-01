import { BRAND } from "@/config/brand";

export const NAV = [
  { href: "/compare", label: "Compare" },
  { href: "/runs", label: "Runs" },
  { href: "/reports", label: "Reports" },
  { href: "/method", label: "Method" },
  { href: "/token", label: BRAND.symbol },
] as const;

/** Every public route, for the sitemap. */
export const ROUTES = ["/", "/compare", "/runs", "/reports", "/method", "/token"] as const;
