"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SectionLabel } from "@/components/home/SectionLabel";
import { pickCalendarDiscovery, type DayCardEntry } from "@/lib/on-this-day";

export function OnThisDayCard({
  archive,
  byDay,
}: {
  archive: DayCardEntry;
  byDay: Record<string, DayCardEntry>;
}) {
  // The server-rendered card is explicitly archival. Never label a build-time
  // selection "On this day": a static deployment can outlive the build date.
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const refresh = () => setToday(new Date());
    refresh();
    // A tab left open overnight should change its label at the next local day.
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const { entry, exact } = today
    ? pickCalendarDiscovery(byDay, archive, today)
    : { entry: archive, exact: false };

  return (
    <div className="card flex h-full flex-col p-6">
      <SectionLabel>{exact ? "On this day in science" : "From the archive"}</SectionLabel>
      <div className="mt-4 font-mono text-[11px] uppercase tracking-wider text-slate-400">
        {new Date(`${entry.dateDiscovered}T00:00:00Z`).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        })}
      </div>
      <h3 className="mt-1.5 text-lg font-semibold text-white">{entry.title}</h3>
      <p className="mt-2 flex-1 text-sm text-slate-400 line-clamp-5">{entry.summary}</p>
      <Link
        href={`/discoveries/${entry.slug}`}
        className="link-glow mt-3 text-sm font-medium"
      >
        Read the story →
      </Link>
    </div>
  );
}
