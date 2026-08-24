# IdeaVault

A personal idea and knowledge management app: **capture freely, organize automatically, retrieve intelligently.**
This is the MVP core loop from the [IdeaVault PRD](../claude/ideavault-prd.md) — Section 32 scope, without notifications, import, or external integrations.

## What's built

- **Capture** — a single frictionless textarea. Save and the AI (Gemini) generates a title, summary, content type, category, topics, tags, and status.
- **AI organization** — every idea is automatically classified on save (and re-classified if you edit its content).
- **Library** — list and table views, with filters (type / category / status / keyword) and sorting.
- **Idea detail** — view and edit the AI-generated metadata, or override anything by hand.
- **Search** — keyword search, semantic (meaning-based) search, or both at once.
- **Related ideas** — every idea shows other ideas that are semantically similar, so old, related thoughts resurface automatically.

Out of scope for this pass (see PRD Section 41–43 for the bigger roadmap): dashboard/rediscover surfacing, notifications, duplicate detection, importing from Docs/Notion/etc., and the conversational "ask your knowledge base" interface.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, TypeScript, Turbopack) — single full-stack app, UI + API routes together
- SQLite via `better-sqlite3` — a single `data/ideavault.db` file, zero external services to run
- [Gemini API](https://aistudio.google.com/apikey) for AI classification and embeddings (semantic search)
- Tailwind CSS for styling

## Getting started

```bash
npm install
cp .env.local.example .env.local
# then edit .env.local and paste in a Gemini API key (see below)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Gemini API key

Get a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), then set it in `.env.local`:

```
GEMINI_API_KEY=your-key-here
```

**You don't strictly need a key to try the app.** If `GEMINI_API_KEY` is unset, IdeaVault automatically falls back to a lightweight offline heuristic for organizing notes and a deterministic pseudo-embedding for search/relationships, so every feature still works end-to-end for local development or a demo — the AI quality is just much lower (title/summary are just trimmed from your text, tags come from word frequency, and semantic search is a crude keyword-overlap approximation). Once a real key is set, all of that is replaced by actual Gemini calls with no other changes needed. Notes saved with the fallback show a low `confidence` score and a ⚠ low-confidence hint in the UI so you can tell them apart.

## Project structure

```
app/
  page.tsx                 Capture screen (home)
  library/page.tsx         Library (list/table, filter, sort)
  ideas/[id]/page.tsx      Idea detail (view/edit, related ideas)
  search/page.tsx          Keyword + semantic search
  api/
    ideas/route.ts               POST create, GET list (+ filters/sort)
    ideas/[id]/route.ts          GET / PUT / DELETE one idea
    ideas/[id]/related/route.ts  GET related ideas
    search/route.ts              GET keyword + semantic search
lib/
  db.ts             SQLite connection + schema
  ai.ts             Gemini calls (metadata + embeddings) with offline fallback
  repository.ts     Data access layer (CRUD, search, relationship scoring)
  types.ts          Shared types
components/
  Nav.tsx, ui.tsx    Shared UI (nav bar, badges, idea cards)
```

## Notes on the AI layer (`lib/ai.ts`)

- **Metadata generation** (`generateMetadata`) sends the note to `gemini-2.0-flash` (configurable via `GEMINI_MODEL`) with a prompt asking for title, summary, content type, category, topics, tags, status, and a confidence score, returned as JSON.
- **Embeddings** (`generateEmbedding`) use `text-embedding-004` (configurable via `GEMINI_EMBEDDING_MODEL`) for semantic similarity. Embeddings are stored per-idea in SQLite as JSON; similarity is computed with plain cosine similarity in JS — fine at personal-library scale (hundreds to low thousands of ideas). If your library grows much larger, swap this for a proper vector index (e.g. sqlite-vec).
- Both functions gracefully fall back to the offline heuristics described above if the Gemini call fails or no key is configured, so a flaky connection or missing key never breaks capture.

## Known limitations / next steps

- Keyword search matches the full query as a literal substring — it doesn't tokenize into separate words. Semantic search (or "both" mode) handles natural multi-word queries better.
- "Related ideas" are recomputed only for the idea being created/edited, not retroactively for every existing idea — the related list is read symmetrically (in both directions) to compensate, but very old ideas won't re-rank against brand-new ones until you edit them.
- No authentication — this is a single-user local app per the MVP scope.
- No dashboard/"Rediscover" surfacing yet, no import from other tools, no duplicate detection — see the PRD's Section 41 open questions and Section 43 roadmap for what's deliberately deferred.
