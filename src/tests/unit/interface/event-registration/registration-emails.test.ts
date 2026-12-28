import { describe, expect, it } from "vitest";

import { confirmationEmail, eventWhen, reminderEmail, type EmailEvent } from "@/interface/event-registration/registration-emails";

const EVENT: EmailEvent = { slug: "taller-de-git", title: "Taller de Git", date: "2026-11-28", datePrecision: "day", hora: "09:00 - 11:00", lugar: "Laboratorio 2" };
const LINK = "https://admin.example.org/inscripciones/taller-de-git/confirmar?token=abc.def.ghi";
const CANCEL_LINK = "https://admin.example.org/inscripciones/taller-de-git/cancelar?token=jkl.mno.pqr";
/** The forms of usted these emails once used. */
const FORMAL = /\b(usted|su|sus|le|confirme|cancele|libere|ignore|puede|necesita)\b/i;

describe("eventWhen", () => {
  it("writes the day in full Spanish with the time as the event says it", () => {
    expect(eventWhen(EVENT)).toBe("sábado 28 de noviembre de 2026, 09:00 - 11:00");
    expect(eventWhen({ ...EVENT, hora: null })).toBe("sábado 28 de noviembre de 2026");
    expect(eventWhen({ ...EVENT, date: "2027-01-01" })).toBe("viernes 1 de enero de 2027, 09:00 - 11:00");
  });

  it("is honest about an event without an exact day", () => {
    expect(eventWhen({ ...EVENT, datePrecision: "month", hora: null })).toBe("noviembre de 2026");
    expect(eventWhen({ ...EVENT, date: null })).toBe("fecha por definir");
  });
});

describe("confirmationEmail", () => {
  const mail = confirmationEmail({ event: EVENT, confirmUrl: LINK, cancelUrl: CANCEL_LINK });

  it("names the event in the subject and carries the link once, in text and in HTML", () => {
    expect(mail.subject).toBe("Confirma tu entrada para «Taller de Git»");
    expect(mail.text.split(LINK)).toHaveLength(2);
    expect(mail.html?.split(`href="${LINK}"`)).toHaveLength(2);
  });

  it("says what, when and where, how long the link lives, and that nothing is reserved until it is used", () => {
    expect(mail.text).toContain("Taller de Git");
    expect(mail.text).toContain("sábado 28 de noviembre de 2026, 09:00 - 11:00");
    expect(mail.text).toContain("Laboratorio 2");
    expect(mail.text).toContain("48 horas");
    expect(mail.text).toMatch(/solo es tuya cuando la confirmas/i);
    expect(mail.text).toMatch(/si no la pediste/i);
  });

  it("carries the cancellation link once, in text and in HTML, apart from the confirmation one (D7)", () => {
    expect(mail.text.split(CANCEL_LINK)).toHaveLength(2);
    expect(mail.html?.split(`href="${CANCEL_LINK}"`)).toHaveLength(2);
    expect(mail.text).toMatch(/no puedes venir, cancela tu entrada/i);
    expect(mail.text.indexOf(CANCEL_LINK)).toBeGreaterThan(mail.text.indexOf(LINK));
    expect(mail.text.split(LINK)).toHaveLength(2);
  });

  it("speaks to the reader as tú, never usted, in text and in HTML", () => {
    expect(mail.text).not.toMatch(FORMAL);
    expect(mail.html).not.toMatch(FORMAL);
  });

  it("escapes the event's text in the HTML and leaves out the place when there is none", () => {
    const tricky = confirmationEmail({ event: { ...EVENT, title: "<b>Git</b> & \"co\"", lugar: null }, confirmUrl: LINK, cancelUrl: CANCEL_LINK });

    expect(tricky.html).toContain("&lt;b&gt;Git&lt;/b&gt; &amp; &quot;co&quot;");
    expect(tricky.html).not.toContain("<b>Git</b>");
    expect(tricky.text).not.toContain("Lugar");
    expect(tricky.subject).toBe("Confirma tu entrada para «<b>Git</b> & \"co\"»");
  });
});

describe("reminderEmail", () => {
  const EVENT_URL = "https://admin.example.org/inscripciones/taller-de-git";
  const CALENDAR_URL = "https://admin.example.org/api/public/events/taller-de-git/calendar.ics";
  const mail = reminderEmail({ event: EVENT, eventUrl: EVENT_URL, calendarUrl: CALENDAR_URL });

  it("names the event and its day in the subject", () => {
    expect(mail.subject).toBe("Recordatorio: «Taller de Git», sábado 28 de noviembre de 2026");
  });

  it("carries title, date and time, place, the event page and the calendar file, in text and in HTML", () => {
    for (const part of ["Taller de Git", "sábado 28 de noviembre de 2026, 09:00 - 11:00", "Laboratorio 2", EVENT_URL, CALENDAR_URL]) {
      expect(mail.text, part).toContain(part);
      expect(mail.html, part).toContain(part);
    }

    expect(mail.html).toContain(`href="${EVENT_URL}"`);
    expect(mail.html).toContain(`href="${CALENDAR_URL}"`);
  });

  it("speaks as tú, says why it was sent, and asks nothing of the reader", () => {
    expect(mail.text).toContain("Tienes una entrada para este evento.");
    expect(mail.text).not.toMatch(FORMAL);
    expect(mail.html).not.toMatch(FORMAL);
  });

  it("offers the way to let the seat go when it has a cancellation link (D7), once, in text and in HTML, and no longer says there is nothing to do", () => {
    const withCancel = reminderEmail({ event: EVENT, eventUrl: EVENT_URL, calendarUrl: CALENDAR_URL, cancelUrl: CANCEL_LINK });

    expect(withCancel.text.split(CANCEL_LINK)).toHaveLength(2);
    expect(withCancel.html?.split(`href="${CANCEL_LINK}"`)).toHaveLength(2);
    expect(withCancel.text).toMatch(/no puedes venir, cancela tu entrada/i);
    expect(withCancel.text).not.toContain("no tienes que hacer nada");
    expect(withCancel.text).not.toMatch(FORMAL);
    expect(withCancel.html).not.toMatch(FORMAL);
  });

  it("without a cancellation link it keeps saying there is nothing to do", () => {
    expect(mail.text).not.toContain("cancelar");
    expect(mail.text).toContain("no tienes que hacer nada");
  });

  it("leaves the calendar line out when there is no calendar file, and the place when there is none", () => {
    const plain = reminderEmail({ event: { ...EVENT, lugar: null }, eventUrl: EVENT_URL, calendarUrl: null });

    expect(plain.text).not.toContain("calendario");
    expect(plain.text).not.toContain("Lugar");
    expect(plain.html).not.toContain("calendar.ics");
  });

  it("escapes the event's text in the HTML", () => {
    const tricky = reminderEmail({ event: { ...EVENT, title: "<i>Git</i>" }, eventUrl: EVENT_URL, calendarUrl: CALENDAR_URL });

    expect(tricky.html).toContain("&lt;i&gt;Git&lt;/i&gt;");
    expect(tricky.html).not.toContain("<i>Git</i>");
  });
});
