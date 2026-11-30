import type { UpdateEventInput } from "@/domain/event";

import type { EventResult } from "../dto/event-result.dto";
import { toEventResult } from "../mappers/event-result.mapper";
import type { EventRepository } from "../ports/event-repository.port";
import { withSlugChangeIssue } from "./with-slug-issue";
import { resolveEventSlug } from "./resolve-event-slug";
import { NotFoundError } from "./use-case-error";
import type { EventRegistrationField } from "./create-event.use-case";
import type { Updated } from "./updated-result";

/** Saving an event never changes its registration (S3): the settings are not part of the command. */
export type UpdateEventCommand = Omit<UpdateEventInput, EventRegistrationField> & {
  id: string;
  /** The version the editor read; a save over a newer one is refused with `EditConflictError` (S1). */
  expectedUpdatedAt?: Date;
};

export class UpdateEventUseCase {
  constructor(private readonly events: EventRepository) {}

  async execute({ id, expectedUpdatedAt, ...updates }: UpdateEventCommand): Promise<Updated<EventResult>> {
    const event = await this.events.getById(id);

    if (!event) {
      throw new NotFoundError("Event not found");
    }

    // The slug only changes when the caller asks for it; the title alone never rewrites a public URL.
    const slugChanges = updates.slug !== undefined && updates.slug !== event.props.slug;
    const updated = await withSlugChangeIssue(
      async () => (slugChanges ? resolveEventSlug(this.events, event.props.title, updates.slug, id) : undefined),
      () => event.update(updates),
    );

    return { ...toEventResult(await this.events.update(updated, expectedUpdatedAt ?? event.props.updatedAt)), wasPublished: event.props.isPublished };
  }
}
