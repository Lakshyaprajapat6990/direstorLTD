// Runs once when the server starts. Loads the CMS text replacements so the tx function in API routes and server helpers uses them too
// (pages also load them through the root layout).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("@/lib/text/store");
}
