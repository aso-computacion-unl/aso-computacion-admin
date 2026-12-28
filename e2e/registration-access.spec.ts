import { Prisma } from "@/generated/prisma/client";
import { createPrismaClient } from "@/infrastructure/prisma/create-client";
import { expect, test, type Page } from "@playwright/test";

import { FORUM_SESSION_SECRET, plantForumMemberSession } from "./support/forum-session";
import { openForm } from "./support/turnstile";

/*
 * The public list `/inscripciones` as a long list (inscripciones-acceso): the header that stays in view, the
 * rows in order with their way in, the one colour scheme, the optional UNL access in the header, and the home of whoever is
 * signed in, with their own tickets first. Events are seeded straight into the database under a unique prefix (removed at the end). The signed-in part plants a
 * member session and runs only with FORUM_SESSION_SECRET; the harness never configures a Google client, so the
 * visitor's "Entrar" is checked absent here (it is shown only when the sign-in is configured; see the unit tests).
 */
const STAMP = Date.now().toString(36);
const PREFIX = `ra-${STAMP}-`;
const prisma = createPrismaClient(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL);

interface Seeded {
  slug: string;
  title: string;
}

async function seedEvent(name: string, overrides: Partial<Prisma.EventUncheckedCreateInput>): Promise<Seeded> {
  const slug = `${PREFIX}${name}`;
  const title = `Acceso ${name} ${STAMP}`;

  await prisma.event.create({ data: { id: slug, slug, hora: "09:00 - 12:00", lugar: "Laboratorio 2", isPublished: true, registrationMode: "open", updatedAt: new Date(), ...overrides, title } });

  return { slug, title };
}

let marchOpen: Seeded;
let marchUnl: Seeded;
let april: Seeded;
let january: Seeded;

test.beforeAll(async () => {
  marchOpen = await seedEvent("marzo-abierto", { date: new Date("2097-03-05"), registrationCapacity: 20 });
  marchUnl = await seedEvent("marzo-unl", { date: new Date("2097-03-12"), registrationMode: "unl" });
  april = await seedEvent("abril", { date: new Date("2097-04-02") });
  january = await seedEvent("enero", { date: new Date("2098-01-16"), registrationMode: "unl" });
});

test.afterAll(async () => {
  await prisma.event.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.$disconnect();
});

const row = (page: Page, event: Seeded) => page.getByRole("listitem").filter({ has: page.getByRole("link", { name: event.title }) });

test("the first field with an error is focused clear of the header", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openForm(page, marchOpen.slug);
  await page.getByRole("button", { name: "Conseguir entrada" }).click();

  const name = page.getByLabel("Nombre completo");

  await expect(name).toBeFocused();

  // The page may still be scrolling to it.
  await expect
    .poll(async () => {
      const header = (await page.getByRole("banner").boundingBox())!;

      return (await name.boundingBox())!.y - (header.y + header.height);
    })
    .toBeGreaterThanOrEqual(0);
});

