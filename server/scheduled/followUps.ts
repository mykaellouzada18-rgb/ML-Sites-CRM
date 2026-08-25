import type { Request, Response } from "express";
import * as db from "../db";
import { sdk } from "../_core/sdk";

export async function handleFollowUpSchedule(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });
    const ownerId = await db.getOwnerForReminderSchedule(user.taskUid);
    if (!ownerId) return res.json({ ok: true, skipped: "orphan" });
    const result = await db.scanFollowUps(ownerId);
    return res.json({ ok: true, ...result, taskUid: user.taskUid });
  } catch (error) {
    const details = error instanceof Error ? { error: error.message, stack: error.stack } : { error: String(error) };
    return res.status(500).json({ ...details, context: { url: req.originalUrl }, timestamp: new Date().toISOString() });
  }
}
