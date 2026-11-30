import type { Event } from "@/domain/event";

import type { ListCriteria, PublicationCounter } from "./list-criteria";
import type { TrashableRepository } from "./trashable-repository.port";

/** Persistence port for events. Implemented by the Prisma adapter and by in-memory fakes in tests. */
export interface EventRepository extends PublicationCounter, TrashableRepository<Event> {
  create(event: Event): Promise<Event>;
  getById(id: string): Promise<Event | null>;
  /** The live (not trashed) event with this slug, drafts and windows included: the caller decides what is visible. */
  findLiveBySlug(slug: string): Promise<Event | null>;
  /** True when another event (not `excludeId`) already uses the slug. */
  slugExists(slug: string, excludeId?: string): Promise<boolean>;
  /**
   * Every event, drafts included unless `criteria` narrows it (status, and `search` over title, description, commit
   * message and place): date descending (undated last), then newest first. The admin list splits and pages it itself.
   */
  list(criteria?: ListCriteria): Promise<Event[]>;
  /**
   * Writes the event. With `expectedUpdatedAt`, the write is conditional on the stored row still having that
   * version: otherwise nothing is written and it throws `EditConflictError` (or `NotFoundError` when the event is
   * gone or trashed).
   */
  update(event: Event, expectedUpdatedAt?: Date): Promise<Event>;
  /**
   * Removes a TRASHED event and, by cascade, its photo rows, and returns the
   * storage ids of every photo row removed with it, active or not. The ids are
   * read in the same transaction as the delete, under a lock on the event row.
   * Photos stay attached to a trashed event (and a photo cannot be attached to
   * one), so none can be missed. Throws `NotFoundError` unless the event is in the trash.
   */
  purge(id: string): Promise<string[]>;
}
