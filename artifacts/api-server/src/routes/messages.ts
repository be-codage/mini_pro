import { Router } from "express";
import { db, messagesTable, usersTable } from "@workspace/db";
import { eq, or, and, ilike, SQL } from "drizzle-orm";
import { requireAuth } from "../lib/auth";
import { summarizeConversation } from "../lib/groq";
import type { JwtPayload } from "../lib/auth";
import type { Request } from "express";

const router = Router();

router.get("/messages", requireAuth, async (req, res): Promise<void> => {
  const { userId } = (req as Request & { user: JwtPayload }).user;
  const { withUserId, search } = req.query as Record<string, string>;

  let rows;

  if (withUserId) {
    const otherId = parseInt(withUserId);
    rows = await db
      .select({
        id: messagesTable.id,
        senderId: messagesTable.senderId,
        receiverId: messagesTable.receiverId,
        content: messagesTable.content,
        createdAt: messagesTable.createdAt,
      })
      .from(messagesTable)
      .where(
        or(
          and(eq(messagesTable.senderId, userId), eq(messagesTable.receiverId, otherId)),
          and(eq(messagesTable.senderId, otherId), eq(messagesTable.receiverId, userId))
        )
      )
      .orderBy(messagesTable.createdAt);
  } else {
    const conditions: SQL[] = [
      or(eq(messagesTable.senderId, userId), eq(messagesTable.receiverId, userId))!,
    ];
    if (search) conditions.push(ilike(messagesTable.content, `%${search}%`));
    rows = await db
      .select()
      .from(messagesTable)
      .where(and(...conditions))
      .orderBy(messagesTable.createdAt);
  }

  const users = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable);
  const userMap = new Map(users.map(u => [u.id, u.name]));

  const enriched = rows.map(m => ({
    ...m,
    senderName: userMap.get(m.senderId) ?? null,
    receiverName: userMap.get(m.receiverId) ?? null,
  }));

  res.json(enriched);
});

router.post("/messages", requireAuth, async (req, res): Promise<void> => {
  const { userId } = (req as Request & { user: JwtPayload }).user;
  const { receiverId, content } = req.body;
  if (!receiverId || content == null) {
    res.status(400).json({ error: "receiverId and content required" });
    return;
  }
  const [message] = await db
    .insert(messagesTable)
    .values({ senderId: userId, receiverId: parseInt(receiverId), content })
    .returning();

  const users = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable);
  const userMap = new Map(users.map(u => [u.id, u.name]));

  res.status(201).json({
    ...message,
    senderName: userMap.get(message.senderId) ?? null,
    receiverName: userMap.get(message.receiverId) ?? null,
  });
});

router.post("/messages/summarize", requireAuth, async (req, res): Promise<void> => {
  const { userId } = (req as Request & { user: JwtPayload }).user;
  const { withUserId } = req.body;
  if (!withUserId) {
    res.status(400).json({ error: "withUserId required" });
    return;
  }
  const otherId = parseInt(withUserId);
  const rows = await db
    .select()
    .from(messagesTable)
    .where(
      or(
        and(eq(messagesTable.senderId, userId), eq(messagesTable.receiverId, otherId)),
        and(eq(messagesTable.senderId, otherId), eq(messagesTable.receiverId, userId))
      )
    )
    .orderBy(messagesTable.createdAt);

  const users = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable);
  const userMap = new Map(users.map(u => [u.id, u.name]));

  const enriched = rows.map(m => ({
    senderName: userMap.get(m.senderId) ?? "Unknown",
    content: m.content,
    createdAt: m.createdAt.toISOString(),
  }));

  const summary = await summarizeConversation(enriched);
  res.json({ summary });
});

export default router;
