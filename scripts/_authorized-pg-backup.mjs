/**
 * Authorized logical backup via supabase db dump --remote --dry-run → pg_dump.
 * Usage: node scripts/_authorized-pg-backup.mjs <purpose-slug>
 * Never writes passwords to disk or stdout.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  writeFileSync,
  mkdirSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";

const purpose = (process.argv[2] || "hotfix").replace(/[^a-z0-9-]+/gi, "-");
const stamp = new Date()
  .toISOString()
  .replace(/[-:TZ.]/g, "")
  .slice(0, 15);
const outDir = join(
  process.env.LOCALAPPDATA || process.env.HOME || ".",
  "VFL-release-7-backup",
  "db",
);
mkdirSync(outDir, { recursive: true });
const base = `release-7-1-1-hotfix-${purpose}-${stamp}`;
const dumpPath = join(outDir, `${base}.dump`);
const tocPath = join(outDir, `${base}.toc.txt`);
const metaPath = join(outDir, `${base}.meta.txt`);
const logPath = join(outDir, `${base}.pgdump.log`);

const dry = spawnSync(
  "npx",
  ["supabase", "db", "dump", "--remote", "--dry-run", "--schema", "public"],
  {
    encoding: "utf8",
    shell: true,
    cwd: process.cwd(),
    env: { ...process.env, npm_config_devdir: undefined },
  },
);

const combined = `${dry.stdout || ""}\n${dry.stderr || ""}`;
const pick = (key) => {
  const match = combined.match(new RegExp(`export ${key}="([^"]*)"`));
  return match?.[1] ?? null;
};

const PGHOST = pick("PGHOST");
const PGPORT = pick("PGPORT");
const PGUSER = pick("PGUSER");
const PGPASSWORD = pick("PGPASSWORD");
const PGDATABASE = pick("PGDATABASE");

if (!PGHOST || !PGPORT || !PGUSER || !PGPASSWORD || !PGDATABASE) {
  console.log(
    JSON.stringify({
      status: "STOP",
      reason: "cli_login_role_unavailable",
      need: "Linked supabase CLI session with database dump permission.",
      dumpExit: dry.status,
    }),
  );
  process.exit(2);
}

const pgDump = spawnSync(
  "pg_dump",
  [
    "--format=custom",
    "--no-owner",
    "--no-acl",
    "--role=postgres",
    "--schema=public",
    `--file=${dumpPath}`,
  ],
  {
    encoding: "utf8",
    env: {
      ...process.env,
      PGHOST,
      PGPORT,
      PGUSER,
      PGPASSWORD,
      PGDATABASE,
      PGSSLMODE: "require",
    },
  },
);

writeFileSync(
  logPath,
  [
    `exit=${pgDump.status}`,
    (pgDump.stdout || "").replaceAll(PGPASSWORD, "***REDACTED***"),
    (pgDump.stderr || "").replaceAll(PGPASSWORD, "***REDACTED***"),
  ].join("\n"),
);

if (pgDump.status !== 0 || !existsSync(dumpPath)) {
  console.log(
    JSON.stringify({
      status: "STOP",
      reason: "pg_dump_failed",
      exit: pgDump.status,
      logPath,
    }),
  );
  process.exit(3);
}

const bytes = readFileSync(dumpPath);
const sha256 = createHash("sha256").update(bytes).digest("hex").toUpperCase();

const list = spawnSync("pg_restore", ["-l", dumpPath], { encoding: "utf8" });
writeFileSync(
  tocPath,
  `${list.stdout || ""}${list.stderr || ""}`.replaceAll(PGPASSWORD, "***REDACTED***"),
);
const toc = list.stdout || "";
const tocEntries = toc.split(/\r?\n/).filter((line) => line && !line.startsWith(";")).length;
const tableData = toc.split(/\r?\n/).filter((line) => line.includes("TABLE DATA")).length;

writeFileSync(
  metaPath,
  [
    "scope=logical dump via supabase cli_login + --role postgres; schema=public only",
    `path=${dumpPath}`,
    `bytes=${bytes.length}`,
    `sha256=${sha256}`,
    `mtime=${new Date().toISOString()}`,
    "pg_dump=17 custom",
    `pg_restore_list=${list.status === 0 ? "PASS" : "FAIL"}`,
    `pg_restore_toc_entries=${tocEntries}`,
    `table_data_entries=${tableData}`,
    "project=ogopebvpojuvheimzged",
    `purpose=${purpose}`,
    "",
  ].join("\n"),
);

console.log(
  JSON.stringify({
    status: list.status === 0 ? "PASS" : "STOP",
    dumpPath,
    bytes: bytes.length,
    sha256,
    tocEntries,
    tableData,
    tocPath,
    metaPath,
  }),
);
process.exit(list.status === 0 ? 0 : 4);
