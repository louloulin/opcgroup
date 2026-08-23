"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Rocket, ShoppingBag } from "lucide-react";

interface TabSwitcherProps {
  defaultValue?: string;
  onTabChange?: (tab: string) => void;
}

export function TabSwitcher({ defaultValue = "products", onTabChange }: TabSwitcherProps) {
  return (
    <Tabs defaultValue={defaultValue} onValueChange={onTabChange} className="w-full">
      <TabsList>
        <TabsTrigger value="products" className="gap-1">
          <Rocket className="h-4 w-4" />产品
        </TabsTrigger>
        <TabsTrigger value="demands" className="gap-1">
          <ShoppingBag className="h-4 w-4" />需求
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
