"""Inject generateStaticParams placeholders for static export.
Backs up each target file before modification so cleanup is byte-identical."""
import os
import re
import shutil
import json

# (path, is_client, params)
# (path, is_client, params, real_ids_fetch_fn_or_None)
# - real_ids_fetch_fn: returns list[dict] for generateStaticParams; None = use 'placeholder'
TARGETS = [
    ("src/app/admin/(authed)/content/[table]/[id]/page.tsx", False, ["table", "id"], None),
    ("src/app/admin/(authed)/models/[id]/edit/page.tsx", False, ["id"], None),
    ("src/app/admin/(authed)/review/[id]/page.tsx", False, ["id"], None),
    ("src/app/agents/[id]/page.tsx", False, ["id"], None),
    ("src/app/(main)/marketplace/orders/[id]/page.tsx", False, ["id"], "_fetch_marketplace_order_ids"),
    ("src/app/(main)/marketplace/[id]/page.tsx", False, ["id"], "_fetch_marketplace_listing_ids"),
    ("src/app/(main)/radar/[id]/page.tsx", False, ["id"], None),
    ("src/app/(main)/communities/[slug]/page.tsx", False, ["slug"], None),
    ("src/app/(main)/news/[slug]/page.tsx", False, ["slug"], None),
    ("src/app/(main)/marketplace/[id]/quote/page.tsx", True, ["id"], "_fetch_marketplace_listing_ids"),
    ("src/app/(main)/community/[id]/page.tsx", False, ["id"], "_fetch_community_note_ids"),
]


def _read_env(path=".env.local"):
    env = {}
    try:
        for line in open(path):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    except FileNotFoundError:
        pass
    return env


