// Content-Security-Policy shipped in Report-Only mode first: it surfaces
// violations (in the browser console) without breaking the map tiles, the
// WebGL globe, or Next's inline hydration, so it can be tightened and then
// enforced once the reports are clean. Hosts mirror images.remotePatterns plus
// the OpenStreetMap detail tiles used by the Leaflet map.
const contentSecurityPolicy = [
  "default-src 'self'",
  "img-src 'self' data: https://upload.wikimedia.org https://home.cern https://www.asi.it https://tile.openstreetmap.org https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://www.google.com",
  "font-src 'self' data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(process.env.NEXT_PUBLIC_NUCLEON_CLOUDFLARE === "1" && {
    outputFileTracingRoot: process.cwd(),
  }),
  images: {
    // Keep existing remote variants and allow compact screens to choose 480px.
    deviceSizes: [480, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    remotePatterns: [
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "home.cern" },
      { protocol: "https", hostname: "www.asi.it" },
    ],
  },
  async redirects() {
    return [
      { source: "/tags/black-hole", destination: "/tags/black-holes", permanent: true },
      { source: "/locations/cern-antimatter-factory-meyrin-experiment-site-proxy", destination: "/locations/cern-antimatter-factory-meyrin", permanent: true },
      { source: "/locations/cern-meyrin-campus-experiment-site-proxy", destination: "/locations/cern-meyrin", permanent: true },
      { source: "/locations/cern-meyrin-campus-research-campus-proxy", destination: "/locations/cern-meyrin", permanent: true },
      { source: "/locations/johns-hopkins-applied-physics-laboratory-laurel-maryland", destination: "/locations/johns-hopkins-applied-physics-laboratory-laurel", permanent: true },
      { source: "/locations/johns-hopkins-applied-physics-laboratory-laurel-maryland-new-horizons-mission-map-proxy", destination: "/locations/johns-hopkins-applied-physics-laboratory-laurel", permanent: true },
      { source: "/locations/johns-hopkins-applied-physics-laboratory-laurel-maryland-research-team-map-proxy", destination: "/locations/johns-hopkins-applied-physics-laboratory-laurel", permanent: true },
      { source: "/locations/johns-hopkins-applied-physics-laboratory-laurel-mission-operations-proxy", destination: "/locations/johns-hopkins-applied-physics-laboratory-laurel", permanent: true },
      { source: "/locations/johns-hopkins-applied-physics-laboratory-laurel-mission-team-proxy", destination: "/locations/johns-hopkins-applied-physics-laboratory-laurel", permanent: true },
      { source: "/locations/space-telescope-science-institute-baltimore-analysis-team-proxy", destination: "/locations/space-telescope-science-institute-baltimore", permanent: true },
      { source: "/locations/space-telescope-science-institute-baltimore-hubble-science-team-proxy", destination: "/locations/space-telescope-science-institute-baltimore", permanent: true },
      { source: "/locations/space-telescope-science-institute-baltimore-maryland", destination: "/locations/space-telescope-science-institute-baltimore", permanent: true },
      { source: "/locations/space-telescope-science-institute-baltimore-maryland-usa", destination: "/locations/space-telescope-science-institute-baltimore", permanent: true },
      { source: "/locations/space-telescope-science-institute-baltimore-webb-archive-proxy", destination: "/locations/space-telescope-science-institute-baltimore", permanent: true },
      { source: "/locations/space-telescope-science-institute-baltimore-webb-operations-proxy", destination: "/locations/space-telescope-science-institute-baltimore", permanent: true },
      { source: "/discoveries/nif-fusion-ignition", destination: "/discoveries/national-ignition-facility-fusion-ignition", permanent: true },
      { source: "/discoveries/seattle-monolayer-chromium-triiodide-ferromagnetism", destination: "/discoveries/seattle-chromium-triiodide-monolayer-ferromagnetism", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/images/resized/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
