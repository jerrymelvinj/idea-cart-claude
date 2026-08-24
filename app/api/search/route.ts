import { NextRequest, NextResponse } from "next/server";
import { listIdeas, semanticSearch, similarityThreshold } from "@/lib/repository";
import type { Idea } from "@/lib/types";

export interface SearchResultItem {
  idea: Idea;
  matchType: "keyword" | "semantic" | "both";
  similarity: number | null;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const mode = (searchParams.get("mode") as "keyword" | "semantic" | "both") || "both";

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const results = new Map<string, SearchResultItem>();

  if (mode === "keyword" || mode === "both") {
    const keywordMatches = await listIdeas({ q });
    for (const idea of keywordMatches) {
      results.set(idea.id, { idea, matchType: "keyword", similarity: null });
    }
  }

  if (mode === "semantic" || mode === "both") {
    const semanticMatches = await semanticSearch(q, 20);
    const minSimilarity = similarityThreshold(0.2, 0.05);
    for (const { idea, similarity } of semanticMatches) {
      if (similarity < minSimilarity) continue; // filter out near-zero noise
      const existing = results.get(idea.id);
      if (existing) {
        existing.matchType = "both";
        existing.similarity = similarity;
      } else {
        results.set(idea.id, { idea, matchType: "semantic", similarity });
      }
    }
  }

  const sorted = Array.from(results.values()).sort((a, b) => {
    // Ideas matched both ways rank highest, then by similarity, then recency.
    if (a.matchType === "both" && b.matchType !== "both") return -1;
    if (b.matchType === "both" && a.matchType !== "both") return 1;
    const simA = a.similarity ?? 0;
    const simB = b.similarity ?? 0;
    if (simA !== simB) return simB - simA;
    return b.idea.created_at.localeCompare(a.idea.created_at);
  });

  return NextResponse.json({ results: sorted });
}
