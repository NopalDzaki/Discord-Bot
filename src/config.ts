import * as dotenv from 'dotenv';

dotenv.config();

export interface Config {
  DISCORD_TOKEN: string;
  DISCORD_CLIENT_ID: string;
  DISCORD_CHANNEL_ID: string;
  PORT: number;
  MAX_FILE_SIZE: number;
  MIME_WHITELIST: string[];
  JWT_SECRET?: string;
  FILE_REGISTRY_ENABLED: boolean;
}

const DEFAULT_MIME_WHITELIST: string[] = [
  // Images
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/tiff',
  'image/bmp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  // Video
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'video/mpeg',
  'video/ogg',
  // Audio
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'audio/aac',
  'audio/flac',
  'audio/x-flac',
  'audio/mp4',
  'audio/x-m4a',
  // Documents
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Archives
  'application/zip',
  'application/x-zip-compressed',
  'application/x-7z-compressed',
  'application/x-rar-compressed',
  'application/x-tar',
  'application/gzip',
];

function loadConfig(): Config {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.DISCORD_CLIENT_ID ?? '';
  const channelId = process.env.DISCORD_CHANNEL_ID ?? '';

  if (!token) {
    throw new Error('Missing required environment variable: DISCORD_TOKEN');
  }

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
  const maxFileSize = process.env.MAX_FILE_SIZE
    ? parseInt(process.env.MAX_FILE_SIZE, 10)
    : 10 * 1024 * 1024;

  const mimeWhitelist = process.env.MIME_WHITELIST
    ? process.env.MIME_WHITELIST.split(',').map((m) => m.trim())
    : DEFAULT_MIME_WHITELIST;

  const jwtSecret = process.env.JWT_SECRET || undefined;

  const fileRegistryEnabled =
    process.env.FILE_REGISTRY_ENABLED === 'true';

  return {
    DISCORD_TOKEN: token,
    DISCORD_CLIENT_ID: clientId,
    DISCORD_CHANNEL_ID: channelId,
    PORT: port,
    MAX_FILE_SIZE: maxFileSize,
    MIME_WHITELIST: mimeWhitelist,
    JWT_SECRET: jwtSecret,
    FILE_REGISTRY_ENABLED: fileRegistryEnabled,
  };
}

export const config: Config = loadConfig();
