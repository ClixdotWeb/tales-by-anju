"use client";

import TwoFactor from "./TwoFactor";

/** Shown instead of the dashboard when ADMIN_2FA_REQUIRED=true and the admin hasn't set up two-factor sign-in yet. */
export default function TwoFactorGate() {
  return (
    <div className="container max-w-xl py-16">
      <h1 className="text-3xl font-bold">One more step</h1>
      <p className="mt-2 text-muted">This shop requires two-factor sign-in for the admin. Set it up once and the dashboard opens.</p>
      <div className="card mt-6 p-2"><TwoFactor enabled={false} required onDone={() => window.location.reload()} /></div>
    </div>
  );
}
