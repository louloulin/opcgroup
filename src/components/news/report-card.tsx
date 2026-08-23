import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RichText } from "@/components/shared/rich-text";
import { FileText, Clock } from "lucide-react";

interface ReportCardProps {
  title: string;
  summary: string;
  author?: string;
  date?: string;
  image?: string;
  category?: string;
  slug?: string;
}

export function ReportCard({ title, summary, author, date, image, category, slug }: ReportCardProps) {
  return (
    <Card className="hover:shadow-lg transition-all duration-300 overflow-hidden group h-full">
      {image && (
        <div className="h-40 overflow-hidden">
          <img src={image} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>
      )}
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <Badge variant="default" className="text-xs gap-1">
            <FileText className="h-3 w-3" />{category || "报告"}
          </Badge>
          {date && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />{date}
            </span>
          )}
        </div>
        <CardTitle className="text-base group-hover:text-primary transition-colors line-clamp-2">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <RichText content={summary.slice(0, 300)} />
        {author && <p className="text-xs text-muted-foreground mt-2">— {author}</p>}
      </CardContent>
    </Card>
  );
}
