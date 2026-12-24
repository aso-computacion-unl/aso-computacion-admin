import Link from "next/link";
import type { ReactNode } from "react";

import { PRIVACY_URL } from "@/interface/public/landing-site";

/** The calendar glyph of the pass's buttons (the shared icon set has none), drawn on the same 22px grid as the arrow. */
export function CalendarGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
      <rect x="3" y="4" width="16" height="15" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3 9h16M7 2v4M15 2v4" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function ArrowGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
      <path d="M3 11h15M12 5l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

export function CheckMark() {
  return (
    <span className="stub-okmark" aria-hidden="true">
      <svg viewBox="0 0 34 34" focusable="false">
        <path d="M7 18l7 7 13-14" fill="none" stroke="currentColor" strokeWidth="4" />
      </svg>
    </span>
  );
}

/** "Añadir al calendario": the event's public `.ics`. */
export function CalendarLink({ href }: { href: string }) {
  return (
    <a href={href} className="ticket-cta">
      Añadir al calendario
      <CalendarGlyph />
    </a>
  );
}

/** The stub's title in the landing's two weights: «Reserve / su cupo». */
export function StubHead({ strong, light }: { strong: string; light: string }) {
  return (
    <h2 className="stub-head">
      {strong} <span>{light}</span>
    </h2>
  );
}

/** Where the person is in a registration that takes two steps. */
export function StubStep({ children }: { children: ReactNode }) {
  return (
    <p className="stub-step">
      <i aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** The site's privacy policy, beside the data it is about. In another tab: what the person already typed stays here. */
export function PrivacyLink() {
  return (
    <a href={PRIVACY_URL} target="_blank" rel="noopener" className="stub-link">
      Política de privacidad <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}

/** The way out of an event that takes no more registrations. */
export function OpenRegistrationsLink() {
  return (
    <Link href="/inscripciones" className="ticket-cta">
      Ver las inscripciones abiertas
      <ArrowGlyph />
    </Link>
  );
}

/** The person is in: the mark, what to do next, and the event's calendar file when there is one. */
export function StubDone({ title, children, calendarHref }: { title: string; children: ReactNode; calendarHref: string | null }) {
  return (
    <div role="status" className="stub-done">
      <CheckMark />
      <div>
        <h2 className="stub-title">{title}</h2>
        <p className="stub-text">{children}</p>
      </div>
      {calendarHref ? (
        <div className="stub-actions">
          <CalendarLink href={calendarHref} />
        </div>
      ) : null}
    </div>
  );
}
