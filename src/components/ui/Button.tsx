import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm shadow-indigo-600/20",
  secondary:
    "bg-[#0a1f44] text-white hover:bg-[#0f2a5e]",
  outline:
    "border border-slate-300 text-slate-700 bg-white hover:!border-[#ffffff] hover:!bg-[#ffffff] hover:!text-[#0a1f44]",
  ghost: "text-slate-600 hover:bg-slate-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

const sizeClasses: Record<Size, string> = {
  sm: "text-xs px-2.5 py-1.5 gap-1.5 rounded-md",
  md: "text-sm px-3.5 py-2 gap-2 rounded-lg",
  lg: "text-sm px-5 py-2.5 gap-2 rounded-lg",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors focus-ring disabled:opacity-50 disabled:pointer-events-none",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

interface LinkButtonProps {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
  // Optional, used by the website editor's button settings. Absent: the output is exactly what it always was.
  style?: React.CSSProperties;
  newTab?: boolean;
  attrs?: Record<string, string>;
}

export function LinkButton({ href, variant = "primary", size = "md", className, children, style, newTab, attrs }: LinkButtonProps) {
  return (
    <Link
      href={href}
      {...(style ? { style } : {})}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...attrs}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors focus-ring",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
    >
      {children}
    </Link>
  );
}
