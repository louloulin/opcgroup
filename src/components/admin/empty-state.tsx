import {
  Calendar,
  Wrench,
  MapPin,
  Package,
  Newspaper,
  Users,
  FileText,
  Bot,
  Radar,
  Cpu,
  Activity,
  Plug,
  Inbox,
} from "lucide-react";

const ICONS = {
  calendar: Calendar,
  wrench: Wrench,
  mappin: MapPin,
  package: Package,
  newspaper: Newspaper,
  users: Users,
  file: FileText,
  bot: Bot,
  radar: Radar,
  cpu: Cpu,
  activity: Activity,
  plug: Plug,
  inbox: Inbox,
} as const;

export type EmptyKind = keyof typeof ICONS;

interface EmptyStateProps {
  kind?: EmptyKind;
  message?: string;
  hint?: string;
  action?: React.ReactNode;
}

export function EmptyState({ kind = "inbox", message, hint, action }: EmptyStateProps) {
  const Icon = ICONS[kind];
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <Icon className="h-12 w-12 mb-4 text-muted-foreground opacity-50" />
      <p className="text-sm font-medium text-foreground">{message ?? "暂无数据"}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
