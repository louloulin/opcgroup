"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Bell, BellRing } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Notification bell for admin users — shows pending review count.
 */
export function NotificationBell() {
  const [pending, setPending] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/auth/profile")
      .then((r) => r.ok ? r.json() : null)
      .then((j) => {
        if (j?.profile?.role === "admin" || j?.profile?.role === "editor") {
          // Fetch pending count
          apiFetch("/api/admin/activity?limit=1")
            .then(() => setPending(0)) // placeholder
            .catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || pending === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          {pending > 0 ? <BellRing className="h-4 w-4 text-amber-500" /> : <Bell className="h-4 w-4" />}
          {pending > 0 && (
            <Badge className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-[10px]">
              {pending > 9 ? "9+" : pending}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem>
          <Link href="/admin/review" className="cursor-pointer">
            {pending} 条待审核项
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
