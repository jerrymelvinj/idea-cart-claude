import { randomUUID } from "crypto";
import { getDb } from "./db";
import { generateMetadata, generateEmbedding, cosineSimilarity, isAiConfigured } from "./ai";
import { rowToIdea, type Idea, type IdeaRow, type RelatedIdea } from "./types";

// The bundled offline fallback embedding (used when no GEMINI_API_KEY is set) is a
// crude hashed bag-of-words vector diluted across the whole note, so its cosine
// similarities run much lower than a real embedding model's. Use a lower bar in
// that mode so "related ideas" and semantic search still surface useful overlap.
export function similarityThreshold(strict: number, lenient: number): number {
  return isAiConfigured() ? strict : lenient;
}

export interface CreateIdeaInput {
  content: string;
  title?: string; // optional user-provided title; AI is used if omitted
}

export async function createIdea(input: CreateIdeaInput): Promise<Idea> {
  const db = await getDb();
  const now = new Date().toISOString();
  const id = randomUUID();

  const [metadata, embedding] = await Promise.all([
    generateMetadata(input.content),
    generateEmbedding(input.content),
  ]);

  const title = input.title?.trim() || metadata.title;

  await db.execute({
    sql: `INSERT INTO ideas (
      id, title, content, summary, content_type, category, topics, tags,
      status, confidence, embedding, ai_processed, created_at, updated_at
    ) VALUES (:id, :title, :content, :summary, :content_type, :category, :topics, :tags,
      :status, :confidence, :embedding, :ai_processed, :created_at, :updated_at)`,
    args: {
      id,
      title,
      content: input.content,
      summary: metadata.summary,
      content_type: metadata.content_type,
      category: metadata.category,
      topics: JSON.stringify(metadata.topics),
      tags: JSON.stringify(metadata.tags),
      status: metadata.status,
      confidence: metadata.confidence,
      embedding: JSON.stringify(embedding),
      ai_processed: 1,
      created_at: now,
      updated_at: now,
    },
  });

  await recomputeRelations(id);

  return (await getIdeaById(id)) as Idea;
}

export interface UpdateIdeaInput {
  title?: string;
  content?: string;
  summary?: string;
  content_type?: string;
  category?: string;
  topics?: string[];
  tags?: string[];
  status?: string;
}

export async function updateIdea(id: string, input: UpdateIdeaInput): Promise<Idea | null> {
  const db = await getDb();
  const existing = await getIdeaById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const contentChanged = input.content !== undefined && input.content !== existing.content;

  const next = {
    title: input.title ?? existing.title,
    content: input.content ?? existing.content,
    summary: input.summary ?? existing.summary,
    content_type: input.content_type ?? existing.content_type,
    category: input.category ?? existing.category,
    topics: input.topics ?? existing.topics,
    tags: input.tags ?? existing.tags,
    status: input.status ?? existing.status,
  };

  let embeddingJson: string | null = null;
  if (contentChanged) {
    const embedding = await generateEmbedding(next.content);
    embeddingJson = JSON.stringify(embedding);
  }

  await db.execute({
    sql: `UPDATE ideas SET
      title = :title, content = :content, summary = :summary, content_type = :content_type,
      category = :category, topics = :topics, tags = :tags, status = :status,
      ${contentChanged ? "embedding = :embedding," : ""}
      updated_at = :updated_at
     WHERE id = :id`,
    args: {
      id,
      title: next.title,
      content: next.content,
      summary: next.summary,
      content_type: next.content_type,
      category: next.category,
      topics: JSON.stringify(next.topics),
      tags: JSON.stringify(next.tags),
      status: next.status,
      ...(contentChanged ? { embedding: embeddingJson } : {}),
      updated_at: now,
    },
  });

  if (contentChanged) {
    await recomputeRelations(id);
  }

  return getIdeaById(id);
}

export async function deleteIdea(id: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.execute({ sql: `DELETE FROM ideas WHERE id = ?`, args: [id] });
  await db.execute({
    sql: `DELETE FROM idea_relations WHERE idea_id = ? OR related_idea_id = ?`,
    args: [id, id],
  });
  return result.rowsAffected > 0;
}

export async function getIdeaById(id: string): Promise<Idea | null> {
  const db = await getDb();
  const result = await db.execute({ sql: `SELECT * FROM ideas WHERE id = ?`, args: [id] });
  const row = result.rows[0] as unknown as IdeaRow | undefined;
  return row ? rowToIdea(row) : null;
}

export interface ListIdeasParams {
  contentType?: string;
  category?: string;
  status?: string;
  tag?: string;
  sortBy?: "created_at" | "updated_at" | "title";
  sortDir?: "asc" | "desc";
  q?: string; // simple keyword filter on title/content/summary
}

const SORT_COLUMNS = new Set(["created_at", "updated_at", "title"]);

