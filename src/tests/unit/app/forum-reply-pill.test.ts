// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReplyPill } from "../../../../app/foro/_components/reply-pill";
import { click, mount, unmountAll } from "@/tests/support/dom";

/** jsdom has no IntersectionObserver: this one records what is observed and lets the test say when it enters the screen. */
class FakeObserver {
  static last: FakeObserver | null = null;
  readonly observed: Element[] = [];

  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeObserver.last = this;
  }

  observe(target: Element) {
    this.observed.push(target);
  }

  disconnect() {
    this.observed.length = 0;
  }

  unobserve() {}

  takeRecords() {
    return [];
  }

  async show(isIntersecting: boolean) {
    await act(async () => this.callback(this.observed.map((target) => ({ target, isIntersecting }) as IntersectionObserverEntry), this as unknown as IntersectionObserver));
  }
}

let form: HTMLElement;

beforeEach(() => {
  FakeObserver.last = null;
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  form = document.createElement("div");
  form.id = "responder";
  form.innerHTML = '<form><textarea name="body"></textarea></form>';
  document.body.append(form);
});

afterEach(async () => {
  await unmountAll();
  form.remove();
  vi.unstubAllGlobals();
});

const pill = (host: HTMLElement) => host.querySelector<HTMLAnchorElement>('a[href="#responder"]')!;

describe("the floating reply pill", () => {
  it("names who started the thread and how many replies it has, and leads to the reply form", async () => {
    const host = await mount(createElement(ReplyPill, { formId: "responder", authorName: "Mateo R.", replyCount: 2 }));

    expect(pill(host)).not.toBeNull();
    expect(pill(host).textContent).toContain("2 respuestas");
    expect(pill(host).textContent).toContain("Responder a Mateo R.");
    expect(pill(host).textContent).toContain("Escribir");
    expect(pill(host).hasAttribute("inert")).toBe(false);
  });

  it("says «Responder en el hilo» to the author of the thread, never «Responder a» themselves", async () => {
    const host = await mount(createElement(ReplyPill, { formId: "responder", authorName: "Daniela P.", mine: true, replyCount: 1 }));

    expect(pill(host).textContent).toContain("Responder en el hilo");
    expect(pill(host).textContent).not.toContain("Responder a");
    expect(pill(host).textContent).toContain("Escribir");
  });

  it("hides, out of the tab order too, while the form is on screen, and comes back when it leaves", async () => {
    const host = await mount(createElement(ReplyPill, { formId: "responder", authorName: "Mateo R.", replyCount: 1 }));

    expect(FakeObserver.last?.observed).toEqual([form]);

    await FakeObserver.last!.show(true);
    expect(pill(host).hasAttribute("inert")).toBe(true);
    expect(pill(host).dataset.off).toBe("true");

    await FakeObserver.last!.show(false);
    expect(pill(host).hasAttribute("inert")).toBe(false);
    expect(pill(host).dataset.off).toBeUndefined();
  });

  it("puts the caret in the reply box when pressed, so the keyboard lands where it writes", async () => {
    const host = await mount(createElement(ReplyPill, { formId: "responder", authorName: "Mateo R.", replyCount: 0 }));

    await click(pill(host));

    expect(document.activeElement).toBe(form.querySelector("textarea"));
  });

  it("is for wider screens: on a phone the bottom bar has «Responder»", async () => {
    const host = await mount(createElement(ReplyPill, { formId: "responder", authorName: "Mateo R.", replyCount: 0 }));

    expect(pill(host).classList).toContain("forum-wide-only");
  });

  it("stays on screen where the browser has no IntersectionObserver", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const host = await mount(createElement(ReplyPill, { formId: "responder", authorName: "Mateo R.", replyCount: 3 }));

    expect(pill(host).hasAttribute("inert")).toBe(false);
  });
});
