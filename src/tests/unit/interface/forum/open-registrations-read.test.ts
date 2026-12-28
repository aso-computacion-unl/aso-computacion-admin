import { beforeEach, describe, expect, it, vi } from "vitest";

const { servicesMock, memberMock } = vi.hoisted(() => ({ servicesMock: vi.fn(), memberMock: vi.fn() }));

vi.mock("@/interface/public/event-registration-container", () => ({ getEventRegistrationServices: servicesMock }));
vi.mock("@/interface/forum/require-forum-member", () => ({ getForumMember: memberMock }));

import { getOpenRegistrationEvents, getOwnRegistrations } from "@/interface/forum/event-registration-read";

beforeEach(() => {
  vi.clearAllMocks();
  memberMock.mockResolvedValue(null);
});

describe("getOpenRegistrationEvents", () => {
  it("returns what the use case lists for the given moment", async () => {
    const events = [
      { slug: "taller", title: "Taller", state: "open", date: "2099-11-28", datePrecision: "day", seatsLeft: null },
      { slug: "charla", title: "Charla", state: "full", date: "2099-12-05", datePrecision: "day", seatsLeft: 0 },
    ];
    const execute = vi.fn().mockResolvedValue(events);
    const now = new Date("2099-11-01T00:00:00Z");
    servicesMock.mockReturnValue({ openRegistrations: { execute } });

    expect(await getOpenRegistrationEvents(now)).toEqual(events);
    expect(execute).toHaveBeenCalledWith({ now });
  });

  it("lets a failed read fail: the page is the list, so an empty one would say nothing is open when it could not be read", async () => {
    servicesMock.mockReturnValue({ openRegistrations: { execute: vi.fn().mockRejectedValue(new Error("db down")) } });

    await expect(getOpenRegistrationEvents()).rejects.toThrow("db down");
  });
});

describe("getOwnRegistrations", () => {
  const now = new Date("2099-11-01T00:00:00Z");

  it("reads nothing at all for someone who is signed out", async () => {
    expect(await getOwnRegistrations(now)).toEqual({ upcoming: [], past: [] });
    expect(servicesMock).not.toHaveBeenCalled();
  });

  it("asks as the member of the verified session, and only as them: the caller has no way to name anybody", async () => {
    const execute = vi.fn().mockResolvedValue({ upcoming: [], past: [] });
    memberMock.mockResolvedValue({ memberId: "m1", sessionId: "s1", displayName: "Ana P." });
    servicesMock.mockReturnValue({ ownRegistrations: { execute } });

    await getOwnRegistrations(now);

    expect(execute).toHaveBeenCalledExactlyOnceWith({ memberId: "m1", now });
  });
});
