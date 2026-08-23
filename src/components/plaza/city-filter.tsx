"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin } from "lucide-react";

interface CityFilterProps {
  cities: string[];
  value?: string;
  onChange?: (city: string) => void;
}

export function CityFilter({ cities, value, onChange }: CityFilterProps) {
  if (cities.length === 0) return null;

  return (
    <Select value={value || "all"} onValueChange={onChange}>
      <SelectTrigger className="w-[140px] gap-1">
        <MapPin className="h-4 w-4 text-muted-foreground" />
        <SelectValue placeholder="全部城市" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">全部城市</SelectItem>
        {cities.map((city) => (
          <SelectItem key={city} value={city}>{city}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
