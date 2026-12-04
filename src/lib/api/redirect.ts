import { NextResponse } from "next/server";

// A redirect to one of this site's own pages, with a RELATIVE Location ("/login"). Behind IIS/iisnode the request URL a route
// handler sees is the internal address (https://localhost:3000/...), so an absolute URL built from request.url sent visitors to
// localhost. A relative Location is resolved by the browser against the address it actually used.
export function redirectToPath(path: string, status: 303 | 307 = 307): NextResponse {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("redirectToPath needs a site path");
  return new NextResponse(null, { status, headers: { Location: path } });
}
