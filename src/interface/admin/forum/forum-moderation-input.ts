import { z } from "zod";

// What the moderation actions accept from the page. A server action can be POSTed with any payload, and these values
// end in the conditions of a write, so each one is checked to be the plain value it should be.

export const entityIdSchema = z.string().min(1);
export const stampDate = z.date();
export const reportIds = z.array(entityIdSchema).min(1);
export const postTarget = z.union([z.object({ kind: z.literal("thread"), id: entityIdSchema }), z.object({ kind: z.literal("reply"), id: entityIdSchema })]);
export const decisionKind = z.enum(["keep", "hide", "solve"]);
export const takenDecision = z.object({ at: stampDate, reportIds, hidden: z.boolean(), wasBest: z.boolean(), bestSeal: z.string().optional() });
