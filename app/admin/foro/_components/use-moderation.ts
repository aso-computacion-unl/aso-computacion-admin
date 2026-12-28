"use client";

import type { ActionResult } from "@/interface/admin/action-result";

import { useToast } from "../../_components/toast";
import { undoAction } from "../../_components/undo-toast";
import { resultMessage, useRunAction } from "../../_components/use-run-action";

const ALREADY_DONE_MESSAGE = "Sin cambios: otra persona ya lo había hecho.";

/** What a step did, in the toast's words, and the way back when it has one. */
interface Said {
  text: string;
  undo?: { run: () => Promise<ActionResult>; done: string };
}

/**
 * Runs the steps of a moderator. One that changed something says so in a toast, with «Deshacer» when it can be undone; one
 * that found the work done by somebody else says that instead. An error stays with the control that asked.
 */
export function useModeration() {
  const { pending, result, run } = useRunAction();
  const { notify } = useToast();

  function step<Result extends ActionResult>(action: () => Promise<Result>, said: (result: Result) => Said) {
    if (pending) return;

    run(async () => {
      const outcome = await action();

      if (outcome.unchanged) notify(ALREADY_DONE_MESSAGE);
      else if (outcome.success) {
        const { text, undo } = said(outcome);

        notify(text, undo && undoAction(undo.run, notify, { done: undo.done, failed: "No se pudo deshacer." }));
      }

      return outcome;
    });
  }

  return { pending, error: resultMessage(result), step };
}
