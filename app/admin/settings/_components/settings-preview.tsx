import type { SettingsValues } from "@/interface/admin/settings/settings-editor-state";

import { cn } from "@/lib/utils";

import { Changed } from "../../_components/publish-preview";
import type { PublishField } from "../../_components/publish-diff";

/** What the owner can change in the site texts, in the words of the list of changes. */
export const SETTINGS_PUBLISH_FIELDS: readonly PublishField<SettingsValues>[] = [
  { name: "tagline", label: "Lema" },
  { name: "description", label: "Descripción" },
  { name: "about", label: "Acerca de" },
];

/**
 * Where each text lands on the public page.
 * `changed` holds the names of the texts to highlight; `clamp` cuts the long texts to a few lines, for the
 * live preview in the editor's side column (the confirm dialog shows them whole).
 */
export function SettingsPreview({ values, changed, clamp = false }: { values: SettingsValues; changed: ReadonlySet<string>; clamp?: boolean }) {
  const tagline = values.tagline.trim();
  const description = values.description.trim();
  const about = values.about.trim();

  return (
    <dl className="grid gap-4 rounded-[1.25rem] bg-pale p-5">
      {(
        [
          ["Pestaña del navegador", "tagline", tagline && `ASO Computación, ${tagline}`, "line-clamp-2"],
          ["Portada y buscadores", "description", description, "line-clamp-3"],
          ["Nosotros", "about", about, "line-clamp-4"],
        ] as const
      ).map(([where, name, text, lines]) =>
        text ? (
          <div key={name} className="grid gap-0.5">
            <dt className="text-[0.9375rem] text-muted-foreground">{where}</dt>
            <dd className={cn("wrap-anywhere whitespace-pre-line", clamp && lines)}>
              <Changed on={changed.has(name)}>{text}</Changed>
            </dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
