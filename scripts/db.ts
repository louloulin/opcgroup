#!/usr/bin/env tsx
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const cmd = process.argv[2];

function sh(cmd: string, args: string[]) {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: false });
  process.exit(r.status ?? 1);
}

switch (cmd) {
  case "start":
    sh("supabase", ["start"]);
    break;
  case "stop":
    sh("supabase", ["stop"]);
    break;
  case "reset":
    sh("supabase", ["db", "reset"]);
    break;
  case "seed":
    sh("supabase", ["db", "reset"]);
    break;
  case "types": {
    const isRemote = process.env.REMOTE === "1";
    const args = isRemote
      ? ["gen", "types", "typescript", "--linked", "--schema", "public"]
      : ["gen", "types", "typescript", "--local"];
    const r = spawnSync("supabase", args, {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf-8",
    });
    if (r.status !== 0) {
      console.error(r.stderr);
      process.exit(r.status ?? 1);
    }
    // supabase CLI sometimes emits an "A new version available" warning
    // on stdout — strip everything after the closing `} as const`.
    const out = (r.stdout || "").toString();
    const cleaned = out.replace(/(} as const)[\s\S]*$/, "$1\n");
    writeFileSync(resolve("src/lib/database.types.ts"), cleaned);
    console.log("✔ src/lib/database.types.ts regenerated (" + (isRemote ? "linked" : "local") + ")");
    break;
  }
  case "studio":
    sh("supabase", ["studio"]);
    break;
  case "smoke": {
    sh("tsx", ["scripts/smoke.ts"]);
    break;
  }
  default:
    console.log(`Usage: pnpm db <start|stop|reset|seed|types|studio|smoke>`);
    process.exit(1);
}
