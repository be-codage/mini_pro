import { Router } from "express";
import { db, reportsTable, incidentsTable } from "@workspace/db";
import { eq, SQL } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { generateIncidentReport } from "../lib/groq";

const router = Router();

router.get("/reports", requireAuth, async (req, res): Promise<void> => {
  const { incidentId } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (incidentId) conditions.push(eq(reportsTable.incidentId, parseInt(incidentId)));

  const rows = await db
    .select()
    .from(reportsTable)
    .where(conditions.length ? conditions[0] : undefined)
    .orderBy(reportsTable.createdAt);

  res.json(rows);
});

router.post("/reports", requireAuth, async (req, res): Promise<void> => {
  const { incidentId } = req.body;
  if (!incidentId) {
    res.status(400).json({ error: "incidentId required" });
    return;
  }
  const [incident] = await db.select().from(incidentsTable).where(eq(incidentsTable.id, incidentId));
  if (!incident) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }

  const generated = await generateIncidentReport(incident);

  const [report] = await db
    .insert(reportsTable)
    .values({
      incidentId,
      reportText: generated.reportText,
      summary: generated.summary,
      threatAssessment: generated.threatAssessment,
      recommendedActions: generated.recommendedActions,
    })
    .returning();
  res.status(201).json(report);
});

router.get("/reports/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [report] = await db.select().from(reportsTable).where(eq(reportsTable.id, id));
  if (!report) { res.status(404).json({ error: "Report not found" }); return; }
  res.json(report);
});

export default router;
