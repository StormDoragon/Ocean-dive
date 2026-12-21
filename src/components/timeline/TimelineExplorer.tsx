"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PaginatedDiscoveryGrid } from "@/components/PaginatedDiscoveryGrid";
import { categories } from "@/content/categories";
import type { DiscoveryCardFields } from "@/lib/discoveries";

interface TimelineExplorerProps {
  discoveries: DiscoveryCardFields[];
  minYear: number;
  maxYear: number;
}

const PLAY_INTERVAL_MS = 650;

export function TimelineExplorer({
  discoveries,
  minYear,
  maxYear,
}: TimelineExplorerProps) {
  const [year, setYear] = useState(maxYear);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-advance the year while playing; stop at the end.
  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setYear((y) => {
        if (y >= maxYear) {
          setPlaying(false);
          return y;
        }
        return y + 1;
      });
    }, PLAY_INTERVAL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, maxYear]);

  const span = Math.max(1, maxYear - minYear);
  const pct = (y: number) => ((y - minYear) / span) * 100;

  const revealed = useMemo(
    () => discoveries.filter((d) => d.year <= year),
    [discoveries, year],
  );

  // One link per year and field. A multi-entry dot opens the entire group.
  const dots = useMemo(() => {
    const groups = new Map<string, { first: DiscoveryCardFields; count: number }>();
    for (const d of discoveries) {
      const key = `${d.categorySlug}-discoveries-${d.year}`;
      const group = groups.get(key);
      if (group) group.count += 1;
      else groups.set(key, { first: d, count: 1 });
    }
    return Array.from(groups, ([slug, { first, count }]) => {
      const row = categories.findIndex((c) => c.slug === first.categorySlug);
      const category = categories[row];
      return {
        year: first.year,
        top: `${((row + 0.5) / categories.length) * 100}%`,
        color: category.color,
        href: count === 1 ? `/discoveries/${first.slug}` : `/${slug}`,
        label: count === 1
          ? `${first.title} (${first.year})`
          : `${category.name} (${first.year}) · ${count} discoveries`,
      };
    });
  }, [discoveries]);

  const ticks = useMemo(() => {
    const step = span > 60 ? 20 : span > 30 ? 10 : 5;
    const start = Math.ceil(minYear / step) * step;
    const out: number[] = [];
    for (let y = start; y <= maxYear; y += step) out.push(y);
    return out;
  }, [minYear, maxYear, span]);

  function handlePlayToggle() {
    if (!playing && year >= maxYear) setYear(minYear); // restart from start
    setPlaying((p) => !p);
  }

  return (
    <div>
      {/* Controls + readout */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-400">
              Year
            </div>
            <div className="text-4xl font-bold tabular-nums text-white">{year}</div>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-wide text-slate-400">
              Documented by this year
            </div>
            <div className="text-4xl font-bold tabular-nums text-signal">
              {revealed.length}
              <span className="text-base font-normal text-slate-500">
                {" "}
                / {discoveries.length}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePlayToggle}
            className="rounded-full bg-signal px-5 py-2.5 text-sm font-semibold text-abyss-950 transition-colors hover:bg-signal-400"
          >
            {playing ? "⏸ Pause" : year >= maxYear ? "↻ Replay" : "▶ Play"}
          </button>
        </div>

        {/* Timeline track with dots */}
        <div className="relative mt-8 mb-2 h-24">
          {/* baseline */}
          <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-white/15" />
          {/* progress fill */}
          <div
            className="absolute left-0 top-1/2 h-px -translate-y-1/2 bg-signal"
            style={{ width: `${pct(year)}%` }}
          />
          {/* current-year handle */}
          <div
            className="pointer-events-none absolute top-1/2 z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-abyss-950 bg-signal shadow-[0_0_12px_#38e1ff]"
            style={{ left: `${pct(year)}%` }}
          />
          {/* discovery dots */}
          {dots.map((dot) => (
            <a
              key={dot.href}
              href={dot.href}
              title={dot.label}
              aria-label={dot.label}
              className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors hover:ring-2 hover:ring-white lg:h-2 lg:w-2"
              style={{
                left: `${pct(dot.year)}%`,
                top: dot.top,
                backgroundColor: dot.year <= year ? dot.color : "#1c2a52",
              }}
            />
          ))}
        </div>

        {/* Slider */}
        <input
          type="range"
          min={minYear}
          max={maxYear}
          value={year}
          onChange={(e) => {
            setPlaying(false);
            setYear(Number(e.target.value));
          }}
          aria-label="Year"
          className="w-full accent-signal"
        />
        <div className="relative mt-1 h-4 text-xs text-slate-500">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute -translate-x-1/2 tabular-nums"
              style={{ left: `${pct(t)}%` }}
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Revealed discoveries */}
      <div className="mt-8">
        {revealed.length === 0 ? (
          <div className="card p-10 text-center text-slate-400">
            Nothing documented yet by {year}. Move forward in time.
          </div>
        ) : (
          <PaginatedDiscoveryGrid key={year} discoveries={revealed} />
        )}
      </div>
    </div>
  );
}
