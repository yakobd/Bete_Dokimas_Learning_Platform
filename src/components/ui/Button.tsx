import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { Link } from "@/i18n/navigation";

type Variant = "primary" | "gold" | "ghost" | "onDark" | "danger";
type Size = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold leading-tight no-underline " +
  "transition-[transform,box-shadow,background-color] duration-150 hover:shadow-lift active:translate-y-px " +
  "disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:active:translate-y-0";

const variants: Record<Variant, string> = {
  primary: "bg-navy text-white",
  gold: "bg-gold text-navy",
  ghost: "bg-white text-navy border-[1.5px] border-line",
  onDark: "bg-transparent text-white border-[1.5px] border-white/55",
  danger: "bg-white text-bad border-[1.5px] border-[#e9c9c9]",
};

const sizes: Record<Size, string> = {
  sm: "px-3.5 py-[7px] text-[0.85rem]",
  md: "px-5 py-[11px] text-[0.95rem]",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  block = false,
  className = "",
}: {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
}) {
  return `${base} ${variants[variant]} ${sizes[size]} ${block ? "w-full" : ""} ${className}`;
}

type StyleProps = { variant?: Variant; size?: Size; block?: boolean };

export function Button({
  variant,
  size,
  block,
  className,
  type = "button",
  ...props
}: StyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClasses({ variant, size, block, className })} {...props} />;
}

/** A link that looks like a button. Locale-aware (keeps /am or /en). */
export function ButtonLink({
  variant,
  size,
  block,
  className,
  ...props
}: StyleProps & ComponentProps<typeof Link>) {
  return <Link className={buttonClasses({ variant, size, block, className })} {...props} />;
}
