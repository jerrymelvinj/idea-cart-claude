import { NextRequest, NextResponse } from "next/server";
import { createIdea, listIdeas } from "@/lib/repository";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const ideas = await listIdeas({
    contentType: searchParams.get("contentType") || undefined,
    category: searchParams.get("category") || undefined,
    status: searchParams.get("status") || undefined,
    tag: searchParams.get("tag") || undefined,
    q: searchParams.get("q") || undefined,
    sortBy: (searchParams.get("sortBy") as "created_at" | "updated_at" | "title") || undefined,
    sortDir: (searchParams.get("sortDir") as "asc" | "desc") || undefined,
  });

  return NextResponse.json({ ideas });
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { content, title } = (body ?? {}) as { content?: string; title?: string };

  if (!content || !content.trim()) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  try {
    const idea = await createIdea({ content, title });
    return NextResponse.json({ idea }, { status: 201 });
  } catch (err) {
    console.error("[api/ideas] create failed:", err);
    return NextResponse.json({ error: "Failed to create idea" }, { status: 500 });
  }
}
