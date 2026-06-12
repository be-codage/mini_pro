import { Router } from "express";
import { db, detectionsTable, incidentsTable, alertsTable } from "@workspace/db";
import { requireAuth } from "../lib/auth";
import { simulateYoloDetection } from "../lib/yolo";

const router = Router();

router.post("/surveillance/detect", requireAuth, async (req, res): Promise<void> => {
  const { threshold = 0.5 } = req.body;

  const detections = simulateYoloDetection(threshold);

  const [record] = await db
    .insert(detectionsTable)
    .values({ detections, threshold })
    .returning();

  let alertsGenerated = 0;
  let incidentCreated = false;

  const highConfidenceDetections = detections.filter(d => d.confidence >= 0.8);

  if (highConfidenceDetections.length > 0) {
    const labels = highConfidenceDetections.map(d => d.label).join(", ");
    const [incident] = await db
      .insert(incidentsTable)
      .values({
        title: `Surveillance Detection: ${labels}`,
        description: `Automated detection identified ${highConfidenceDetections.length} object(s): ${labels}. Confidence: ${highConfidenceDetections.map(d => `${d.label} (${(d.confidence * 100).toFixed(1)}%)`).join(", ")}.`,
        confidence: Math.max(...highConfidenceDetections.map(d => d.confidence)),
        status: "new",
      })
      .returning();

    incidentCreated = true;

    const priority = highConfidenceDetections.some(d => d.confidence >= 0.9) ? "high" : "medium";
    await db.insert(alertsTable).values({
      incidentId: incident.id,
      alertType: "surveillance",
      priority,
      message: `High-confidence detection: ${labels}`,
    });
    alertsGenerated = 1;
  }

  res.json({ detections, alertsGenerated, incidentCreated });
});

router.get("/surveillance/detections", requireAuth, async (req, res): Promise<void> => {
  const { limit = "20" } = req.query as Record<string, string>;
  const rows = await db
    .select()
    .from(detectionsTable)
    .orderBy(detectionsTable.createdAt)
    .limit(parseInt(limit));
  res.json(rows);
});

export default router;
