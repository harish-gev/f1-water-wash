import Link from "next/link";

interface LogoProps {
  className?: string;
  compact?: boolean;
  href?: string | null;
}

export function Logo({ className = "", compact = false, href = "/" }: LogoProps) {
  const content = (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="relative grid h-10 w-[52px] shrink-0 place-items-center overflow-hidden bg-f1">
        <span className="font-display -skew-x-6 text-[28px] font-black leading-none tracking-[-0.04em] text-white">
          F1
        </span>
        <span className="absolute -right-1 top-0 h-full w-2.5 skew-x-[-18deg] bg-white/20" />
      </span>
      {!compact && (
        <span className="flex flex-col justify-center leading-none">
          <span className="font-display text-[23px] font-extrabold uppercase leading-none tracking-[0.04em] text-white">
            Car Wash
          </span>
          <span className="mt-1 text-[9px] font-semibold uppercase leading-none tracking-[0.23em] text-white/55">
            Velachery · Chennai
          </span>
        </span>
      )}
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} aria-label="F1 Car Wash — home" className="inline-flex shrink-0">
      {content}
    </Link>
  );
}
