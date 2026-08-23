import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, MessageSquare, Sparkles } from "lucide-react";

interface AmbassadorCardProps {
  name: string;
  city: string;
  bio: string;
  skills?: string[];
  image?: string;
}

export function AmbassadorCard({ name, city, bio, skills, image }: AmbassadorCardProps) {
  return (
    <Card className="hover:shadow-lg transition-all duration-300 overflow-hidden group">
      <CardHeader className="pb-2">
        <div className="flex items-start gap-3">
          {image ? (
            <img src={image} alt={name} className="w-12 h-12 rounded-full object-cover shrink-0" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base group-hover:text-primary transition-colors">{name}</CardTitle>
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
              <MapPin className="h-3 w-3" />
              {city}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground line-clamp-3 mb-3">{bio}</p>
        {skills && skills.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {skills.map((skill) => (
              <Badge key={skill} variant="outline" className="text-xs">{skill}</Badge>
            ))}
          </div>
        )}
        <Button variant="outline" size="sm" className="w-full gap-1">
          <MessageSquare className="h-4 w-4" />
          加入同城社群
        </Button>
      </CardContent>
    </Card>
  );
}
