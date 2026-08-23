import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Heart, ArrowRight, ShoppingBag } from "lucide-react";
import { getProductsSafe } from "@/lib/supabase/data-service";

export async function HotProducts() {
  const products = await getProductsSafe();
  // Take top 4 by likes
  const top4 = [...products].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0)).slice(0, 4);
  if (top4.length === 0) return null;

  return (
    <section className="py-10 sm:py-14 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">热门产品</h2>
            <p className="text-sm text-muted-foreground">发现一人公司创业者的优秀产品</p>
          </div>
          <Link
            href="/plaza"
            className="text-sm text-primary font-medium hover:underline flex items-center gap-1 shrink-0"
          >
            查看全部 <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {top4.map((p) => (
            <Link key={p.id} href={`/plaza?product=${p.slug || p.id}`} className="group block">
              <Card className="h-full hover:shadow-lg transition-all duration-300 border-border/50 hover:border-primary/30 overflow-hidden">
                {p.image ? (
                  <div className="h-36 overflow-hidden bg-muted">
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div className="h-36 flex items-center justify-center bg-gradient-to-br from-muted to-muted/50">
                    <ShoppingBag className="h-10 w-10 text-muted-foreground/30" />
                  </div>
                )}
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-bold text-sm group-hover:text-primary transition-colors line-clamp-1">
                      {p.name}
                    </h3>
                    {p.ai_extracted && (
                      <Badge variant="secondary" className="gap-1 text-xs shrink-0">
                        <Sparkles className="h-3 w-3" />AI
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3 leading-relaxed">
                    {p.description || p.name}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>by {p.author}</span>
                    <span className="flex items-center gap-1">
                      <Heart className="h-3 w-3 text-rose-400" />
                      {p.likes ?? 0}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
