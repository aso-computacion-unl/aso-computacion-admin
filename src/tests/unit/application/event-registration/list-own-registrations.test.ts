import { beforeEach, describe, expect, it, vi } from "vitest";

import { type CreateEventInput } from "@/domain/event";
import { EventPhoto } from "@/domain/event-photo";
import { makeForumMember } from "@/tests/fakes/in-memory-forum";
import { addTestEvent, resetTestEventRegistration, testEventRegistration } from "@/tests/support/test-event-registration";
import { resetTestForum, testForum } from "@/tests/support/test-forum";

const NOW = new Date("2099-11-20T15:00:00.000Z");
const ANA = "ana@unl.edu.ec";
const { registrations, events, photos, services } = testEventRegistration;

const addEvent = (title: string, overrides: Partial<CreateEventInput> = {}) => addTestEvent({ title, registrationMode: "unl", ...overrides });

function signUp(eventId: string, email = ANA, over: { name?: string; confirmedAt?: Date | null; mode?: "unl" | "open" } = {}) {
  registrations.seed({ id: `${eventId}-${email}`, eventId, mode: "unl", name: "Ana Pérez", email, career: null, semester: null, createdAt: NOW, ...over });
}

const own = (memberId = "ana") => services.ownRegistrations.execute({ memberId, now: NOW });
const titles = async (memberId?: string) => {
  const { upcoming, past } = await own(memberId);

  return { upcoming: upcoming.map((event) => event.title), past: past.map((event) => event.title) };
};

beforeEach(() => {
  resetTestEventRegistration();
  resetTestForum();
  // Stored with capitals: the address is compared as the registrations keep it, in lower case.
  testForum.members.members.set("ana", makeForumMember({ id: "ana", email: "Ana@unl.edu.ec" }));
  testForum.members.members.set("luis", makeForumMember({ id: "luis", email: "luis@unl.edu.ec" }));
});

describe("ListOwnRegistrationsUseCase (T5: «Hola, X», the sign-ups of who is signed in)", () => {
  it("gives a member their own sign-ups and nobody else's", async () => {
    const mine = await addEvent("El mío");
    const theirs = await addEvent("De Luis");
    const both = await addEvent("De los dos", { date: "2099-12-01" });
    signUp(mine.id);
    signUp(theirs.id, "luis@unl.edu.ec", { name: "Luis Mora" });
    signUp(both.id);
    signUp(both.id, "luis@unl.edu.ec", { name: "Luis Mora" });

    expect(await titles("ana")).toEqual({ upcoming: ["El mío", "De los dos"], past: [] });
    expect((await own("ana")).upcoming.map((event) => event.name)).toEqual(["Ana Pérez", "Ana Pérez"]);
    expect(await titles("luis")).toEqual({ upcoming: ["De Luis", "De los dos"], past: [] });
  });

  it("counts only an active one: not a pending email, not a cancelled one, not one of an event that is no longer public", async () => {
    const pending = await addEvent("Sin confirmar", { registrationMode: "open" });
    const cancelled = await addEvent("Cancelada");
    const draft = await addEvent("Retirado", { isPublished: false });
    const trashed = await addEvent("En la papelera");
    signUp(pending.id, ANA, { mode: "open", confirmedAt: null });
    signUp(cancelled.id);
    signUp(draft.id);
    signUp(trashed.id);
    await registrations.cancel(cancelled.id, { email: ANA }, NOW);
    await events.trash(trashed.id);

    expect(await own()).toEqual({ upcoming: [], past: [] });
  });

  it("puts the soonest first and an undated one last, apart from the ones that are over, most recent first", async () => {
    for (const [title, date] of [["Diciembre", "2099-12-15"], ["Sin fecha", null], ["Hoy", "2099-11-20"], ["Ayer", "2099-11-19"], ["En octubre", "2099-10-02"]] as const) {
      signUp((await addEvent(title, { date })).id);
    }

    expect(await titles()).toEqual({ upcoming: ["Hoy", "Diciembre", "Sin fecha"], past: ["Ayer", "En octubre"] });
  });

  it("keeps a sign-up whatever the event does later: full, closed, or with another way to register", async () => {
    signUp((await addEvent("Lleno", { registrationCapacity: 1 })).id);
    signUp((await addEvent("Plazo vencido", { registrationDeadline: new Date("2099-11-19T00:00:00.000Z") })).id);
    signUp((await addEvent("Con formulario", { registrationMode: "open" })).id);

    expect((await titles()).upcoming.sort()).toEqual(["Con formulario", "Lleno", "Plazo vencido"]);
  });

  it("says when, where, in whose name and with which photo, and no other personal data (S5: no career, no semester, no email)", async () => {
    const event = await addEvent("Taller de Docker", { hora: "09:00", lugar: "Laboratorio 2", description: "Contenedores.", registrationMode: "open" });
    await photos.add(EventPhoto.create({ eventId: event.id, url: "https://res.cloudinary.com/aso/image/upload/v1/docker.jpg", publicId: "docker", width: 1200, height: 800, alt: "Una laptop", sortOrder: 0 }), 12);
    registrations.seed({ id: "r", eventId: event.id, mode: "open", name: "Ana Pérez", email: ANA, career: "Computación", semester: 5, createdAt: NOW });

    expect((await own()).upcoming).toEqual([
      { slug: "taller-de-docker", title: "Taller de Docker", date: "2099-11-28", datePrecision: "day", hora: "09:00", lugar: "Laboratorio 2", name: "Ana Pérez", photo: { url: "https://res.cloudinary.com/aso/image/upload/v1/docker.jpg", alt: "Una laptop" } },
    ]);
  });

  it("gives nothing for a member that does not exist, without asking for any registration", async () => {
    signUp((await addEvent("El mío")).id);
    const read = vi.spyOn(registrations, "listOwn");

    expect(await own("ghost")).toEqual({ upcoming: [], past: [] });
    expect(read).not.toHaveBeenCalled();
    read.mockRestore();
  });
});
