import { isEventOver } from "@/domain/event-registration-retention";
import { isPubliclyVisible } from "@/domain/publication-window";

import type { EventPhotoResult, EventResult } from "../dto/event-result.dto";
import type { EventPhotoRepository } from "../ports/event-photo-repository.port";
import type { EventRegistrationRepository } from "../ports/event-registration-repository.port";
import type { EventRepository } from "../ports/event-repository.port";
import type { ForumMemberRepository } from "../ports/forum.ports";
import { soonestFirst } from "./soonest-first";

/** One ticket of the signed-in member: the event, and the name it was registered under. */
export interface OwnRegistration extends Pick<EventResult, "slug" | "title" | "date" | "datePrecision" | "hora" | "lugar"> {
  name: string;
  photo: Pick<EventPhotoResult, "url" | "alt"> | null;
}

export interface OwnRegistrations {
  /** Today or later, soonest first; an undated one last. */
  upcoming: OwnRegistration[];
  /** Already over, most recent first, until the retention rule deletes them. */
  past: OwnRegistration[];
}

/**
 * The active registrations of one forum member, by the verified address the forum holds for them: confirmed ones of
 * events that are public right now, whichever way they registered. The caller passes the member of the verified session;
 * an unknown member has none.
 */
export class ListOwnRegistrationsUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly registrations: EventRegistrationRepository,
    private readonly members: ForumMemberRepository,
    private readonly photos: EventPhotoRepository,
  ) {}

  async execute({ memberId, now = new Date() }: { memberId: string; now?: Date }): Promise<OwnRegistrations> {
    const member = await this.members.findById(memberId);

    if (!member) {
      return { upcoming: [], past: [] };
    }

    const visible = (await this.events.list({ status: "published" })).map((event) => event.props).filter((event) => isPubliclyVisible(event, now));
    const rows = await this.registrations.listOwn(member.email.trim().toLowerCase(), visible.map((event) => event.id));
    const names = new Map(rows.map((row) => [row.eventId, row.name]));
    const own = visible.filter((event) => names.has(event.id)).sort(soonestFirst);
    const photos = await this.photos.listActiveByEventIds(own.map((event) => event.id));
    const ticket = ({ id, slug, title, date, datePrecision, hora, lugar }: (typeof own)[number]): OwnRegistration => {
      const photo = photos.get(id)?.[0]?.props;

      return { slug, title, date, datePrecision, hora, lugar, name: names.get(id)!, photo: photo ? { url: photo.url, alt: photo.alt } : null };
    };

    return {
      upcoming: own.filter((event) => !isEventOver(event, now)).map(ticket),
      past: own.filter((event) => isEventOver(event, now)).reverse().map(ticket),
    };
  }
}
