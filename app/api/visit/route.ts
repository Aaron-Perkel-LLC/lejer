import { NextResponse } from "next/server";
import { cleanSource, isVisitPage } from "@/lib/visit-pages";
import { isBot, recordVisit } from "@/lib/visits";

// Where VisitBeacon reports a public page view (lib/visits.ts). Public in proxy.ts and always a
// 204: the browser ignores the answer, and a refused report has nothing to learn from it. Only
// our own pages may report, only the pages lib/visit-pages.ts lists are counted.

const MAX_BODY = 500;

export async function POST(req: Request) {
  const done = new NextResponse(null, { status: 204 });
  const userAgent = req.headers.get("user-agent");
  if (req.headers.get("sec-fetch-site") !== "same-origin" || !userAgent || isBot(userAgent)) return done;
  const text = await req.text();
  if (text.length > MAX_BODY) return done;
  let body: { page?: unknown; source?: unknown } | null;
  try {
    body = JSON.parse(text);
  } catch {
    return done;
  }
  if (!isVisitPage(body?.page)) return done;
  try {
    await recordVisit({ page: body.page, source: cleanSource(body.source), forwardedFor: req.headers.get("x-forwarded-for"), userAgent });
  } catch (e) {
    console.error("[visit] not counted:", e);
  }
  return done;
}
