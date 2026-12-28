import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface SegmentedOption {
  value: string;
  label: string;
}

interface SegmentedProps {
  /** The visible label of the group, which is also its accessible name. */
  legend: ReactNode;
  name: string;
  value: string;
  options: readonly SegmentedOption[];
  onChange: (value: string) => void;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/** Radio group drawn as cards, as many per row as fit: one tap to choose, arrow keys to move, like any radio group. */
export function Segmented({ legend, name, value, options, onChange, className, ...aria }: SegmentedProps) {
  return (
    <fieldset className={cn("min-w-0 border-0 p-0", className)} {...aria}>
      <legend className="mb-1.5 p-0 leading-[1.3] font-semibold text-foreground">{legend}</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2.5">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex min-h-13 cursor-pointer items-center gap-2.5 rounded-[1.25rem] px-4 py-2.5 leading-[1.35] font-semibold inset-ring-[1.5px] inset-ring-input",
              "hover:bg-pale has-checked:bg-wash has-checked:inset-ring-[2.5px] has-checked:inset-ring-action",
              "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring",
            )}
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="size-5.5 flex-none cursor-pointer accent-action outline-none" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
