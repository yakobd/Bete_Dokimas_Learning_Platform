import Image from "next/image";
import logo from "../../../public/brand/logo-full.png";

// The full Bete Dokimas logo (emblem, ቤተ ዶኪማስ and tagline on navy).
// Always shown whole and square: never recolor, stretch or crop it.
export function Logo({
  size,
  priority = false,
  main = false,
  className = "",
  alt = "",
}: {
  size: number;
  priority?: boolean;
  /** The page's main image (the landing hero): the browser fetches it first. */
  main?: boolean;
  className?: string;
  alt?: string;
}) {
  return (
    <Image
      src={logo}
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      fetchPriority={main ? "high" : undefined}
      sizes={`${size}px`}
      className={`aspect-square object-contain ${className}`}
    />
  );
}
