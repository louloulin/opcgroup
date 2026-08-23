"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";

export function NewsFilter({
  categories,
  counts,
}: {
  categories: string[];
  counts: Record<string, number>;
}) {
  const [active, setActive] = useState<string | null>(null);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <section className="py-4 border-b bg-muted/30">
      <div className="container mx-auto px-4 flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground mr-1">分类筛选：</span>
        <button
          type="button"
          onClick={() => setActive(null)}
          data-active={active === null}
          data-cat-button="__all"
        >
          <Badge variant={active === null ? "default" : "outline"} className="cursor-pointer hover:bg-primary/10">
            全部 ({total})
          </Badge>
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setActive(c)}
            data-active={active === c}
            data-cat-button={c}
          >
            <Badge
              variant={active === c ? "default" : "outline"}
              className="cursor-pointer hover:bg-primary/10"
            >
              {c} ({counts[c]})
            </Badge>
          </button>
        ))}
      </div>
      <ClientFilter active={active} />
    </section>
  );
}

function ClientFilter({ active }: { active: string | null }) {
  if (typeof window === "undefined") return null;
  // Manipulate the DOM after render to hide non-matching cards. Done in a
  // microtask so React commits the latest state first.
  Promise.resolve().then(() => {
    const cards = document.querySelectorAll<HTMLElement>("[data-card-cat]");
    cards.forEach((el) => {
      if (!active) {
        el.style.display = "";
        return;
      }
      el.style.display = el.dataset.cardCat === active ? "" : "none";
    });
  });
  return null;
}
