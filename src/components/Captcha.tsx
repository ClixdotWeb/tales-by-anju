"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile widget. Renders nothing unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set (build time).
 * Calls onToken with a fresh token (and "" when it expires), which the form sends with its request.
 */
type TS = { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void; reset: (id: string) => void };
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
export const captchaOn = !!SITE_KEY;
let loading: Promise<void> | null = null;
function loadScript() {
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("Turnstile failed to load")); };
    document.head.appendChild(s);
  });
  return loading;
}

export default function Captcha({ action, onToken, resetKey }: { action: string; onToken: (t: string) => void; resetKey?: unknown }) {
  const el = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  useEffect(() => {
    if (!SITE_KEY || !el.current) return;
    let cancelled = false;
    void loadScript().then(() => {
      const ts = (window as unknown as { turnstile?: TS }).turnstile;
      if (cancelled || !ts || !el.current) return;
      widget.current = ts.render(el.current, {
        sitekey: SITE_KEY, action, appearance: "interaction-only",
        callback: (t: string) => onToken(t), "expired-callback": () => onToken(""), "error-callback": () => onToken(""),
      });
    }).catch(() => onToken(""));
    return () => {
      cancelled = true;
      const ts = (window as unknown as { turnstile?: TS }).turnstile;
      if (widget.current && ts) ts.remove(widget.current);
      widget.current = null;
    };
  }, [action]); // eslint-disable-line react-hooks/exhaustive-deps
  // A token is single-use: get a new one after each submit.
  useEffect(() => {
    const ts = (window as unknown as { turnstile?: TS }).turnstile;
    if (resetKey !== undefined && widget.current && ts) { ts.reset(widget.current); onToken(""); }
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!SITE_KEY) return null;
  return <div ref={el} className="mt-3" />;
}
