"use client";

import { useState } from "react";
import type { DiscoveryCardFields } from "@/lib/discoveries";
import { DiscoveryCard } from "./DiscoveryCard";

const PAGE_SIZE = 36;

/** Key the grid by its filters so a new result set starts on the first page. */
export function PaginatedDiscoveryGrid({ discoveries }: { discoveries: DiscoveryCardFields[] }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {discoveries.slice(0, limit).map((d) => (
          <DiscoveryCard key={d.slug} discovery={d} />
        ))}
      </div>
      {limit < discoveries.length && (
        <button
          type="button"
          onClick={() => setLimit((previous) => previous + PAGE_SIZE)}
          className="mx-auto mt-6 block rounded-full border border-signal/50 px-5 py-2.5 text-sm font-medium text-signal hover:bg-signal/10"
        >
          Show more ({limit} of {discoveries.length} shown)
        </button>
      )}
    </>
  );
}
