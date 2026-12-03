"use client";

import { useEffect, useState } from "react";

function diff(target: number) {
  const ms = Math.max(0, target - Date.now());
  return { d: Math.floor(ms / 864e5), h: Math.floor((ms / 36e5) % 24), m: Math.floor((ms / 6e4) % 60), s: Math.floor((ms / 1e3) % 60) };
}

export default function Countdown({ date, light }: { date: string; light?: boolean }) {
  const target = new Date(date + "T09:00:00+05:30").getTime();
  const [t, setT] = useState<ReturnType<typeof diff> | null>(null);
  useEffect(() => {
    setT(diff(target));
    const i = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(i);
  }, [target]);
  const cells: [string, number | undefined][] = [["Days", t?.d], ["Hours", t?.h], ["Mins", t?.m], ["Secs", t?.s]];
  return (
    <div className="grid max-w-sm grid-cols-4 gap-2 sm:flex sm:max-w-none sm:gap-3" role="timer" aria-label="Time until release">
      {cells.map(([label, v]) => (
        <div key={label} className={`min-w-0 rounded-2xl py-3 text-center sm:w-20 ${light ? "bg-white text-ink" : "bg-white/10 text-cream"}`}>
          <span className="block font-serif text-2xl font-bold tabular-nums sm:text-3xl">{v === undefined ? "--" : String(v).padStart(2, "0")}</span>
          <span className="block text-[9px] uppercase tracking-wider opacity-70 sm:text-[10px] sm:tracking-widest">{label}</span>
        </div>
      ))}
    </div>
  );
}
