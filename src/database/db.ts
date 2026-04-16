import Database, { Database as DatabaseType } from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DATA_DIR = path.resolve(process.cwd(), 'data');

// Ensure the data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'files.db');

const db: DatabaseType = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

// Create the files table if it doesn't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS files (
    id            TEXT PRIMARY KEY,
    channel_id    TEXT NOT NULL,
    message_id    TEXT NOT NULL,
    attachment_id TEXT NOT NULL,
    filename      TEXT NOT NULL,
    discord_url   TEXT NOT NULL,
    size          INTEGER NOT NULL,
    mime_type     TEXT NOT NULL,
    uploader_id   TEXT,
    uploaded_at   TEXT NOT NULL
  );
`);

// Create index for faster filename search
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_files_filename ON files(filename);
`);

// Create index for upload date ordering
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_files_uploaded_at ON files(uploaded_at);
`);

console.log(`[Database] SQLite initialized at ${DB_PATH}`);

export default db;
