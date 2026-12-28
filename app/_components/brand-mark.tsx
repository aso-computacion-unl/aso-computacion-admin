import Image from "next/image";

import isotypeColor from "@/components/brand/isotype-color.svg";
import isotypeWhite from "@/components/brand/isotype-white.svg";
import logoColor from "@/components/brand/logo-color.svg";

/* The official files, flat, the same as the landing's (its src/assets/brand): never redrawn, recoloured or cropped. */

interface BrandMarkProps {
  alt?: string;
  className?: string;
}

/** The whole logo, for light grounds. */
export function BrandLogo({ alt = "", width, className }: BrandMarkProps & { width: number }) {
  return <Image src={logoColor} alt={alt} width={width} priority className={className} />;
}

/** The isotype, beside the name it stands for or, with an `alt`, alone. `onBlue` takes the white version, for the rail and the blue bands. */
export function BrandIsotype({ alt = "", width, height, onBlue = false, className }: BrandMarkProps & { width: number; height: number; onBlue?: boolean }) {
  return <Image src={onBlue ? isotypeWhite : isotypeColor} alt={alt} width={width} height={height} priority className={className} />;
}
