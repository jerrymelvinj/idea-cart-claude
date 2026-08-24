import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DATA_DIR = path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, "ideavault.db");

// Reuse a single connection across hot reloads in dev.
declare global {
  var __ideavaultDb: Database.Database | undefined;
}

function createConnection(): Database.Database {
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS ideas (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      summary TEXT,
      content_type TEXT,
      category TEXT,
      topics TEXT,        -- JSON array
      tags TEXT,           -- JSON array
      status TEXT,
      confidence REAL,
      embedding TEXT,      -- JSON array of floats
      ai_processed INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ideas_content_type ON ideas(content_type);
    CREATE INDEX IF NOT EXISTS idx_ideas_category ON ideas(category);
    CREATE INDEX IF NOT EXISTS idx_ideas_status ON ideas(status);
    CREATE INDEX IF NOT EXISTS idx_ideas_created_at ON ideas(created_at);

    CREATE TABLE IF NOT EXISTS idea_relations (
      id TEXT PRIMARY KEY,
      idea_id TEXT NOT NULL,
      related_idea_id TEXT NOT NULL,
      similarity REAL NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE,
      FOREIGN KEY (related_idea_id) REFERENCES ideas(id) ON DELETE CASCADE
    );
  `);
  return db;
}

export function getDb(): Database.Database {
  if (!global.__ideavaultDb) {
    global.__ideavaultDb = createConnection();
  }
  return global.__ideavaultDb;
}
