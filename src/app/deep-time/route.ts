import { canonicalUrl, serializeJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export function GET() {
  const title = "Deep Time Earth · The Nucleon";
  const image = canonicalUrl("/opengraph-image");
  const url = canonicalUrl("/deep-time");
  const description = "Choose a fossil and find its discovery site on a reconstructed ancient Earth. Compare its position with the same site today.";
  const schema = serializeJsonLd({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Deep Time Earth",
    url,
    image,
    description,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    isPartOf: { "@type": "WebSite", name: "The Nucleon", url: canonicalUrl("/") },
  });
  const document = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#101b21">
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
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/deep-time/deep-time.css">
  <style media="(scripting: none)">#share-fossil, #load-status { display: none; }</style>
  <script type="application/ld+json">${schema}</script>
  <script defer src="/deep-time/deep-time.js"></script>
</head>
<body>
  <a class="skip" href="#explorer">Skip to the fossil explorer</a>
  <header class="mast">
    <nav class="mast-inner" aria-label="Main navigation">
      <a class="brand" href="/"><img alt="" src="/icon.svg" width="34" height="34"><span>The Nucleon</span></a>
      <div class="nav-links"><a href="/discoveries">Discoveries</a><a href="/tree/atlas">Tree of Life</a></div>
    </nav>
  </header>
  <main class="page" id="explorer">
    <header class="intro">
      <div><h1>Deep Time <em>Earth</em></h1>
      <p>Pick a fossil. See where its discovery site sat on ancient Earth.</p></div>
      <button class="share" id="share-fossil" type="button" disabled><svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M10 13a4.5 4.5 0 0 0 6.7.5l3.1-3.1a4.5 4.5 0 0 0-6.4-6.4l-1.7 1.7M14 11a4.5 4.5 0 0 0-6.7-.5l-3.1 3.1a4.5 4.5 0 0 0 6.4 6.4l1.7-1.7"/></svg><span>Share view</span></button>
    </header>
    <p role="status" id="share-status" class="feedback" hidden></p>
    <label id="share-fallback" class="feedback" hidden>Copy this link <input id="share-link" type="url" readonly></label>
    <p role="status" class="feedback" id="load-status">Loading fossil records…</p>
    <noscript>
      <p>Enable JavaScript to switch fossils and compare the maps.</p>
      <h2>Read about fossil discoveries</h2>
      <ul>
        <li><a href="/discoveries/burgess-shale-anomalocaris-soft-prey-biomechanics">How Anomalocaris caught prey</a></li>
        <li><a href="/discoveries/kootenay-tokummia-mandibulate-mouthpart-fossils">The early jaws of Tokummia</a></li>
        <li><a href="/discoveries/churchill-manitoba-isotelus-rex-giant-trilobite">A giant trilobite from Manitoba</a></li>
        <li><a href="/discoveries/ellesmere-tiktaalik-pelvic-girdle-hind-fin">What Tiktaalik’s pelvis reveals about its hind fins</a></li>
        <li><a href="/discoveries/otago-kumimanu-fordycei-giant-penguin-humerus-mass-estimate">A giant penguin from New Zealand</a></li>
        <li><a href="/discoveries/playa-media-luna-peregocetus-amphibious-whale">A whale that could walk on land</a></li>
        <li><a href="/discoveries/pebanista-yacuruna-giant-river-dolphin">A giant river dolphin from the Amazon</a></li>
        <li><a href="/categories/dinosaurs-fossils">All dinosaur and fossil discoveries</a></li>
      </ul>
    </noscript>
    <div id="atlas-content" hidden>
      <div class="atlas-grid">
        <section class="record" aria-label="Fossil record">
          <div class="picker">
            <label for="fossil-select" class="minor-title">Choose a fossil</label>
            <div class="select-wrap"><select id="fossil-select"></select><svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></div>
          </div>
          <div class="record-body">
            <p id="fossil-period" class="period"></p>
            <h2 id="fossil-name"></h2>
            <p class="taxon" id="fossil-taxon" hidden></p>
            <p id="fossil-description" class="description"></p>
            <dl class="facts">
              <div><dt>Fossil age</dt><dd id="fossil-age"></dd></div>
              <div><dt>Discovery site</dt><dd id="locality-name"></dd></div>
            </dl>
            <a class="source" id="fossil-source" href="#">Fossil source</a>
          </div>
        </section>
        <section class="map-card" aria-label="World map">
          <header class="map-head">
            <div class="map-heading"><p class="minor-title" id="view-caption">Reconstructed Earth</p><h2 id="map-age"></h2></div>
            <div class="view-switch" role="group" aria-label="Map date">
              <button id="view-ancient" type="button" aria-pressed="true">Ancient</button>
              <button id="view-present" type="button" aria-pressed="false">Present day</button>
            </div>
          </header>
          <div class="map-frame">
            <svg id="deep-time-map" viewBox="0 0 720 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="map-title map-desc" preserveAspectRatio="xMidYMid meet">
              <title id="map-title">Fossil locality</title><desc id="map-desc"></desc>
              <defs>
                <pattern id="grid" patternUnits="userSpaceOnUse" width="60" height="60"><path d="M60 0H0V60" fill="none" stroke="#9fb9b5" stroke-width="0.7"/></pattern>
                <clipPath id="map-clip"><rect width="720" height="360"/></clipPath>
              </defs>
              <rect width="720" height="360" fill="#101f2b"/>
              <g clip-path="url(#map-clip)">
                <g id="map-world">
                  <image id="landmap" x="0" y="0" width="720" height="360"/>
                  <rect width="720" height="360" fill="url(#grid)" opacity=".30" pointer-events="none"/>
                  <path d="M0 180H720" stroke="#bdcec5" stroke-width="0.8" stroke-dasharray="3 4" opacity=".49" fill="none"/>
                  <g id="locality-marker" hidden><g id="marker-symbol">
                    <circle r="12" class="marker-halo"/><circle r="5" class="marker-dot"/>
                    <path id="pin-leader" fill="none"/><rect id="pin-box" rx="3"/>
                    <text id="pin-text" dominant-baseline="central"></text>
                  </g></g>
                </g>
                <g id="map-axis" fill="#acc1bc" opacity=".85" font-family="monospace" font-size="8" aria-hidden="true">
                  <text x="5" y="55">60° N</text><text x="5" y="175">0°</text><text x="5" y="295">60° S</text>
                </g>
              </g>
            </svg>
            <div class="map-message" id="map-message" role="status" hidden></div>
          </div>
          <div class="map-footer">
            <div class="map-meta"><span class="swatch" aria-hidden="true"></span><span id="site-coords"></span></div>
            <button id="focus-site" type="button" aria-pressed="false"><svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v4m10 6h-4M12 22v-4M2 12h4"/></svg><span>Focus site</span></button>
          </div>
          <div class="legend" aria-label="Map legend"><span><i class="land-key"></i>Land</span><span id="margin-key"><i class="margin-key"></i>Continental margin</span><span><i class="sea-key"></i>Ocean</span></div>
        </section>
      </div>
      <section class="time-section" aria-labelledby="time-title">
        <h2 id="time-title">Fossils through time</h2>
        <div id="time-list" class="time-list"></div>
      </section>
      <details id="map-notes">
        <summary>Sources &amp; map notes</summary>
        <div class="notes-content"><div><h3>Reading the map</h3>
          <p>The pin marks a fossil locality. Its ancient position comes from a plate reconstruction. The map date names the available snapshot nearest the fossil age.</p>
          <p id="locality-note" hidden></p><p>Latitude and longitude are rounded for display.</p>
        </div><div><h3>Map credits</h3>
          <p><a id="map-source" href="#"></a> · <a id="map-license" href="#"></a></p>
          <p id="map-method"></p>
          <div id="additional-links"></div>
        </div></div>
      </details>
    </div>
  </main>
</body>
</html>`;
  return new Response(document, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
