import "./_env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

/**
 * Bootstrap the first admin.
 *
 * Usage:
 *   pnpm admin:create you@example.com            # creates auth user + users row role=admin
 *   pnpm admin:create you@example.com --editor   # role=editor
 *   pnpm admin:create you@example.com --password=secret123
 *
 * Requires:
 *   - SUPABASE_SERVICE_ROLE_KEY (server only)
 *   - NEXT_PUBLIC_SUPABASE_URL
 */
async function main() {
  const args = process.argv.slice(2);
  const email = args.find((a) => !a.startsWith("--"));
  const passwordFlag = args.find((a) => a.startsWith("--password="));
  const password = passwordFlag ? passwordFlag.slice("--password=".length) : "ChangeMe!2026";
  const role: "admin" | "editor" = args.includes("--editor") ? "editor" : "admin";

  if (!email) {
    console.error("Usage: pnpm admin:create <email> [--editor] [--password=secret]");
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("✗ NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set");
    process.exit(1);
  }

  const admin = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Create the auth user (or reuse existing one).
  console.log(`→ creating auth user for ${email}`);
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  let userId: string | null = created?.user?.id ?? null;
  if (createErr) {
    if (/already registered|already been registered/i.test(createErr.message)) {
      console.log("  user already exists, looking up id…");
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const found = list?.users?.find((u) => u.email === email);
      userId = found?.id ?? null;
      if (!userId) {
        console.error("✗ could not resolve existing user id");
        process.exit(1);
      }
      // Reset password for existing user
      const { error: updateErr } = await admin.auth.admin.updateUserById(userId, { password });
      if (updateErr) {
        console.error("✗ updateUserById failed:", updateErr.message);
        process.exit(1);
      }
      console.log("  password reset for existing user");
    } else {
      console.error("✗ createUser failed:", createErr.message);
      process.exit(1);
    }
  }

  if (!userId) {
    console.error("✗ no user id resolved");
    process.exit(1);
  }

  // 2. Upsert the public.users row.
  console.log(`→ upserting public.users row (role=${role})`);
  const { error: upsertErr } = await admin.from("users").upsert(
    { id: userId, email, role, display_name: email.split("@")[0] },
    { onConflict: "id" },
  );
  if (upsertErr) {
    console.error("✗ users upsert failed:", upsertErr.message);
    process.exit(1);
  }

  console.log("✔ admin provisioned");
  console.log(`  email:    ${email}`);
  console.log(`  userId:   ${userId}`);
  console.log(`  role:     ${role}`);
  console.log(`  password: ${password}`);
  console.log("");
  console.log("Next: open /admin/login and sign in.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
