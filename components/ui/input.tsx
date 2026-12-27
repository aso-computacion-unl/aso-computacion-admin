import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { fieldClasses } from "./field-styles";

function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  // iOS zooms the page into a field under 16px, so a touch screen gets the full size.
  const figures = type === "date" || type === "time";

  return <input type={type} className={cn(fieldClasses, figures && "text-[0.9375rem] tabular-nums pointer-coarse:text-base", className)} {...props} />;
}

export { Input };
