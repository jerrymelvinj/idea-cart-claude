import { NextRequest, NextResponse } from "next/server";
import { deleteIdea, getIdeaById, updateIdea } from "@/lib/repository";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/ideas/[id]">
) {
  const { id } = await ctx.params;
  const idea = await getIdeaById(id);
  if (!idea) {
    return NextResponse.json({ error: "Idea not found" }, { status: 404 });
  }
  return NextResponse.json({ idea });
}

export async function PUT(
  request: NextRequest,
  ctx: RouteContext<"/api/ideas/[id]">
) {
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const idea = await updateIdea(id, body as Record<string, unknown>);
  if (!idea) {
    return NextResponse.json({ error: "Idea not found" }, { status: 404 });
  }
  return NextResponse.json({ idea });
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/ideas/[id]">
) {
  const { id } = await ctx.params;
  const ok = await deleteIdea(id);
  if (!ok) {
    return NextResponse.json({ error: "Idea not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
