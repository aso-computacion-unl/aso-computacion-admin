import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { EditConflictError, NotFoundError } from "@/application/use-cases/use-case-error";
import { Event } from "@/domain/event";
import { EventPhoto } from "@/domain/event-photo";
import { prisma } from "@/infrastructure/prisma/client";
import { EventPhotoPrismaRepository } from "@/infrastructure/repositories/event-photo-prisma.repository";
import { EventPrismaRepository } from "@/infrastructure/repositories/event-prisma.repository";
import { INTEGRATION_POOL_SIZE } from "../../support/prisma-integration-pool";

const MISSING_ID = "00000000-0000-0000-0000-000000000000";

describe("EventPrismaRepository (integration)", () => {
  const repository = new EventPrismaRepository();

  it("round-trips every field, including the calendar date and ordered highlights", async () => {
    const event = Event.create({
      title: "Hackatón 24h",
      description: "Un día entero de código",
      date: "2026-11-28",
      type: "evento",
      commitMessage: "feat: hackatón 24h",
      hora: "09:00",
      lugar: "Laboratorio 2",
      para: "todos los ciclos",
      featured: true,
      linkUrl: "https://aso.test/hackaton",
      linkLabel: "Inscribirme",
      highlights: ["Apertura", "Retos", "Premiación"],
      isPublished: true,
    });

    await repository.create(event);
    const found = await repository.getById(event.props.id);

    expect(found?.props).toEqual(event.props);
  });

  it("round-trips the publish window to the millisecond, and an update can clear it", async () => {
    const publishAt = new Date("2026-11-02T13:00:00.123Z");
    const unpublishAt = new Date("2026-11-09T13:00:00.000Z");
    const event = Event.create({ title: "Programado", isPublished: true, publishAt, unpublishAt });

    await repository.create(event);

    expect((await repository.getById(event.props.id))?.props).toMatchObject({ publishAt, unpublishAt });

    await repository.update(event.update({ publishAt: null, unpublishAt: null }));

    expect((await repository.getById(event.props.id))?.props).toMatchObject({ publishAt: null, unpublishAt: null });
  });

  it("stores the date as a plain calendar day regardless of the process time zone", async () => {
    const event = Event.create({ title: "Charla", date: "2026-03-01" });

    await repository.create(event);

    const [row] = await prisma.$queryRaw<{ date: string }[]>`SELECT "date"::text AS date FROM "Event"`;
    expect(row?.date).toBe("2026-03-01");
  });

  it("round-trips a month-only date as the first of the month and defaults existing rows to day", async () => {
    const month = await repository.create(Event.create({ title: "Semana", date: "2026-02-17", datePrecision: "month" }));
    const exact = await repository.create(Event.create({ title: "Charla", date: "2026-03-05" }));

    expect((await repository.getById(month.props.id))?.props).toMatchObject({ date: "2026-02-01", datePrecision: "month" });
    expect((await repository.getById(exact.props.id))?.props).toMatchObject({ date: "2026-03-05", datePrecision: "day" });

    const rows = await prisma.$queryRaw<{ datePrecision: string; date: string }[]>`SELECT "datePrecision", "date"::text AS date FROM "Event" WHERE "slug" = 'semana'`;
    expect(rows).toEqual([{ datePrecision: "month", date: "2026-02-01" }]);
  });

  it("rejects an unknown datePrecision at the database", async () => {
    await repository.create(Event.create({ title: "Semana", date: "2026-02-01" }));

    await expect(prisma.$executeRaw`UPDATE "Event" SET "datePrecision" = 'week'`).rejects.toThrow(/Event_datePrecision_check|check constraint/i);
  });

  it("returns null for an unknown id", async () => {
    expect(await repository.getById(MISSING_ID)).toBeNull();
  });

  it("list returns drafts too: date descending, undated last, then newest first", async () => {
    const old = await repository.create(Event.create({ title: "Viejo", date: "2025-01-10" }));
    const next = await repository.create(Event.create({ title: "Próximo", date: "2026-12-01" }));
    const undatedOld = await repository.create(Event.create({ title: "Sin fecha uno" }));
    await new Promise((resolve) => setTimeout(resolve, 5));
    const undatedNew = await repository.create(Event.create({ title: "Sin fecha dos" }));

    const ids = (await repository.list()).map((event) => event.props.id);

    expect(ids).toEqual([next, old, undatedNew, undatedOld].map((event) => event.props.id));
  });

  it("list narrows by status and countByStatus counts both states", async () => {
    const published = await repository.create(Event.create({ title: "Publicado", date: "2026-02-01", isPublished: true }));
    const draft = await repository.create(Event.create({ title: "Borrador", date: "2026-03-01" }));

    expect((await repository.list({ status: "published" })).map((event) => event.props.id)).toEqual([published.props.id]);
    expect((await repository.list({ status: "draft" })).map((event) => event.props.id)).toEqual([draft.props.id]);
    expect(await repository.list({})).toHaveLength(2);
    expect(await repository.countByStatus()).toEqual({ published: 1, draft: 1 });
  });

  it("countByStatus is zero for both states when there are no events", async () => {
    expect(await repository.countByStatus()).toEqual({ published: 0, draft: 0 });
  });

  it("updates an event, keeping its id and creation time", async () => {
    const created = await repository.create(Event.create({ title: "Original" }));

    const updated = await repository.update(created.update({ title: "Nuevo", isPublished: true, highlights: ["Uno"] }));

    expect(updated.props).toMatchObject({ title: "Nuevo", isPublished: true, highlights: ["Uno"], id: created.props.id });
    expect(updated.props.createdAt).toEqual(created.props.createdAt);
  });

  it("refuses an update based on a replaced version and leaves the row as the other save left it; a gone event is still not found (registrations-followups-2 S1)", async () => {
    const created = await repository.create(Event.create({ title: "Original" }));
    const read = created.props.updatedAt;
    const other = await repository.update(created.update({ title: "Del otro admin" }), read);

    await expect(repository.update(created.update({ title: "Viejo" }), read)).rejects.toBeInstanceOf(EditConflictError);
    expect((await repository.getById(created.props.id))?.props).toEqual(other.props);

    await repository.trash(created.props.id);
    await expect(repository.update(other.update({ title: "Tarde" }), other.props.updatedAt)).rejects.toBeInstanceOf(NotFoundError);
    await expect(repository.update(Event.create({ title: "Fantasma" }), read)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws NotFoundError when updating, trashing or purging an unknown event", async () => {
    await expect(repository.update(Event.create({ title: "Fantasma" }))).rejects.toThrow("Event not found");
    await expect(repository.trash(MISSING_ID)).rejects.toThrow("Event not found");
    await expect(repository.purge(MISSING_ID)).rejects.toThrow("Event not found");
  });

  it("slugExists ignores the excluded event", async () => {
    const event = await repository.create(Event.create({ title: "Taller de Git" }));

    expect(await repository.slugExists("taller-de-git")).toBe(true);
    expect(await repository.slugExists("taller-de-git", event.props.id)).toBe(false);
    expect(await repository.slugExists("otro")).toBe(false);
  });

  it("maps a slug collision to a slug validation error", async () => {
    await repository.create(Event.create({ title: "Uno", slug: "mismo" }));

    await expect(repository.create(Event.create({ title: "Dos", slug: "mismo" }))).rejects.toMatchObject({
      name: "ValidationError",
      field: "slug",
    });
  });

  it("purging a trashed event cascades to its photo rows", async () => {
    const event = await repository.create(Event.create({ title: "Charla" }));
    await new EventPhotoPrismaRepository().add(photoFor(event.props.id, "a", 0), 12);
    await repository.trash(event.props.id);

    await repository.purge(event.props.id);

    expect(await prisma.eventPhoto.count()).toBe(0);
  });

  it("purge returns the storage ids of every photo of the event, active or not, and none of another event's", async () => {
    const photos = new EventPhotoPrismaRepository();
    const event = await repository.create(Event.create({ title: "Charla" }));
    const other = await repository.create(Event.create({ title: "Otra" }));
    const hidden = await photos.add(photoFor(event.props.id, "hidden", 0), 12);
    await photos.update(hidden.deactivate());
    await photos.add(photoFor(event.props.id, "shown", 0), 12);
    await photos.add(photoFor(other.props.id, "foreign", 0), 12);

    await repository.trash(event.props.id);

    const publicIds = await repository.purge(event.props.id);

    expect([...publicIds].sort()).toEqual(["hidden", "shown"]);
    expect(await prisma.eventPhoto.count({ where: { eventId: other.props.id } })).toBe(1);
  });

  it("purge returns an empty list for an event without photos", async () => {
    const event = await repository.create(Event.create({ title: "Sin fotos" }));
    await repository.trash(event.props.id);

    expect(await repository.purge(event.props.id)).toEqual([]);
  });

  it("purge reports a photo written by a transaction that already holds the event lock (the gap a read-then-delete left open)", async () => {
    const event = await repository.create(Event.create({ title: "Charla" }));
    const eventId = event.props.id;
    await repository.trash(eventId);

    // The attach holds the event row lock and has not inserted yet. The delete
    // is launched and observed blocked on that lock; only then does the attach
    // insert its photo and commit. The delete must see that photo.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const lockTaken = new Promise<void>((resolve) => (locked = resolve));
    const attach = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
        locked();
        await gate;
        await tx.eventPhoto.create({ data: { ...photoFor(eventId, "late", 0).props } });
      },
      { timeout: 15_000 },
    );
    await lockTaken;

    const deleting = repository.purge(eventId);
    await waitForLockWaiters(1);
    release();
    await attach;

    expect(await deleting).toEqual(["late"]);
    expect(await prisma.eventPhoto.count()).toBe(0);
  });

  it("an attach racing a purge of a trashed event is refused, so no stored photo goes unreported", async () => {
    const event = await repository.create(Event.create({ title: "Carrera" }));
    const eventId = event.props.id;
    const photos = new EventPhotoPrismaRepository();
    await repository.trash(eventId);

    const [added, publicIds] = await Promise.all([
      photos.add(photoFor(eventId, "raced", 0), 12).then(
        () => ({ ok: true as const }),
        (error: unknown) => ({ ok: false as const, error }),
      ),
      repository.purge(eventId),
    ]);

    // A photo can only be attached to a live event: the trashed one refuses it, so nothing is stored for it.
    expect(added).toMatchObject({ ok: false, error: { name: "NotFoundError" } });
    expect(publicIds).toEqual([]);
    expect(await prisma.eventPhoto.count()).toBe(0);
  });
});

