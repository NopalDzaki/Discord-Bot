import db from './db';

export interface FileRecord {
  id: string;
  channel_id: string;
  message_id: string;
  attachment_id: string;
  filename: string;
  discord_url: string;
  size: number;
  mime_type: string;
  uploader_id?: string;
  uploaded_at: string; // ISO 8601
}

// Prepared statements for performance
const insertStmt = db.prepare(`
  INSERT INTO files (id, channel_id, message_id, attachment_id, filename, discord_url, size, mime_type, uploader_id, uploaded_at)
  VALUES (@id, @channel_id, @message_id, @attachment_id, @filename, @discord_url, @size, @mime_type, @uploader_id, @uploaded_at)
`);

const listStmt = db.prepare(`
  SELECT * FROM files ORDER BY uploaded_at DESC
`);

const findByIdStmt = db.prepare(`
  SELECT * FROM files WHERE id = ?
`);

const searchStmt = db.prepare(`
  SELECT * FROM files WHERE filename LIKE ? ORDER BY uploaded_at DESC
`);

const deleteStmt = db.prepare(`
  DELETE FROM files WHERE id = ?
`);

const countStmt = db.prepare(`
  SELECT COUNT(*) as total FROM files
`);

/**
 * Insert a new file record into the database.
 */
export function insert(record: FileRecord): void {
  insertStmt.run({
    id: record.id,
    channel_id: record.channel_id,
    message_id: record.message_id,
    attachment_id: record.attachment_id,
    filename: record.filename,
    discord_url: record.discord_url,
    size: record.size,
    mime_type: record.mime_type,
    uploader_id: record.uploader_id ?? null,
    uploaded_at: record.uploaded_at,
  });
}

/**
 * List all file records, ordered by uploaded_at DESC.
 */
export function findAll(): FileRecord[] {
  return listStmt.all() as FileRecord[];
}

/**
 * Find a single file record by its ID.
 */
export function findById(id: string): FileRecord | undefined {
  return findByIdStmt.get(id) as FileRecord | undefined;
}

/**
 * Search files by filename (case-insensitive partial match).
 */
export function search(query: string): FileRecord[] {
  return searchStmt.all(`%${query}%`) as FileRecord[];
}

/**
 * Delete a file record by its ID. Returns true if a row was deleted.
 */
export function deleteById(id: string): boolean {
  const result = deleteStmt.run(id);
  return result.changes > 0;
}

/**
 * Get the total number of stored file records.
 */
export function count(): number {
  const row = countStmt.get() as { total: number };
  return row.total;
}