export async function listIdeas(params: ListIdeasParams = {}): Promise<Idea[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const args: Record<string, string> = {};

  if (params.contentType) {
    clauses.push("content_type = :contentType");
    args.contentType = params.contentType;
  }
  if (params.category) {
    clauses.push("category = :category");
    args.category = params.category;
  }
  if (params.status) {
    clauses.push("status = :status");
    args.status = params.status;
  }
  if (params.tag) {
    clauses.push("tags LIKE :tag");
    args.tag = `%"${params.tag}"%`;
  }
  if (params.q) {
    clauses.push("(title LIKE :q OR content LIKE :q OR summary LIKE :q)");
    args.q = `%${params.q}%`;
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const sortBy = params.sortBy && SORT_COLUMNS.has(params.sortBy) ? params.sortBy : "created_at";
  const sortDir = params.sortDir === "asc" ? "ASC" : "DESC";

  const result = await db.execute({
    sql: `SELECT * FROM ideas ${where} ORDER BY ${sortBy} ${sortDir}`,
    args,
  });

  return (result.rows as unknown as IdeaRow[]).map(rowToIdea);
}

/** Recompute and persist the top related ideas for a given idea against all others. */
export async function recomputeRelations(ideaId: string, topN = 5): Promise<void> {
  const db = await getDb();
  const targetResult = await db.execute({
    sql: `SELECT id, embedding FROM ideas WHERE id = ?`,
    args: [ideaId],
  });
  const target = targetResult.rows[0] as unknown as { id: string; embedding: string | null } | undefined;
  if (!target || !target.embedding) return;

  const targetEmbedding = JSON.parse(target.embedding) as number[];
  const othersResult = await db.execute({
    sql: `SELECT id, embedding FROM ideas WHERE id != ? AND embedding IS NOT NULL`,
    args: [ideaId],
  });
  const others = othersResult.rows as unknown as { id: string; embedding: string }[];

  const threshold = similarityThreshold(0.35, 0.08);
  const scored = others
    .map((o) => ({
      id: o.id,
      similarity: cosineSimilarity(targetEmbedding, JSON.parse(o.embedding)),
    }))
    .filter((s) => s.similarity > threshold) // only keep meaningfully related ideas
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topN);

  const now = new Date().toISOString();
  await db.batch(
    [
      { sql: `DELETE FROM idea_relations WHERE idea_id = ?`, args: [ideaId] },
      ...scored.map((s) => ({
        sql: `INSERT INTO idea_relations (id, idea_id, related_idea_id, similarity, created_at)
              VALUES (:id, :idea_id, :related_idea_id, :similarity, :created_at)`,
        args: {
          id: randomUUID(),
          idea_id: ideaId,
          related_idea_id: s.id,
          similarity: s.similarity,
          created_at: now,
        },
      })),
    ],
    "write"
  );
}

export async function getRelatedIdeas(ideaId: string, limit = 5): Promise<RelatedIdea[]> {
  const db = await getDb();
  // Relations are stored one-directionally (computed from the newer idea's
  // perspective), so read both directions and merge — an older idea should
  // still show a newly captured idea that turned out to be related to it.
  const result = await db.execute({
    sql: `SELECT i.*, r.similarity as rel_similarity
       FROM idea_relations r
       JOIN ideas i ON i.id = (CASE WHEN r.idea_id = :ideaId THEN r.related_idea_id ELSE r.idea_id END)
       WHERE r.idea_id = :ideaId OR r.related_idea_id = :ideaId
       ORDER BY r.similarity DESC`,
    args: { ideaId },
  });
  const rows = result.rows as unknown as (IdeaRow & { rel_similarity: number })[];

  const seen = new Set<string>();
  const results: RelatedIdea[] = [];
  for (const row of rows) {
    if (seen.has(row.id) || row.id === ideaId) continue;
    seen.add(row.id);
    results.push({ idea: rowToIdea(row), similarity: row.rel_similarity });
    if (results.length >= limit) break;
  }
  return results;
}

export interface SemanticSearchResult {
  idea: Idea;
  similarity: number;
}

export async function semanticSearch(query: string, limit = 20): Promise<SemanticSearchResult[]> {
  const db = await getDb();
  const queryEmbedding = await generateEmbedding(query);
  const result = await db.execute(`SELECT * FROM ideas WHERE embedding IS NOT NULL`);
  const rows = result.rows as unknown as IdeaRow[];

  return rows
    .map((row) => ({
      idea: rowToIdea(row),
      similarity: cosineSimilarity(queryEmbedding, JSON.parse(row.embedding as string)),
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}

export interface DashboardStats {
  total: number;
  newThisWeek: number;
  active: number;
  unfinished: number;
  byCategory: { category: string; count: number }[];
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const db = await getDb();
  const totalResult = await db.execute(`SELECT COUNT(*) as c FROM ideas`);
  const total = Number((totalResult.rows[0] as unknown as { c: number }).c);

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const newThisWeekResult = await db.execute({
    sql: `SELECT COUNT(*) as c FROM ideas WHERE created_at >= ?`,
    args: [weekAgo],
  });
  const newThisWeek = Number((newThisWeekResult.rows[0] as unknown as { c: number }).c);

  const activeResult = await db.execute(
    `SELECT COUNT(*) as c FROM ideas WHERE status IN ('Exploring', 'Developing')`
  );
  const active = Number((activeResult.rows[0] as unknown as { c: number }).c);

  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const unfinishedResult = await db.execute({
    sql: `SELECT COUNT(*) as c FROM ideas WHERE status NOT IN ('Completed', 'Archived') AND updated_at < ?`,
    args: [ninetyDaysAgo],
  });
  const unfinished = Number((unfinishedResult.rows[0] as unknown as { c: number }).c);

  const byCategoryResult = await db.execute(
    `SELECT COALESCE(category, 'Uncategorized') as category, COUNT(*) as count
       FROM ideas GROUP BY category ORDER BY count DESC`
  );
  const byCategory = (
    byCategoryResult.rows as unknown as { category: string; count: number }[]
  ).map((r) => ({ category: r.category, count: Number(r.count) }));

  return { total, newThisWeek, active, unfinished, byCategory };
}

export async function getRediscoverIdeas(limit = 5): Promise<Idea[]> {
  const db = await getDb();
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const result = await db.execute({
    sql: `SELECT * FROM ideas
       WHERE status NOT IN ('Completed', 'Archived') AND updated_at < ?
       ORDER BY updated_at ASC LIMIT ?`,
    args: [ninetyDaysAgo, limit],
  });
  return (result.rows as unknown as IdeaRow[]).map(rowToIdea);
}
