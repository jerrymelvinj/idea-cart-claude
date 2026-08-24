"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Idea, RelatedIdea } from "@/lib/types";
import { StatusBadge, TypeBadge, TagPill, ConfidenceHint, formatRelativeDate } from "@/components/ui";

const CONTENT_TYPES = [
  "Idea", "Project", "Task", "Observation", "Question", "Research",
  "Reference", "Learning", "Inspiration", "Draft", "Personal Note",
  "Problem", "Solution", "Experiment",
];
const STATUSES = ["Raw", "Exploring", "Developing", "Ready", "Completed", "Archived"];

export default function IdeaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [idea, setIdea] = useState<Idea | null>(null);
  const [related, setRelated] = useState<RelatedIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    content: "",
    content_type: "",
    category: "",
    status: "",
    tagsInput: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ideaRes, relatedRes] = await Promise.all([
        fetch(`/api/ideas/${id}`),
        fetch(`/api/ideas/${id}/related`),
      ]);
      if (!ideaRes.ok) throw new Error("Idea not found");
      const ideaData = (await ideaRes.json()) as { idea: Idea };
      const relatedData = (await relatedRes.json()) as { related: RelatedIdea[] };
      setIdea(ideaData.idea);
      setRelated(relatedData.related || []);
      setForm({
        title: ideaData.idea.title,
        content: ideaData.idea.content,
        content_type: ideaData.idea.content_type || "",
        category: ideaData.idea.category || "",
        status: ideaData.idea.status || "",
        tagsInput: ideaData.idea.tags.join(", "),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timeout = setTimeout(load, 0);
    return () => clearTimeout(timeout);
  }, [load]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const tags = form.tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch(`/api/ideas/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          content_type: form.content_type,
          category: form.category,
          status: form.status,
          tags,
        }),
      });
      if (!res.ok) throw new Error("Failed to save changes");
      const data = (await res.json()) as { idea: Idea };
      setIdea(data.idea);
      setEditing(false);
      // content may have changed -> relations were recomputed server-side
      const relatedRes = await fetch(`/api/ideas/${id}/related`);
      const relatedData = (await relatedRes.json()) as { related: RelatedIdea[] };
      setRelated(relatedData.related || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this idea? This can't be undone.")) return;
    const res = await fetch(`/api/ideas/${id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/library");
    } else {
      setError("Failed to delete idea");
    }
  }

  if (loading) return <p className="text-sm text-neutral-400">Loading…</p>;
  if (error && !idea) return <p className="text-sm text-red-600">{error}</p>;
  if (!idea) return null;

  return (
    <div className="max-w-3xl mx-auto">
      <Link href="/library" className="text-sm text-neutral-500 hover:underline">
        ← Back to Library
      </Link>

      <div className="mt-4 bg-white border border-neutral-200 rounded-xl p-6">
        {!editing ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-xl font-semibold text-neutral-900">{idea.title}</h1>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => setEditing(true)}
                  className="text-sm px-3 py-1.5 rounded-md border border-neutral-300 hover:bg-neutral-50"
                >
                  Edit
                </button>
                <button
                  onClick={handleDelete}
                  className="text-sm px-3 py-1.5 rounded-md border border-red-200 text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              <TypeBadge type={idea.content_type} />
              <StatusBadge status={idea.status} />
              {idea.category && <span className="text-xs text-neutral-400">{idea.category}</span>}
              <ConfidenceHint confidence={idea.confidence} />
              <span className="text-xs text-neutral-400 ml-auto">
                Created {formatRelativeDate(idea.created_at)} · Updated {formatRelativeDate(idea.updated_at)}
              </span>
            </div>

            {idea.summary && (
              <div className="mt-4 bg-neutral-50 border border-neutral-100 rounded-lg p-3">
                <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-1">Summary</p>
                <p className="text-sm text-neutral-700">{idea.summary}</p>
              </div>
            )}

            <div className="mt-4">
              <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-1">Content</p>
              <p className="text-neutral-800 whitespace-pre-wrap leading-relaxed">{idea.content}</p>
            </div>

            {idea.topics.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-1">Topics</p>
                <div className="flex flex-wrap gap-1.5">
                  {idea.topics.map((topic) => (
                    <span key={topic} className="text-xs bg-neutral-100 text-neutral-600 rounded-md px-2 py-0.5">
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {idea.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {idea.tags.map((tag) => (
                  <TagPill key={tag} tag={tag} />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="grid gap-3">
            <label className="text-sm">
              <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Title</span>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full mt-1 border border-neutral-300 rounded-md px-3 py-2 text-sm"
              />
            </label>
            <label className="text-sm">
              <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Content</span>
              <textarea
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={6}
                className="w-full mt-1 border border-neutral-300 rounded-md px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Type</span>
                <select
                  value={form.content_type}
                  onChange={(e) => setForm({ ...form, content_type: e.target.value })}
                  className="w-full mt-1 border border-neutral-300 rounded-md px-3 py-2 text-sm bg-white"
                >
                  {CONTENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full mt-1 border border-neutral-300 rounded-md px-3 py-2 text-sm bg-white"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="text-sm">
              <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Category</span>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full mt-1 border border-neutral-300 rounded-md px-3 py-2 text-sm"
              />
            </label>
            <label className="text-sm">
              <span className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Tags (comma-separated)</span>
              <input
                value={form.tagsInput}
                onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
                className="w-full mt-1 border border-neutral-300 rounded-md px-3 py-2 text-sm"
              />
            </label>

            <div className="flex gap-2 justify-end mt-1">
              <button
                onClick={() => setEditing(false)}
                className="text-sm px-3 py-1.5 rounded-md border border-neutral-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="text-sm px-3 py-1.5 rounded-md bg-neutral-900 text-white disabled:opacity-40"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}

      <div className="mt-6">
        <h2 className="text-sm font-medium text-neutral-500 uppercase tracking-wide mb-2">
          Related ideas
        </h2>
        {related.length === 0 ? (
          <p className="text-sm text-neutral-400">
            No related ideas found yet. As you capture more, IdeaVault will surface connections here.
          </p>
        ) : (
          <div className="grid gap-2">
            {related.map(({ idea: r, similarity }) => (
              <Link
                key={r.id}
                href={`/ideas/${r.id}`}
                className="flex items-center justify-between border border-neutral-200 rounded-lg px-3 py-2.5 bg-white hover:border-neutral-300"
              >
                <div>
                  <p className="text-sm font-medium text-neutral-900">{r.title}</p>
                  {r.summary && <p className="text-xs text-neutral-500 line-clamp-1">{r.summary}</p>}
                </div>
                <span className="text-xs text-neutral-400 shrink-0 ml-3">
                  {Math.round(similarity * 100)}% match
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
