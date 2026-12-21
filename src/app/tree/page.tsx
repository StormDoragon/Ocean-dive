import type { Metadata } from "next";
import Link from "next/link";
import { TreeExplorer, type ExplorerNode } from "@/components/tree/TreeExplorer";
import { toCardFields } from "@/lib/discoveries";
import { buildTaxonomyTree, type TaxNode } from "@/lib/tree";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Tree of life",
  description:
    "Zoom through the tree of life — from Life to Kingdom, Phylum, Class, and down to individual species — following the discoveries in the catalog.",
  alternates: { canonical: canonicalUrl("/tree") },
};

function toExplorerNode(node: TaxNode): ExplorerNode {
  return {
    ...node,
    discoveries: node.discoveries.map(toCardFields),
    children: node.children.map(toExplorerNode),
  };
}

export default function TreePage() {
  const root = toExplorerNode(buildTaxonomyTree());

  return (
    <div className="container-page py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-white">🧬 Tree of life</h1>
        <p className="mt-2 max-w-2xl text-slate-400">
          Zoom from <span className="text-slate-200">Life</span> down through
          Kingdom, Phylum, Class, and Order to the individual species in the
          catalog. Click a branch to descend; use the breadcrumb to climb back.
          Currently mapping {root.count} species across the tree.
        </p>
      </header>

      <section aria-labelledby="atlas-title" className="card mb-8 p-5 sm:p-6">
        <h2 id="atlas-title" className="text-xl font-bold text-white">Explore the tree in 3D</h2>
        <p className="mt-2 max-w-2xl text-slate-300">
          Trace shared ancestry across bacteria, archaea, and eukaryotes.
            The 3D atlas features 65 species and 55 broader groups.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href="/tree/atlas" prefetch={false} className="inline-block rounded-full bg-signal px-5 py-2.5 font-semibold text-abyss-950 hover:bg-signal-400">
            Open the 3D atlas
          </Link>
          <Link href="/tree/atlas?challenge=whale" prefetch={false} className="link-glow">
            Try the whale challenge
          </Link>
            <Link href="/tree/atlas?compare=1" prefetch={false} className="link-glow">
              Compare a human and a blue whale
            </Link>
        </div>
      </section>

      <TreeExplorer root={root} />
    </div>
  );
}
