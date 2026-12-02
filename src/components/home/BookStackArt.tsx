/** Original flat illustration: a hand holding a stack of books (side view). */
type BookProps = { x: number; y: number; w: number; h: number; fill: string; shade: string; band?: string };

function Book({ x, y, w, h, fill, shade, band }: BookProps) {
  return (
    <g>
      {/* body */}
      <rect x={x} y={y} width={w} height={h} rx={6} fill={fill} />
      {/* top highlight + bottom shade */}
      <rect x={x + 4} y={y + 2} width={w - 24} height={3} rx={1.5} fill="#fff" opacity=".35" />
      <rect x={x} y={y + h - 7} width={w} height={7} rx={3} fill={shade} opacity=".55" />
      {/* page block at the right end */}
      <rect x={x + w - 20} y={y + 4} width={16} height={h - 8} rx={3} fill="#FBF6EC" />
      {Array.from({ length: Math.max(2, Math.floor((h - 10) / 5)) }, (_, i) => (
        <line key={i} x1={x + w - 18} x2={x + w - 6} y1={y + 8 + i * 5} y2={y + 8 + i * 5} stroke="#E7DCC8" strokeWidth={1} />
      ))}
      {/* spine band */}
      {band && <rect x={x + 22} y={y + h / 2 - 4} width={46} height={8} rx={2} fill={band} opacity=".9" />}
    </g>
  );
}

export default function BookStackArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 560" className={className} role="img" aria-label="A hand holding a stack of books">
      <defs>
        <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1C3A0" />
          <stop offset="1" stopColor="#DFA47F" />
        </linearGradient>
        <linearGradient id="sleeve" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B48A66" />
          <stop offset="1" stopColor="#94694A" />
        </linearGradient>
        <linearGradient id="pages" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F3E2A9" />
          <stop offset="1" stopColor="#E4C77E" />
        </linearGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#2B1B14" floodOpacity=".16" />
        </filter>
      </defs>

      {/* forearm + sleeve (behind the palm) */}
      <path d="M360 404 C400 420 436 444 462 476 L500 560 L410 560 C402 520 386 470 340 420 Z" fill="url(#skin)" />
      <path d="M446 474 C474 456 512 452 532 462 C544 494 548 530 546 560 L428 560 C430 530 436 498 446 474 Z" fill="url(#sleeve)" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${456 + i * 9} ${470 - Math.min(i, 3) * 3} L${440 + i * 12} 560`} stroke="#7E5A3F" strokeWidth="2" opacity=".35" />
      ))}
      <path d="M446 474 C474 456 512 452 532 462" stroke="#C9A27F" strokeWidth="6" fill="none" strokeLinecap="round" />

      {/* the stack */}
      <g filter="url(#soft)">
        <Book x={118} y={326} w={336} h={48} fill="#9FBFAF" shade="#7FA391" band="#D4A24C" />
        <Book x={98} y={284} w={350} h={42} fill="#E3DCD1" shade="#C9BFAF" />
        <Book x={128} y={242} w={322} h={42} fill="#EBC59B" shade="#D1A77A" band="#2B1B14" />
        <Book x={150} y={214} w={272} h={28} fill="#DCE3E0" shade="#BCC7C2" />
        {/* top book: pages facing us between two olive boards */}
        <g>
          <rect x={146} y={162} width={262} height={52} rx={6} fill="#A6B595" />
          <rect x={150} y={170} width={252} height={36} rx={3} fill="url(#pages)" />
          {Array.from({ length: 6 }, (_, i) => (
            <line key={i} x1={154} x2={398} y1={175 + i * 6} y2={175 + i * 6} stroke="#D9B862" strokeWidth={1} opacity=".6" />
          ))}
          <rect x={146} y={162} width={262} height={6} rx={3} fill="#8E9F7C" />
        </g>
      </g>

      {/* palm under the stack, fingers pointing left */}
      <path
        d="M236 372 C290 366 382 366 432 374 C452 380 458 398 444 410 C402 422 318 418 254 408 C228 404 218 384 236 372 Z"
        fill="url(#skin)"
      />
      <path d="M262 376 C256 386 256 396 262 404" stroke="#C88A64" strokeWidth="2" fill="none" opacity=".5" />
      <path d="M292 375 C286 386 286 398 292 407" stroke="#C88A64" strokeWidth="2" fill="none" opacity=".45" />
      <path d="M322 375 C316 387 316 399 322 409" stroke="#C88A64" strokeWidth="2" fill="none" opacity=".4" />
      {/* thumb pressing the right end of the bottom book */}
      <path d="M426 378 C452 368 464 346 454 332 C448 325 438 330 436 340 C432 354 422 364 410 372 Z" fill="url(#skin)" />
      <path d="M447 334 C452 336 454 341 452 346" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" strokeLinecap="round" />
    </svg>
  );
}
