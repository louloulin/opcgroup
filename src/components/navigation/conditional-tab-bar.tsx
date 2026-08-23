"use client";

import { isCapacitor } from "@/lib/supabase/platform";
import { AppTabBar } from "./app-tab-bar";

/**
 * ConditionalAppTabBar — bottom tab bar that only renders in App mode.
 * Web mode keeps using the existing top navigation.
 */
export function ConditionalAppTabBar() {
  if (!isCapacitor()) return null;
  return <AppTabBar />;
}
