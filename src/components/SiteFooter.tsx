import Image from "next/image";
import Link from "next/link";
import { categories } from "@/content/categories";
import { site } from "@/lib/site";
import { AnalyticsPreferences } from "./AnalyticsPreferences";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-white/10 bg-abyss-950/60">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 font-semibold text-white">
            <Image src="/icon.svg" alt="" width={30} height={30} unoptimized />
            {site.name}
          </div>
          <p className="mt-3 max-w-xs text-sm text-slate-400">{site.tagline}</p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Explore</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li><Link href="/discovery" className="hover:text-white">Field guides</Link></li>
            <li><Link href="/discoveries" className="hover:text-white">All discoveries</Link></li>
            <li><Link href="/timeline" className="hover:text-white">Timeline</Link></li>
            <li><Link href="/depth" className="hover:text-white">Ocean depth explorer</Link></li>
            <li><Link href="/tree" className="hover:text-white">Tree of life</Link></li>
            <li><Link href="/tree/atlas" prefetch={false} className="hover:text-white">3D tree of life</Link></li>
            <li><Link href="/deep-time" prefetch={false} className="hover:text-white">Deep Time Earth fossil map</Link></li>
            <li><Link href="/saved" className="hover:text-white">Saved &amp; badges</Link></li>
            <li><Link href="/categories" className="hover:text-white">Categories</Link></li>
            <li><Link href="/map" className="hover:text-white">Discovery map &amp; globe</Link></li>
            <li><Link href="/about" className="hover:text-white">About</Link></li>
            <li><Link href="/sources" className="hover:text-white">Sources</Link></li>
            <li><Link href="/editorial-standards" className="hover:text-white">Editorial standards</Link></li>
            <li><Link href="/methodology" className="hover:text-white">Methodology</Link></li>
            <li><Link href="/corrections" className="hover:text-white">Corrections</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">Categories</h3>
          <ul className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-400">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/categories/${c.slug}`} className="hover:text-white">
                  {c.emoji} {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white">About</h3>
          <p className="mt-3 text-sm text-slate-400">
            Explore the sources behind each discovery, see who reviewed it, and find
            out how to suggest a correction.
          </p>
        </div>
      </div>
      <div className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
        <div className="container-page flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <span>{`© ${new Date().getUTCFullYear()} ${site.name}. Built for curiosity.`}</span>
          <AnalyticsPreferences />
          <Link href="/privacy" className="py-2 text-slate-300 hover:text-white">Privacy</Link>
          <Link href="/sitemap" className="py-2 text-slate-300 hover:text-white">Sitemap</Link>
          <a href="/sitemap.xml" className="py-2 text-slate-300 hover:text-white">XML sitemap</a>
        </div>
      </div>
    </footer>
  );
}
