import { describe, expect, it } from "vitest";
import { classify, onRequest } from "../functions/_middleware";

const SAFARI = "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const req = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  new Request(`https://vocab-spelling.hiraganabuddy.pages.dev${path}`, { method, headers: { "user-agent": SAFARI, ...headers } });

describe("visit counter", () => {
  it("counts the update check as an app open", () => {
    expect(classify(req("/sw.js", { "sec-fetch-dest": "serviceworker" }))).toBe("open");
  });

  it("counts page loads, but not the service worker caching index.html", () => {
    expect(classify(req("/", { "sec-fetch-dest": "document" }))).toBe("page");
    expect(classify(req("/index.html", { "sec-fetch-dest": "empty" }))).toBeNull();
    expect(classify(req("/", { accept: "text/html,application/xhtml+xml" }))).toBe("page"); // no sec-fetch-* headers
    expect(classify(req("/", { accept: "*/*" }))).toBeNull();
  });

  it("ignores everything else", () => {
    expect(classify(req("/assets/index.js"))).toBeNull();
    expect(classify(req("/", { "sec-fetch-dest": "document" }, "HEAD"))).toBeNull();
  });

  it("marks link previews and crawlers as bots", () => {
    for (const ua of ["Slackbot-LinkExpanding 1.0", "facebookexternalhit/1.1", "Mozilla/5.0 (compatible; Googlebot/2.1)"])
      expect(classify(req("/", { "sec-fetch-dest": "document", "user-agent": ua }))).toBe("bot");
  });

  it("stores only the address and kind, and never breaks the response", async () => {
    const points: unknown[] = [];
    const env = { VISITS: { writeDataPoint: (p: unknown) => points.push(p) } };
    const ok = new Response("hi");
    expect(await onRequest({ request: req("/sw.js"), env, next: async () => ok })).toBe(ok);
    expect(points).toEqual([{ blobs: ["vocab-spelling.hiraganabuddy.pages.dev", "open"], doubles: [1], indexes: ["vocab-spelling.hiraganabuddy.pages.dev"] }]);

    const broken = { VISITS: { writeDataPoint: () => { throw new Error("down"); } } };
    expect(await onRequest({ request: req("/sw.js"), env: broken, next: async () => ok })).toBe(ok);
    expect(await onRequest({ request: req("/sw.js"), env: {}, next: async () => ok })).toBe(ok); // no binding yet
  });
});
