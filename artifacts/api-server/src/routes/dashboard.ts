import { Router } from "express";
import { db, incidentsTable, alertsTable, reportsTable, messagesTable } from "@workspace/db";
import { eq, gte, sql } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

router.get("/dashboard/summary", requireAuth, async (req, res): Promise<void> => {
  const [incidentCounts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      resolved: sql<number>`count(*) filter (where status = 'resolved')::int`,
      investigating: sql<number>`count(*) filter (where status = 'investigating')::int`,
      newCount: sql<number>`count(*) filter (where status = 'new')::int`,
    })
    .from(incidentsTable);

  const [alertCount] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(alertsTable);

  const [reportCount] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(reportsTable);

  const [messageCount] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(messagesTable);

  const totalIncidents = incidentCounts?.total ?? 0;
  const activeAlerts = alertCount?.total ?? 0;

  let systemHealth: "nominal" | "degraded" | "critical" = "nominal";
  if (activeAlerts > 10 || (incidentCounts?.newCount ?? 0) > 5) {
    systemHealth = "critical";
  } else if (activeAlerts > 5 || (incidentCounts?.newCount ?? 0) > 2) {
    systemHealth = "degraded";
  }

  res.json({
    totalIncidents,
    activeAlerts,
    resolvedIncidents: incidentCounts?.resolved ?? 0,
    investigating: incidentCounts?.investigating ?? 0,
    newIncidents: incidentCounts?.newCount ?? 0,
    totalReports: reportCount?.total ?? 0,
    totalMessages: messageCount?.total ?? 0,
    systemHealth,
  });
});

router.get("/dashboard/activity", requireAuth, async (req, res): Promise<void> => {
  const { limit = "10" } = req.query as Record<string, string>;
  const lim = parseInt(limit);

  const incidents = await db
    .select()
    .from(incidentsTable)
    .orderBy(incidentsTable.createdAt)
    .limit(lim);

  const alerts = await db
    .select()
    .from(alertsTable)
    .orderBy(alertsTable.createdAt)
    .limit(lim);

  const activity = [
    ...incidents.map(i => ({
      id: `incident-${i.id}`,
      type: "incident" as const,
      message: `Incident reported: ${i.title}`,
      severity: i.status === "new" ? "high" : i.status === "investigating" ? "medium" : "low",
      createdAt: i.createdAt.toISOString(),
    })),
    ...alerts.map(a => ({
      id: `alert-${a.id}`,
      type: "alert" as const,
      message: `Alert: ${a.alertType} — ${a.message ?? a.priority}`,
      severity: a.priority,
      createdAt: a.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, lim);

  res.json(activity);
});

router.get("/dashboard/incident-trends", requireAuth, async (req, res): Promise<void> => {
  const rows = await db.execute(sql`
    SELECT
      to_char(d::date, 'YYYY-MM-DD') as date,
      COALESCE(SUM(CASE WHEN i.created_at::date = d::date THEN 1 ELSE 0 END)::int, 0) as incidents,
      COALESCE(SUM(CASE WHEN a.created_at::date = d::date THEN 1 ELSE 0 END)::int, 0) as alerts
    FROM generate_series(
      NOW() - INTERVAL '6 days',
      NOW(),
      '1 day'::interval
    ) AS d
    LEFT JOIN incidents i ON i.created_at::date = d::date
    LEFT JOIN alerts a ON a.created_at::date = d::date
    GROUP BY d
    ORDER BY d
  `);

  res.json(rows.rows);
});

export default router;
