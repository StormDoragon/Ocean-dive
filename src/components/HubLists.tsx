import { DiscoveryCard } from "@/components/DiscoveryCard";
import type { Discovery } from "@/content/types";
import { isIndexableEntityHub } from "@/lib/hubs";
import { itemListJsonLd, serializeJsonLd } from "@/lib/seo";

const ARCHIVE_CARD_LIMIT = 36;

/** Keep the entire archive linked even when only the newest entries get cards. */
export function DiscoveryArchive({ discoveries }: { discoveries: Discovery[] }) {
  const older = discoveries.slice(ARCHIVE_CARD_LIMIT);
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {discoveries.slice(0, ARCHIVE_CARD_LIMIT).map((d) => (
          <DiscoveryCard key={d.slug} discovery={d} />
        ))}
      </div>
      {older.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-white">More discoveries</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 text-sm text-slate-300 sm:grid-cols-2">
            {older.map((d) => (
              <li key={d.slug}>
                <a href={`/discoveries/${d.slug}`} className="hover:text-signal">
                  {`${d.year} · ${d.title}`}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

type DirectoryEntry = {
  name: string;
  slug: string;
  discoveries: Discovery[];
  country?: string;
};

export function EntityDirectory({
  hubs, directory, eyebrow, title, description,
}: {
  hubs: DirectoryEntry[];
  directory: "tags" | "locations" | "organizations";
  eyebrow: string;
  title: string;
  description: string;
}) {
  const featured = hubs.filter(isIndexableEntityHub);
  const smaller = hubs.filter((hub) => !isIndexableEntityHub(hub));
  const jsonLd = {
    "@context": "https://schema.org",
    ...itemListJsonLd(title, featured.map(({ name, slug }) => ({ name, path: `/${directory}/${slug}` }))),
  };

  return (
    <div className="container-page py-10">
      {featured.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      )}
      <header className="max-w-3xl">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-signal">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-bold text-white">{title}</h1>
        <p className="mt-3 text-lg leading-relaxed text-slate-300">{description}</p>
      </header>
      {featured.length > 0 && (
        <div className={directory === "tags" ? "mt-10 flex flex-wrap gap-3" : "mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
          {featured.map(({ name, slug, country, discoveries }) => (
            directory === "tags" ? (
              <a key={slug} href={`/${directory}/${slug}`} className="pill px-4 py-2 hover:border-signal/40">
                {name} <span className="text-slate-400">{discoveries.length}</span>
              </a>
            ) : (
              <a key={slug} href={`/${directory}/${slug}`} className="card p-5 hover:border-signal/40">
                <h2 className="font-semibold text-white">{name}</h2>
                <p className="mt-2 text-sm text-slate-400">
                  {country && `${country} · `}{discoveries.length} discoveries
                </p>
              </a>
            )
          ))}
        </div>
      )}
      {smaller.length > 0 && (
        <details className="mt-10" open={featured.length === 0}>
          <summary className="cursor-pointer py-2 font-semibold text-white marker:text-signal">
            {featured.length ? "More" : "All"} {directory} ({smaller.length})
          </summary>
          <ul className="mt-4 grid gap-x-8 gap-y-3 text-sm text-slate-300 sm:grid-cols-2 lg:grid-cols-3">
            {smaller.map(({ name, slug, country, discoveries }) => (
              <li key={slug}>
                <a href={`/${directory}/${slug}`} className="hover:text-signal">
                  {`${name}${country ? ` · ${country}` : ""} (${discoveries.length})`}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
