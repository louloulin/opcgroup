"use client";

import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { hapticsImpact } from "@/lib/capacitor/bridge";

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
  className?: string;
}

/**
 * PullToRefresh — touch-driven pull-to-refresh for WebView.
 *
 * Works on both Web and Capacitor (Android/iOS/鸿蒙) via touch events.
 * Triggers haptic feedback on refresh.
 */
export function PullToRefresh({ onRefresh, children, className }: PullToRefreshProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const startY = useRef(0);
  const pulling = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const THRESHOLD = 80; // px to trigger refresh

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    // Only trigger when at top of scroll
    if (containerRef.current && containerRef.current.scrollTop > 5) return;
    startY.current = e.touches[0].clientY;
    pulling.current = true;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!pulling.current) return;
    const distance = Math.max(0, e.touches[0].clientY - startY.current);
    // Apply resistance (divide by 2 for smooth feel)
    setPullDistance(Math.min(distance / 2, THRESHOLD * 1.5));
  }, []);

  const handleTouchEnd = useCallback(async () => {
    if (!pulling.current) return;
    pulling.current = false;

    if (pullDistance >= THRESHOLD && !refreshing) {
      setRefreshing(true);
      hapticsImpact("medium");
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  }, [pullDistance, refreshing, onRefresh]);

  return (
    <div
      ref={containerRef}
      className={cn("relative overflow-y-auto", className)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull indicator */}
      <div
        className="flex items-center justify-center overflow-hidden transition-all duration-200"
        style={{ height: pullDistance }}
      >
        <div className={cn(
          "w-6 h-6 rounded-full border-2 border-primary border-t-transparent",
          refreshing && "animate-spin",
          pullDistance >= THRESHOLD && "scale-110"
        )} />
      </div>

      {/* Content */}
      <div className={cn(
        "transition-transform duration-200",
        pullDistance > 0 && `translate-y-[${pullDistance}px]`
      )}>
        {children}
      </div>
    </div>
  );
}
