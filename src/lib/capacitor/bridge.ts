/**
 * Capacitor plugin bridge — safe no-op fallback for Web mode.
 *
 * In Capacitor (App) mode, plugins are loaded from @capacitor/* packages.
 * In Web mode, all plugin calls are silent no-ops to avoid runtime errors.
 */
import { isCapacitor } from "@/lib/supabase/platform";

/** Dynamically import a Capacitor plugin. Returns null in Web mode. */
async function loadPlugin<T>(importFn: () => Promise<T>): Promise<T | null> {
  if (!isCapacitor()) return null;
  try {
    return await importFn();
  } catch {
    return null;
  }
}

/* ---- Splash Screen ---- */

export async function hideSplashScreen(): Promise<void> {
  if (!isCapacitor()) return;
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch {
    // Plugin not available — no-op
  }
}

/* ---- Status Bar ---- */

export async function setStatusBarStyle(style: "dark" | "light"): Promise<void> {
  if (!isCapacitor()) return;
  try {
    const { StatusBar } = await import("@capacitor/status-bar");
    if (style === "dark") {
      await StatusBar.setStyle({ style: "DARK" });
    } else {
      await StatusBar.setStyle({ style: "LIGHT" });
    }
  } catch {
    // Plugin not available — no-op
  }
}

/* ---- App (general) ---- */

export async function getAppInfo(): Promise<{ name: string; version: string } | null> {
  if (!isCapacitor()) return null;
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    return { name: info.name, version: info.version };
  } catch {
    return null;
  }
}

/**
 * Initialize Capacitor plugins on app startup.
 * Call once from layout.tsx (client component).
 */

/* ---- Haptics (触觉反馈) ---- */

export async function hapticsImpact(style: "light" | "medium" | "heavy" = "light"): Promise<void> {
  if (!isCapacitor()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle[style.charAt(0).toUpperCase() + style.slice(1) as keyof typeof ImpactStyle] ?? ImpactStyle.Light });
  } catch {
    // Plugin not available — no-op
  }
}

export async function hapticsSelection(): Promise<void> {
  if (!isCapacitor()) return;
  try {
    const { Haptics } = await import("@capacitor/haptics");
    await Haptics.selectionStart();
    setTimeout(() => Haptics.selectionChanged(), 50);
    setTimeout(() => Haptics.selectionEnd(), 100);
  } catch {
    // no-op
  }
}

/* ---- Share (原生分享) ---- */

export async function nativeShare(opts: { title: string; text: string; url?: string }): Promise<void> {
  if (!isCapacitor()) {
    // Web fallback: use Web Share API
    if (typeof navigator !== "undefined" && navigator.share) {
      try { await navigator.share(opts); } catch { /* user cancelled */ }
    }
    return;
  }
  try {
    const { Share } = await import("@capacitor/share");
    await Share.share(opts);
  } catch {
    // no-op
  }
}

/* ---- Pull-to-Refresh helper ---- */

/**
 * Enable native pull-to-refresh on a scrollable container.
 * In Web mode this is a no-op (use CSS overscroll-behavior instead).
 */
export async function enablePullToRefresh(): Promise<void> {
  if (!isCapacitor()) return;
  // Capacitor doesn't have a built-in PTR plugin — we implement it in CSS/JS below
  // This function is a semantic marker for future native PTR integration
}

export async function initCapacitor(): Promise<void> {
  if (!isCapacitor()) return;
  // Hide splash screen after React mounts
  await hideSplashScreen();
}
