import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RichText } from "@/components/shared/rich-text";
import { Zap, Calendar } from "lucide-react";

interface WeeklySignalCardProps {
  title: string;
  summary: string;
  date?: string;
  image?: string;
}

export function WeeklySignalCard({ title, summary, date, image }: WeeklySignalCardProps) {
  return (
    <Card className="hover:shadow-lg transition-all duration-300 overflow-hidden border-primary/20 group">
      <div className="h-1 bg-gradient-to-r from-violet-500 to-cyan-500" />
      {image && (
        <div className="h-32 overflow-hidden">
          <img src={image} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>
      )}
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2 mb-1">
          <Badge className="text-xs gap-1 bg-gradient-to-r from-violet-500 to-cyan-500 text-white border-0">
            <Zap className="h-3 w-3" />Weekly Signal
          </Badge>
          {date && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3 w-3" />{date}
            </span>
          )}
        </div>
        <CardTitle className="text-base group-hover:text-primary transition-colors line-clamp-2">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <RichText content={summary.slice(0, 400)} />
      </CardContent>
    </Card>
  );
}
