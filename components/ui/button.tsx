import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * One button vocabulary for every screen. Every button is a pill. `primary` is the thing to do: blue on a light ground, white on a
 * blue one (`data-ground="blue"`); `line` the other way out, on the sky tint; `quiet` a tool; `danger` what cannot be undone. `aria-disabled` (not
 * `disabled`) is how a blocked action stays focusable and can explain itself; it gets the flat, inactive look.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full",
    "font-semibold leading-[1.1] select-none cursor-pointer",
    "transition-[background-color,color,scale] duration-200 ease-out active:scale-[0.97]",
    "disabled:cursor-not-allowed disabled:bg-pale disabled:text-slate disabled:active:scale-100",
    "aria-disabled:cursor-not-allowed aria-disabled:bg-pale aria-disabled:text-slate aria-disabled:hover:bg-pale aria-disabled:hover:text-slate aria-disabled:active:scale-100",
    "data-[busy=true]:pointer-events-none data-[busy=true]:opacity-80 data-[busy=true]:disabled:opacity-80",
    "data-[busy=true]:before:size-4 data-[busy=true]:before:animate-spin data-[busy=true]:before:rounded-full data-[busy=true]:before:border-2 data-[busy=true]:before:border-current data-[busy=true]:before:border-r-transparent data-[busy=true]:before:content-['']",
    "[&_svg]:size-5 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-action-hover active:bg-action-press",
        line: "bg-wash text-blue-deep hover:bg-[#cfeaf8]",
        quiet: "text-muted-foreground hover:bg-foreground/8 hover:text-foreground",
        danger: "bg-destructive text-destructive-foreground hover:bg-danger-deep",
      },
      size: {
        default: "min-h-13 px-7 text-[1.0625rem]",
        sm: "min-h-11 px-5 text-base",
        icon: "size-11 p-0",
        "icon-sm": "size-11 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

interface ButtonProps extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  /** Render the child element (a `Link`) with the button's look instead of a `<button>`. */
  asChild?: boolean;
  /** Spinner and no pointer events while a server action runs. */
  busy?: boolean;
}

function Button({ className, variant, size, asChild = false, busy = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-busy={busy || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
    />
  );
}

export { Button, buttonVariants };
