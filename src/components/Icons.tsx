import { useId, type SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 20, rest: SVGProps<SVGSVGElement>) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  ...rest,
});

export const Search = ({ size, ...r }: P) => (<svg {...base(size, r)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
export const Heart = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 20s-7-4.4-9.2-8.6C1.3 8.4 3 5 6.4 5c2 0 3.3 1.1 4.1 2.3h3C14.3 6.1 15.6 5 17.6 5 21 5 22.7 8.4 21.2 11.4 19 15.6 12 20 12 20Z" /></svg>);
export const BookOpen = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 5.5C5.5 4.5 8.5 4.5 12 6.5v13c-3.5-2-6.5-2-9-1V5.5Z" /><path d="M21 5.5c-2.5-1-5.5-1-9 1v13c3.5-2 6.5-2 9-1V5.5Z" /></svg>);
export const Suitcase = ({ size, ...r }: P) => (<svg {...base(size, r)}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M8 7v13M16 7v13" /></svg>);
export const Bag =({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>);
export const User = ({ size, ...r }: P) => (<svg {...base(size, r)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const Menu = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 7h16M4 12h16M4 17h10" /></svg>);
export const Close = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const ChevronLeft = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="m15 6-6 6 6 6" /></svg>);
export const ChevronRight = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="m9 6 6 6-6 6" /></svg>);
export const ChevronDown = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="m6 9 6 6 6-6" /></svg>);
export const ArrowUp = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 19V5M5 12l7-7 7 7" /></svg>);
export const ArrowRight = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M5 12h14M13 5l7 7-7 7" /></svg>);
export const Eye = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>);
export const Compare = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4" /></svg>);
export const Trash = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>);
export const Filter = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 5h16l-6 8v6l-4-2v-4L4 5Z" /></svg>);
export const Grid = ({ size, ...r }: P) => (<svg {...base(size, r)}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>);
export const List = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></svg>);
export const Share = ({ size, ...r }: P) => (<svg {...base(size, r)}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>);
export const Truck = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></svg>);
export const Check = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="m5 12 5 5 9-10" /></svg>);
export const Mail = ({ size, ...r }: P) => (<svg {...base(size, r)}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>);
export const Phone = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /></svg>);
export const Pin = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" /><circle cx="12" cy="9" r="2.5" /></svg>);
export const Gift = ({ size, ...r }: P) => (<svg {...base(size, r)}><rect x="3" y="8" width="18" height="4" /><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8Zm0 0s2-5 4.5-3.5S15 8 12 8Z" /></svg>);
export const Pen = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 20l4-1 11-11-3-3L5 16l-1 4ZM14 6l3 3" /></svg>);
export const Shield = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>);
export const Home = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 11 12 4l8 7" /><path d="M6 9.5V20h12V9.5" /></svg>);
export const Cart = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 4h2l2.2 11h10.6L20 7H6.2" /><circle cx="9" cy="19" r="1.3" /><circle cx="17" cy="19" r="1.3" /></svg>);
export const Bank = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 9l9-5 9 5M5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18" /></svg>);
export const Undo = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" /><path d="M4 4v4.5h4.5" /></svg>);
export const Box = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></svg>);
export const Tag = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 12V4h8l9.5 9.5-8 8L3 12Z" /><circle cx="7.5" cy="8.5" r="1.3" /></svg>);
export const FileText = ({ size, ...r }: P) => (<svg {...base(size, r)}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>);
export const Warehouse = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 20V9l9-5 9 5v11" /><path d="M7 20v-7h10v7M7 16h10" /></svg>);
export const Users = ({ size, ...r }: P) => (<svg {...base(size, r)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.6.8 2.8 2.6 3.5 5.2" /></svg>);
export const Ticket = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2V8Z" /><path d="M9 6v12" strokeDasharray="2 2" /></svg>);
export const StarLine = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8L12 3.5Z" /></svg>);
export const Chart = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M4 4v16h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></svg>);
export const Gear = ({ size, ...r }: P) => (<svg {...base(size, r)}><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" /></svg>);
export const Play = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" /></svg>);
export const Bell = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>);
export const Logout = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 16l-4-4 4-4M6 12h10" /></svg>);
export const Plus = ({ size, ...r }: P) => (<svg {...base(size, r)}><path d="M12 5v14M5 12h14" /></svg>);
export const Globe = ({ size, ...r }: P) => (<svg {...base(size, r)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" /></svg>);

export const Star = ({ size = 16, filled = 1, ...r }: P & { filled?: number }) => {
  // Unique per instance: a shared id breaks when the first definition sits in a display:none element.
  const id = `star${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...r}>
      <defs>
        <linearGradient id={id}>
          <stop offset={`${filled * 100}%`} stopColor="#D4A24C" />
          <stop offset={`${filled * 100}%`} stopColor="#E7D9C5" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.3l-5.6 2.9 1.1-6.3-4.6-4.4 6.3-.9L12 2.8Z" />
    </svg>
  );
};

/* Brand icons (simple original glyphs) */
export const WhatsApp = ({ size = 22, ...r }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...r}>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.3-.3-.4-.5-.5Z" />
  </svg>
);
export const Instagram = ({ size = 20, ...r }: P) => (<svg {...base(size, r)}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" /></svg>);
export const Facebook = ({ size = 20, ...r }: P) => (<svg {...base(size, r)}><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8Z" /></svg>);
export const Youtube = ({ size = 20, ...r }: P) => (<svg {...base(size, r)}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="m10 9 5 3-5 3V9Z" fill="currentColor" /></svg>);
