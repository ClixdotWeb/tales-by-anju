"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { cdn } from "@/lib/cdn";
import Overlay from "../Overlay";
import data from "./tutorialChapters.json";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Admin dashboard video tutorial with clickable chapters. Re-record with: node scripts/record-tutorial.mjs */
export default function TutorialModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);

  useEffect(() => { if (!open) video.current?.pause(); }, [open]);

  const jump = (t: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = t;
    v.play().catch(() => {});
  };
  const active = [...data.chapters].reverse().find((c) => now >= c.t - 0.2)?.label;

  return (
    <Overlay open={open} onClose={onClose} label="How to use the dashboard" className="!max-w-6xl">
      <div className="p-4 sm:p-6">
        <div className="pr-12">
          <p className="eyebrow">Video tutorial · {fmt(data.duration)}</p>
          <h2 className="mt-1 text-2xl font-bold">How to use your dashboard</h2>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <video
            ref={video}
            controls
            playsInline
            preload="metadata"
            poster={cdn("/tutorial/poster.jpg", { w: 1280 })}
            onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
            className="aspect-video w-full rounded-2xl bg-ink"
          >
            <source src={cdn("/tutorial/admin-tutorial.webm")} type="video/webm" />
            Your browser can&apos;t play this video.
          </video>
          <nav aria-label="Chapters" className="rounded-2xl bg-[#F6F3EF] p-2">
            <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-wider text-muted">Chapters</p>
            <ol className="no-scrollbar max-h-[220px] overflow-y-auto lg:max-h-[420px]" data-lenis-prevent>
              {data.chapters.map((c, i) => (
                <li key={c.label}>
                  <button
                    onClick={() => jump(c.t)}
                    aria-current={active === c.label}
                    className={clsx(
                      "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition",
                      active === c.label ? "bg-ink text-cream" : "hover:bg-white"
                    )}
                  >
                    <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold", active === c.label ? "bg-gold text-ink" : "bg-white text-ink/70")}>{i + 1}</span>
                    <span className="flex-1 truncate font-medium">{c.label}</span>
                    <span className={clsx("text-xs tabular-nums", active === c.label ? "text-cream/70" : "text-muted")}>{fmt(c.t)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>
    </Overlay>
  );
}
