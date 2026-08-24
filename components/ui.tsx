import type { Idea } from "@/lib/types";

const STATUS_COLORS: Record<string, string> = {
  Raw: "bg-neutral-100 text-neutral-600",
  Exploring: "bg-amber-100 text-amber-700",
  Developing: "bg-blue-100 text-blue-700",
  Ready: "bg-violet-100 text-violet-700",
  Completed: "bg-emerald-100 text-emerald-700",
  Archived: "bg-neutral-200 text-neutral-500",
};

export function StatusBadge({ status }: { status: string | null }) {
  if (!status) return null;
  const cls = STATUS_COLORS[status] || "bg-neutral-100 text-neutral-600";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}

export function TypeBadge({ type }: { type: string | null }) {
  if (!type) return null;
  return (
    <span className="inline-flex items-center rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-xs font-medium">
      {type}
    </span>
  );
}

export function TagPill({ tag }: { tag: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-neutral-100 text-neutral-600 px-1.5 py-0.5 text-xs">
      #{tag}
    </span>
  );
}

export function ConfidenceHint({ confidence }: { confidence: number | null }) {
  if (confidence === null || confidence === undefined) return null;
  const low = confidence < 0.5;
  if (!low) return null;
  return (
    <span
      title="AI wasn't very confident about this classification — you may want to review it."
      className="inline-flex items-center gap-1 text-xs text-amber-600"
    >
      ⚠ low confidence
    </span>
  );
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "today";
  if (diffDays === 1) return "yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}y ago`;
}

export function IdeaCard({ idea }: { idea: Idea }) {
  return (
    <div className="border border-neutral-200 rounded-lg p-4 bg-white hover:border-neutral-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium text-neutral-900 leading-snug">{idea.title}</h3>
        <span className="text-xs text-neutral-400 whitespace-nowrap shrink-0">
          {formatRelativeDate(idea.updated_at)}
        </span>
      </div>
      {idea.summary && (
        <p className="text-sm text-neutral-500 mt-1.5 line-clamp-2">{idea.summary}</p>
      )}
      <div className="flex flex-wrap items-center gap-1.5 mt-3">
        <TypeBadge type={idea.content_type} />
        <StatusBadge status={idea.status} />
        {idea.category && (
          <span className="text-xs text-neutral-400">{idea.category}</span>
        )}
        <ConfidenceHint confidence={idea.confidence} />
      </div>
      {idea.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {idea.tags.slice(0, 6).map((tag) => (
            <TagPill key={tag} tag={tag} />
          ))}
        </div>
      )}
    </div>
  );
}
