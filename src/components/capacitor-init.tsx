"use client";

import { useEffect } from "react";
import { initCapacitor } from "@/lib/capacitor/bridge";

/**
 * Capacitor 初始化 — 仅在 App 模式执行。
 * 放在 layout 中作为第一个 client component 确保 splash screen 尽早隐藏。
 */
export function CapacitorInit() {
  useEffect(() => {
    initCapacitor();
  }, []);

  return null;
}
