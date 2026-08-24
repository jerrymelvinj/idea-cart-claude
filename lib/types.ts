export type ContentType =
  | "Idea"
  | "Project"
  | "Task"
  | "Observation"
  | "Question"
  | "Research"
  | "Reference"
  | "Learning"
  | "Inspiration"
  | "Draft"
  | "Personal Note"
  | "Problem"
  | "Solution"
  | "Experiment";

export type IdeaStatus =
  | "Raw"
  | "Exploring"
  | "Developing"
  | "Ready"
  | "Completed"
  | "Archived";

export interface Idea {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  content_type: ContentType | string | null;
  category: string | null;
  topics: string[];
  tags: string[];
  status: IdeaStatus | string | null;
  confidence: number | null;
  ai_processed: boolean;
  created_at: string;
  updated_at: string;
}

export interface IdeaRow {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  content_type: string | null;
  category: string | null;
  topics: string | null; // JSON
  tags: string | null; // JSON
  status: string | null;
  confidence: number | null;
  embedding: string | null; // JSON
  ai_processed: number;
  created_at: string;
  updated_at: string;
}

export function rowToIdea(row: IdeaRow): Idea {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    summary: row.summary,
    content_type: row.content_type,
    category: row.category,
    topics: row.topics ? JSON.parse(row.topics) : [],
    tags: row.tags ? JSON.parse(row.tags) : [],
    status: row.status,
    confidence: row.confidence,
    ai_processed: !!row.ai_processed,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export interface AiMetadata {
  title: string;
  summary: string;
  content_type: ContentType | string;
  category: string;
  topics: string[];
  tags: string[];
  status: IdeaStatus | string;
  confidence: number;
}

export interface RelatedIdea {
  idea: Idea;
  similarity: number;
}
