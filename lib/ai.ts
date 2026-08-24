import { GoogleGenerativeAI } from "@google/generative-ai";
import type { AiMetadata } from "./types";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004";

const CONTENT_TYPES = [
  "Idea", "Project", "Task", "Observation", "Question", "Research",
  "Reference", "Learning", "Inspiration", "Draft", "Personal Note",
  "Problem", "Solution", "Experiment",
];

const STATUSES = ["Raw", "Exploring", "Developing", "Ready", "Completed", "Archived"];

let client: GoogleGenerativeAI | null = null;
function getClient(): GoogleGenerativeAI | null {
  if (!GEMINI_API_KEY) return null;
  if (!client) client = new GoogleGenerativeAI(GEMINI_API_KEY);
  return client;
}

export function isAiConfigured(): boolean {
  return !!GEMINI_API_KEY;
}

const METADATA_PROMPT = `You are the content-understanding engine for IdeaVault, a personal idea and knowledge management app.
Given a raw note the user wrote, analyze it and return ONLY a JSON object (no markdown fences, no commentary) with this exact shape:

{
  "title": string,            // short descriptive title, generated if the note has none, <= 10 words
  "summary": string,          // 1-3 sentence summary of the note
  "content_type": string,     // one of: ${CONTENT_TYPES.join(", ")}
  "category": string,         // a short human-readable category, e.g. "Product Idea", "Design Tools", "Business"
  "topics": string[],         // 2-6 concise topic keywords/phrases
  "tags": string[],           // 3-6 hashtag-style tags WITHOUT the # symbol, derived from topics/content
  "status": string,           // one of: ${STATUSES.join(", ")} (new notes are usually "Raw" or "Exploring")
  "confidence": number        // 0-1 confidence in this classification
}

Note content:
"""
{{CONTENT}}
"""`;

/**
 * Deterministic, dependency-free fallback used when no GEMINI_API_KEY is configured,
 * so the app remains fully usable for local development/demo without a key.
 */
function fallbackMetadata(content: string): AiMetadata {
  const trimmed = content.trim();
  const firstSentence = trimmed.split(/(?<=[.?!])\s/)[0] || trimmed;
  const title =
    firstSentence.length > 70 ? firstSentence.slice(0, 67).trimEnd() + "…" : firstSentence || "Untitled idea";

  const summary =
    trimmed.length > 220 ? trimmed.slice(0, 217).trimEnd() + "…" : trimmed;

  const isQuestion = /\?\s*$/.test(trimmed);
  const contentType = isQuestion ? "Question" : "Idea";

  const stopwords = new Set([
    "the", "and", "for", "that", "this", "with", "from", "have", "what",
    "could", "would", "should", "into", "your", "about", "when", "where",
    "which", "there", "their", "they", "them", "will", "just", "like",
    "some", "than", "then", "also", "such", "very", "more", "most",
    "does", "doing", "been", "being", "over", "under", "each", "make",
    "makes", "made", "maybe", "want", "wants", "need", "needs",
  ]);
  const words = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 4 && !stopwords.has(w));

  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  const topics = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w[0].toUpperCase() + w.slice(1));

  const tags = topics.slice(0, 5).map((t) => t.replace(/\s+/g, ""));
  if (tags.length === 0) tags.push(contentType);

  return {
    title,
    summary,
    content_type: contentType,
    category: "Uncategorized",
    topics: topics.length ? topics : ["General"],
    tags,
    status: "Raw",
    confidence: 0.3, // deliberately low — signals this came from the offline fallback, not real AI
  };
}

export async function generateMetadata(content: string): Promise<AiMetadata> {
  const genAI = getClient();
  if (!genAI) {
    return fallbackMetadata(content);
  }

  try {
    const model = genAI.getGenerativeModel({ model: TEXT_MODEL });
    const prompt = METADATA_PROMPT.replace("{{CONTENT}}", content);
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const jsonText = extractJson(text);
    const parsed = JSON.parse(jsonText);

    return {
      title: String(parsed.title || "").slice(0, 200) || fallbackMetadata(content).title,
      summary: String(parsed.summary || ""),
      content_type: String(parsed.content_type || "Idea"),
      category: String(parsed.category || "Uncategorized"),
      topics: Array.isArray(parsed.topics) ? parsed.topics.map(String).slice(0, 8) : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags.map(String).slice(0, 8) : [],
      status: String(parsed.status || "Raw"),
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.6,
    };
  } catch (err) {
    console.error("[ai] Gemini metadata generation failed, using fallback:", err);
    return fallbackMetadata(content);
  }
}

function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    return text.slice(start, end + 1);
  }
  return text;
}

const EMBEDDING_DIM = 256;

/**
 * Deterministic hashed bag-of-words pseudo-embedding, used as a fallback when no
 * GEMINI_API_KEY is configured. Not semantically meaningful in the way a real
 * embedding model is, but gives similar/overlapping-vocabulary notes a nonzero
 * similarity score so "related ideas" still functions offline.
 */
function fallbackEmbedding(text: string): number[] {
  const vec = new Array(EMBEDDING_DIM).fill(0);
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const w of words) {
    const h = hashString(w);
    const idx = h % EMBEDDING_DIM;
    vec[idx] += 1;
  }
  return normalize(vec);
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function normalize(vec: number[]): number[] {
  const mag = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (mag === 0) return vec;
  return vec.map((v) => v / mag);
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const genAI = getClient();
  if (!genAI) {
    return fallbackEmbedding(text);
  }

  try {
    const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
    const result = await model.embedContent(text.slice(0, 8000));
    return result.embedding.values;
  } catch (err) {
    console.error("[ai] Gemini embedding failed, using fallback:", err);
    return fallbackEmbedding(text);
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}
