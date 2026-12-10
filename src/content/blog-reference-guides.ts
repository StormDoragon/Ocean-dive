import type { BlogPost } from "./blog";
import { oceanDiscoverySlugs, oceanGuideSlug } from "./reference-reading";

export const oceanDepthGuide: BlogPost = {
  order: 8,
  slug: oceanGuideSlug,
  title: "Ocean Depth: What a Map, a Dive and a Sample Can Really Tell Us",
  description: "A field guide to ocean depth, seafloor maps and deep-sea evidence: what scientists measure directly, what they infer, and what remains unknown.",
  datePublished: "2026-12-10",
  emoji: "🌊",
  category: "ocean",
  tags: ["ocean depth", "hadal zone", "seafloor mapping", "deep-sea research"],
  heroImage: {
    src: "/images/blog/ocean-depth/noaa-marianas-vent.webp",
    alt: "NOAA expedition image of an active hydrothermal-vent chimney in the Mariana back-arc, with dark plume and animals on the structure.",
    credit: "NOAA Ocean Exploration, 2016 Deepwater Exploration of the Marianas",
    license: "Public domain (NOAA)",
    sourceUrl: "https://oceanexplorer.noaa.gov/multimedia/daily-image-media-20210304/",
    caption: "Real NOAA expedition image of a Mariana back-arc vent. It illustrates one deep-sea habitat, not Challenger Deep or the individual sites below.",
  },
  relatedDiscoverySlugs: oceanDiscoverySlugs,
  relatedTool: {
    href: "/depth",
    label: "Ocean depth explorer",
    description: "Descend through the zones and open the discovery records at their recorded depths.",
  },
  keyFacts: [
    { label: "Deepest known point", value: "Challenger Deep, about 10,935 m (NOAA estimate)" },
    { label: "Bathypelagic", value: "1,000–4,000 m" },
    { label: "Abyssopelagic", value: "4,000–6,000 m" },
    { label: "Hadal zone", value: "Deeper than 6,000 m" },
    { label: "What a map shows", value: "Estimated seafloor relief; resolution varies" },
  ],
  intro: "The ocean floor looks continuous on a globe. The knowledge behind that smooth surface is not. Some depths come from direct soundings, some from a vehicle's instruments, and broad gaps may be inferred from changes in sea-surface height. Each technique answers a different question. A trustworthy depth story starts by asking how the number was obtained, then what was actually seen or sampled at that place.",
  sections: [
    {
      heading: "A depth number is a measurement with a method",
      paragraphs: [
        "NOAA gives about 10,935 metres for the deepest known point, Challenger Deep in the Mariana Trench. ‘About’ matters. A pressure sensor on a descending vehicle does not simply read out metres: researchers account for water properties, gravity and pressure conditions to estimate depth. Independent surveys can yield slightly different figures without changing which place is deepest known.",
        "A point depth, a trench's floor, and a map-cell average are not interchangeable. Nor does the depth of the deepest collected animal establish a boundary below which life cannot exist. Compare the method and uncertainty before turning a large number into a headline.",
      ],
    },
    {
      heading: "The map is not the photograph",
      paragraphs: [
        "Shipborne multibeam sonar measures the time and direction of echoes returning from the seabed. Satellite measurements of the sea surface reveal the gravitational pull of large seafloor features and help fill gaps. Those satellite-derived shapes are useful, but they are not direct photographs or equally detailed measurements of every ridge and canyon.",
        "A remotely operated vehicle can then make the next jump: it can show whether a dark patch is a seep, sample an animal, or reveal a cavity beneath lava. Even then, the camera sees a narrow track. The Trinidad and Tobago expedition's 25 verified cold seeps illustrate the difference between likely targets on an acoustic map and ecosystems confirmed on the bottom.",
      ],
    },
    {
      heading: "From sunlight to the hadal trenches",
      paragraphs: [
        "NOAA places the bathypelagic zone at roughly 1,000–4,000 metres, the abyssopelagic at 4,000–6,000 metres, and the hadal zone below 6,000 metres. These are useful bands, not walls that an organism cannot cross. Conditions also change with temperature, food supply, geology and the chemistry of escaping fluids.",
        "At vent and seep sites, chemical energy can support communities far from sunlight. Crewed observations in the Kuril–Kamchatka and western Aleutian trenches documented chemosynthetic communities between 5,800 and 9,533 metres. That is a remarkable surveyed range, not evidence that every trench has the same organisms or that the entire seafloor runs on the same source of energy.",
      ],
    },
    {
      heading: "What counts as a discovery?",
      paragraphs: [
        "A single image can suggest an animal lives somewhere. Repeated observation, collection and analysis can answer stronger questions. Off Costa Rica, a return visit that filmed octopus hatchlings strengthened the case that an aggregation was a functioning nursery. In the Pacific trenches, specimens supported descriptions of two predatory amphipod species from deeper than 8,000 metres.",
        "A workshop's 57 potentially new Argentine canyon species are not the same thing as 57 formally published names. Likewise, observing fibers and confirmed synthetic particles in amphipods from six trenches demonstrates exposure in the sampled animals, not a measured health outcome for all deep-sea life. The difference between candidate, confirmed observation and explained mechanism is the heart of scientific integrity.",
      ],
    },
    {
      heading: "The questions still open",
      paragraphs: [
        "When iceberg A-84 moved away from an Antarctic shelf, researchers found an already established seafloor community. That observation asks a harder question: how had the community obtained enough food under ice? At an East Pacific Rise vent, lifting thin lava revealed tubeworms living in warm cavities; the one site does not reveal the global extent of such hidden habitats.",
        "Even where a measurement is real, its explanation can remain unsettled. The best next expedition is not merely the deepest dive. It is one that pairs a map with repeat visits, samples, clear locations, careful dating and open acknowledgment of what the instruments cannot resolve.",
      ],
    },
  ],
  faqs: [
    { question: "Is the whole seafloor mapped in detail?", answer: "No. Global maps combine measurements at differing resolutions, including satellite-based inference. Direct ship soundings and local vehicle surveys provide different kinds of detail." },
    { question: "Is the deepest known ocean depth an exact constant?", answer: "No. NOAA's approximately 10,935-metre Challenger Deep figure is an estimate; precise depth depends on the survey and the physical corrections used." },
    { question: "Does ‘new species’ always mean a formal species name?", answer: "No. An expedition may report candidates. A formal description requires further taxonomic work and publication." },
  ],
  sources: [
    { label: "NOAA Ocean Exploration — ocean depth", url: "https://oceanexplorer.noaa.gov/ocean-fact/ocean-depth/" },
    { label: "NOAA Ocean Service — ocean light and depth zones", url: "https://oceanservice.noaa.gov/facts/light_travel.html" },
    { label: "NOAA Ocean Exploration — seafloor mapping", url: "https://oceanexplorer.noaa.gov/explainers/mapping/" },
    { label: "NOAA repository — physical corrections in deep-ocean depth estimates (DOI: 10.1016/j.dsr.2021.103644)", url: "https://repository.library.noaa.gov/view/noaa/33477" },
    { label: "Original hadal chemosynthesis study (Nature, DOI: 10.1038/s41586-025-09317-z)", url: "https://www.nature.com/articles/s41586-025-09317-z" },
  ],
};
