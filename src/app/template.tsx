"use client";

import { motion } from "framer-motion";
import { useEffect } from "react";

// Skip the fade on the very first page load so content (and LCP) paints immediately;
// fade in on every client-side navigation after that.
let firstLoad = true;

export default function Template({ children }: { children: React.ReactNode }) {
  const initial = firstLoad ? false : { opacity: 0, y: 8 };
  useEffect(() => { firstLoad = false; }, []);
  return (
    <motion.div initial={initial} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}
