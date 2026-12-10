import { getAll } from "@/lib/discoveries";
import type { DayCardEntry } from "@/lib/on-this-day";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from({ length: 12 }, (_, i) => ({
    month: String(i + 1).padStart(2, "0"),
  }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ month: string }> },
) {
  const { month } = await params;
  if (!/^(0[1-9]|1[0-2])$/.test(month)) {
    return new Response("Not found", { status: 404 });
  }

  // getAll is newest first. One representative entry for each calendar day,
  // prepared at build time, keeps the homepage RSC payload small.
  const byDay: Record<string, DayCardEntry> = {};
  for (const discovery of getAll()) {
    if (discovery.dateDiscovered.slice(5, 7) !== month) continue;
    const day = discovery.dateDiscovered.slice(5, 10);
    if (byDay[day]) continue;
    byDay[day] = {
      slug: discovery.slug,
      title: discovery.title,
      summary: discovery.summary,
      dateDiscovered: discovery.dateDiscovered,
    };
  }

  return Response.json(byDay, {
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
