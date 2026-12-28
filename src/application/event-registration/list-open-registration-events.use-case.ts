import { registrationState, type RegistrationState } from "@/domain/event-registration";
import { isEventOver } from "@/domain/event-registration-retention";
import { isPubliclyVisible } from "@/domain/publication-window";

import { soonestFirst } from "./soonest-first";
import type { EventPhotoResult, EventResult } from "../dto/event-result.dto";
import type { EventPhotoRepository } from "../ports/event-photo-repository.port";
import type { EventRegistrationRepository } from "../ports/event-registration-repository.port";
import type { EventRepository } from "../ports/event-repository.port";

/** What a row of the public list needs: no personal data, only a count. */
export interface OpenRegistrationEvent extends Pick<EventResult, "slug" | "title" | "date" | "datePrecision" | "hora" | "lugar"> {
  /** `free`: it takes no registration, one just comes. */
  state: RegistrationState | "free";
  /** `null` when the event has no limit; never below zero. */
  seatsLeft: number | null;
  photo: Pick<EventPhotoResult, "url" | "alt"> | null;
}

/**
 * The `/inscripciones` list: every public, upcoming event, whichever way it takes registrations, and the dated ones that
 * take none. What one can still join comes first, soonest first; the full and the closed ones stay after them, by the
 * registration's own rule (`registrationState`), and an event that is over leaves the list. The seats and the photos are
 * one query each, whatever the number of events.
 */
export class ListOpenRegistrationEventsUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly registrations: EventRegistrationRepository,
    private readonly photos: EventPhotoRepository,
  ) {}

  async execute({ now = new Date() }: { now?: Date } = {}): Promise<OpenRegistrationEvent[]> {
    const upcoming = (await this.events.list({ status: "published" }))
      .map((event) => event.props)
      .filter((event) => isPubliclyVisible(event, now) && !isEventOver(event, now) && (event.registrationMode !== "none" || event.date !== null))
      .sort(soonestFirst);
    const ids = upcoming.map((event) => event.id);
    const [counts, photos] = await Promise.all([this.registrations.countByEvents(ids), this.photos.listActiveByEventIds(ids)]);
    const rows = upcoming.map((event): OpenRegistrationEvent => {
      const registered = counts.get(event.id) ?? 0;
      const photo = photos.get(event.id)?.[0]?.props;

      return {
        slug: event.slug,
        title: event.title,
        date: event.date,
        datePrecision: event.datePrecision,
        hora: event.hora,
        lugar: event.lugar,
        state: event.registrationMode === "none" ? "free" : registrationState(event, registered, now),
        seatsLeft: event.registrationCapacity === null ? null : Math.max(0, event.registrationCapacity - registered),
        photo: photo ? { url: photo.url, alt: photo.alt } : null,
      };
    });
    const canJoin = (row: OpenRegistrationEvent) => row.state === "open" || row.state === "free";

    return [...rows.filter(canJoin), ...rows.filter((row) => !canJoin(row))];
  }
}
