"use client";

import { type ReactNode, useId, useState } from "react";

import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const ALL = "";

interface EventMonthFilterProps {
  /** One option per dated month of the list, in its order: "Diciembre (3)". */
  months: { key: string; label: string }[];
  /** The list's events, each with the key of its month (undated events show only under «Todos los meses»). */
  items: { id: string; month: string; node: ReactNode }[];
}

/** The events of the list, narrowed to one month. Without scripts the select does nothing and every event shows. */
export function EventMonthFilter({ months, items }: EventMonthFilterProps) {
  const id = useId();
  const [month, setMonth] = useState(ALL);
  const shown = month === ALL ? items : items.filter((item) => item.month === month);

  return (
    <>
      {months.length > 1 ? (
        <div>
          <Label htmlFor={id} className="mb-1.5 block">
            Mes
          </Label>
          <Select id={id} value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value={ALL}>Todos los meses</option>
            {months.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <ul className="-mx-2 grid gap-1">
        {shown.map((item) => (
          <li key={item.id}>{item.node}</li>
        ))}
      </ul>
    </>
  );
}
