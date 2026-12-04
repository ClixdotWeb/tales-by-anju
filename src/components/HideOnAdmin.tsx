"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Renders the shop chrome (announcement bar, header, footer, floating buttons) everywhere except /admin. */
export default function HideOnAdmin({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <>{children}</>;
}
