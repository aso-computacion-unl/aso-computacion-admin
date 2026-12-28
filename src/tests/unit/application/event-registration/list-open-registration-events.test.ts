import { beforeEach, describe, expect, it } from "vitest";

import { ListOpenRegistrationEventsUseCase } from "@/application/event-registration/list-open-registration-events.use-case";
import { type CreateEventInput } from "@/domain/event";
import { EventPhoto } from "@/domain/event-photo";
import { InMemoryEventPhotoRepository } from "@/tests/fakes/in-memory-event-photo.repository";
import { InMemoryEventRegistrationRepository } from "@/tests/fakes/in-memory-event-registration.repository";
import { InMemoryEventRepository } from "@/tests/fakes/in-memory-event.repository";
import { storedEvent } from "@/tests/support/test-event-registration";

const NOW = new Date("2026-11-20T15:00:00.000Z");

let events: InMemoryEventRepository;
let registrations: InMemoryEventRegistrationRepository;
let photos: InMemoryEventPhotoRepository;

async function addEvent(title: string, overrides: Partial<CreateEventInput> = {}) {
  const event = storedEvent({ title, date: "2026-11-28", isPublished: true, registrationMode: "unl", ...overrides });

  await events.create(event);

  return event.props;
}

function register(eventId: string, count: number, mode: "unl" | "open" = "unl") {
  for (let index = 0; index < count; index += 1) {
    registrations.seed({ id: `${eventId}-${index}`, eventId, mode, name: `Persona ${index}`, email: `p${index}@unl.edu.ec`, career: null, semester: null, createdAt: NOW });
  }
}

const addPhoto = (eventId: string, name: string) =>
  photos.add(EventPhoto.create({ eventId, url: `https://res.cloudinary.com/aso/image/upload/v1/${name}.jpg`, publicId: name, width: 1200, height: 800, alt: `Foto ${name}`, sortOrder: 0 }), 12);

const list = () => new ListOpenRegistrationEventsUseCase(events, registrations, photos).execute({ now: NOW });
const titles = async () => (await list()).map((event) => event.title);

beforeEach(() => {
  events = new InMemoryEventRepository();
  registrations = new InMemoryEventRegistrationRepository(events);
  photos = new InMemoryEventPhotoRepository();
});

describe("ListOpenRegistrationEventsUseCase (D8: the public list of /inscripciones)", () => {
  it("lists the UNL events and the open-form events alike, soonest first", async () => {
    await addEvent("Taller de Git", { registrationMode: "unl", date: "2026-12-05" });
    await addEvent("Charla abierta", { registrationMode: "open", date: "2026-11-25" });

    expect(await list()).toEqual([
      expect.objectContaining({ title: "Charla abierta", state: "open" }),
      expect.objectContaining({ title: "Taller de Git", state: "open" }),
    ]);
  });

  it("puts the upcoming events first, soonest first, and the undated ones last", async () => {
    await addEvent("Charla sin fecha", { date: null });
    await addEvent("Taller de Git", { date: "2026-12-05", registrationMode: "open" });
    await addEvent("Taller de Docker", { date: "2026-11-25" });

    expect(await titles()).toEqual(["Taller de Docker", "Taller de Git", "Charla sin fecha"]);
  });

  it("describes each event for its row: slug, date, place and hour, and the seats left of the capacity (confirmed registrations only)", async () => {
    const taller = await addEvent("Taller de Docker", { registrationCapacity: 60, description: "Contenedores desde cero.", hora: "09:00 - 11:00", lugar: "Laboratorio 2", registrationMode: "open" });
    register(taller.id, 48, "open");

    expect(await list()).toEqual([
      {
        slug: "taller-de-docker",
        title: "Taller de Docker",
        date: "2026-11-28",
        datePrecision: "day",
        hora: "09:00 - 11:00",
        lugar: "Laboratorio 2",
        state: "open",
        seatsLeft: 12,
        photo: null,
      },
    ]);
  });

  it("has no seat count for an event without a limit", async () => {
    await addEvent("Taller de Docker");

    expect(await list()).toEqual([expect.objectContaining({ seatsLeft: null })]);
  });

  it("keeps an upcoming event that is full, or closed by its deadline, after every open one however soon it is", async () => {
    await addEvent("Abierto", { date: "2026-12-20" });
    await addEvent("Plazo vencido", { date: "2026-11-27", registrationDeadline: new Date("2026-11-19T00:00:00.000Z") });
    const lleno = await addEvent("Lleno", { date: "2026-11-25", registrationCapacity: 2 });
    register(lleno.id, 2);

    expect((await list()).map(({ title, state, seatsLeft }) => [title, state, seatsLeft])).toEqual([
      ["Abierto", "open", null],
      ["Lleno", "full", 0],
      ["Plazo vencido", "closed", null],
    ]);
  });

  it("never counts below zero when the seats were lowered under the people already registered", async () => {
    const lleno = await addEvent("Lleno", { registrationCapacity: 1 });
    register(lleno.id, 3);

    expect(await list()).toEqual([expect.objectContaining({ state: "full", seatsLeft: 0 })]);
  });

  it("lists a dated event that takes no registration among the ones to join, as free entry", async () => {
    await addEvent("Taller", { date: "2026-12-05" });
    await addEvent("Tarde de juegos", { date: "2026-11-25", registrationMode: "none" });

    expect((await list()).map(({ title, state }) => [title, state])).toEqual([
      ["Tarde de juegos", "free"],
      ["Taller", "open"],
    ]);
  });

  it("leaves out an event that is over, that is not public right now, or that has neither a date nor a registration", async () => {
    await addEvent("Hoy", { date: "2026-11-20" });
    await addEvent("Este mes", { date: "2026-11-01", datePrecision: "month" });
    await addEvent("Ayer", { date: "2026-11-19" });
    await addEvent("El mes pasado", { date: "2026-10-01", datePrecision: "month" });
    await addEvent("Un anuncio", { registrationMode: "none", date: null });
    await addEvent("Borrador", { isPublished: false });
    await addEvent("Programado", { publishAt: new Date("2026-12-01T00:00:00.000Z") });
    await addEvent("Retirado", { publishAt: new Date("2026-11-01T00:00:00.000Z"), unpublishAt: new Date("2026-11-15T00:00:00.000Z") });

    expect(await titles()).toEqual(["Este mes", "Hoy"]);
  });

  it("gives each event the first photo of its gallery", async () => {
    const first = await addEvent("Primero", { date: "2026-11-25" });
    await addPhoto(first.id, "uno");
    await addPhoto(first.id, "dos");
    await addEvent("Segundo", { date: "2026-11-26" });

    expect((await list()).map(({ photo }) => photo)).toEqual([{ url: "https://res.cloudinary.com/aso/image/upload/v1/uno.jpg", alt: "Foto uno" }, null]);
  });

  it("is empty when nothing is open", async () => {
    expect(await list()).toEqual([]);
  });

  it("lists every open event, not only the first few", async () => {
    for (let day = 1; day <= 7; day += 1) await addEvent(`Evento ${day}`, { date: `2026-12-${String(day).padStart(2, "0")}` });

    const shown = await titles();

    expect(shown).toHaveLength(7);
    expect(shown[0]).toBe("Evento 1");
  });
});
