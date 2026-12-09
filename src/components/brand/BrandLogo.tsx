import Image from "next/image";

// The DIRECTOR.LTD logo picture (public/brand/director-ltd-logo-badge.png: a round UK-flag badge and white "DIRECTOR.LTD", transparent background), placed and
// sized like the logo in UK.company's header. White, so it is only used on dark or coloured backgrounds: the red header, the dark
// footer and the sign-in pages' blue panel. Referenced by URL (not imported) so plain Node tests can load the components that use it.
const SRC = "/brand/director-ltd-logo-badge.png";
const W = 782;
const H = 240;

// heightClass: responsive Tailwind heights (e.g. "h-14 md:h-[100px]"); when given, it is used instead of the fixed height.
export function BrandLogo({ height = 36, className = "", heightClass }: { height?: number; className?: string; heightClass?: string }) {
  const width = Math.round((W / H) * height);
  return (
    <Image
      src={SRC}
      alt="DIRECTOR.LTD"
      width={heightClass ? W : width}
      height={heightClass ? H : height}
      priority
      className={`block max-w-full ${heightClass ?? "h-auto"} w-auto ${className}`}
      style={heightClass ? undefined : { height, width: "auto" }}
    />
  );
}
