import { describe, expect, it } from "vitest";

import type { RegistrationOverviewRow } from "@/application";
import { buildAttention } from "@/interface/admin/home-attention";

// 09:00 in Ecuador.
const now = new Date("2026-11-10T14:00:00Z");
const row = (overrides: Partial<RegistrationOverviewRow> = {}): RegistrationOverviewRow => ({
  id: "e1",
  slug: "taller",
  title: "Taller",
  date: "2026-11-20",
  datePrecision: "day",
  mode: "unl",
  capacity: 50,
  registered: 10,
  deadline: null,
  state: "open",
  publication: "live",
  ...overrides,
});
const attention = (upcoming: RegistrationOverviewRow[]) => buildAttention({ openReports: 0, upcoming, drafts: [], now });

describe("what is pending on the home", () => {
  it("leaves out an activity with room and time to spare", () => {
    expect(attention([row()])).toEqual([]);
  });

  it("brings an activity from 80 % of its seats, saying how many remain", () => {
    expect(attention([row({ registered: 39 })])).toEqual([]);
    expect(attention([row({ registered: 40 })])[0]).toMatchObject({ detail: "Quedan 10 cupos de 50.", action: "Ver inscritos", href: "/admin/registrations?evento=e1" });
    expect(attention([row({ registered: 49 })])[0]?.detail).toBe("Queda 1 cupo de 50.");
  });

  it("brings an activity that closes within three days, in Ecuador's time, and not one already past its deadline", () => {
    expect(attention([row({ deadline: new Date("2026-11-12T23:00:00Z") })])[0]?.detail).toBe("Cierra el jueves a las 18:00.");
    expect(attention([row({ deadline: new Date("2026-11-13T14:00:01Z") })])).toEqual([]);
    expect(attention([row({ deadline: new Date("2026-11-10T13:59:59Z") })])).toEqual([]);
  });

  it("offers to change the seats of a full activity", () => {
    expect(attention([row({ registered: 50, state: "full" })])[0]).toMatchObject({ detail: "Entradas agotadas: 50 de 50.", action: "Cambiar los cupos", href: "/admin/registrations/e1/edit" });
  });

  it("leaves out what takes nobody now: closed, or not on the public page", () => {
    expect(attention([row({ registered: 50, state: "closed" }), row({ registered: 50, state: "full", publication: "draft" })])).toEqual([]);
  });

  it("goes from the reports to the activities to what is not published", () => {
    const draft = { id: "n1", kind: "Noticia" as const, title: "Convocatoria", href: "/admin/news/n1/edit", scheduled: false };
    const items = buildAttention({ openReports: 2, upcoming: [row({ registered: 50, state: "full" })], drafts: [draft], now });

    expect(items.map((item) => item.title)).toEqual(["2 por revisar en el foro", "Taller", "Convocatoria"]);
    expect(items[2]).toMatchObject({ detail: "Sin publicar.", action: "Revisar y publicar", href: "/admin/news/n1/edit" });
  });

  it("says nothing of a queue that could not be read", () => {
    expect(buildAttention({ openReports: null, upcoming: [], drafts: [], now })).toEqual([]);
  });
});
