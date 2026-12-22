import { NextResponse } from "next/server";

// The live host (IIS on Plesk) refuses PUT and DELETE with 405 before they reach the app. The browser therefore sends those
// as POST with this header (see components/http/MethodOverride.tsx), and the route's POST hands the request to its PUT or
// DELETE handler. Only these two methods can be named, so a header cannot reach anything a plain request could not.
export const METHOD_OVERRIDE_HEADER = "x-http-method-override";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (request: Request, context: any) => Response | undefined | Promise<Response | undefined>;

export function withMethodOverride(handlers: { POST?: Handler; PUT?: Handler; DELETE?: Handler }): Handler {
  return (request, context) => {
    const wanted = request.headers.get(METHOD_OVERRIDE_HEADER)?.trim().toUpperCase();
    const handler = wanted === "PUT" ? handlers.PUT : wanted === "DELETE" ? handlers.DELETE : wanted ? undefined : handlers.POST;
    if (!handler) return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
    return handler(request, context);
  };
}
