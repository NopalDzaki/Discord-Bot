import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { rateLimiter } from '../middleware/rateLimiter';
import { authMiddleware } from '../middleware/auth';
import { upload, uploadErrorHandler } from '../middleware/upload';
import { uploadToDiscord, client } from '../bot/client';
import { config } from '../config';
import { insert, FileRecord } from '../database/fileRepository';

const router = Router();

router.post(
  '/',
  rateLimiter,
  authMiddleware,
  upload,
  uploadErrorHandler,
  async (req: Request, res: Response): Promise<void> => {
    const ip = req.ip ?? 'unknown';

    if (!req.file) {
      console.log(`[upload] attempt ip=${ip} outcome=no_file`);
      res.status(400).json({ success: false, error: 'No file provided' });
      return;
    }

    const { originalname, size, mimetype } = req.file;

    try {
      const channelId =
        process.env.DISCORD_CHANNEL_ID ?? config.DISCORD_CHANNEL_ID;
      const result = await uploadToDiscord(client, channelId, req.file);

      if (result.success) {
        console.log(
          `[upload] ip=${ip} filename=${originalname} size=${size} mime=${mimetype} outcome=success`
        );

        // Save metadata to database
        if (config.FILE_REGISTRY_ENABLED) {
          const record: FileRecord = {
            id: uuidv4(),
            channel_id: result.channelId,
            message_id: result.messageId,
            attachment_id: result.attachmentId,
            filename: originalname,
            discord_url: result.url,
            size,
            mime_type: mimetype,
            uploader_id: req.ip ?? undefined,
            uploaded_at: new Date().toISOString(),
          };
          insert(record);
        }

        res.status(200).json({
          success: true,
          url: result.url,
          filename: originalname,
          size,
        });
      } else {
        const error =
          result.reason === 'rate_limit_exceeded'
            ? 'Discord rate limit exceeded after retries'
            : 'Failed to upload to Discord';

        console.log(
          `[upload] ip=${ip} filename=${originalname} size=${size} mime=${mimetype} outcome=${result.reason}`
        );
        res.status(502).json({ success: false, error });
      }
    } catch (err) {
      console.error(
        `[upload] unhandled error ip=${ip} filename=${originalname} size=${size} mime=${mimetype}`,
        err
      );
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }
);

export default router;
