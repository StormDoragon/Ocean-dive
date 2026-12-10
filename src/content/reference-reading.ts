/**
 * Curated, source-aware reading paths. These are interpretations of existing
 * discovery records, not new claims of editorial verification.
 */
export const oceanGuideSlug = "ocean-depth-what-the-seafloor-really-reveals";
export const defenseGuideSlug = "dart-dimorphos-how-humanity-moved-an-asteroid";

export type ReferenceReading = {
  guideSlug: string;
  guideLabel: string;
  measurement: string;
  interpretation: string;
  tool?: { href: string; label: string };
};

const ocean = (measurement: string, interpretation: string): ReferenceReading => ({
  guideSlug: oceanGuideSlug,
  guideLabel: "Ocean depth field guide",
  measurement,
  interpretation,
  tool: { href: "/depth", label: "Explore ocean depth zones" },
});
const defense = (measurement: string, interpretation: string): ReferenceReading => ({
  guideSlug: defenseGuideSlug,
  guideLabel: "Planetary defense field guide",
  measurement,
  interpretation,
});

export const referenceReadingByDiscoverySlug: Record<string, ReferenceReading> = {
  "trinidad-tobago-deep-sea-cold-seeps": ocean(
    "25 sites verified by direct exploration",
    "Acoustic clues can guide a search, but a remotely operated vehicle is what established these sites as cold-seep ecosystems. A map of possible targets is not a count of confirmed ecosystems."
  ),
  "princaxelia-tonga-mariana-hadal-amphipods": ocean(
    "Both collection sites were deeper than 8,000 m",
    "Specimens let taxonomists distinguish two species. The finding establishes life at those sampled sites, not that the same animals occupy every trench."
  ),
  "hadal-trench-chemosynthetic-communities": ocean(
    "Observed between 5,800 and 9,533 m",
    "This is a measured depth range for the surveyed communities. It does not make 9,533 m a biological limit or demonstrate that every trench contains the same kind of ecosystem."
  ),
  "mariana-and-pacific-trenches-ingested-synthetic-particles": ocean(
    "Amphipods sampled in six trenches",
    "Finding ingested particles, including confirmed synthetic material, documents exposure in the sampled animals. It does not by itself quantify an effect on their health or the whole deep-ocean food web."
  ),
  "dorado-outcrop-costa-rica-deep-sea-octopus-eggs-hatched": ocean(
    "Hatchlings observed on the return visit",
    "Hatching is stronger evidence of a working nursery than a still image of eggs. It confirms this site; it should not be generalized to every nearby aggregation."
  ),
  "mar-del-plata-canyon-2026-deep-sea-taxa-workshop": ocean(
    "57 potentially new species distinguished",
    "The workshop identified candidates for formal taxonomic work. ‘Potentially new’ does not mean that all 57 have already been named and published as species."
  ),
  "vitreosalpa-gemini-deep-sea-glass-salp": ocean(
    "Observed from roughly 280 to 2,200 m",
    "The depth range belongs to this newly described salp, not to all salps. Robotic observations and specimens together support the identification."
  ),
  "a84-iceberg-shelf-seafloor-life": ocean(
    "Community observed after iceberg A-84 detached",
    "The animals were already established when researchers reached the exposed seafloor. The visit does not yet settle how food reached them beneath the former ice cover."
  ),
  "fava-flow-east-pacific-rise-tubeworms-beneath-seafloor": ocean(
    "Animals seen in cavities at about 2,515 m",
    "Lifting lava revealed a previously hidden habitat at this vent. One surveyed site does not measure the size of a global under-seafloor biosphere."
  ),
  "dart-dimorphos-orbit-change": defense(
    "Initial result: about 32 minutes; refined result: 33 minutes 15 seconds",
    "Both figures describe Dimorphos orbiting Didymos, not the pair’s orbit around the Sun. The revision comes from longer follow-up observations, not a second impact."
  ),
  "hera-dimorphos-impact-crater": defense(
    "A stadium-scale crater seen on the impacted moonlet",
    "Close-up imaging reveals what happened to Dimorphos’s surface and shape. It adds context to DART’s orbital measurement but does not replace the telescope-based timing result."
  ),
  "jwst-rules-out-2024-yr4-lunar-impact": defense(
    "NASA ruled out the previously possible 2032 lunar impact on March 5, 2026",
    "NASA's Center for Near-Earth Object Studies used Webb observations from February 18 and 26 to refine the predicted orbit. The linked research preprint is separate from that NASA status determination. A preliminary probability was never a forecast that a collision would happen."
  ),
  "almahata-sitta-predicted-asteroid-fall": defense(
    "A small asteroid tracked before atmospheric entry",
    "The recovered meteorites connected an observed orbit with physical material. Tracking a body before arrival is different from detecting one only after the flash."
  ),
  "tucson-osiris-rex-bennu-asteroid-particle-ejection-events": defense(
    "Repeated particle-ejection events imaged at Bennu",
    "A spacecraft can reveal behavior hidden from distant observations. That matters for understanding an asteroid’s surface, but the observations alone do not establish one universal cause of every ejection."
  ),
  "chicxulub-yucatan-ruthenium-carbonaceous-asteroid-signature": defense(
    "Ruthenium isotope evidence from impact-layer material",
    "The chemical fingerprint constrains the class of the ancient impactor. It cannot reconstruct an exact trajectory or tell us how a future impactor would behave."
  ),
};

export const oceanDiscoverySlugs = Object.entries(referenceReadingByDiscoverySlug)
  .filter(([, value]) => value.guideSlug === oceanGuideSlug)
  .map(([slug]) => slug);
export const defenseDiscoverySlugs = Object.entries(referenceReadingByDiscoverySlug)
  .filter(([, value]) => value.guideSlug === defenseGuideSlug)
  .map(([slug]) => slug);
