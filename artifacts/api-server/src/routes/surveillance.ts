import { Router } from "express";
import { db, detectionsTable, incidentsTable, alertsTable } from "@workspace/db";
import { requireAuth } from "../lib/auth";
import { analyzeImageForThreats } from "../lib/groq";

const router = Router();

router.post("/surveillance/detect", requireAuth, async (req, res): Promise<void> => {
  const { imageData, threshold = 0.5 } = req.body;

  if (!imageData) {
    res.status(400).json({ error: "imageData required (URL or base64)" });
    return;
  }

  const result = await analyzeImageForThreats(imageData);

  const aboveThreshold = result.detections.filter(d => d.confidence >= threshold);

  const [record] = await db
    .insert(detectionsTable)
    .values({ detections: aboveThreshold, threshold })
    .returning();

  let alertsGenerated = 0;
  let incidentCreated = false;

  const highThreatDetections = aboveThreshold.filter(
    d => d.confidence >= 0.65 && (d.threatLevel === "high" || d.threatLevel === "critical")
  );

  if (highThreatDetections.length > 0) {
    const labels = highThreatDetections.map(d => d.label).join(", ");
    const [incident] = await db
      .insert(incidentsTable)
      .values({
        title: `AI Detection: ${result.overallThreatLevel.toUpperCase()} Threat — ${labels}`,
        description: result.sceneSummary + " Detected: " + highThreatDetections.map(d => `${d.label} (${(d.confidence * 100).toFixed(0)}%): ${d.description}`).join("; "),
        confidence: Math.max(...highThreatDetections.map(d => d.confidence)),
        status: "new",
      })
      .returning();

    incidentCreated = true;

    const priority =
      result.overallThreatLevel === "critical" ? "critical" :
      result.overallThreatLevel === "high" ? "high" : "medium";

    await db.insert(alertsTable).values({
      incidentId: incident.id,
      alertType: "surveillance",
      priority,
      message: `AI Vision: ${result.overallThreatLevel.toUpperCase()} threat detected — ${labels}`,
    });
    alertsGenerated = 1;
  }

  res.json({
    detections: aboveThreshold,
    alertsGenerated,
    incidentCreated,
    overallThreatLevel: result.overallThreatLevel,
    sceneSummary: result.sceneSummary,
  });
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
