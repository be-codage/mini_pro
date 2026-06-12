import { Router } from "express";
import { db, incidentsTable } from "@workspace/db";
import { eq, ilike, and, SQL } from "drizzle-orm";
import { requireAuth } from "../lib/auth";

const router = Router();

router.get("/incidents", requireAuth, async (req, res): Promise<void> => {
  const { status, search, limit = "50", offset = "0" } = req.query as Record<string, string>;
  const conditions: SQL[] = [];
  if (status) conditions.push(eq(incidentsTable.status, status));
  if (search) conditions.push(ilike(incidentsTable.title, `%${search}%`));

  const rows = await db
    .select()
    .from(incidentsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(incidentsTable.createdAt)
    .limit(parseInt(limit))
    .offset(parseInt(offset));

  res.json(rows);
});

router.post("/incidents", requireAuth, async (req, res): Promise<void> => {
  const { title, description, location, latitude, longitude, confidence, status } = req.body;
  if (!title || !description) {
    res.status(400).json({ error: "Title and description required" });
    return;
  }
  const [incident] = await db
    .insert(incidentsTable)
    .values({
      title,
      description,
      location: location ?? null,
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      confidence: confidence ?? null,
      status: status ?? "new",
    })
    .returning();
  res.status(201).json(incident);
});

router.get("/incidents/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [incident] = await db.select().from(incidentsTable).where(eq(incidentsTable.id, id));
  if (!incident) { res.status(404).json({ error: "Incident not found" }); return; }
  res.json(incident);
});

router.patch("/incidents/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { title, description, location, latitude, longitude, confidence, status } = req.body;
  const updates: Record<string, unknown> = {};
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (location !== undefined) updates.location = location;
  if (latitude !== undefined) updates.latitude = latitude;
  if (longitude !== undefined) updates.longitude = longitude;
  if (confidence !== undefined) updates.confidence = confidence;
  if (status !== undefined) updates.status = status;

  const [incident] = await db
    .update(incidentsTable)
    .set(updates)
    .where(eq(incidentsTable.id, id))
    .returning();
  if (!incident) { res.status(404).json({ error: "Incident not found" }); return; }
  res.json(incident);
});

router.delete("/incidents/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(incidentsTable).where(eq(incidentsTable.id, id));
  res.sendStatus(204);
});

export default router;
