"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SectionLabel } from "@/components/home/SectionLabel";
import { pickCalendarDiscovery, type DayCardEntry } from "@/lib/on-this-day";

export function OnThisDayCard({ archive }: { archive: DayCardEntry }) {
  // Static HTML is always labeled as archival. Only a current, exact
  // visitor-local calendar match can earn the "On this day" label.
  const [today, setToday] = useState<Date | null>(null);
  const [monthData, setMonthData] = useState<{
    month: string;
    byDay: Record<string, DayCardEntry>;
  } | null>(null);

  useEffect(() => {
    const refresh = () => setToday(new Date());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const month = today ? String(today.getMonth() + 1).padStart(2, "0") : null;
  useEffect(() => {
    if (!month) return;
    const controller = new AbortController();
    fetch(`/api/on-this-day/${month}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Calendar unavailable");
        return response.json() as Promise<Record<string, DayCardEntry>>;
      })
      .then((byDay) => setMonthData({ month, byDay }))
      .catch(() => {
        // A failed enhancement leaves the truthful archive card intact.
      });
    return () => controller.abort();
  }, [month]);

  const { entry, exact } =
    today && monthData?.month === month
      ? pickCalendarDiscovery(monthData.byDay, archive, today)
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
