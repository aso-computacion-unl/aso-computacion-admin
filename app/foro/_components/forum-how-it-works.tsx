// Each step is something the forum does: opening a thread, the author's best-answer mark, the moderation reports.
const STEPS: { title: string; text: string }[] = [
  { title: "Pregunte", text: "Abra un hilo en la categoría que corresponda y otros estudiantes le responden." },
  { title: "Marque la mejor respuesta", text: "Quien abrió el hilo la marca y el hilo pasa a Resueltos." },
  { title: "Reporte lo que incumpla las reglas", text: "Reportar avisa a la moderación, que puede ocultar un mensaje o cerrar el hilo." },
];

/** A short guide to the forum under the list (S12): three numbered steps under an ink rule, side by side when there is room. */
export function ForumHowItWorks() {
  return (
    <aside aria-labelledby="how-it-works-title">
      <h2 id="how-it-works-title" className="mb-3.5 font-mono text-sm font-medium tracking-[0.1em] text-mist uppercase">
        Cómo funciona el foro
      </h2>
      <ol className="grid border-t-2 border-foreground md:grid-cols-3 md:gap-x-[clamp(1.25rem,4.4vw,4rem)]">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3.5 border-b border-border py-4">
            <span aria-hidden="true" className="pt-0.75 font-mono text-[0.8125rem] tracking-[0.1em] text-mist">
              0{index + 1}
            </span>
            <div className="grid gap-0.5">
              <strong className="font-semibold text-foreground">{title}</strong>
              <p className="text-[0.9375rem] leading-snug text-mist">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}
