import { describe, expect, it } from "vitest";

import { countdown, dayAndTime, deadlineLabel, seatsText, ticketDate } from "@/interface/event-registration/event-ticket";

describe("the date of an event", () => {
  it("names the weekday, the day and the month for an exact day, and the whole date in words", () => {
    expect(ticketDate("2026-11-28", "day")).toEqual({ weekday: "Sábado", main: "28", sub: "nov", label: "sábado 28 de noviembre de 2026", iso: "2026-11-28" });
    expect(ticketDate("2026-12-01")).toMatchObject({ weekday: "Martes", main: "1", sub: "dic" });
  });

  it("shows only the month when the event has no exact day", () => {
    expect(ticketDate("2026-11-01", "month")).toEqual({ weekday: null, main: "nov", sub: "2026", label: "noviembre de 2026", iso: "2026-11" });
  });

  it("is nothing while the date is pending, instead of an invented one", () => {
    expect(ticketDate(null)).toBeNull();
  });

  it("says the weekday and the hour, whichever there is", () => {
    expect(dayAndTime({ date: "2026-11-28", datePrecision: "day", hora: "09:00 - 11:00" })).toBe("Sábado, 09:00 - 11:00");
    expect(dayAndTime({ date: "2026-11-28", datePrecision: "day", hora: null })).toBe("Sábado");
    expect(dayAndTime({ date: "2026-11-01", datePrecision: "month", hora: "09:00" })).toBe("09:00");
    expect(dayAndTime({ date: null, datePrecision: "day", hora: null })).toBe("");
  });
});

describe("how far away it is", () => {
  const on = (date: string | null, datePrecision: "day" | "month" = "day") => countdown({ date, datePrecision }, "2026-11-28");

  it("is said as a person would, also across months", () => {
    expect([on("2026-11-28"), on("2026-11-29"), on("2026-12-05")]).toEqual(["Es hoy", "Es mañana", "Faltan 7 días"]);
  });

  it("is nothing for a day that passed or that is not known", () => {
    expect([on("2026-11-27"), on("2026-12-01", "month"), on(null)]).toEqual([null, null, null]);
  });
});

describe("the registration deadline", () => {
  it("is said in Ecuador's time, whatever the server's zone", () => {
    expect(deadlineLabel(new Date("2026-11-18T23:00:00Z"))).toBe("18 nov 2026, 18:00");
    // 03:30 UTC is still the evening before in Ecuador (UTC-5).
    expect(deadlineLabel(new Date("2026-11-19T03:30:00Z"))).toBe("18 nov 2026, 22:30");
  });
});

describe("the seats", () => {
  it("counts what is left, in the singular for one, and says when there is no limit", () => {
    expect(seatsText({ state: "open", seatsLeft: 8 })).toBe("Quedan 8 cupos");
    expect(seatsText({ state: "open", seatsLeft: 1 })).toBe("Queda 1 cupo");
    expect(seatsText({ state: "open", seatsLeft: null })).toBe("Sin límite de cupos");
  });

  it("says the state instead once there is nothing to take", () => {
    expect(seatsText({ state: "full", seatsLeft: 0 })).toBe("Se llenó");
    expect(seatsText({ state: "closed", seatsLeft: 5 })).toBe("Inscripciones cerradas");
    expect(seatsText({ state: "free", seatsLeft: null })).toBe("Entrada libre");
  });
});