/**
 * Waits until `count` backends are blocked on a `FOR UPDATE` row lock (the
 * barrier above). Only those: a backend waiting on any other lock, say a
 * table lock or an autovacuum, must not release the barrier early.
 */
async function waitForLockWaiters(count: number, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const [row] = await prisma.$queryRaw<{ waiting: bigint }[]>`
      SELECT count(*) AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%FOR UPDATE%'
    `;

    if (Number(row?.waiting ?? 0) >= count) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  throw new Error(`Timed out waiting for ${count} lock waiters`);
}

describe("waitForLockWaiters (the concurrency barrier)", () => {
  it("does not count a backend blocked on something other than a FOR UPDATE row lock", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const lockTaken = new Promise<void>((resolve) => (locked = resolve));
    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`LOCK TABLE "LoginAttempt" IN ACCESS EXCLUSIVE MODE`;
        locked();
        await gate;
      },
      { timeout: 15_000 },
    );
    await lockTaken;

    try {
      // A plain read of the locked table waits on a Lock too, but its query has no FOR UPDATE.
      // `.then` starts it: Prisma queries are lazy until awaited.
      const blocked = prisma.loginAttempt.count().then((total) => total);
      const deadline = Date.now() + 5_000;
      let anyWaiter = 0;

      while (anyWaiter === 0 && Date.now() < deadline) {
        const [row] = await prisma.$queryRaw<{ waiting: bigint }[]>`
          SELECT count(*) AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
        `;
        anyWaiter = Number(row?.waiting ?? 0);
        if (anyWaiter === 0) await new Promise((resolve) => setTimeout(resolve, 20));
      }

      expect(anyWaiter).toBeGreaterThan(0);
      await expect(waitForLockWaiters(1, 300)).rejects.toThrow("Timed out waiting for 1 lock waiters");

      release();
      await holder;
      await blocked;
    } finally {
      release();
      await holder.catch(() => undefined);
    }
  });
});

