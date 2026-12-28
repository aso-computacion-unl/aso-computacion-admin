import { CardPreview } from "../../_components/editor-split";
import { Changed, SiteSection } from "../../_components/publish-preview";
import type { PublishField } from "../../_components/publish-diff";
import type { FaqFormValues } from "./faq-form";

/** What the owner can change on a question, in the words of the list of changes. */
export const FAQ_PUBLISH_FIELDS: readonly PublishField<FaqFormValues>[] = [
  { name: "question", label: "Pregunta" },
  { name: "answer", label: "Respuesta" },
  { name: "command", label: "Comando", format: (values) => values.command.trim() || "Sin comando" },
];

/** The question as the landing's FAQ shows it: the question, its answer and its command when it has one. */
export function FaqPreview({ values, changed }: { values: FaqFormValues; changed: ReadonlySet<string> }) {
  const command = values.command.trim();

  return (
    <>
      <SiteSection>Preguntas frecuentes</SiteSection>
      <article className="grid gap-3 rounded-[1.25rem] bg-pale p-5">
        <h3 className="font-display text-2xl leading-tight wrap-anywhere text-foreground">
          <Changed on={changed.has("question")}>{values.question}</Changed>
        </h3>
        <p className="max-w-prose whitespace-pre-line text-muted-foreground">
          <Changed on={changed.has("answer")}>{values.answer}</Changed>
        </p>
        {command ? (
          <p className="text-sm text-link">
            <Changed on={changed.has("command")}>Comando: {command}</Changed>
          </p>
        ) : null}
      </article>
    </>
  );
}

/** The compact card of the publish panel, while it is typed. Not named after its section: «Pregunta» is a field's label. */
export function FaqCardPreview({ values }: { values: FaqFormValues }) {
  const command = values.command.trim();

  return (
    <CardPreview label="Así se verá en la página" section="Preguntas frecuentes">
      <b className="leading-[1.3] wrap-anywhere">{values.question || "Sin pregunta"}</b>
      {values.answer.trim() ? <p className="line-clamp-3 text-sm whitespace-pre-line text-muted-foreground wrap-anywhere">{values.answer}</p> : null}
      {command ? <p className="text-[0.8125rem] text-link wrap-anywhere">Comando: {command}</p> : null}
    </CardPreview>
  );
}
