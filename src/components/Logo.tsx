import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";

// Logo files are generated from the supplied artwork by scripts/make-logo.mjs.
const FULL = { w: 908, h: 388 };
const MARK = { w: 408, h: 321 };

/** The open-book icon on its own. `light` is the cream version for dark backgrounds. */
export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Image
      src={light ? "/logo/mark-light.png" : "/logo/mark.png"}
      alt=""
      aria-hidden
      width={MARK.w}
      height={MARK.h}
      className={clsx("object-contain", className)}
    />
  );
}

/** Full "tales by anju · UK · Europe" logo, linking home. `light` is the cream version for dark backgrounds. */
export function Logo({ className, light = false, imgClassName, priority = false }: { className?: string; light?: boolean; imgClassName?: string; priority?: boolean }) {
  return (
    <Link href="/" aria-label="Tales by Anju, home" className={clsx("inline-flex shrink-0 items-center", className)}>
      <Image
        src={light ? "/logo/tales-by-anju-light.png" : "/logo/tales-by-anju.png"}
        alt="Tales by Anju"
        width={FULL.w}
        height={FULL.h}
        priority={priority}
        className={clsx("h-12 w-auto sm:h-14", imgClassName)}
      />
    </Link>
  );
}
