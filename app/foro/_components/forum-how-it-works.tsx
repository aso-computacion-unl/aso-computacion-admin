import { FORUM_WRAP } from "./forum-wrap";

// Each step is something the forum does: opening a thread, the author's best-answer mark, the moderation reports.
const STEPS: { title: string; text: string }[] = [
  { title: "Pregunta o propón", text: "Elige la categoría que corresponda y otros estudiantes te responden." },
  { title: "Marca la mejor respuesta", text: "La eliges tú, y tu pregunta pasa a Resueltas para quien venga después." },
  { title: "Reporta lo que incumpla las reglas", text: "La moderación recibe tu aviso y puede ocultar un mensaje o cerrar la conversación." },
];

/** A short guide to the forum at the end of the list, side by side when there is room. */
export function ForumHowItWorks() {
  return (
    <aside aria-labelledby="how-it-works-title" className="bg-quiet">
      <div className={`${FORUM_WRAP} pt-[clamp(2rem,3.6vw,3.5rem)] pb-16`}>
        <h2 id="how-it-works-title" className="text-[clamp(1.5rem,2.2vw,2rem)] leading-tight font-extrabold tracking-[-0.025em]">
          Cómo funciona el foro
        </h2>
        <ul className="mt-5 grid gap-x-[clamp(1.5rem,4vw,4rem)] gap-y-6 md:grid-cols-3">
          {STEPS.map(({ title, text }) => (
            <li key={title}>
              <strong className="text-lg leading-snug font-bold">{title}</strong>
              <p className="mt-1 max-w-[44ch] text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
