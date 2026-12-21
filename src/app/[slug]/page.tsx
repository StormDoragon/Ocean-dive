import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DiscoveryArchive } from "@/components/HubLists";
import { getCategory } from "@/content/categories";
import { getAnnualHubs, isIndexableEntityHub } from "@/lib/hubs";
import { getAvailableMonths } from "@/lib/discoveries";
import {
  breadcrumbJsonLd,
  canonicalUrl,
  hubSocialMetadata,
  itemListJsonLd,
  monthLabel,
  searchRobots,
  serializeJsonLd,
} from "@/lib/seo";

function resolveAnnual(slug: string) {
  const hub = getAnnualHubs().find((entry) => entry.slug === slug);
  if (!hub) return null;
  const category = hub.categorySlug ? getCategory(hub.categorySlug)?.name.replace(/ discoveries$/i, "") : undefined;
  const label = category ? `${category} Discoveries` : hub.kind === "new-species" ? "New Species Discovered" : "Scientific Discoveries";
  return { ...hub, label };
}

export function generateStaticParams() {
  return getAnnualHubs().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const hub = resolveAnnual(slug);
  if (!hub) return { title: "Archive not found" };
  const { label } = hub;
  const canonical = canonicalUrl(`/${hub.slug}`);
  return {
    title: `${label} ${hub.year}`,
    description: `Browse ${label.toLowerCase()} from ${hub.year}, with source-backed entries, locations, institutions, and scientific context.`,
    alternates: { canonical },
    robots: searchRobots(isIndexableEntityHub(hub)),
    ...hubSocialMetadata(canonical),
  };
}

export default async function AnnualHubPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hub = resolveAnnual(slug);
  if (!hub) notFound();
  const { discoveries } = hub;
  const title = `${hub.label} in ${hub.year}`;
  const months = getAvailableMonths().filter(({ year, month }) =>
    year === hub.year && discoveries.some((d) => {
      const date = new Date(`${d.dateDiscovered}T00:00:00Z`);
      return date.getUTCMonth() + 1 === month;
    }),
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbJsonLd([
        { name: "Discoveries", path: "/discoveries" },
        { name: title, path: `/${hub.slug}` },
      ]),
      itemListJsonLd(title, discoveries.map((d) => ({ name: d.title, path: `/discoveries/${d.slug}` }))),
    ],
  };

  return (
    <div className="container-page py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <nav className="text-sm text-slate-400">
        <Link href="/discoveries" className="hover:text-white">Discoveries</Link>
        <span className="mx-2">/</span>
        <span className="text-slate-300">{title}</span>
      </nav>
      <header className="mt-5 max-w-4xl">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-signal">Annual archive</p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-300">
          A year-level index of {discoveries.length} source-backed {hub.kind === "new-species" ? "new-species discoveries" : "scientific discoveries"} from {hub.year}. Use the monthly archives to follow the sequence of announcements, or open an entry for its location, method, and primary source.
        </p>
      </header>

      <section className="mt-10">
        <DiscoveryArchive discoveries={discoveries} />
      </section>

      {months.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-xl font-semibold text-white">Browse {hub.year} by month</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {months.map(({ month }) => (
              <Link key={month} href={`/discoveries/${hub.year}/${monthLabel(month).toLowerCase()}`} className="pill hover:border-signal/40">
                {monthLabel(month)} {hub.year}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
