import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { admin2faRequired, getCurrentUser } from "@/lib/server/auth";
import TwoFactorGate from "@/components/admin/TwoFactorGate";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

/** Checked on the server: only a signed-in admin gets the dashboard (and, with ADMIN_2FA_REQUIRED, only after 2FA is set up). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") redirect("/login?next=/admin");
  if (admin2faRequired() && !user.twoFactor) return <TwoFactorGate />;
  return children;
}
