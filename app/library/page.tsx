"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Idea } from "@/lib/types";
import { IdeaCard, StatusBadge, TypeBadge, formatRelativeDate } from "@/components/ui";

type ViewMode = "list" | "table";
type SortBy = "created_at" | "updated_at" | "title";

const CONTENT_TYPES = [
  "Idea", "Project", "Task", "Observation", "Question", "Research",
  "Reference", "Learning", "Inspiration", "Draft", "Personal Note",
  "Problem", "Solution", "Experiment",
];
const STATUSES = ["Raw", "Exploring", "Developing", "Ready", "Completed", "Archived"];

export default function LibraryPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("list");
  const [contentType, setContentType] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (contentType) params.set("contentType", contentType);
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      if (q) params.set("q", q);
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);

      const res = await fetch(`/api/ideas?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load ideas");
      const data = (await res.json()) as { ideas: Idea[] };
      setIdeas(data.ideas);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [contentType, status, category, q, sortBy, sortDir]);

  useEffect(() => {
    const timeout = setTimeout(load, 200);
    return () => clearTimeout(timeout);
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    ideas.forEach((i) => i.category && set.add(i.category));
    return Array.from(set).sort();
  }, [ideas]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Library</h1>
        <Link
          href="/"
          className="text-sm font-medium bg-neutral-900 text-white px-3 py-1.5 rounded-md hover:bg-neutral-800"
        >
          + Capture
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by keyword…"
          className="border border-neutral-300 rounded-md px-3 py-1.5 text-sm w-56 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
        />
        <select
          value={contentType}
          onChange={(e) => setContentType(e.target.value)}
          className="border border-neutral-300 rounded-md px-2 py-1.5 text-sm bg-white"
        >
          <option value="">All types</option>
          {CONTENT_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="border border-neutral-300 rounded-md px-2 py-1.5 text-sm bg-white"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {categories.length > 0 && (
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border border-neutral-300 rounded-md px-2 py-1.5 text-sm bg-white"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [sb, sd] = e.target.value.split(":") as [SortBy, "asc" | "desc"];
            setSortBy(sb);
            setSortDir(sd);
          }}
          className="border border-neutral-300 rounded-md px-2 py-1.5 text-sm bg-white"
        >
          <option value="created_at:desc">Newest first</option>
          <option value="created_at:asc">Oldest first</option>
          <option value="updated_at:desc">Recently updated</option>
          <option value="title:asc">Title A–Z</option>
        </select>

        <div className="ml-auto flex items-center border border-neutral-300 rounded-md overflow-hidden text-sm">
          <button
            onClick={() => setView("list")}
            className={`px-3 py-1.5 ${view === "list" ? "bg-neutral-900 text-white" : "bg-white text-neutral-600"}`}
          >
            List
          </button>
          <button
            onClick={() => setView("table")}
            className={`px-3 py-1.5 ${view === "table" ? "bg-neutral-900 text-white" : "bg-white text-neutral-600"}`}
          >
            Table
          </button>
        </div>
      </div>

      {loading && <p className="text-sm text-neutral-400">Loading…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && ideas.length === 0 && (
        <div className="text-center py-16 text-neutral-400">
          <p>No ideas here yet.</p>
          <Link href="/" className="text-neutral-900 underline text-sm">
            Capture your first one →
          </Link>
        </div>
      )}

      {!loading && ideas.length > 0 && view === "list" && (
        <div className="grid gap-3">
          {ideas.map((idea) => (
            <Link key={idea.id} href={`/ideas/${idea.id}`}>
              <IdeaCard idea={idea} />
            </Link>
          ))}
        </div>
      )}

      {!loading && ideas.length > 0 && view === "table" && (
        <div className="overflow-x-auto border border-neutral-200 rounded-lg bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-neutral-500">
                <th className="px-3 py-2 font-medium">Title</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Tags</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Created</th>
                <th className="px-3 py-2 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {ideas.map((idea) => (
                <tr
                  key={idea.id}
                  className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50 cursor-pointer"
                >
                  <td className="px-3 py-2">
                    <Link href={`/ideas/${idea.id}`} className="font-medium text-neutral-900 hover:underline">
                      {idea.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2"><TypeBadge type={idea.content_type} /></td>
                  <td className="px-3 py-2 text-neutral-500">{idea.category || "—"}</td>
                  <td className="px-3 py-2 text-neutral-500">{idea.tags.slice(0, 3).join(", ") || "—"}</td>
                  <td className="px-3 py-2"><StatusBadge status={idea.status} /></td>
                  <td className="px-3 py-2 text-neutral-400">{formatRelativeDate(idea.created_at)}</td>
                  <td className="px-3 py-2 text-neutral-400">{formatRelativeDate(idea.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
