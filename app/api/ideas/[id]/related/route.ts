import { NextRequest, NextResponse } from "next/server";
import { getIdeaById, getRelatedIdeas } from "@/lib/repository";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/ideas/[id]/related">
) {
  const { id } = await ctx.params;
  const idea = await getIdeaById(id);
  if (!idea) {
    return NextResponse.json({ error: "Idea not found" }, { status: 404 });
  }
  const related = await getRelatedIdeas(id);
  return NextResponse.json({ related });
}
