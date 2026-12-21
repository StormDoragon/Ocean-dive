import { canonicalUrl, serializeJsonLd } from "@/lib/seo";

// The atlas is a full-page canvas exhibit. Generate its document at build time.
export const dynamic = "force-static";

export function GET() {
  const title = "3D tree of life · The Nucleon";
  const image = canonicalUrl("/opengraph-image");
  const url = canonicalUrl("/tree/atlas");
  const description = "Trace the ancestry of 65 species in an interactive, three-dimensional atlas of cellular life.";
  const schema = serializeJsonLd({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "The Nucleon 3D tree of life",
    url,
    image,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    description,
    isPartOf: { "@type": "WebSite", name: "The Nucleon", url: canonicalUrl("/") },
  });
  const document = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#0c1613">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:alt" content="The Nucleon · An atlas of scientific discovery">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${image}">
  <meta name="twitter:image:alt" content="The Nucleon · An atlas of scientific discovery">
  <script type="application/ld+json">${schema}</script>
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/tree-atlas/atlas.css">
  <link rel="stylesheet" href="/tree-atlas/kinship.css">
  <style media="(scripting: none)">
    .mast > :not(.brand), .workspace .side, .stage-tools, .view, .stage-controls, .stage-foot { display: none; }
    .workspace { display: block; height: auto; min-height: 0; }
    .stage noscript { display: block; padding: 1.5rem; }
  </style>
  <script defer src="/tree-atlas/life-data.js"></script>
  <script defer src="/tree-atlas/tree-scene.js"></script>
  <script defer src="/tree-atlas/kinship.js"></script>
  <script defer src="/tree-atlas/photos.js"></script>
  <script defer src="/tree-atlas/atlas.js"></script>
</head>
<body>
  <header class="mast">
    <a href="/tree" class="brand" aria-label="Back to The Nucleon species catalog"><img src="/icon.svg" alt="" width="34" height="34"><span class="publisher"><span>The Nucleon</span><small>Back to species catalog</small></span></a>
    <nav class="topnav" aria-label="Atlas navigation">
      <button id="explorer" class="nav-active"><i data-icon="orbit"></i>Explorer</button>
      <button id="guide"><i data-icon="book"></i>Field guide</button>
    </nav>
    <button class="search-launch" id="search-launch" aria-label="Find a lineage"><i data-icon="search"></i><span>Find a lineage</span><kbd>/</kbd></button>
    <button class="mobile-index icon-btn" id="mobile-index" aria-label="Open lineage index" aria-expanded="false"><i data-icon="panel"></i></button>
  </header>
  <main class="workspace">
    <button class="scrim" id="scrim" hidden aria-label="Close lineage index"></button>
    <aside id="sidebar" class="side" aria-label="Lineage index">
      <div class="side-head"><h2>Lineage index</h2><i data-icon="tree"></i><button class="mobile-close icon-btn" id="side-close" aria-label="Close lineage index"><i data-icon="close"></i></button></div>
      <nav id="domain-list" class="domain-list" aria-label="Domain filters"></nav>
      <section class="featured" id="featured">
        <div class="section-head"><h2>Featured specimens</h2><div class="feature-controls"><button class="small-icon" id="feature-prev" aria-label="Previous specimen"><i data-icon="left"></i></button><button class="small-icon" id="feature-next" aria-label="Next specimen"><i data-icon="right"></i></button></div></div>
        <button id="feature-card" class="feature-card"><img id="feature-photo" alt=""><span class="feature-shade"></span><span id="feature-lineage" class="feature-lineage" hidden></span><span class="feature-text"><strong id="feature-title"></strong><em id="feature-latin"></em></span><span class="feature-locate"><i data-icon="target"></i></span></button>
        <div class="quick"><h3>Quick finds</h3><div id="quick-finds"></div></div>
      </section>
      <section class="inspection" id="inspection" aria-live="polite" hidden></section>
      <div class="about-wrap"><button id="about"><i data-icon="info"></i>About this tree</button></div>
    </aside>
    <section class="stage" aria-label="Three-dimensional tree explorer">
      <div class="stage-head">
        <div><h1>The tree of <em>life</em></h1><p>Discover how living things are related.</p></div>
        <div class="stage-tools">
          <div class="scope-counter" id="scope-counter"></div>
          <button type="button" id="kinship-open" aria-controls="kinship" aria-expanded="false">Whale challenge</button>
        </div>
      </div>
      <noscript>
        <p>Enable JavaScript to rotate and search the 3D atlas, or <a href="/tree">browse the species catalog</a>.</p>
        <h2>Discoveries across the tree of life</h2>
        <ul>
          <li><a href="/discoveries/woods-hole-riftia-vent-tubeworm-bacterial-symbiosis">Bacteria that live inside giant tubeworms</a></li>
          <li><a href="/discoveries/missoula-macrolichen-cortex-budding-yeasts">Hidden yeasts in lichens</a></li>
          <li><a href="/discoveries/mesenia-paramillo-colombia-two-besleria-plants">Two plants from Colombia’s cloud forests</a></li>
          <li><a href="/discoveries/juvenile-colossal-squid-filmed">A young colossal squid filmed in the deep sea</a></li>
          <li><a href="/discoveries/tokoro-hokkaido-berardius-minimus-short-beaked-whale-description">A distinct species of beaked whale in the North Pacific</a></li>
          <li><a href="/discoveries/northern-gulf-de-soto-canyon-rices-whale-species-description">How a skull helped identify Rice’s whale</a></li>
          <li><a href="/categories/biology">All biology discoveries</a></li>
        </ul>
      </noscript>
      <div id="kinship" hidden></div>
      <div class="view" id="view"><canvas id="tree" tabindex="0" aria-label="Interactive 3D tree. Use arrow keys to orbit and plus or minus to zoom. Use the lineage index or search to explore by name.">The lineage index and field guide contain the named branches.</canvas><div class="tooltip" id="tooltip" hidden></div></div>
      <button class="mobile-selection" id="mobile-selection" hidden></button>
      <div class="stage-controls">
        <div class="controls" aria-label="Tree controls">
          <button id="zoom-out" class="tool-icon" title="Zoom out" aria-label="Zoom out"><i data-icon="minus"></i></button>
          <output id="zoom-level" title="Zoom level">100%</output>
          <button id="zoom-in" class="tool-icon" title="Zoom in" aria-label="Zoom in"><i data-icon="plus"></i></button>
          <span class="divider"></span>
          <button id="rotate" class="tool-text" aria-pressed="false" title="Toggle automatic rotation"><i data-icon="rotate"></i><span>Rotate</span></button>
          <button id="labels" class="tool-text" aria-pressed="true" title="Toggle branch labels"><i data-icon="label"></i><span>Labels</span></button>
          <span class="divider"></span>
          <button id="reset" class="tool-icon" title="Reset to the whole tree" aria-label="Reset to the whole tree"><i data-icon="fit"></i></button>
        </div>
      </div>
      <footer class="stage-foot"><span class="readout"><i data-icon="tree"></i><span id="readout">Cellular life</span></span><button id="help"><i data-icon="mouse"></i><span class="mouse-hint">Drag to orbit <b>·</b> Scroll to zoom</span><span class="touch-hint">Drag to orbit <b>·</b> Pinch to zoom</span></button></footer>
    </section>
  </main>
  <dialog id="dialog"><div class="dialog-head"><h2 id="dialog-title"></h2><button id="dialog-close" class="icon-btn" aria-label="Close dialog"><i data-icon="close"></i></button></div><div id="dialog-body"></div></dialog>
</body>
</html>`;

  return new Response(document, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
