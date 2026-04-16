import multer, { FileFilterCallback } from 'multer';
import { Request, Response, NextFunction } from 'express';
import path from 'path';
import { config } from '../config';

// ── Blocked MIME types (executables, scripts) ──────────────────────────

const BLOCKED_MIME_TYPES = new Set([
  'application/x-msdownload',
  'application/x-executable',
  'application/x-sh',
  'application/x-bat',
  'application/x-msdos-program',
]);

// ── Extension → MIME override for formats browsers misreport ───────────

const EXT_MIME_MAP: Record<string, string> = {
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.avif': 'image/avif',
  '.cr2':  'image/x-canon-cr2',
  '.cr3':  'image/x-canon-cr3',
  '.nef':  'image/x-nikon-nef',
  '.arw':  'image/x-sony-arw',
  '.dng':  'image/x-adobe-dng',
  '.raf':  'image/x-fuji-raf',
  '.orf':  'image/x-olympus-orf',
  '.rw2':  'image/x-panasonic-rw2',
  '.pef':  'image/x-pentax-pef',
  '.tiff': 'image/tiff',
  '.tif':  'image/tiff',
  '.bmp':  'image/bmp',
  '.flac': 'audio/flac',
  '.aiff': 'audio/x-aiff',
  '.aif':  'audio/x-aiff',
  '.m4a':  'audio/x-m4a',
  '.mkv':  'video/x-matroska',
  '.avi':  'video/x-msvideo',
  '.mov':  'video/quicktime',
};

// ── Multer config ──────────────────────────────────────────────────────

const storage = multer.memoryStorage();

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const ext = path.extname(file.originalname).toLowerCase();

  // Resolve MIME — use extension override if browser sent octet-stream
  const mime =
    file.mimetype === 'application/octet-stream' && EXT_MIME_MAP[ext]
      ? EXT_MIME_MAP[ext]
      : file.mimetype;

  // Patch the mimetype so downstream code sees the correct value
  file.mimetype = mime;

  if (BLOCKED_MIME_TYPES.has(mime)) {
    return cb(new Error(`MIME_NOT_ALLOWED:${mime}`));
  }

  if (!config.MIME_WHITELIST.includes(mime)) {
    return cb(new Error(`MIME_NOT_ALLOWED:${mime}`));
  }

  cb(null, true);
};

export const upload = multer({
  storage,
  limits: { fileSize: config.MAX_FILE_SIZE },
  fileFilter,
}).single('file');

// ── Error handler for multer errors ────────────────────────────────────

export function uploadErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!err) return next();

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMB = (config.MAX_FILE_SIZE / 1024 / 1024).toFixed(0);
      res.status(413).json({
        success: false,
        error: `File exceeds maximum size of ${maxMB} MB`,
      });
      return;
    }
    res.status(400).json({ success: false, error: err.message });
    return;
  }

  if (err instanceof Error && err.message.startsWith('MIME_NOT_ALLOWED')) {
    const mime = err.message.split(':')[1] ?? 'unknown';
    res.status(415).json({
      success: false,
      error: `File type '${mime}' is not allowed`,
    });
    return;
  }

  next(err);
}
