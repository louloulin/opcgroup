"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, User, MapPin, MessageCircle, Heart } from "lucide-react";
import { LikeButton } from "@/components/plaza/like-button";

type Product = {
  id: string;
  name: string;
  description: string;
  author: string;
  image?: string | null;
  likes: number;
  category?: string | null;
  slug?: string | null;
  ai_extracted?: boolean;
  published_at?: string;
  updated_at?: string;
  city?: string;
  stage?: string;
  isNew?: boolean;
  comments?: number;
};

export function ProductCard({ product }: { product: Product }) {
  // Determine if recently published (within 7 days)
  const isRecent = (() => {
    const d = product.published_at || product.updated_at;
    if (!d) return false;
    const days = (Date.now() - new Date(d).getTime()) / (1000 * 60 * 60 * 24);
    return days <= 7;
  })();

  return (
    <Link
      href={`/plaza?product=${product.slug || product.id}`}
      className="group block"
    >
      <Card className="h-full hover:shadow-lg transition-all duration-300 group-hover:border-primary/30 overflow-hidden">
        {product.image ? (
          <div className="h-40 overflow-hidden bg-muted relative">
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
            {product.stage && (
              <span className="absolute top-2 left-2 px-2 py-0.5 text-xs rounded-full bg-background/90 text-foreground font-medium backdrop-blur-sm border border-border/40">
                {product.stage}
              </span>
            )}
            {isRecent && (
              <span className="absolute top-2 right-2 px-2 py-0.5 text-xs rounded-full bg-amber-500 text-white font-medium">
                新发布
              </span>
            )}
          </div>
        ) : (
          <div className="h-40 flex items-center justify-center bg-gradient-to-br from-muted to-muted/50 relative">
            <Sparkles className="h-10 w-10 text-muted-foreground/20" />
            {product.stage && (
              <span className="absolute top-2 left-2 px-2 py-0.5 text-xs rounded-full bg-background/90 text-foreground font-medium backdrop-blur-sm border border-border/40">
                {product.stage}
              </span>
            )}
            {isRecent && (
              <span className="absolute top-2 right-2 px-2 py-0.5 text-xs rounded-full bg-amber-500 text-white font-medium">
                新发布
              </span>
            )}
          </div>
        )}
        <CardHeader className="pb-2 pt-3 px-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <CardTitle className="text-base group-hover:text-primary transition-colors truncate">
                  {product.name}
                </CardTitle>
                {product.ai_extracted && (
                  <Badge variant="secondary" className="gap-1 text-xs shrink-0">
                    <Sparkles className="h-3 w-3" />AI
                  </Badge>
                )}
              </div>
              {/* Fallback stage badge when no image */}
              {!product.image && product.stage && (
                <Badge variant="outline" className="text-xs bg-primary/5 border-primary/20">
                  {product.stage}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground px-4 pb-4">
          <p className="line-clamp-2 mb-3 leading-relaxed">
            {product.description || product.name}
          </p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-xs text-muted-foreground min-w-0">
              <span className="flex items-center gap-1 truncate">
                <User className="h-3 w-3 shrink-0" />
                {product.author}
              </span>
              {product.city && (
                <span className="flex items-center gap-0.5 shrink-0">
                  · <MapPin className="h-3 w-3" />
                  {product.city}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {/* Comment count */}
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <MessageCircle className="h-3 w-3" />
                {(product as any).comments ?? 0}
              </span>
              {/* Like count */}
              <LikeButton productId={product.id} initialLikes={product.likes} />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
