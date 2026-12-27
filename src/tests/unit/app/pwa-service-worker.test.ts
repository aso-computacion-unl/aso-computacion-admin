import { readFileSync } from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const publicFile = (name: string) => readFileSync(path.join(process.cwd(), "public", name), "utf8");

/** Runs the real worker against stand-ins for the browser's cache, network and events. */
function startWorker() {
  const stores = new Map<string, Map<string, unknown>>();
  const handlers = new Map<string, (event: unknown) => void>();
  const network = vi.fn();
  const cache = (name: string) => {
    const store = stores.get(name) ?? new Map<string, unknown>();
    stores.set(name, store);

    return { add: async (request: { url: string }) => void store.set(request.url, `cached ${request.url}`), match: async (url: string) => store.get(url) };
  };

  runInNewContext(publicFile("sw.js"), {
    self: { addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler) },
    caches: {
      open: async (name: string) => cache(name),
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    },
    fetch: network,
    Request: class {
      constructor(
        public url: string,
        public init: unknown,
      ) {}
    },
    Response: { error: () => "network error" },
  });

  const lifecycle = async (type: "install" | "activate") => {
    const pending: unknown[] = [];
    handlers.get(type)!({ waitUntil: (work: unknown) => pending.push(work) });
    await Promise.all(pending);
  };
  /** What the worker answers, or `untouched` when it leaves the request to the browser. */
  const request = async (init: { mode: string; method: string }) => {
    let answer: unknown = "untouched";
    handlers.get("fetch")!({ request: init, respondWith: (response: unknown) => (answer = response) });

    return answer;
  };
  const stored = () => [...stores.values()].flatMap((store) => [...store.keys()]);

  return { stores, network, lifecycle, request, stored };
}

const PAGE = { mode: "navigate", method: "GET" };

describe("the service worker", () => {
  let worker: ReturnType<typeof startWorker>;

  beforeEach(async () => {
    worker = startWorker();
    await worker.lifecycle("install");
  });

  it("stores the offline page and nothing else", () => {
    expect(worker.stored()).toEqual(["/offline.html"]);
  });

  it("drops its own older caches and leaves the others alone", async () => {
    const [current] = worker.stores.keys();
    worker.stores.set("aso-offline-v0", new Map());
    worker.stores.set("another-cache", new Map());

    await worker.lifecycle("activate");

    expect([...worker.stores.keys()]).toEqual([current, "another-cache"]);
  });

  it("hands over the network's answer to a page load as it is, a server error included, and keeps no copy", async () => {
    const answer = { status: 500 };
    worker.network.mockResolvedValue(answer);

    expect(await worker.request(PAGE)).toBe(answer);
    expect(worker.network).toHaveBeenCalledExactlyOnceWith(PAGE);
    expect(worker.stored()).toEqual(["/offline.html"]);
  });

  it("answers the offline page only when the network fails", async () => {
    worker.network.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await worker.request(PAGE)).toBe("cached /offline.html");
  });

  it.each([
    ["an RSC payload or an API answer", { mode: "cors", method: "GET" }],
    ["a script or an image", { mode: "no-cors", method: "GET" }],
    ["a Server Action", { mode: "cors", method: "POST" }],
    ["a form sent without JavaScript", { mode: "navigate", method: "POST" }],
  ])("does not touch %s", async (_what, init) => {
    expect(await worker.request(init)).toBe("untouched");
    expect(worker.network).not.toHaveBeenCalled();
  });
});

describe("the offline page", () => {
  const html = publicFile("offline.html");

  it("needs nothing from the network and works under any script policy", () => {
    expect(html).not.toMatch(/\bsrc=|<link|url\(|@import|<script/);
  });

  it("says what happened, in the one colour scheme, and offers a retry of the address that failed", () => {
    expect(html).toContain('<html lang="es">');
    expect(html).not.toContain("prefers-color-scheme");
    expect(html).toMatch(/<h1>[^<]*conexión/);
    // An empty href is the page's own address: following it loads it again.
    expect(html).toMatch(/<a [^>]*href=""[^>]*>Reintentar<\/a>/);
  });
});
