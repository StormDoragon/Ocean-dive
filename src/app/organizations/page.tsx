import type { Metadata } from "next";
import { EntityDirectory } from "@/components/HubLists";
import { getOrganizations } from "@/lib/hubs";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Discovering organizations and research teams",
  description: "Browse the institutions and collaborations connected to discoveries in The Nucleon scientific directory.",
  alternates: { canonical: canonicalUrl("/organizations") },
};

export default function OrganizationsPage() {
  return (
    <EntityDirectory
      hubs={getOrganizations()}
      directory="organizations"
      eyebrow="Research network"
      title="Discovering organizations"
      description="Institutions, expeditions, observatories, and collaborations are part of the evidence chain behind a discovery. Browse their connected work and follow the sources back to individual entries."
    />
  );
}
