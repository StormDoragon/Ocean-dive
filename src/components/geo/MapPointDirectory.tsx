"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { MapPoint } from "@/components/map/types";

const PAGE_SIZE = 25;

export default function MapPointDirectory({ points }: { points: MapPoint[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const sorted = useMemo(
    () => [...points].sort((a, b) => a.title.localeCompare(b.title, "en") || a.slug.localeCompare(b.slug)),
    [points],
  );
  const keywords = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = keywords.length === 0 ? sorted : sorted.filter((point) => {
    const text = `${point.title} ${point.categoryName} ${point.year}`.toLowerCase();
    return keywords.every((keyword) => text.includes(keyword));
  });
  const numPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageIndex = Math.min(page, numPages - 1);

  return (
    <section className="mt-10" aria-labelledby="map-directory">
      <h2 id="map-directory" className="text-xl font-semibold text-white">Browse mapped discoveries</h2>
      <p className="mt-1 text-sm text-slate-400">Find a discovery without using the interactive map.</p>
      <label className="mt-4 block max-w-md text-sm text-slate-200">
        Filter by title, field or year
        <input
          type="search"
          className="mt-1 block w-full rounded-lg border border-white/20 bg-abyss-900 px-3 py-2"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setPage(0); }}
        />
      </label>
      {filtered.length > 0 ? (
        <ol start={pageIndex * PAGE_SIZE + 1} className="mt-4 grid list-decimal gap-x-8 gap-y-1.5 pl-6 sm:grid-cols-2">
          {filtered.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE).map((point) => (
            <li key={point.slug}>
              <Link className="link-glow" href={`/discoveries/${point.slug}`}>{point.title}</Link>
              <span className="ml-1 text-sm text-slate-400">({point.year})</span>
            </li>
          ))}
        </ol>
      ) : <p className="mt-4 text-sm text-slate-400">No discoveries match this filter.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="rounded border border-white/25 px-3 py-1.5 disabled:opacity-40" disabled={pageIndex === 0} onClick={() => setPage(pageIndex - 1)}>Previous</button>
        <button type="button" className="rounded border border-white/25 px-3 py-1.5 disabled:opacity-40" disabled={pageIndex + 1 >= numPages} onClick={() => setPage(pageIndex + 1)}>Next</button>
        <span role="status" className="text-slate-400">{filtered.length > 0 ? `Page ${pageIndex + 1} of ${numPages} · ${filtered.length} results` : "0 results"}</span>
      </div>
    </section>
  );
}
