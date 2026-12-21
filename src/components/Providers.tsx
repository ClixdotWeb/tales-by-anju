"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { useShop, useHydrated } from "@/lib/store";
import SmoothScroll from "./SmoothScroll";
import HideOnAdmin from "./HideOnAdmin";
import Toaster from "./Toaster";
import AccountSync from "./AccountSync";
import AnalyticsLoader from "./AnalyticsLoader";
import QuickView from "./QuickView";
import CartDrawer from "./CartDrawer";
import SearchOverlay from "./SearchOverlay";
import { CookieBanner, FloatingButtons } from "./Floating";

export default function Providers({ children }: { children: React.ReactNode }) {
  const setHydrated = useHydrated((s) => s.set);
  useEffect(() => {
    Promise.resolve(useShop.persist.rehydrate()).finally(setHydrated);
  }, [setHydrated]);

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      {children}
      <HideOnAdmin>
        <FloatingButtons />
        <CookieBanner />
      </HideOnAdmin>
      <CartDrawer />
      <QuickView />
      <SearchOverlay />
      <Toaster />
      <AccountSync />
      <AnalyticsLoader />
    </MotionConfig>
  );
}
