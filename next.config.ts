import type { NextConfig } from "next";

// Pin Turbopack's workspace root to opc-group/ so it doesn't chase the stale
// /Users/louloulin/package-lock.json and fail to resolve lucide-react.
const projectRoot = __dirname;

// OpenSpec change: capacitor-cross-platform
// Capacitor static export mode: NEXT_PUBLIC_APP_PLATFORM=capacitor triggers output:"export"
const isCapacitor = process.env.NEXT_PUBLIC_APP_PLATFORM === "capacitor";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    root: projectRoot,
  },
  // Capacitor static export: output standalone HTML/JS/CSS for WebView loading.
  // API routes and force-dynamic pages are temporarily patched to force-static
  // by scripts/build-app.sh before the Capacitor build.
  ...(isCapacitor && {
    output: "export",
    images: { unoptimized: true },
    trailingSlash: true,
  }),
  // OpenSpec change: ops-admin-polish (Phase 1 — 5 死路由 redirect)
  async redirects() {
    return [
      { source: "/admin/radar_issues", destination: "/admin/radar", permanent: true },
      { source: "/admin/content/events", destination: "/admin/events", permanent: true },
      { source: "/admin/content/tools", destination: "/admin/tools", permanent: true },
      { source: "/admin/content/venues", destination: "/admin/venues", permanent: true },
      { source: "/admin/dashboard", destination: "/admin", permanent: true },
    ];
  },
};

export default nextConfig;
