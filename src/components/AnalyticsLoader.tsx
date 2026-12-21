"use client";

import { useEffect } from "react";
import { useShop } from "@/lib/store";
import { loadAnalytics } from "@/lib/analytics";

/** Loads GA4 / Meta Pixel as soon as (and only if) the visitor accepts cookies. */
export default function AnalyticsLoader() {
  const consent = useShop((s) => s.cookieConsent);
  useEffect(() => { if (consent === "accepted") loadAnalytics(); }, [consent]);
  return null;
}
