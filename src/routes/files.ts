import { Router, Request, Response } from 'express';
import { client } from '../bot/client';
import { config } from '../config';
import { findAll, findById, deleteById, search } from '../database/fileRepository';
import { TextChannel } from 'discord.js';

const router = Router();

// ── GET /files — list all files ────────────────────────────────────────

router.get('/', (_req: Request, res: Response) => {
  const files = findAll();
  res.status(200).json(files);
});

// ── GET /files/search?q=<query> — search by filename ───────────────────

router.get('/search', (req: Request, res: Response) => {
  const query = (req.query['q'] as string) ?? '';

  if (!query.trim()) {
    res.status(400).json({ success: false, error: 'Query parameter "q" is required' });
    return;
  }

  const results = search(query.trim());
  res.status(200).json(results);
});

// ── DELETE /files/:id — delete from Discord + database ─────────────────

router.delete('/:id', async (req: Request, res: Response) => {
  const id = req.params['id'] as string;
  const record = findById(id);

  if (!record) {
    res.status(404).json({ success: false, error: 'File not found' });
    return;
  }

  // Try to delete the Discord message
  try {
    const channel = await client.channels.fetch(
      record.channel_id || config.DISCORD_CHANNEL_ID
    );
    if (channel && channel instanceof TextChannel) {
      const message = await channel.messages.fetch(record.message_id);
      await message.delete();
    }
  } catch (err) {
    console.warn(`[files] Could not delete Discord message ${record.message_id}:`, err);
    // Continue with database deletion even if Discord deletion fails
  }

  deleteById(id);
  res.status(200).json({ success: true });
});

export default router;
