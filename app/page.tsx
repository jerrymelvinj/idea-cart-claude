"use client";

import { useState } from "react";
import Link from "next/link";
import type { Idea } from "@/lib/types";
import { StatusBadge, TypeBadge, TagPill } from "@/components/ui";

export default function CapturePage() {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<Idea | null>(null);

  async function handleSave() {
    const trimmed = content.trim();
    if (!trimmed) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to save idea");
      }
      const { idea } = (await res.json()) as { idea: Idea };
      setLastSaved(idea);
      setContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleSave();
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold text-neutral-900">What&apos;s on your mind?</h1>
        <p className="text-neutral-500 mt-1 text-sm">
          Write anything — an idea, a question, an observation. IdeaVault organizes it for you.
        </p>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm">
        <textarea
          autoFocus
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What if there was a tool that could analyze any website and automatically recreate the design in Figma?"
          rows={6}
          className="w-full resize-none border-0 focus:ring-0 focus:outline-none text-neutral-900 placeholder:text-neutral-400"
        />
        <div className="flex items-center justify-between mt-2">
          <span className="text-xs text-neutral-400">⌘/Ctrl + Enter to save</span>
          <button
            onClick={handleSave}
            disabled={saving || !content.trim()}
            className="bg-neutral-900 text-white text-sm font-medium px-4 py-2 rounded-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-neutral-800 transition-colors"
          >
            {saving ? "Thinking…" : "Save"}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-600 mt-3 text-center">{error}</p>
      )}

      {lastSaved && (
        <div className="mt-6 bg-white border border-neutral-200 rounded-xl p-4 animate-in">
          <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-2">
            Saved &amp; organized
          </p>
          <Link href={`/ideas/${lastSaved.id}`} className="block group">
            <h3 className="font-medium text-neutral-900 group-hover:underline">
              {lastSaved.title}
            </h3>
            {lastSaved.summary && (
              <p className="text-sm text-neutral-500 mt-1">{lastSaved.summary}</p>
            )}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            <TypeBadge type={lastSaved.content_type} />
            <StatusBadge status={lastSaved.status} />
            {lastSaved.category && (
              <span className="text-xs text-neutral-400">{lastSaved.category}</span>
            )}
          </div>
          {lastSaved.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {lastSaved.tags.map((tag) => (
                <TagPill key={tag} tag={tag} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="text-center mt-6">
        <Link href="/library" className="text-sm text-neutral-500 hover:text-neutral-900 hover:underline">
          View your library →
        </Link>
      </div>
    </div>
  );
}
