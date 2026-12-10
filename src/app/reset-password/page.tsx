import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/ResetForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false }, referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <div className="container py-20 text-center"><p>This link is incomplete.</p><Link href="/forgot-password" className="mt-3 inline-block underline">Ask for a new one</Link></div>;
  return <ResetPasswordForm token={token} />;
}
