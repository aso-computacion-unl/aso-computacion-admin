import type { SettingsValues } from "@/interface/admin/settings/settings-editor-state";

const ROWS: { field: keyof SettingsValues; label: string; where: string }[] = [
  { field: "tagline", label: "Lema", where: "Pestaña del navegador" },
  { field: "description", label: "Descripción", where: "Portada y buscadores" },
  { field: "about", label: "Acerca de", where: "Nosotros" },
];

/**
 * The saved texts as content, not as fields: nothing here looks editable. Each text is its own zone,
 * label and where it shows on the left, the text across the remaining width on the right.
 */
export function SettingsReadView({ values }: { values: SettingsValues }) {
  return (
    <dl className="grid gap-6">
      {ROWS.map(({ field, label, where }) => (
        <div key={field} className="grid min-w-0 gap-1 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
          <dt>
            <b className="font-semibold">{label}</b>
            <span className="block text-[0.9375rem] text-muted-foreground">{where}</span>
          </dt>
          <dd className="max-w-prose wrap-anywhere whitespace-pre-line text-pretty">
            {values[field].trim() ? values[field] : <span className="text-muted-foreground">La página usa el suyo.</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
