// Permanently deletes user accounts AND everything that belongs to them (reports, timesheets, activity history, saved companies,
// notes, contacts, sessions...). Cannot be undone - take a backup first (run backup -- start).
//
// Plesk (after Git Pull + Deploy):  pkg set scripts.delusers="node scripts/delete-users.js"
//   run delusers -- a@x.com b@y.com            SHOWS what would be deleted (changes nothing)
//   run delusers -- a@x.com b@y.com --yes      deletes them, all in one transaction (all or nothing)
//   run delusers -- --all                       SHOWS every account that is not a Super Admin (add --yes to delete them)
//   --include-active                            also allow ACTIVE accounts (refused by default)
// Super Admin accounts are never deleted by this script.
const fs = require("fs");
const path = require("path");
// The settings live in the app root: next to this file when it was copied there, or one folder up when it runs from scripts/.
const envFile = [path.join(__dirname, ".env"), path.join(__dirname, "..", ".env")].find((f) => fs.existsSync(f));
for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
  if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();
const args = process.argv.slice(2);
const YES = args.includes("--yes");
const ALL = args.includes("--all");
const ACTIVE_OK = args.includes("--include-active");
const emails = [...new Set(args.filter((a) => !a.startsWith("--")).map((a) => a.trim().toLowerCase()))];

(async () => {
  if (!emails.length && !ALL) return console.log("Give the email addresses to delete, e.g.: run delusers -- a@x.com b@y.com   (or --all)");
  const users = await db.user.findMany({
    where: ALL ? { role: { not: "SUPER_ADMIN" } } : { email: { in: emails } },
    orderBy: { email: "asc" },
    select: { id: true, email: true, name: true, role: true, active: true },
  });
  if (ALL) console.log(`Kept (Super Admins): ${(await db.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { email: true } })).map((u) => u.email).join(", ")}
`);
  for (const e of emails) if (!users.some((u) => u.email === e)) console.log(`NOT FOUND   ${e}`);

  const ok = [];
  for (const u of users) {
    const id = u.id;
    const [reports, timesheets, activity, sessions, given, received, followUps, saved, contacts, team] = await Promise.all([
      db.report.count({ where: { ownerId: id } }),
      db.timesheet.count({ where: { userId: id } }),
      db.activityLog.count({ where: { userId: id } }),
      db.userSession.count({ where: { userId: id } }),
      db.assignment.count({ where: { assignedById: id } }),
      db.assignment.count({ where: { assigneeId: id } }),
      db.followUp.count({ where: { userId: id } }),
      db.userCompanyState.count({ where: { userId: id } }),
      db.crmContact.count({ where: { userId: id } }),
      db.user.count({ where: { managerId: id } }),
    ]);
    let refuse = null;
    if (u.role === "SUPER_ADMIN") refuse = "Super Admin - never deleted by this script";
    else if (await db.memberSubscription.count({ where: { userId: id, status: { in: ["active", "trialing", "past_due", "unpaid", "paused"] }, accountRef: { endsWith: ":live" }, cancelAtPeriodEnd: false } }).catch(() => 0))
      refuse = "has a PAID PLAN that Stripe still charges - cancel it first in Super Admin > Payments";
    else if (u.active && !ACTIVE_OK) refuse = "account is ACTIVE - deactivate it first, or add --include-active";
    console.log(`${refuse ? "SKIP  " : "DELETE"}  ${u.email} (${u.name}, ${u.role}, ${u.active ? "active" : "inactive"})` +
      `  reports ${reports}, timesheets ${timesheets}, activity ${activity}, sessions ${sessions}, work given ${given}, work received ${received},` +
      ` follow-ups ${followUps}, saved/flagged companies ${saved}, contacts ${contacts}, team members ${team}${refuse ? `  -> ${refuse}` : ""}`);
    if (!refuse) ok.push(u);
  }

  if (!ok.length) return console.log("\nNothing to delete.");
  if (!YES) return console.log(`\nNothing was deleted. To delete these ${ok.length} account(s) and everything listed above, run the same command again with --yes`);

  const ids = ok.map((u) => u.id);
  await db.$transaction(async (tx) => {
    await tx.followUp.deleteMany({ where: { userId: { in: ids } } }); // the only link that does not delete itself with the user
    const r = await tx.user.deleteMany({ where: { id: { in: ids }, role: { not: "SUPER_ADMIN" } } });
    if (r.count !== ids.length) throw new Error(`expected to delete ${ids.length}, would delete ${r.count} - nothing changed`);
  }, { timeout: 120_000 });
  console.log(`\nDELETED ${ok.length} account(s) and their data.`);
})()
  .catch((e) => console.log("ERROR (nothing was deleted): " + e.message.replace(/postgres(ql)?:\/\/[^\s"']+/g, "***").slice(0, 400)))
  .finally(() => db.$disconnect());
