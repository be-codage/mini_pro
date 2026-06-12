import { Router } from "express";
import { db, alertsTable } from "@workspace/db";
import { eq, and, SQL } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

router.get("/alerts", requireAuth, async (req, res): Promise<void> => {
  const { priority, incidentId } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (priority) conditions.push(eq(alertsTable.priority, priority));
  if (incidentId) conditions.push(eq(alertsTable.incidentId, parseInt(incidentId)));

  const rows = await db
    .select()
    .from(alertsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(alertsTable.createdAt);

  res.json(rows);
});

router.post("/alerts", requireAuth, async (req, res): Promise<void> => {
  const { incidentId, alertType, priority, message } = req.body;
  if (!alertType || !priority) {
    res.status(400).json({ error: "alertType and priority required" });
    return;
  }
  const [alert] = await db
    .insert(alertsTable)
    .values({
      incidentId: incidentId ?? null,
      alertType,
      priority,
      message: message ?? null,
    })
    .returning();
  res.status(201).json(alert);
});

router.delete("/alerts/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(alertsTable).where(eq(alertsTable.id, id));
  res.sendStatus(204);
});

export default router;
