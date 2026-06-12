import React from "react";
import { Badge } from "@/components/ui/badge";

export function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    new: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    investigating: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    resolved: "bg-green-500/10 text-green-500 border-green-500/20",
  };

  const colorClass = colors[status.toLowerCase()] || "bg-gray-500/10 text-gray-500 border-gray-500/20";

  return (
    <Badge variant="outline" className={`font-mono uppercase tracking-wider text-[0.65rem] ${colorClass}`}>
      {status}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    critical: "bg-red-500/10 text-red-500 border-red-500/20",
    high: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    medium: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    low: "bg-gray-500/10 text-gray-500 border-gray-500/20",
  };

  const colorClass = colors[priority.toLowerCase()] || "bg-gray-500/10 text-gray-500 border-gray-500/20";

  return (
    <Badge variant="outline" className={`font-mono uppercase tracking-wider text-[0.65rem] ${colorClass}`}>
      {priority}
    </Badge>
  );
}