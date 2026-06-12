import React from "react";
import { 
  useGetDashboardSummary, 
  useGetIncidentTrends, 
  useGetRecentActivity, 
  useListAlerts 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";
import { 
  ShieldAlert, Activity, AlertTriangle, CheckCircle2, Shield, ActivityIcon
} from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { PriorityBadge } from "@/components/ui/badges";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: trends, isLoading: loadingTrends } = useGetIncidentTrends();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity({ limit: 10 });
  const { data: alerts, isLoading: loadingAlerts } = useListAlerts({ priority: "high" });

  const healthColor = 
    summary?.systemHealth === "critical" ? "text-destructive" :
    summary?.systemHealth === "degraded" ? "text-orange-500" :
    "text-primary";

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-foreground uppercase">Command Overview</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">Live Operational Status</p>
        </div>
        <div className="flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-md">
          <ActivityIcon className={`w-5 h-5 ${healthColor}`} />
          <span className="font-mono text-sm uppercase tracking-wider">
            System: <span className={healthColor}>{summary?.systemHealth || "Unknown"}</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: "Total Incidents", value: summary?.totalIncidents, icon: Shield, color: "text-blue-500" },
          { label: "Active Alerts", value: summary?.activeAlerts, icon: AlertTriangle, color: "text-orange-500" },
          { label: "Investigating", value: summary?.investigating, icon: Activity, color: "text-yellow-500" },
          { label: "Resolved", value: summary?.resolvedIncidents, icon: CheckCircle2, color: "text-primary" },
        ].map((stat, i) => (
          <Card key={i} className="bg-card/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase text-muted-foreground tracking-wider">
                {stat.label}
              </CardTitle>
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              {loadingSummary ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <div className="text-3xl font-bold font-mono">{stat.value ?? 0}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase tracking-wider">7-Day Incident Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTrends ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis 
                      dataKey="date" 
                      stroke="#888" 
                      tickFormatter={(val) => format(new Date(val), "MMM dd")}
                      tick={{ fill: '#888', fontSize: 12, fontFamily: 'monospace' }}
                    />
                    <YAxis stroke="#888" tick={{ fill: '#888', fontSize: 12, fontFamily: 'monospace' }} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', fontFamily: 'monospace' }}
                      itemStyle={{ color: '#fff' }}
                      labelFormatter={(val) => format(new Date(val), "MMM dd, yyyy")}
                    />
                    <Line type="monotone" dataKey="incidents" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="alerts" stroke="hsl(var(--destructive))" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase tracking-wider">Critical & High Priority Alerts</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[300px] px-6 pb-6">
              {loadingAlerts ? (
                <div className="space-y-4">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : alerts?.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <CheckCircle2 className="w-8 h-8 mb-2 text-primary/50" />
                  <span className="font-mono text-xs uppercase">No active critical alerts</span>
                </div>
              ) : (
                <div className="space-y-4">
                  {alerts?.map((alert) => (
                    <div key={alert.id} className="p-3 border border-border rounded-md bg-background/50 flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                        <span className="font-mono text-xs font-bold">{alert.alertType}</span>
                        <PriorityBadge priority={alert.priority} />
                      </div>
                      <p className="text-sm text-muted-foreground">{alert.message}</p>
                      <span className="text-[0.65rem] font-mono text-muted-foreground/70">
                        {format(new Date(alert.createdAt), "HH:mm:ss - MMM dd, yyyy")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-mono uppercase tracking-wider">Recent Operational Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingActivity ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <div className="space-y-3">
              {activity?.map((item) => (
                <div key={item.id} className="flex items-center gap-4 p-3 hover:bg-muted/50 rounded-md transition-colors border border-transparent hover:border-border">
                  <div className="text-xs font-mono text-muted-foreground whitespace-nowrap">
                    {format(new Date(item.createdAt), "HH:mm:ss")}
                  </div>
                  <div className="flex-1 text-sm">
                    <span className="font-bold text-foreground mr-2 font-mono uppercase text-xs">[{item.type}]</span>
                    <span className="text-muted-foreground">{item.message}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}