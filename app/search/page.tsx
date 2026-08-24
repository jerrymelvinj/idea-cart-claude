"use client";

import { useState } from "react";
import Link from "next/link";
import type { Idea } from "@/lib/types";
import { StatusBadge, TypeBadge, TagPill } from "@/components/ui";

type Mode = "both" | "keyword" | "semantic";

interface SearchResultItem {
  idea: Idea;
  matchType: "keyword" | "semantic" | "both";
  similarity: number | null;
}

const EXAMPLES = [
  "ideas about automating design work",
  "anything about AI and UX research",
  "unfinished product ideas",
];

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("both");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runSearch(query: string, searchMode: Mode) {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const params = new URLSearchParams({ q: query, mode: searchMode });
      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) throw new Error("Search failed");
      const data = (await res.json()) as { results: SearchResultItem[] };
      setResults(data.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(q, mode);
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-xl font-semibold text-neutral-900 mb-1">Search</h1>
      <p className="text-sm text-neutral-500 mb-5">
        Search by keyword, or describe what you&apos;re looking for and let semantic search find it.
      </p>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder='e.g. "ideas about automating UX design"'
          className="flex-1 border border-neutral-300 rounded-md px-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400"
        />
        <button
          type="submit"
          disabled={loading || !q.trim()}
          className="bg-neutral-900 text-white text-sm font-medium px-4 py-2 rounded-md disabled:opacity-40"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      <div className="flex items-center gap-1 mt-2 text-xs">
        {(["both", "keyword", "semantic"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              if (q.trim()) runSearch(q, m);
            }}
            className={`px-2.5 py-1 rounded-full capitalize ${
              mode === m ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {!searched && (
        <div className="mt-6 text-sm text-neutral-400">
          <p className="mb-2">Try asking things like:</p>
          <div className="flex flex-col gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => {
                  setQ(ex);
                  runSearch(ex, mode);
                }}
                className="text-left text-neutral-600 hover:text-neutral-900 hover:underline"
              >
                “{ex}”
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600 mt-4">{error}</p>}

      {searched && !loading && results.length === 0 && !error && (
        <p className="text-sm text-neutral-400 mt-6">No matches found. Try different words.</p>
      )}

      {results.length > 0 && (
        <div className="grid gap-2 mt-6">
          {results.map(({ idea, matchType, similarity }) => (
            <Link
              key={idea.id}
              href={`/ideas/${idea.id}`}
              className="border border-neutral-200 rounded-lg p-3.5 bg-white hover:border-neutral-300"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-medium text-neutral-900 text-sm">{idea.title}</h3>
                <span className="text-xs text-neutral-400 whitespace-nowrap shrink-0">
                  {matchType === "both"
                    ? "keyword + semantic"
                    : matchType === "semantic"
                    ? `${Math.round((similarity ?? 0) * 100)}% semantic`
                    : "keyword match"}
                </span>
              </div>
              {idea.summary && (
                <p className="text-xs text-neutral-500 mt-1 line-clamp-2">{idea.summary}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <TypeBadge type={idea.content_type} />
                <StatusBadge status={idea.status} />
                {idea.tags.slice(0, 4).map((tag) => (
                  <TagPill key={tag} tag={tag} />
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
