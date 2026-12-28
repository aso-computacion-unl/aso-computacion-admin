import { isPubliclyVisible } from "@/domain/publication-window";

import type { EventPhotoResult } from "../dto/event-result.dto";
import type { EventPhotoRepository } from "../ports/event-photo-repository.port";
import type { EventRepository } from "../ports/event-repository.port";

/** The first photo of a public event, the one its page and its ticket show, or null without one. */
export class GetEventCoverUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly photos: EventPhotoRepository,
  ) {}

  async execute({ slug, now = new Date() }: { slug: string; now?: Date }): Promise<Pick<EventPhotoResult, "url" | "alt"> | null> {
    const event = await this.events.findLiveBySlug(slug);
    const [photo] = event && isPubliclyVisible(event.props, now) ? await this.photos.listActiveByEventId(event.props.id) : [];

    return photo ? { url: photo.props.url, alt: photo.props.alt } : null;
  }
}