test.describe("the list for a visitor", () => {
  test("the events come soonest first, each row with its seats, and lead to the event's page, which asks no account for an open one", async ({ page }) => {
    await page.goto("/inscripciones");

    const titles = await page.getByRole("heading", { level: 2 }).allTextContents();

    expect(titles.indexOf(marchOpen.title)).toBeGreaterThanOrEqual(0);
    expect(titles.indexOf(marchOpen.title)).toBeLessThan(titles.indexOf(marchUnl.title));
    expect(titles.indexOf(marchUnl.title)).toBeLessThan(titles.indexOf(april.title));
    expect(titles.indexOf(april.title)).toBeLessThan(titles.indexOf(january.title));

    await expect(row(page, marchOpen)).toContainText("Quedan 20 cupos");
    await expect(row(page, marchUnl)).toContainText("Sin límite de cupos");
    await expect(row(page, marchUnl).getByRole("link")).toHaveAttribute("href", `/inscripciones/${marchUnl.slug}`);

    // The whole row takes there, not only its button.
    await row(page, marchOpen).click({ position: { x: 24, y: 24 } });
    await expect(page).toHaveURL(new RegExp(`/inscripciones/${marchOpen.slug}$`));
    await expect(page.getByRole("heading", { level: 1, name: marchOpen.title })).toBeVisible();
    await expect(page.getByLabel("Nombre completo")).toBeVisible();
  });

  test("S1: without a configured sign-in the header offers none, and the page asks for no account", async ({ page }) => {
    await page.goto("/inscripciones");

    const bar = page.getByRole("banner");

    await expect(bar.getByRole("link", { name: /Entrar/ })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "¿A cuál vienes?" })).toBeVisible();
  });

  test("S3: the header stays in view while the list scrolls", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 520 });
    await page.goto("/inscripciones");
    await page.getByRole("link", { name: january.title }).scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 4000);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    const box = await page.getByRole("banner").boundingBox();

    // The bar sticks to the top edge.
    expect(box?.y).toBe(0);
    await expect(page.getByRole("banner").getByRole("link", { name: "ASO Computación Inscripciones, inicio" })).toBeInViewport();
  });

  test("S8: there is one colour scheme: a theme stored by an old visit and a dark system change nothing", async ({ page }) => {
    // What the removed toggle left in the browser of whoever used it.
    await page.addInitScript(() => window.localStorage.setItem("aso-theme", "dark"));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/inscripciones");

    const color = (selector: string, property: "color" | "backgroundColor") => page.locator(selector).first().evaluate((element, key) => getComputedStyle(element)[key], property);

    expect(await color("body", "backgroundColor")).toBe("rgb(255, 255, 255)");
    expect(await color(".ins-row-name", "color")).toBe(await color("body", "color"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("S2 / S5: on a phone the rows stack and nothing scrolls sideways", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inscripciones");
    await expect(page.getByRole("link", { name: marchOpen.title })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

test.describe("the list for a signed-in student", () => {
  test.skip(!FORUM_SESSION_SECRET, "set FORUM_SESSION_SECRET to plant a forum member session");

  const memberId = `${PREFIX}maria`;

  test.afterAll(async () => {
    await prisma.forumSession.deleteMany({ where: { memberId } });
    await prisma.forumMember.deleteMany({ where: { id: memberId } });
  });

  test("S2 / S6 / S7: the header names them with a menu that closes with Escape, and the sign-out leaves them on the list", async ({ page, context }) => {
    const member = await plantForumMemberSession(prisma, { memberId, displayName: "María Cuenca", email: `${memberId}@unl.edu.ec` });

    await context.addCookies([member.cookie]);
    await page.goto("/inscripciones");

    await expect(page.getByRole("heading", { level: 1, name: "Hola, María." })).toBeVisible();

    const account = page.getByRole("banner").getByRole("button", { name: /María Cuenca/ });

    await account.click();
    await expect(account).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText(member.email)).toBeVisible();
    await expect(page.getByText("Tu sesión sigue abierta 30 días en este navegador. En una computadora compartida, ciérrala al terminar.")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(account).toHaveAttribute("aria-expanded", "false");
    await expect(account).toBeFocused();
    await expect(page.getByText(member.email)).toBeHidden();

    await account.click();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await expect(page).toHaveURL(/\/inscripciones$/);
    await expect(page.getByRole("heading", { level: 1, name: "¿A cuál vienes?" })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: /María Cuenca/ })).toHaveCount(0);
    expect((await prisma.forumSession.findUnique({ where: { id: member.sessionId } }))?.revokedAt).not.toBeNull();
  });

  test("their own tickets come first, never another person's; getting one brings it up with the focus on it", async ({ page, context }) => {
    const member = await plantForumMemberSession(prisma, { memberId, displayName: "María Cuenca", email: `${memberId}@unl.edu.ec` });
    const theirs = { mode: "open" as const, institution: "UNL", confirmedAt: new Date() };

    await prisma.eventRegistration.createMany({
      data: [
        { ...theirs, id: `${PREFIX}r1`, eventId: april.slug, name: "María Cuenca", email: member.email, career: "Computación", semester: 5 },
        { ...theirs, id: `${PREFIX}r2`, eventId: marchOpen.slug, name: "Luis Mora", email: `${PREFIX}luis@example.com` },
        { ...theirs, id: `${PREFIX}r3`, eventId: january.slug, name: "María Cuenca", email: member.email, confirmedAt: null },
      ],
    });
    await context.addCookies([member.cookie]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/inscripciones");

    const mine = page.getByRole("region", { name: "Tus entradas" });

    await expect(mine.getByRole("heading", { level: 2 })).toHaveText([april.title]);
    await expect(mine).toContainText("Entrada a nombre deMaría Cuenca");
    await expect(page.locator("main")).not.toContainText(/Luis Mora|Computación|5\.? ciclo/);
    await expect(page.getByRole("link", { name: april.title })).toHaveCount(1);

    // One click on the UNL event: the ticket takes the page's place, still when less motion is asked for.
    await row(page, marchUnl).getByRole("link").click();
    await page.getByRole("button", { name: "Conseguir entrada" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ya tienes tu entrada." })).toBeVisible();
    await expect(page.locator("#ticket-ready")).toBeFocused();
    expect(await page.locator(".ins-pass").evaluate((element) => getComputedStyle(element).animationName)).toBe("none");

    // Back home, without a reload, the nearest one is the new ticket and the other stands beside it.
    await page.getByRole("link", { name: "Ver más actividades" }).click();
    await expect(mine.getByRole("heading", { level: 2 })).toHaveText([marchUnl.title, "También tienes"]);
    await expect(mine.getByRole("link", { name: april.title })).toBeVisible();
  });

  test("S2: on a phone the account shows only the initials, and the name and email stay in the menu", async ({ page, context }) => {
    const member = await plantForumMemberSession(prisma, { memberId, displayName: "María Cuenca", email: `${memberId}@unl.edu.ec` });

    await context.addCookies([member.cookie]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inscripciones");

    const account = page.getByRole("banner").getByRole("button", { name: /María Cuenca/ });

    await expect(account).toBeVisible();
    await expect(account.getByText("MC", { exact: true })).toBeVisible();
    // The name and the role still name the button for a screen reader, clipped to one pixel, so it is as wide as the initials.
    expect((await account.getByText("Estudiante UNL").boundingBox())!.width).toBeLessThanOrEqual(1);
    expect((await account.boundingBox())!.width).toBeLessThan(60);

    await account.click();
    await expect(page.getByText(member.email)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
