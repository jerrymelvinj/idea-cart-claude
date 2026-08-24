import { createClient, type Client } from "@libsql/client";

// Reuse a single connection across hot reloads in dev / across invocations
// on the same serverless instance.
declare global {
  var __ideavaultDb: Client | undefined;
  var __ideavaultDbInit: Promise<void> | undefined;
}

function createConnection(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL is not set. Create a Turso database (turso.tech) and set " +
        "TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your environment."
    );
  }

  return createClient({ url, authToken });
}

async function migrate(db: Client): Promise<void> {
  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS ideas (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_ideas_content_type ON ideas(content_type)`,
      `CREATE INDEX IF NOT EXISTS idx_ideas_category ON ideas(category)`,
      `CREATE INDEX IF NOT EXISTS idx_ideas_status ON ideas(status)`,
      `CREATE INDEX IF NOT EXISTS idx_ideas_created_at ON ideas(created_at)`,
      `CREATE TABLE IF NOT EXISTS idea_relations (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL,
        related_idea_id TEXT NOT NULL,
        similarity REAL NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (idea_id) REFERENCES ideas(id) ON DELETE CASCADE,
        FOREIGN KEY (related_idea_id) REFERENCES ideas(id) ON DELETE CASCADE
      )`,
    ],
    "write"
  );
}

/** Get the shared libSQL client, running the one-time schema migration first. */
export async function getDb(): Promise<Client> {
  if (!global.__ideavaultDb) {
    global.__ideavaultDb = createConnection();
  }
  if (!global.__ideavaultDbInit) {
    global.__ideavaultDbInit = migrate(global.__ideavaultDb);
  }
  await global.__ideavaultDbInit;
  return global.__ideavaultDb;
}
