import type { Metadata } from "next";
import { EntityDirectory } from "@/components/HubLists";
import { getLocations } from "@/lib/hubs";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Scientific discovery locations",
  description: "Explore the places, observatories, habitats, and expedition sites connected to The Nucleon discoveries.",
  alternates: { canonical: canonicalUrl("/locations") },
};

export default function LocationsPage() {
  return (
    <EntityDirectory
      hubs={getLocations()}
      directory="locations"
      eyebrow="Field geography"
      title="Scientific discovery locations"
      description="A discovery is shaped by where it happens. Explore the habitats, observatories, laboratories, and expedition sites represented in the catalogue."
    />
  );
}
