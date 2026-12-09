import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const logoVariants = cva("inline-flex shrink-0 items-center select-none", {
  variants: {
    size: {
      xs: "gap-1.5",
      sm: "gap-2",
      md: "gap-2",
      lg: "gap-2.5",
      xl: "gap-3",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

const logoIconVariants = cva("shrink-0 text-[#FF4D00]", {
  variants: {
    size: {
      xs: "size-5",
      sm: "size-6",
      md: "size-7",
      lg: "size-9",
      xl: "size-11",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

const logoTextVariants = cva(
  "font-semibold tracking-tight text-foreground leading-none",
  {
    variants: {
      size: {
        xs: "text-sm",
        sm: "text-base",
        md: "text-lg",
        lg: "text-2xl",
        xl: "text-3xl",
      },
    },
    defaultVariants: {
      size: "md",
    },
  },
);

export interface LogoProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof logoVariants> {
  /** Display both the mark and wordmark (`"full"`) or just the mark (`"icon"`). */
  variant?: "full" | "icon";
  /** Optional explicit pixel width and height for the SVG mark. */
  iconSize?: number;
  /** Additional classes applied to the SVG mark. */
  iconClassName?: string;
  /** Additional classes applied to the wordmark text. */
  textClassName?: string;
}

export function LogoMark({
  size,
  iconSize,
  className,
  style,
  ...props
}: React.ComponentProps<"svg"> &
  VariantProps<typeof logoIconVariants> & {
    iconSize?: number;
  }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      fill="none"
      className={cn(
        iconSize ? "shrink-0 text-[#FF4D00]" : logoIconVariants({ size }),
        className,
      )}
      style={iconSize ? { width: iconSize, height: iconSize, ...style } : style}
      {...props}
    >
      <title>HelpDeck</title>
      <path
        d="M30 28V12C30 10.8954 29.1046 10 28 10H27.8994C27.369 10 26.8604 10.2109 26.4854 10.5859L10.5859 26.4854C10.2109 26.8604 10 27.369 10 27.8994V40H0V27.8994C2.15312e-05 24.7168 1.26423 21.6645 3.51465 19.4141L19.4141 3.51465C21.6645 1.26423 24.7168 2.1373e-05 27.8994 0H28C34.6274 0 40 5.37258 40 12V28C40 34.6274 34.6274 40 28 40H14V30H28C29.1046 30 30 29.1046 30 28ZM0 0H17L7 10H0V0Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function Logo({
  variant = "full",
  size = "md",
  iconSize,
  className,
  iconClassName,
  textClassName,
  ...props
}: LogoProps) {
  const showText = variant === "full";

  return (
    <span
      data-slot="logo"
      data-variant={variant}
      data-size={size}
      className={cn(logoVariants({ size }), className)}
      {...props}
    >
      <LogoMark
        size={size}
        iconSize={iconSize}
        className={iconClassName}
        aria-hidden={showText ? true : undefined}
        role={showText ? undefined : "img"}
        aria-label={showText ? undefined : "HelpDeck"}
      />
      {showText && (
        <span className={cn(logoTextVariants({ size }), textClassName)}>
          HelpDeck
        </span>
      )}
    </span>
  );
}
