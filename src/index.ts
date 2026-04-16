import express from 'express';
import cors from 'cors';
import path from 'path';
import { connect } from './bot/client';
import { config } from './config';
import uploadRouter from './routes/upload';
import filesRouter from './routes/files';

// ── Global error handlers ──────────────────────────────────────────────

process.on('uncaughtException', (err: Error) => {
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      event: 'uncaughtException',
      message: err.message,
      stack: err.stack,
    })
  );
  process.exit(1);
});

process.on('unhandledRejection', (reason: unknown) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      event: 'unhandledRejection',
      message: err.message,
      stack: err.stack,
    })
  );
});

// ── Bootstrap ──────────────────────────────────────────────────────────

async function bootstrap(): Promise<void> {
  // 1. Connect Discord client and wait for ready
  await connect();

  // 2. Create Express app
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Serve the web testing page
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Mount upload route
  app.use('/upload', uploadRouter);

  // Mount file registry routes (when enabled)
  if (config.FILE_REGISTRY_ENABLED) {
    app.use('/files', filesRouter);
  }

  // 3. Start HTTP server
  app.listen(config.PORT, () => {
    console.log(`[Server] Listening on http://localhost:${config.PORT}`);
    console.log(`[Server] File registry: ${config.FILE_REGISTRY_ENABLED ? 'enabled' : 'disabled'}`);
  });
}

bootstrap().catch((err: Error) => {
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      event: 'bootstrap_failure',
      message: err.message,
      stack: err.stack,
    })
  );
  process.exit(1);
});
