import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChangeEventRegistrationUseCase } from "@/application/event-registration/event-registration-settings.use-cases";
import { UpdateEventUseCase } from "@/application/use-cases/update-event.use-case";
import { EditConflictError } from "@/application/use-cases/use-case-error";
import { InMemoryEventRepository } from "@/tests/fakes/in-memory-event.repository";
import { storedEvent } from "@/tests/support/test-event-registration";

// registrations-followups-2 S1: a save based on what another admin's save already replaced is refused, and writes nothing.

let events: InMemoryEventRepository;

beforeEach(() => {
  events = new InMemoryEventRepository();
});

afterEach(() => {
  vi.useRealTimers();
});

async function addEvent(registrationMode: "none" | "open" = "open") {
  const event = storedEvent({ title: "Taller de Git", date: "2099-11-28", isPublished: true, registrationMode, registrationCapacity: registrationMode === "open" ? 40 : null });

  await events.create(event);

  return event.props;
}

const stored = async (id: string) => (await events.getById(id))!.props;
const edit = (command: Parameters<UpdateEventUseCase["execute"]>[0]) => new UpdateEventUseCase(events).execute(command);
const changeRegistration = (command: Parameters<ChangeEventRegistrationUseCase["execute"]>[0]) => new ChangeEventRegistrationUseCase(events).execute(command);

describe("saving an event read before another admin saved it", () => {
  it("refuses an edit from the event editor and keeps the other admin's save", async () => {
    const event = await addEvent();
    const read = event.updatedAt;
    await edit({ id: event.id, title: "Taller de Git avanzado", expectedUpdatedAt: read });
    const afterOther = await stored(event.id);

    await expect(edit({ id: event.id, description: "Traiga su laptop", expectedUpdatedAt: read })).rejects.toBeInstanceOf(EditConflictError);

    expect(await stored(event.id)).toEqual(afterOther);
  });

  it("refuses a registration change read before an edit of the event, and the reverse", async () => {
    const event = await addEvent();
    const read = event.updatedAt;
    await edit({ id: event.id, title: "Taller de Git avanzado", expectedUpdatedAt: read });

    await expect(changeRegistration({ eventId: event.id, registrationCapacity: 50, expectedUpdatedAt: read })).rejects.toBeInstanceOf(EditConflictError);
    expect((await stored(event.id)).registrationCapacity).toBe(40);

    const current = (await stored(event.id)).updatedAt;
    await changeRegistration({ eventId: event.id, registrationCapacity: 50, expectedUpdatedAt: current });

    await expect(edit({ id: event.id, title: "Otro título", expectedUpdatedAt: current })).rejects.toBeInstanceOf(EditConflictError);
    expect((await stored(event.id)).title).toBe("Taller de Git avanzado");
    expect((await stored(event.id)).registrationCapacity).toBe(50);
  });

  it("saves when nothing changed since the read, and returns the version the next save must send", async () => {
    const event = await addEvent();

    const saved = await edit({ id: event.id, title: "Taller de Git avanzado", expectedUpdatedAt: event.updatedAt });
    const again = await edit({ id: event.id, description: "Traiga su laptop", expectedUpdatedAt: saved.updatedAt });
    const registration = await changeRegistration({ eventId: event.id, registrationCapacity: 50, expectedUpdatedAt: again.updatedAt });

    expect(await stored(event.id)).toMatchObject({ title: "Taller de Git avanzado", description: "Traiga su laptop", registrationCapacity: 50, updatedAt: registration.updatedAt });
  });

  it("moves the version on with every save, even two in the same millisecond", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T12:00:00.000Z"));
    const event = await addEvent();

    const first = await edit({ id: event.id, title: "Uno", expectedUpdatedAt: event.updatedAt });
    const second = await edit({ id: event.id, title: "Dos", expectedUpdatedAt: first.updatedAt });

    expect(first.updatedAt.getTime()).toBeGreaterThan(event.updatedAt.getTime());
    expect(second.updatedAt.getTime()).toBeGreaterThan(first.updatedAt.getTime());
    await expect(edit({ id: event.id, title: "Tres", expectedUpdatedAt: first.updatedAt })).rejects.toBeInstanceOf(EditConflictError);
  });

  it("still saves a caller that names no version (publish switch, restore) as before", async () => {
    const event = await addEvent();
    await edit({ id: event.id, title: "Taller de Git avanzado" });

    await edit({ id: event.id, description: "Traiga su laptop" });

    expect(await stored(event.id)).toMatchObject({ title: "Taller de Git avanzado", description: "Traiga su laptop" });
  });
});