def _fetch_marketplace_listing_ids():
    """Fetch real marketplace listing IDs from Supabase for static export."""
    import json
    import urllib.request
    env = _read_env()
    url = env.get("NEXT_PUBLIC_SUPABASE_URL", "")
    key = env.get("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")
    if not url or not key:
        return None
    try:
        req = urllib.request.Request(
            f"{url}/rest/v1/marketplace_listings?select=id&limit=20",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            rows = json.loads(resp.read())
        return [{"id": r["id"]} for r in rows if r.get("id")]
    except Exception as e:
        print(f"  WARN: could not fetch listing IDs ({e}); falling back to placeholder")
        return None


def _fetch_marketplace_order_ids():
    env = _read_env()
    url = env.get("NEXT_PUBLIC_SUPABASE_URL", "")
    key = env.get("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")
    if not url or not key:
        return None
    try:
        import json, urllib.request
        req = urllib.request.Request(
            f"{url}/rest/v1/marketplace_orders?select=id&limit=20",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            rows = json.loads(resp.read())
        return [{"id": r["id"]} for r in rows if r.get("id")]
    except Exception as e:
        print(f"  WARN: could not fetch order IDs ({e}); falling back to placeholder")
        return None


def _fetch_community_note_ids():
    env = _read_env()
    url = env.get("NEXT_PUBLIC_SUPABASE_URL", "")
    key = env.get("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")
    if not url or not key:
        return None
    try:
        import json, urllib.request
        req = urllib.request.Request(
            f"{url}/rest/v1/community_notes?select=id&visibility=eq.public&limit=20",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            rows = json.loads(resp.read())
        return [{"id": r["id"]} for r in rows if r.get("id")]
    except Exception as e:
        print(f"  WARN: could not fetch note IDs ({e}); falling back to placeholder")
        return None


def strip_generate_static_params(content: str) -> str:
    """Brace-balanced removal of generateStaticParams blocks."""
    pattern = re.compile(r"export\s+async\s+function\s+generateStaticParams\s*\(\s*\)\s*\{")
    out = []
    pos = 0
    while True:
        m = pattern.search(content, pos)
        if not m:
            out.append(content[pos:])
            break
        out.append(content[pos:m.start()])
        depth = 1
        i = m.end()
        while i < len(content) and depth > 0:
            c = content[i]
            if c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
            i += 1
        # Skip trailing whitespace/newlines after the function's closing brace
        while i < len(content) and content[i] in " \t\r\n":
            i += 1
        pos = i
    return "".join(out)


BACKUP_DIR = "/tmp/opc-build-app-backups"
os.makedirs(BACKUP_DIR, exist_ok=True)

for path, is_client, params, real_ids_fn in TARGETS:
    if not os.path.exists(path):
        print(f"  SKIP (not found): {path}")
        continue

    # Resolve real IDs for generateStaticParams (or fall back to placeholder)
    real_ids = []
    if real_ids_fn:
        real_ids = globals()[real_ids_fn]() or []
        if real_ids:
            print(f"  REAL-IDS: {path} -> {len(real_ids)} ids from DB")
    if real_ids:
        params_return = "[" + ", ".join(
            "{ " + ", ".join(f"{p}: {json.dumps(item[p])}" for p in params) + " }"
            for item in real_ids
        ) + "]"
    else:
        placeholder_obj = ", ".join([f"{p}: 'placeholder'" for p in params])
        params_return = f"[{{ {placeholder_obj} }}]"

    if is_client:
        layout = os.path.join(os.path.dirname(path), "layout.tsx")
        # Back up any existing layout (in case re-running without prior cleanup)
        if os.path.exists(layout):
            backup_layout = os.path.join(BACKUP_DIR, path.replace("/", "_") + ".layout")
            if not os.path.exists(backup_layout):
                shutil.copy(layout, backup_layout)
        if not os.path.exists(layout):
            with open(layout, "w") as f:
                f.write(
                    f"export async function generateStaticParams() {{ return {params_return}; }}\n"
                    "export default function SegmentLayout({ children }: { children: React.ReactNode }) {\n"
                    "  return <>{children}</>;\n"
                    "}\n"
                )
            print(f"  LAYOUT created: {layout}")
        continue

    # Back up the original (only first time per session).
    backup = os.path.join(BACKUP_DIR, path.replace("/", "_"))
    if not os.path.exists(backup):
        shutil.copy(path, backup)

    with open(path) as f:
        content_str = f.read()

    has_dynamic = "export const dynamic" in content_str
    content_str = strip_generate_static_params(content_str)

    snippet_lines = []
    if not has_dynamic:
        snippet_lines.append("export const dynamic = 'force-static';")
    snippet_lines.append(f"export async function generateStaticParams() {{ return {params_return}; }}")
    snippet = "\n".join(snippet_lines)
    # suppress unused-var warning when real_ids is set but params_return used
    _ = real_ids

    lines = content_str.split("\n")
    last_import = -1
    for i, line in enumerate(lines):
        if line.startswith("import "):
            last_import = i
    insert_at = last_import + 1 if last_import >= 0 else 0
    lines.insert(insert_at, snippet)
    with open(path, "w") as f:
        f.write("\n".join(lines))
    print(f"  INJECTED: {path}")


# ============================================================================
# PHASE 2.5 — Inject force-static into admin pages (Android static export)
# ----------------------------------------------------------------------------
# Admin pages call cookies() implicitly via getCurrentUser() in their layout.
# With output:export, this defaults to `dynamic = "error"` and breaks the build.
# Inject `export const dynamic = "force-static"` so admin renders show empty
# state in the App shell — the Web app keeps full dynamic behavior.
# ============================================================================
import glob

ADMIN_PAGES = sorted(glob.glob("src/app/admin/(authed)/**/page.tsx", recursive=True))
ADMIN_LAYOUTS = sorted(glob.glob("src/app/admin/(authed)/layout.tsx"))

def inject_force_static(path: str) -> None:
    if not os.path.exists(path):
        return
    content = open(path).read()
    if "export const dynamic" in content:
        return  # already has dynamic directive
    # Insert after the last import line
    last_import = list(re.finditer(r'^import .*$', content, flags=re.M))
    if not last_import:
        return
    insert_at = last_import[-1].end()
    new_content = content[:insert_at] + '\n\nexport const dynamic = "force-static";' + content[insert_at:]
    # backup
    backup = os.path.join(BACKUP_DIR, path.replace("/", "_"))
    if not os.path.exists(backup):
        shutil.copy(path, backup)
    with open(path, "w") as f:
        f.write(new_content)
    print(f"  ADMIN-FORCE-STATIC: {path}")

for p in ADMIN_PAGES + ADMIN_LAYOUTS:
    inject_force_static(p)