function photoFor(eventId: string, publicId: string, sortOrder: number): EventPhoto {
  return EventPhoto.create({
    eventId,
    url: `https://img.test/${publicId}.jpg`,
    publicId,
    width: 1600,
    height: 900,
    alt: `Foto ${publicId}`,
    sortOrder,
  });
}

describe("EventPhotoPrismaRepository (integration)", () => {
  const events = new EventPrismaRepository();
  const repository = new EventPhotoPrismaRepository();

  async function newEvent() {
    return (await events.create(Event.create({ title: `Evento ${crypto.randomUUID()}` }))).props.id;
  }

  it("adds a photo and reads it back by id", async () => {
    const eventId = await newEvent();
    const photo = photoFor(eventId, "a", 0);

    await repository.add(photo, 12);

    expect((await repository.getById(photo.props.id))?.props).toEqual(photo.props);
    expect(await repository.getById(MISSING_ID)).toBeNull();
  });

  it("lists only active photos in gallery order", async () => {
    const eventId = await newEvent();
    const first = photoFor(eventId, "first", 0);
    const second = photoFor(eventId, "second", 0);
    const hidden = photoFor(eventId, "hidden", 0);
    await repository.add(first, 12);
    await repository.add(second, 12);
    await repository.add(hidden, 12);
    await repository.update((await repository.getById(hidden.props.id))!.deactivate());

    const list = await repository.listActiveByEventId(eventId);

    expect(list.map((photo) => photo.props.publicId)).toEqual(["first", "second"]);
  });

  it("lists the active photos of several events in one call, each in gallery order, leaving out events with none", async () => {
    const [one, two, empty] = [await newEvent(), await newEvent(), await newEvent()];
    await repository.add(photoFor(one, "one-a", 0), 12);
    const hidden = await repository.add(photoFor(one, "one-hidden", 0), 12);
    await repository.add(photoFor(one, "one-b", 0), 12);
    await repository.update(hidden.deactivate());
    await repository.add(photoFor(two, "two-a", 0), 12);

    const grouped = await repository.listActiveByEventIds([one, two, empty]);

    expect([...grouped.keys()].sort()).toEqual([one, two].sort());
    expect(grouped.get(one)?.map((photo) => photo.props.publicId)).toEqual(["one-a", "one-b"]);
    expect(grouped.get(two)?.map((photo) => photo.props.publicId)).toEqual(["two-a"]);
    expect((await repository.listActiveByEventIds([])).size).toBe(0);
  });

  it("appends each photo after the last active one, ignoring the caller's sortOrder", async () => {
    const eventId = await newEvent();

    const a = await repository.add(photoFor(eventId, "a", 7), 12);
    const b = await repository.add(photoFor(eventId, "b", 0), 12);
    await repository.update(b.deactivate());
    const c = await repository.add(photoFor(eventId, "c", 0), 12);

    expect([a.props.sortOrder, b.props.sortOrder, c.props.sortOrder]).toEqual([0, 1, 1]);
    expect((await repository.getById(c.props.id))?.props.sortOrder).toBe(1);
  });

  it("counts active photos per event, leaving out events with none", async () => {
    const [one, two, empty] = [await newEvent(), await newEvent(), await newEvent()];
    await repository.add(photoFor(one, "a", 0), 12);
    await repository.add(photoFor(one, "b", 1), 12);
    const hidden = photoFor(two, "c", 0);
    await repository.add(hidden, 12);
    await repository.update(hidden.deactivate());

    const counts = await repository.countActiveByEventIds([one, two, empty]);

    expect(counts.get(one)).toBe(2);
    expect(counts.get(two) ?? 0).toBe(0);
    expect(counts.get(empty) ?? 0).toBe(0);
    expect((await repository.countActiveByEventIds([])).size).toBe(0);
  });

  it("refuses a photo beyond the cap, counting only active ones", async () => {
    const eventId = await newEvent();
    const first = photoFor(eventId, "p0", 0);
    await repository.add(first, 2);
    await repository.add(photoFor(eventId, "p1", 1), 2);

    await expect(repository.add(photoFor(eventId, "p2", 2), 2)).rejects.toMatchObject({
      name: "ValidationError",
      field: "photos",
    });

    await repository.update(first.deactivate());
    await expect(repository.add(photoFor(eventId, "p3", 3), 2)).resolves.toBeDefined();
  });

  it("holds the cap and gives distinct positions under concurrent adds", async () => {
    const eventId = await newEvent();
    const contenders = 5;

    // The holder, every contender and the lock-waiter observer each need their
    // own connection at the same time; a smaller pool deadlocks instead of racing.
    expect(contenders + 2).toBeLessThanOrEqual(INTEGRATION_POOL_SIZE);

    // Barrier: a holder transaction takes the event row lock first, every add
    // is launched and observed blocked on that lock, and only then is the
    // holder released, so all adds really race for the same lock.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const lockTaken = new Promise<void>((resolve) => (locked = resolve));
    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
        locked();
        await gate;
      },
      { timeout: 15_000 },
    );
    await lockTaken;

    const adds = Array.from({ length: contenders }, (_, i) =>
      repository.add(photoFor(eventId, `c${i}`, 0), 3).then(
        (photo) => ({ ok: true as const, photo }),
        (error: unknown) => ({ ok: false as const, error }),
      ),
    );
    await waitForLockWaiters(contenders);
    release();
    await holder;
    const results = await Promise.all(adds);

    const added = results.flatMap((result) => (result.ok ? [result.photo] : []));
    expect(added).toHaveLength(3);
    expect(added.map((photo) => photo.props.sortOrder).sort()).toEqual([0, 1, 2]);
    expect(await prisma.eventPhoto.count({ where: { eventId, isActive: true } })).toBe(3);
  });

  it("throws NotFoundError when the event does not exist", async () => {
    await expect(repository.add(photoFor(MISSING_ID, "a", 0), 12)).rejects.toThrow("Event not found");
  });

  it("updates alt and activity of an existing photo, and fails for an unknown one", async () => {
    const eventId = await newEvent();
    const photo = photoFor(eventId, "a", 0);
    await repository.add(photo, 12);

    const updated = await repository.update(photo.withAlt("Otra descripción").deactivate());

    expect(updated.props).toMatchObject({ alt: "Otra descripción", isActive: false });
    await expect(repository.update(photoFor(eventId, "ghost", 0))).rejects.toThrow("Event photo not found");
  });

  it("saveOrder rewrites sortOrder to the given sequence and ignores photos of other events", async () => {
    const eventId = await newEvent();
    const otherEventId = await newEvent();
    const [a, b, c] = ["a", "b", "c"].map((id, i) => photoFor(eventId, id, i));
    const foreign = photoFor(otherEventId, "foreign", 0);
    for (const photo of [a!, b!, c!, foreign]) await repository.add(photo, 12);

    await repository.saveOrder(eventId, [c!.props.id, a!.props.id, b!.props.id, foreign.props.id]);

    const list = await repository.listActiveByEventId(eventId);
    expect(list.map((photo) => [photo.props.publicId, photo.props.sortOrder])).toEqual([
      ["c", 0],
      ["a", 1],
      ["b", 2],
    ]);
    expect((await repository.getById(foreign.props.id))?.props.sortOrder).toBe(0);
  });
});
