import type { Metadata } from "next";
import { EntityDirectory } from "@/components/HubLists";
import { getTags } from "@/lib/hubs";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Scientific discovery tags",
  description: "Browse connected scientific subjects across The Nucleon discovery directory.",
  alternates: { canonical: canonicalUrl("/tags") },
};

export default function TagsPage() {
  return (
    <EntityDirectory
      hubs={getTags()}
      directory="tags"
      eyebrow="Connected subjects"
      title="Scientific discovery tags"
      description="Use tags to follow a subject across categories, years, locations, and research teams. Each tag page explains the connection and links to the underlying entries."
    />
  );
}
