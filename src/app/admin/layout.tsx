import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

/** Checked on the server: only a signed-in admin gets the dashboard. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") redirect("/login?next=/admin");
  return children;
}
