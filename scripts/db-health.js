// Database health, READ-ONLY: when PostgreSQL last (re)started, how big the database and its write-ahead log are, and what is running.
// Use it when the site or the scheduler logs "Can't reach database server". Changes nothing.
//   Plesk: copy to the app root as db-health.js, then  pkg set scripts.dbhealth="node db-health.js"  and  run dbhealth
const fs = require("fs");
const path = require("path");
for (const line of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
  if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
const q = (sql) => p.$queryRawUnsafe(sql);
const show = (label, v) => console.log(`${label.padEnd(28)} ${v}`);

(async () => {
  const [t] = await q(`select now()::text as now, pg_postmaster_start_time()::text as started,
    extract(epoch from now() - pg_postmaster_start_time())::int as up, pg_is_in_recovery() as recovery`);
  show("Time now (server)", t.now);
  show("PostgreSQL started at", `${t.started}  (running for ${Math.round(t.up / 60)} min)`);
  show("In recovery", t.recovery);
  const [s] = await q(`select pg_size_pretty(pg_database_size(current_database())) as db`);
  show("Database size", s.db);
  try {
    const [w] = await q(`select pg_size_pretty(sum(size)) as wal, count(*)::int as files from pg_ls_waldir()`);
    show("Write-ahead log (WAL)", `${w.wal} in ${w.files} files`);
  } catch (e) {
    show("Write-ahead log (WAL)", "not readable: " + e.message.slice(0, 80));
  }
  const settings = await q(`select name, setting, unit from pg_settings where name in ('max_wal_size','shared_buffers','work_mem','maintenance_work_mem','max_connections') order by name`);
  settings.forEach((r) => show(r.name, `${r.setting}${r.unit ? " " + r.unit : ""}`));
  const [d] = await q(`select temp_files::bigint::text as tf, pg_size_pretty(temp_bytes) as tb, deadlocks::bigint::text as dl, stats_reset::text as since
    from pg_stat_database where datname = current_database()`);
  show("Temp files (since reset)", `${d.tf} files, ${d.tb}; deadlocks ${d.dl}; since ${d.since ?? "start"}`);
  const running = await q(`select extract(epoch from now()-query_start)::int as secs, state, wait_event_type as wait, left(regexp_replace(query,'\\s+',' ','g'),140) as q
    from pg_stat_activity where backend_type='client backend' and state <> 'idle' and pid <> pg_backend_pid() order by secs desc limit 8`);
  console.log("\nRunning queries (longest first):");
  running.forEach((r) => console.log(`  ${r.secs}s [${r.state}${r.wait ? "/" + r.wait : ""}] ${r.q}`));
  if (!running.length) console.log("  none");
})()
  .catch((e) => console.log("ERROR: " + e.message.replace(/postgres(ql)?:\/\/[^\s"']+/g, "***")))
  .finally(() => p.$disconnect());
