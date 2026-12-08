// Visit counter for the Pages deployments (production and every preview).
//
// Runs on Cloudflare, never in the browser: the app sends nothing extra. For
// each request it adds one tally (address, kind) to the Workers Analytics
// Engine dataset bound as VISITS. Nothing else is stored: no IP address, no
// user agent, no path, no country.
//
// public/_routes.json limits this function to "/", "/index.html" and
// "/sw.js"; every other file is served as plain static content.
//
// Kinds:
//   open  the service worker's update check (/sw.js), sent every time the
//         app opens once it is installed; the best "app opened" signal
//   page  the page itself from the server (first visits, or browsers
//         without the offline cache)
//   bot   either of the above from a link-preview or crawler
//
// Read the counts with: npm run visits

interface AnalyticsEngineDataset {
  writeDataPoint(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
}

interface Env {
  VISITS?: AnalyticsEngineDataset;
}

interface Context {
  request: Request;
  env: Env;
  next(): Promise<Response>;
}

export type Kind = "open" | "page" | "bot";

// Link unfurlers and crawlers that open shared preview links.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|skype|embedly|headless|lighthouse/i;

export function classify(request: Request): Kind | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  let kind: Kind;
  if (url.pathname === "/sw.js") kind = "open";
  else if (url.pathname === "/" || url.pathname === "/index.html") {
    // Only real page loads: the service worker also fetches index.html to
    // cache it, and that request is not a document.
    const dest = request.headers.get("sec-fetch-dest");
    const html = (request.headers.get("accept") ?? "").includes("text/html");
    if (dest ? dest !== "document" : !html) return null;
    kind = "page";
  } else return null;
  return BOT.test(request.headers.get("user-agent") ?? "") ? "bot" : kind;
}

export const onRequest = async ({ request, env, next }: Context): Promise<Response> => {
  const response = await next();
  try {
    const kind = response.ok || response.status === 304 ? classify(request) : null;
    if (kind) {
      const host = new URL(request.url).hostname;
      env.VISITS?.writeDataPoint({ blobs: [host, kind], doubles: [1], indexes: [host] });
    }
  } catch {
    // Counting must never break the app.
  }
  return response;
};
