import { useEffect, useRef } from "react";
import { useListAlerts } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useAuthStore } from "@/hooks/use-auth";

const STORAGE_KEY = "sentinel_seen_alert_ids";
const POLL_INTERVAL_MS = 12000;

function getSeenIds(): Set<number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as number[]);
  } catch {
    return new Set();
  }
}

function addSeenId(id: number) {
  try {
    const ids = getSeenIds();
    ids.add(id);
    const arr = Array.from(ids);
    if (arr.length > 500) arr.splice(0, arr.length - 500);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  } catch {}
}

const PRIORITY_LABEL: Record<string, string> = {
  critical: "🔴 CRITICAL",
  high: "🟠 HIGH",
  medium: "🟡 MEDIUM",
  low: "🟢 LOW",
};

export function useAlertPoller() {
  const token = useAuthStore((s) => s.token);
  const { toast } = useToast();
  const initializedRef = useRef(false);

  const { data } = useListAlerts(
    {},
    {
      query: {
        enabled: !!token,
        refetchInterval: POLL_INTERVAL_MS,
        refetchIntervalInBackground: true,
      } as any,
    }
  );

  useEffect(() => {
    if (!data) return;

    const alerts = Array.isArray(data) ? data : (data as any)?.alerts ?? [];

    if (!initializedRef.current) {
      alerts.forEach((a: any) => addSeenId(a.id));
      initializedRef.current = true;
      return;
    }

    const seen = getSeenIds();
    const newAlerts = alerts.filter(
      (a: any) =>
        !seen.has(a.id) &&
        (a.priority === "high" || a.priority === "critical")
    );

    newAlerts.forEach((a: any) => {
      addSeenId(a.id);
      toast({
        title: `${PRIORITY_LABEL[a.priority] ?? a.priority.toUpperCase()} ALERT`,
        description: a.message ?? a.alertType ?? "New security alert detected.",
        variant: a.priority === "critical" ? "destructive" : "default",
        duration: a.priority === "critical" ? 10000 : 6000,
      });
    });
  }, [data, toast]);
}
